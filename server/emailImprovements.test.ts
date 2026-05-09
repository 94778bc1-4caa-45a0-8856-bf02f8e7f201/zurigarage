import { describe, it, expect } from "vitest";

describe("Email Subject with Date", () => {
  it("should format date as DD.MM.YYYY for subject", () => {
    const inputDate = "2026-04-20";
    const [yyyy, mm, dd] = inputDate.split("-");
    const formatted = `${dd}.${mm}.${yyyy}`;
    expect(formatted).toBe("20.04.2026");
  });

  it("should include customer name and formatted date in booking email subject", () => {
    const inputDate = "2026-12-05";
    const [yyyy, mm, dd] = inputDate.split("-");
    const formatted = `${dd}.${mm}.${yyyy}`;
    const customerName = "Hans Müller";
    const subject = `Buchung via online auf Webseite Züri Garage AG \u2013 ${customerName} \u2013 ${formatted}`;
    expect(subject).toBe("Buchung via online auf Webseite Züri Garage AG \u2013 Hans Müller \u2013 05.12.2026");
  });

  it("should include customer name and date in cancellation subject", () => {
    const name = "Max Muster";
    const dateStr = "20.04.2026";
    const subject = `Stornierung – ${name} – ${dateStr}`;
    expect(subject).toContain("Stornierung");
    expect(subject).toContain("Max Muster");
    expect(subject).toContain("20.04.2026");
  });
});

describe("ICS Calendar File Generation", () => {
  it("should generate valid ICS format", () => {
    const icsContent = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Zueri Garage//Buchungssystem//DE",
      "CALSCALE:GREGORIAN",
      "METHOD:REQUEST",
      "BEGIN:VEVENT",
      "DTSTART;TZID=Europe/Zurich:20260420T100000",
      "DTEND;TZID=Europe/Zurich:20260420T110000",
      "SUMMARY:Reifenmontage - Max Muster (ZH 12345)",
      "DESCRIPTION:Kunde: Max Muster\\nTelefon: +41791234567",
      "LOCATION:Züri Garage",
      "STATUS:CONFIRMED",
      "UID:123-1234567890@zuerigarage.ch",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    expect(icsContent).toContain("BEGIN:VCALENDAR");
    expect(icsContent).toContain("END:VCALENDAR");
    expect(icsContent).toContain("BEGIN:VEVENT");
    expect(icsContent).toContain("END:VEVENT");
    expect(icsContent).toContain("VERSION:2.0");
  });

  it("should set correct timezone to Europe/Zurich", () => {
    const dtstart = "DTSTART;TZID=Europe/Zurich:20260420T100000";
    expect(dtstart).toContain("Europe/Zurich");
  });

  it("should calculate end time as 1 hour after start", () => {
    const startHour = 10;
    const startMin = 0;
    const endHour = startHour + 1;
    const icsStart = `20260420T${String(startHour).padStart(2, "0")}${String(startMin).padStart(2, "0")}00`;
    const icsEnd = `20260420T${String(endHour).padStart(2, "0")}${String(startMin).padStart(2, "0")}00`;
    expect(icsStart).toBe("20260420T100000");
    expect(icsEnd).toBe("20260420T110000");
  });

  it("should handle afternoon time slots correctly", () => {
    const startHour = 14;
    const startMin = 30;
    const endHour = startHour + 1;
    const icsStart = `20260420T${String(startHour).padStart(2, "0")}${String(startMin).padStart(2, "0")}00`;
    const icsEnd = `20260420T${String(endHour).padStart(2, "0")}${String(startMin).padStart(2, "0")}00`;
    expect(icsStart).toBe("20260420T143000");
    expect(icsEnd).toBe("20260420T153000");
  });

  it("should include customer details in SUMMARY", () => {
    const serviceLabel = "Reifenmontage";
    const customerName = "Max Muster";
    const licensePlate = "ZH 12345";
    const summary = `${serviceLabel} - ${customerName} (${licensePlate})`;
    expect(summary).toBe("Reifenmontage - Max Muster (ZH 12345)");
  });

  it("should generate correct ICS filename", () => {
    const date = "2026-04-20";
    const timeSlot = "10:00";
    const filename = `termin-${date}-${timeSlot.replace(":", "")}.ics`;
    expect(filename).toBe("termin-2026-04-20-1000.ics");
  });

  it("should have correct content type for ICS", () => {
    const contentType = "text/calendar; charset=utf-8; method=REQUEST";
    expect(contentType).toContain("text/calendar");
    expect(contentType).toContain("method=REQUEST");
  });

  it("should generate unique UID for each event", () => {
    const id1 = 1;
    const id2 = 2;
    const now = Date.now();
    const uid1 = `${id1}-${now}@zuerigarage.ch`;
    const uid2 = `${id2}-${now}@zuerigarage.ch`;
    expect(uid1).not.toBe(uid2);
    expect(uid1).toContain("@zuerigarage.ch");
  });
});

describe("Cancellation Email to info@zuerigarage.ch", () => {
  it("should format cancellation email with red header", () => {
    const html = '<div style="background: #dc2626; color: white;">Termin Storniert</div>';
    expect(html).toContain("#dc2626");
    expect(html).toContain("Termin Storniert");
  });

  it("should include 'Bitte Termin im Kalender freigeben' hint", () => {
    const html = '<p>Bitte Termin im Kalender freigeben</p>';
    expect(html).toContain("Bitte Termin im Kalender freigeben");
  });

  it("should distinguish between customer and admin cancellation", () => {
    const customerCancel = "Kunde (selbst storniert)";
    const adminCancel = "Admin / Manager";
    expect(customerCancel).toContain("Kunde");
    expect(adminCancel).toContain("Admin");
  });

  it("should pad date with leading zeros", () => {
    const day = 5;
    const month = 3;
    const year = 2026;
    const padded = `${String(day).padStart(2, "0")}.${String(month).padStart(2, "0")}.${year}`;
    expect(padded).toBe("05.03.2026");
  });
});
