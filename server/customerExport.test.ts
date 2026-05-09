import { describe, it, expect } from "vitest";

// ─── CSV Escape Helper (mirrors server/routers.ts customers.exportCSV) ──────

function escapeCSV(val: string): string {
  if (val.includes('"') || val.includes(',') || val.includes('\n')) {
    return '"' + val.replace(/"/g, '""') + '"';
  }
  return val;
}

function genderLabel(g: number): string {
  return g === 1 ? "Frau" : g === 2 ? "Herr" : "";
}

// Gender mapping: 1 = Frau, 2 = Herr (consistent with UI SelectItem values).

const CSV_HEADERS = [
  "Kundennummer","Anrede","Vorname","Nachname","Adresse","Adresszusatz",
  "PLZ","Ort","Land","Tel. Privat","Tel. Geschäft","Mobil","E-Mail",
  "Geburtstag","Kontrollschild","Fahrzeug","SMS-Einwilligung","E-Mail-Einwilligung","Notizen"
];

interface MockCustomer {
  customerNumber: string;
  gender: number;
  firstName: string;
  lastName: string;
  address: string;
  addressExtra: string;
  zip: string;
  city: string;
  country: string;
  telHome: string;
  telOffice: string;
  mobile: string;
  email: string;
  birthday: string;
  licensePlate: string;
  vehicleInfo: string;
  smsConsent: boolean;
  emailConsent: boolean;
  notes: string | null;
}

function buildCustomerCSV(customers: MockCustomer[]): string {
  const rows = customers.map((c) => [
    c.customerNumber || "",
    genderLabel(c.gender),
    c.firstName,
    c.lastName,
    c.address || "",
    c.addressExtra || "",
    c.zip || "",
    c.city || "",
    c.country || "CH",
    c.telHome || "",
    c.telOffice || "",
    c.mobile || "",
    c.email || "",
    c.birthday || "",
    c.licensePlate || "",
    c.vehicleInfo || "",
    c.smsConsent ? "Ja" : "Nein",
    c.emailConsent ? "Ja" : "Nein",
    c.notes || "",
  ].map(escapeCSV).join(","));

  return [CSV_HEADERS.join(","), ...rows].join("\n");
}

// ─── CSV Escape Tests ───────────────────────────────────────────────────────

describe("Customer CSV Export - escapeCSV", () => {
  it("should return plain values unchanged", () => {
    expect(escapeCSV("Meier")).toBe("Meier");
    expect(escapeCSV("Zürich")).toBe("Zürich");
    expect(escapeCSV("")).toBe("");
  });

  it("should escape values with commas", () => {
    expect(escapeCSV("Strasse 1, Zürich")).toBe('"Strasse 1, Zürich"');
  });

  it("should escape values with quotes", () => {
    expect(escapeCSV('Firma "Test" AG')).toBe('"Firma ""Test"" AG"');
  });

  it("should escape values with newlines", () => {
    expect(escapeCSV("Zeile 1\nZeile 2")).toBe('"Zeile 1\nZeile 2"');
  });

  it("should handle combined special characters", () => {
    expect(escapeCSV('Wert "A", B\nC')).toBe('"Wert ""A"", B\nC"');
  });
});

// ─── Gender Label Tests ─────────────────────────────────────────────────────

describe("Customer CSV Export - genderLabel", () => {
  it("should return Frau for 1", () => {
    expect(genderLabel(1)).toBe("Frau");
  });

  it("should return Herr for 2", () => {
    expect(genderLabel(2)).toBe("Herr");
  });

  it("should return empty string for 0", () => {
    expect(genderLabel(0)).toBe("");
  });

  it("should return empty string for unknown values", () => {
    expect(genderLabel(3)).toBe("");
    expect(genderLabel(-1)).toBe("");
  });
});

// ─── CSV Header Tests ───────────────────────────────────────────────────────

describe("Customer CSV Export - Headers", () => {
  it("should have 19 columns", () => {
    expect(CSV_HEADERS).toHaveLength(19);
  });

  it("should start with Kundennummer", () => {
    expect(CSV_HEADERS[0]).toBe("Kundennummer");
  });

  it("should end with Notizen", () => {
    expect(CSV_HEADERS[CSV_HEADERS.length - 1]).toBe("Notizen");
  });

  it("should contain all expected fields", () => {
    expect(CSV_HEADERS).toContain("Vorname");
    expect(CSV_HEADERS).toContain("Nachname");
    expect(CSV_HEADERS).toContain("Kontrollschild");
    expect(CSV_HEADERS).toContain("E-Mail");
    expect(CSV_HEADERS).toContain("Mobil");
    expect(CSV_HEADERS).toContain("SMS-Einwilligung");
    expect(CSV_HEADERS).toContain("E-Mail-Einwilligung");
  });
});

// ─── CSV Build Tests ────────────────────────────────────────────────────────

describe("Customer CSV Export - buildCustomerCSV", () => {
  const sampleCustomer: MockCustomer = {
    customerNumber: "K-001",
    gender: 2,
    firstName: "Hans",
    lastName: "Meier",
    address: "Bahnhofstrasse 1",
    addressExtra: "",
    zip: "8001",
    city: "Zürich",
    country: "CH",
    telHome: "044 123 45 67",
    telOffice: "",
    mobile: "079 123 45 67",
    email: "hans@meier.ch",
    birthday: "15.03.1980",
    licensePlate: "ZH 12345",
    vehicleInfo: "VW Golf 7",
    smsConsent: true,
    emailConsent: true,
    notes: null,
  };

  it("should produce CSV with header and one row", () => {
    const csv = buildCustomerCSV([sampleCustomer]);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(CSV_HEADERS.join(","));
  });

  it("should include customer number in row", () => {
    const csv = buildCustomerCSV([sampleCustomer]);
    const dataRow = csv.split("\n")[1];
    expect(dataRow).toContain("K-001");
  });

  it("should include gender label", () => {
    const csv = buildCustomerCSV([sampleCustomer]);
    const dataRow = csv.split("\n")[1];
    // gender=2 means Herr
    expect(dataRow).toContain("Herr");
  });

  it("should include name", () => {
    const csv = buildCustomerCSV([sampleCustomer]);
    const dataRow = csv.split("\n")[1];
    expect(dataRow).toContain("Hans");
    expect(dataRow).toContain("Meier");
  });

  it("should include consent labels", () => {
    const csv = buildCustomerCSV([sampleCustomer]);
    const dataRow = csv.split("\n")[1];
    // Both consents are true
    expect(dataRow).toContain("Ja");
  });

  it("should show Nein for disabled consents", () => {
    const noConsent = { ...sampleCustomer, smsConsent: false, emailConsent: false };
    const csv = buildCustomerCSV([noConsent]);
    const dataRow = csv.split("\n")[1];
    expect(dataRow).toContain("Nein");
  });

  it("should handle null notes as empty string in CSV", () => {
    const csv = buildCustomerCSV([sampleCustomer]);
    const dataRow = csv.split("\n")[1];
    const fields = dataRow.split(",");
    // Last field (notes) should be empty string when notes is null
    expect(fields[fields.length - 1]).toBe("");
  });

  it("should handle multiple customers", () => {
    const customer2: MockCustomer = {
      ...sampleCustomer,
      customerNumber: "K-002",
      firstName: "Anna",
      lastName: "Müller",
      gender: 1,
    };
    const csv = buildCustomerCSV([sampleCustomer, customer2]);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain("Hans");
    expect(lines[2]).toContain("Anna");
  });

  it("should produce only header for empty list", () => {
    const csv = buildCustomerCSV([]);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(1);
    expect(lines[0]).toBe(CSV_HEADERS.join(","));
  });

  it("should escape notes with commas", () => {
    const withNotes = { ...sampleCustomer, notes: "Stammkunde, VIP" };
    const csv = buildCustomerCSV([withNotes]);
    const dataRow = csv.split("\n")[1];
    expect(dataRow).toContain('"Stammkunde, VIP"');
  });

  it("should default country to CH when empty", () => {
    const noCountry = { ...sampleCustomer, country: "" };
    const csv = buildCustomerCSV([noCountry]);
    const dataRow = csv.split("\n")[1];
    expect(dataRow).toContain("CH");
  });
});

// ─── Router Structure Tests ─────────────────────────────────────────────────

describe("Customer CSV Export - Router", () => {
  it("appRouter should have customers.exportCSV procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = appRouter._def.procedures as any;
    expect(procedures["customers.exportCSV"]).toBeDefined();
  });
});

// ─── DB Helper Tests ────────────────────────────────────────────────────────

describe("Customer CSV Export - DB Helper", () => {
  it("should export getAllActiveCustomers function", async () => {
    const db = await import("./db");
    expect(typeof db.getAllActiveCustomers).toBe("function");
  });
});
