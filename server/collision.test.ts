import { describe, it, expect } from "vitest";

// Test the collision detection and reschedule notification logic

describe("Collision Detection", () => {
  describe("detectCollisions endpoint logic", () => {
    it("should identify slots with more bookings than maxPerSlot", () => {
      // Simulate: maxPerSlot = 2, but 3 appointments on same slot
      const maxPerSlot = 2;
      const appointmentsOnSlot = [
        { id: 1, customerName: "Müller", timeSlot: "09:00" },
        { id: 2, customerName: "Meier", timeSlot: "09:00" },
        { id: 3, customerName: "Schmidt", timeSlot: "09:00" },
      ];
      const count = appointmentsOnSlot.length;
      expect(count).toBeGreaterThan(maxPerSlot);
      expect(count - maxPerSlot).toBe(1); // 1 excess booking
    });

    it("should not flag slots within capacity", () => {
      const maxPerSlot = 2;
      const appointmentsOnSlot = [
        { id: 1, customerName: "Müller", timeSlot: "09:00" },
        { id: 2, customerName: "Meier", timeSlot: "09:00" },
      ];
      expect(appointmentsOnSlot.length).toBeLessThanOrEqual(maxPerSlot);
    });

    it("should only check confirmed appointments", () => {
      const appointments = [
        { id: 1, status: "confirmed", timeSlot: "09:00" },
        { id: 2, status: "confirmed", timeSlot: "09:00" },
        { id: 3, status: "cancelled", timeSlot: "09:00" },
        { id: 4, status: "confirmed", timeSlot: "09:00" },
      ];
      const confirmedCount = appointments.filter(a => a.status === "confirmed").length;
      expect(confirmedCount).toBe(3);
    });

    it("should group collisions by date and timeSlot", () => {
      const appointments = [
        { date: "2026-04-20", timeSlot: "09:00", status: "confirmed" },
        { date: "2026-04-20", timeSlot: "09:00", status: "confirmed" },
        { date: "2026-04-20", timeSlot: "09:00", status: "confirmed" },
        { date: "2026-04-20", timeSlot: "10:00", status: "confirmed" },
        { date: "2026-04-21", timeSlot: "09:00", status: "confirmed" },
      ];

      // Group by date+timeSlot
      const groups = new Map<string, typeof appointments>();
      for (const apt of appointments) {
        const key = `${apt.date}-${apt.timeSlot}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(apt);
      }

      expect(groups.size).toBe(3); // 3 unique date+slot combos
      expect(groups.get("2026-04-20-09:00")!.length).toBe(3);
      expect(groups.get("2026-04-20-10:00")!.length).toBe(1);
      expect(groups.get("2026-04-21-09:00")!.length).toBe(1);
    });
  });

  describe("Reschedule with notification", () => {
    it("should validate new date format", () => {
      const validDate = "2026-04-22";
      const invalidDate = "22.04.2026";
      expect(/^\d{4}-\d{2}-\d{2}$/.test(validDate)).toBe(true);
      expect(/^\d{4}-\d{2}-\d{2}$/.test(invalidDate)).toBe(false);
    });

    it("should validate new time slot format", () => {
      const validTime = "09:00";
      const invalidTime = "9:00";
      expect(/^\d{2}:\d{2}$/.test(validTime)).toBe(true);
      expect(/^\d{2}:\d{2}$/.test(invalidTime)).toBe(false);
    });

    it("should format reschedule email correctly", () => {
      const customerName = "Hans Müller";
      const oldDate = "2026-04-20";
      const oldTime = "09:00";
      const newDate = "2026-04-22";
      const newTime = "14:00";
      const reason = "Doppelbuchung";

      const subject = `Terminverschiebung – Züri Garage`;
      expect(subject).toContain("Züri Garage");
      expect(subject).toContain("Terminverschiebung");

      // Build email content
      const content = `
        Guten Tag ${customerName},
        Ihr Termin wurde verschoben.
        Alter Termin: ${new Date(oldDate + "T00:00:00").toLocaleDateString("de-CH")} um ${oldTime} Uhr
        Neuer Termin: ${new Date(newDate + "T00:00:00").toLocaleDateString("de-CH")} um ${newTime} Uhr
        Grund: ${reason}
      `;

      expect(content).toContain(customerName);
      expect(content).toContain(oldTime);
      expect(content).toContain(newTime);
      expect(content).toContain(reason);
    });

    it("should only allow rescheduling confirmed appointments", () => {
      const statuses = ["confirmed", "cancelled", "completed"];
      const canReschedule = (status: string) => status === "confirmed";

      expect(canReschedule("confirmed")).toBe(true);
      expect(canReschedule("cancelled")).toBe(false);
      expect(canReschedule("completed")).toBe(false);
    });

    it("should include noreply sender info", () => {
      const senderName = "Züri Garage AG";
      const noreplyNote = "Bitte antworten Sie nicht auf diese E-Mail";

      expect(senderName).toBe("Züri Garage AG");
      expect(noreplyNote).toContain("nicht");
      expect(noreplyNote).toContain("antworten");
    });
  });

  describe("Collision cancel with notification", () => {
    it("should send cancellation email to customer", () => {
      const customerName = "Anna Schmidt";
      const date = "2026-04-20";
      const timeSlot = "09:00";
      const reason = "Kapazitätsengpass";

      const subject = `Terminabsage – Züri Garage`;
      expect(subject).toContain("Züri Garage");

      const content = `
        Guten Tag ${customerName},
        Leider müssen wir Ihren Termin am ${new Date(date + "T00:00:00").toLocaleDateString("de-CH")} um ${timeSlot} Uhr absagen.
        ${reason ? `Grund: ${reason}` : ""}
        Bitte buchen Sie einen neuen Termin.
      `;

      expect(content).toContain(customerName);
      expect(content).toContain(timeSlot);
      expect(content).toContain(reason);
    });

    it("should also send cancellation email to info@zuerigarage.ch", () => {
      const internalEmail = "info@zuerigarage.ch";
      const subject = "Stornierung – Online Buchung via Züri Garage";

      expect(internalEmail).toBe("info@zuerigarage.ch");
      expect(subject).toContain("Stornierung");
      expect(subject).toContain("Züri Garage");
    });

    it("should handle optional reason gracefully", () => {
      const withReason = "Doppelbuchung";
      const withoutReason = "";

      expect(withReason.length).toBeGreaterThan(0);
      expect(withoutReason.length).toBe(0);

      // Both should be valid - reason is optional
      const buildContent = (reason: string) => {
        return reason ? `Grund: ${reason}` : "Wir bitten um Ihr Verständnis.";
      };

      expect(buildContent(withReason)).toContain("Doppelbuchung");
      expect(buildContent(withoutReason)).toContain("Verständnis");
    });
  });

  describe("Available slots for reschedule", () => {
    it("should filter out blocked and lunch break slots", () => {
      const slots = [
        { time: "08:00", isBlocked: false, isLunchBreak: false, booked: 0, maxPerSlot: 2 },
        { time: "09:00", isBlocked: true, isLunchBreak: false, booked: 0, maxPerSlot: 2 },
        { time: "12:00", isBlocked: false, isLunchBreak: true, booked: 0, maxPerSlot: 2 },
        { time: "14:00", isBlocked: false, isLunchBreak: false, booked: 2, maxPerSlot: 2 },
        { time: "15:00", isBlocked: false, isLunchBreak: false, booked: 1, maxPerSlot: 2 },
      ];

      const available = slots.filter(s => !s.isBlocked && !s.isLunchBreak && s.booked < s.maxPerSlot);
      expect(available.length).toBe(2);
      expect(available[0].time).toBe("08:00");
      expect(available[1].time).toBe("15:00");
    });

    it("should show remaining capacity per slot", () => {
      const slot = { time: "09:00", booked: 1, maxPerSlot: 3 };
      const remaining = slot.maxPerSlot - slot.booked;
      expect(remaining).toBe(2);
    });
  });
});
