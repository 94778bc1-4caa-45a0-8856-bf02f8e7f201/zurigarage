import { describe, expect, it } from "vitest";

/**
 * Tests for month overview aggregation logic and email service templates
 */

// Replicate the month grid calculation logic
function buildMonthGrid(year: number, month: number) {
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  const daysInMonth = lastDay.getDate();
  const firstDayOfWeek = firstDay.getDay();
  // Adjust: Monday = 0, Sunday = 6
  const adjustedFirst = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;

  const cells: { day: number | null; dateStr: string }[] = [];
  for (let i = 0; i < adjustedFirst; i++) {
    cells.push({ day: null, dateStr: "" });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({
      day: d,
      dateStr: `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
    });
  }
  return { cells, daysInMonth, adjustedFirst };
}

// Replicate day counts aggregation
function aggregateDayCounts(appointments: { appointmentDate: number; status: string }[]) {
  const dayCounts: Record<string, { total: number; confirmed: number; cancelled: number; completed: number }> = {};
  for (const apt of appointments) {
    const d = new Date(apt.appointmentDate);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    if (!dayCounts[key]) dayCounts[key] = { total: 0, confirmed: 0, cancelled: 0, completed: 0 };
    dayCounts[key].total++;
    if (apt.status === "confirmed") dayCounts[key].confirmed++;
    else if (apt.status === "cancelled") dayCounts[key].cancelled++;
    else if (apt.status === "completed") dayCounts[key].completed++;
  }
  return dayCounts;
}

// Email template builder (replicating from emailService.ts)
function buildConfirmationEmailHtml(data: {
  customerName: string;
  date: string;
  time: string;
  serviceType: string;
  licensePlate: string;
  hasStorage: boolean;
}) {
  const serviceLabel = data.serviceType === "reifenmontage" ? "Reifenmontage" : "Rädermontage";
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: #1a1a2e; color: white; padding: 20px; text-align: center;">
        <h1 style="margin: 0;">Züri Garage</h1>
        <p style="margin: 5px 0 0;">Buchungsbestätigung</p>
      </div>
      <div style="padding: 20px; background: #f8f9fa;">
        <p>Guten Tag ${data.customerName},</p>
        <p>Ihre Buchung wurde erfolgreich registriert:</p>
        <table style="width: 100%; border-collapse: collapse;">
          <tr><td style="padding: 8px; font-weight: bold;">Datum:</td><td style="padding: 8px;">${data.date}</td></tr>
          <tr><td style="padding: 8px; font-weight: bold;">Uhrzeit:</td><td style="padding: 8px;">${data.time} Uhr</td></tr>
          <tr><td style="padding: 8px; font-weight: bold;">Service:</td><td style="padding: 8px;">${serviceLabel}</td></tr>
          <tr><td style="padding: 8px; font-weight: bold;">Kontrollschild:</td><td style="padding: 8px;">${data.licensePlate}</td></tr>
          <tr><td style="padding: 8px; font-weight: bold;">Eingelagert:</td><td style="padding: 8px;">${data.hasStorage ? "Ja" : "Nein"}</td></tr>
        </table>
      </div>
    </div>
  `.trim();
}

describe("Month Grid Calculation", () => {
  it("should create correct grid for April 2026 (starts on Wednesday)", () => {
    const { cells, daysInMonth, adjustedFirst } = buildMonthGrid(2026, 4);
    expect(daysInMonth).toBe(30);
    // April 1, 2026 is a Wednesday → adjustedFirst = 2 (Mo=0, Di=1, Mi=2)
    expect(adjustedFirst).toBe(2);
    // First 2 cells are empty
    expect(cells[0].day).toBeNull();
    expect(cells[1].day).toBeNull();
    // Day 1 starts at index 2
    expect(cells[2].day).toBe(1);
    expect(cells[2].dateStr).toBe("2026-04-01");
    // Last day
    expect(cells[cells.length - 1].day).toBe(30);
    expect(cells[cells.length - 1].dateStr).toBe("2026-04-30");
  });

  it("should create correct grid for January 2026 (starts on Thursday)", () => {
    const { cells, daysInMonth, adjustedFirst } = buildMonthGrid(2026, 1);
    expect(daysInMonth).toBe(31);
    // Jan 1, 2026 is a Thursday → adjustedFirst = 3
    expect(adjustedFirst).toBe(3);
    expect(cells[3].day).toBe(1);
    expect(cells[3].dateStr).toBe("2026-01-01");
  });

  it("should handle February correctly (non-leap year 2026)", () => {
    const { daysInMonth } = buildMonthGrid(2026, 2);
    expect(daysInMonth).toBe(28);
  });

  it("should handle February correctly (leap year 2028)", () => {
    const { daysInMonth } = buildMonthGrid(2028, 2);
    expect(daysInMonth).toBe(29);
  });

  it("should handle December to January transition", () => {
    const dec = buildMonthGrid(2026, 12);
    expect(dec.daysInMonth).toBe(31);
    const jan = buildMonthGrid(2027, 1);
    expect(jan.daysInMonth).toBe(31);
  });

  it("should handle month starting on Monday (adjustedFirst = 0)", () => {
    // June 2026 starts on Monday
    const { adjustedFirst, cells } = buildMonthGrid(2026, 6);
    expect(adjustedFirst).toBe(0);
    expect(cells[0].day).toBe(1);
    expect(cells[0].dateStr).toBe("2026-06-01");
  });

  it("should handle month starting on Sunday (adjustedFirst = 6)", () => {
    // March 2026 starts on Sunday
    const { adjustedFirst, cells } = buildMonthGrid(2026, 3);
    expect(adjustedFirst).toBe(6);
    // 6 empty cells before day 1
    for (let i = 0; i < 6; i++) {
      expect(cells[i].day).toBeNull();
    }
    expect(cells[6].day).toBe(1);
  });
});

describe("Day Counts Aggregation", () => {
  it("should group appointments by date correctly", () => {
    const appointments = [
      { appointmentDate: new Date(2026, 3, 15, 9, 0).getTime(), status: "confirmed" },
      { appointmentDate: new Date(2026, 3, 15, 10, 0).getTime(), status: "confirmed" },
      { appointmentDate: new Date(2026, 3, 15, 11, 0).getTime(), status: "cancelled" },
      { appointmentDate: new Date(2026, 3, 16, 9, 0).getTime(), status: "completed" },
    ];

    const counts = aggregateDayCounts(appointments);
    expect(counts["2026-04-15"]).toEqual({ total: 3, confirmed: 2, cancelled: 1, completed: 0 });
    expect(counts["2026-04-16"]).toEqual({ total: 1, confirmed: 0, cancelled: 0, completed: 1 });
  });

  it("should return empty object for no appointments", () => {
    const counts = aggregateDayCounts([]);
    expect(Object.keys(counts)).toHaveLength(0);
  });

  it("should handle single appointment", () => {
    const counts = aggregateDayCounts([
      { appointmentDate: new Date(2026, 0, 5, 14, 0).getTime(), status: "confirmed" },
    ]);
    expect(counts["2026-01-05"]).toEqual({ total: 1, confirmed: 1, cancelled: 0, completed: 0 });
  });
});

describe("Email Template Builder", () => {
  it("should build confirmation email with correct data", () => {
    const html = buildConfirmationEmailHtml({
      customerName: "Max Muster",
      date: "15.04.2026",
      time: "09:00",
      serviceType: "reifenmontage",
      licensePlate: "ZH 123456",
      hasStorage: true,
    });

    expect(html).toContain("Max Muster");
    expect(html).toContain("15.04.2026");
    expect(html).toContain("09:00 Uhr");
    expect(html).toContain("Reifenmontage");
    expect(html).toContain("ZH 123456");
    expect(html).toContain("Ja");
    expect(html).toContain("Züri Garage");
    expect(html).toContain("Buchungsbestätigung");
  });

  it("should show Rädermontage for raedermontage service type", () => {
    const html = buildConfirmationEmailHtml({
      customerName: "Anna Test",
      date: "20.04.2026",
      time: "14:30",
      serviceType: "raedermontage",
      licensePlate: "ZH 789012",
      hasStorage: false,
    });

    expect(html).toContain("Rädermontage");
    expect(html).toContain("Nein");
  });

  it("should include all required sections", () => {
    const html = buildConfirmationEmailHtml({
      customerName: "Test",
      date: "01.01.2026",
      time: "08:00",
      serviceType: "reifenmontage",
      licensePlate: "ZH 1",
      hasStorage: false,
    });

    expect(html).toContain("Guten Tag");
    expect(html).toContain("erfolgreich registriert");
    expect(html).toContain("Datum:");
    expect(html).toContain("Uhrzeit:");
    expect(html).toContain("Service:");
    expect(html).toContain("Kontrollschild:");
    expect(html).toContain("Eingelagert:");
  });
});

describe("Month Navigation Edge Cases", () => {
  it("should correctly navigate from December to January", () => {
    let month = 12;
    let year = 2026;
    // Navigate forward
    month += 1;
    if (month > 12) { month = 1; year++; }
    expect(month).toBe(1);
    expect(year).toBe(2027);
  });

  it("should correctly navigate from January to December", () => {
    let month = 1;
    let year = 2027;
    // Navigate backward
    month -= 1;
    if (month < 1) { month = 12; year--; }
    expect(month).toBe(12);
    expect(year).toBe(2026);
  });

  it("should stay in same year for mid-year navigation", () => {
    let month = 6;
    let year = 2026;
    month += 1;
    if (month > 12) { month = 1; year++; }
    expect(month).toBe(7);
    expect(year).toBe(2026);
  });
});
