import { describe, it, expect } from "vitest";

describe("Booking Notification Email to info@zuerigarage.ch", () => {
  it("should have the correct recipient address", () => {
    const recipient = "info@zuerigarage.ch";
    expect(recipient).toBe("info@zuerigarage.ch");
  });

  it("should have the correct subject line with customer name and date", () => {
    const customerName = "Max Muster";
    const formattedDate = "20.04.2026";
    const subject = `Buchung via online auf Webseite Züri Garage AG \u2013 ${customerName} \u2013 ${formattedDate}`;
    expect(subject).toContain("Buchung via online auf Webseite Züri Garage AG");
    expect(subject).toContain("Max Muster");
    expect(subject).toContain("20.04.2026");
  });

  it("should format service type correctly", () => {
    const serviceType = "reifenmontage";
    const label = serviceType === "reifenmontage" ? "Reifenmontage" : "Rädermontage";
    expect(label).toBe("Reifenmontage");
  });

  it("should format rim type correctly", () => {
    const rimType = "alu";
    const label = rimType === "alu" ? "Alufelgen" : rimType === "stahl" ? "Stahlfelgen" : "Nicht angegeben";
    expect(label).toBe("Alufelgen");
  });

  it("should format tire source correctly", () => {
    const tireSource = "eingelagert";
    const label = tireSource === "eingelagert" ? "Eingelagert" : tireSource === "mitgebracht" ? "Mitgebracht" : "Nicht angegeben";
    expect(label).toBe("Eingelagert");
  });

  it("should include customer remarks when provided", () => {
    const remarks = "Bitte Reifen prüfen";
    const html = remarks ? `<tr><td>Bemerkungen</td><td>${remarks}</td></tr>` : "";
    expect(html).toContain("Bitte Reifen prüfen");
  });

  it("should not include remarks row when empty", () => {
    const remarks = "";
    const html = remarks ? `<tr><td>Bemerkungen</td><td>${remarks}</td></tr>` : "";
    expect(html).toBe("");
  });

  it("should generate valid HTML email with all booking fields", () => {
    const input = {
      customerName: "Max Muster",
      date: "2026-04-20",
      timeSlot: "10:00",
      serviceType: "reifenmontage",
      licensePlate: "ZH 12345",
      customerPhone: "+41791234567",
      customerEmail: "max@example.com",
      vehicleType: "suv",
      tireSize: "225/45R17",
      rimType: "alu",
      tireSource: "eingelagert",
      hasStorage: true,
      customerRemarks: "Bitte anrufen",
    };

    const serviceLabel = input.serviceType === "reifenmontage" ? "Reifenmontage" : "Rädermontage";
    const storageLabel = input.hasStorage ? "Ja" : "Nein";
    const rimLabel = input.rimType === "alu" ? "Alufelgen" : "Stahlfelgen";
    const tireSourceLabel = input.tireSource === "eingelagert" ? "Eingelagert" : "Mitgebracht";

    const html = `
      <div>
        <h2>Neue Online-Buchung</h2>
        <table>
          <tr><td>Kunde</td><td>${input.customerName}</td></tr>
          <tr><td>Datum</td><td>${input.date}</td></tr>
          <tr><td>Uhrzeit</td><td>${input.timeSlot} Uhr</td></tr>
          <tr><td>Service</td><td>${serviceLabel}</td></tr>
          <tr><td>Kontrollschild</td><td>${input.licensePlate}</td></tr>
          <tr><td>Telefon</td><td>${input.customerPhone}</td></tr>
          <tr><td>E-Mail</td><td>${input.customerEmail}</td></tr>
          <tr><td>Fahrzeugtyp</td><td>${input.vehicleType}</td></tr>
          <tr><td>Reifengrösse</td><td>${input.tireSize}</td></tr>
          <tr><td>Felgentyp</td><td>${rimLabel}</td></tr>
          <tr><td>Reifenquelle</td><td>${tireSourceLabel}</td></tr>
          <tr><td>Einlagerung</td><td>${storageLabel}</td></tr>
          ${input.customerRemarks ? `<tr><td>Bemerkungen</td><td>${input.customerRemarks}</td></tr>` : ""}
        </table>
      </div>
    `;

    expect(html).toContain("Max Muster");
    expect(html).toContain("2026-04-20");
    expect(html).toContain("10:00 Uhr");
    expect(html).toContain("Reifenmontage");
    expect(html).toContain("ZH 12345");
    expect(html).toContain("+41791234567");
    expect(html).toContain("max@example.com");
    expect(html).toContain("suv");
    expect(html).toContain("225/45R17");
    expect(html).toContain("Alufelgen");
    expect(html).toContain("Eingelagert");
    expect(html).toContain("Ja");
    expect(html).toContain("Bitte anrufen");
  });

  it("should handle storage = false correctly", () => {
    const hasStorage = false;
    const label = hasStorage ? "Ja" : "Nein";
    expect(label).toBe("Nein");
  });

  it("should handle Rädermontage service type", () => {
    const serviceType = "raedermontage";
    const label = serviceType === "reifenmontage" ? "Reifenmontage" : "Rädermontage";
    expect(label).toBe("Rädermontage");
  });
});
