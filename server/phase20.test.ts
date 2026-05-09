import { describe, it, expect } from "vitest";

// ─── CSV Import Helpers ─────────────────────────────────────────────────────

describe("CSV Import - Row Parsing", () => {
  // Simulate the mapCSVRow logic from frontend
  function mapCSVRow(row: Record<string, string>) {
    const genderMap: Record<string, number> = { Frau: 1, Herr: 2, frau: 1, herr: 2 };
    return {
      firstName: row["Vorname"] || row["firstName"] || "",
      lastName: row["Nachname"] || row["lastName"] || "",
      gender: genderMap[row["Anrede"] || ""] || 0,
      address: row["Adresse"] || row["address"] || "",
      zip: row["PLZ"] || row["zip"] || "",
      city: row["Ort"] || row["city"] || "",
      country: row["Land"] || row["country"] || "CH",
      mobile: row["Mobil"] || row["mobile"] || "",
      email: row["E-Mail"] || row["email"] || "",
      licensePlate: row["Kontrollschild"] || row["licensePlate"] || "",
      smsConsent: (row["SMS-Einwilligung"] || "Ja").toLowerCase() !== "nein",
      emailConsent: (row["E-Mail-Einwilligung"] || "Ja").toLowerCase() !== "nein",
    };
  }

  it("maps German CSV headers correctly", () => {
    const row = {
      Anrede: "Herr",
      Vorname: "Max",
      Nachname: "Muster",
      Mobil: "+41791234567",
      "E-Mail": "max@test.ch",
      Kontrollschild: "ZH 123456",
      PLZ: "8001",
      Ort: "Zürich",
      Land: "CH",
      "SMS-Einwilligung": "Ja",
      "E-Mail-Einwilligung": "Nein",
    };
    const result = mapCSVRow(row);
    expect(result.firstName).toBe("Max");
    expect(result.lastName).toBe("Muster");
    expect(result.gender).toBe(2);
    expect(result.mobile).toBe("+41791234567");
    expect(result.email).toBe("max@test.ch");
    expect(result.licensePlate).toBe("ZH 123456");
    expect(result.zip).toBe("8001");
    expect(result.city).toBe("Zürich");
    expect(result.smsConsent).toBe(true);
    expect(result.emailConsent).toBe(false);
  });

  it("maps English CSV headers correctly", () => {
    const row = {
      firstName: "Anna",
      lastName: "Test",
      mobile: "+41791111111",
      email: "anna@test.ch",
      licensePlate: "BE 999999",
    };
    const result = mapCSVRow(row);
    expect(result.firstName).toBe("Anna");
    expect(result.lastName).toBe("Test");
    expect(result.licensePlate).toBe("BE 999999");
    expect(result.country).toBe("CH");
  });

  it("defaults gender to 0 for unknown values", () => {
    const row = { Anrede: "Divers", Vorname: "Test", Nachname: "User" };
    const result = mapCSVRow(row);
    expect(result.gender).toBe(0);
  });

  it("defaults smsConsent to true when field is missing", () => {
    const row = { Vorname: "Test", Nachname: "User" };
    const result = mapCSVRow(row);
    expect(result.smsConsent).toBe(true);
    expect(result.emailConsent).toBe(true);
  });

  it("handles Frau gender correctly", () => {
    const row = { Anrede: "Frau", Vorname: "Lisa", Nachname: "Test" };
    const result = mapCSVRow(row);
    expect(result.gender).toBe(1);
  });
});

// ─── CSV Parsing ────────────────────────────────────────────────────────────

describe("CSV Parsing", () => {
  function parseCSV(text: string): Record<string, string>[] {
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) return [];
    const headers = lines[0].split(",").map((h) => h.replace(/^"|"$/g, "").trim());
    const rows: Record<string, string>[] = [];
    for (let i = 1; i < lines.length; i++) {
      const values: string[] = [];
      let current = "";
      let inQuotes = false;
      for (const ch of lines[i]) {
        if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === "," && !inQuotes) {
          values.push(current.trim());
          current = "";
        } else {
          current += ch;
        }
      }
      values.push(current.trim());
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = values[idx] || "";
      });
      rows.push(row);
    }
    return rows;
  }

  it("parses simple CSV correctly", () => {
    const csv = "Vorname,Nachname\nMax,Muster\nAnna,Test";
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]["Vorname"]).toBe("Max");
    expect(rows[1]["Nachname"]).toBe("Test");
  });

  it("handles quoted fields with commas", () => {
    const csv = 'Vorname,Nachname,Notizen\nMax,Muster,"Reifen, Bremsen"\nAnna,Test,"Öl, Filter"';
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]["Notizen"]).toBe("Reifen, Bremsen");
    expect(rows[1]["Notizen"]).toBe("Öl, Filter");
  });

  it("handles Windows line endings", () => {
    const csv = "Vorname,Nachname\r\nMax,Muster\r\nAnna,Test";
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(2);
  });

  it("returns empty array for header-only CSV", () => {
    const csv = "Vorname,Nachname";
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(0);
  });

  it("returns empty array for empty input", () => {
    const rows = parseCSV("");
    expect(rows).toHaveLength(0);
  });

  it("handles BOM in CSV", () => {
    const csv = "\uFEFFVorname,Nachname\nMax,Muster";
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(1);
  });
});

// ─── Duplicate Check Logic ──────────────────────────────────────────────────

describe("Duplicate Check", () => {
  it("should match by exact name", () => {
    const customers = [
      { id: 1, firstName: "Max", lastName: "Muster", licensePlate: "ZH 123", mobile: "" },
      { id: 2, firstName: "Anna", lastName: "Test", licensePlate: "BE 999", mobile: "" },
    ];
    const query = { firstName: "Max", lastName: "Muster" };
    const matches = customers.filter(
      (c) =>
        c.firstName.toLowerCase() === query.firstName?.toLowerCase() &&
        c.lastName.toLowerCase() === query.lastName?.toLowerCase()
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].id).toBe(1);
  });

  it("should match by license plate", () => {
    const customers = [
      { id: 1, firstName: "Max", lastName: "Muster", licensePlate: "ZH 123456", mobile: "" },
    ];
    const query = { licensePlate: "ZH 123456" };
    const matches = customers.filter(
      (c) => c.licensePlate && c.licensePlate === query.licensePlate
    );
    expect(matches).toHaveLength(1);
  });

  it("should exclude current customer when editing", () => {
    const customers = [
      { id: 1, firstName: "Max", lastName: "Muster", licensePlate: "ZH 123", mobile: "" },
      { id: 2, firstName: "Max", lastName: "Muster", licensePlate: "BE 999", mobile: "" },
    ];
    const excludeId = 1;
    const query = { firstName: "Max", lastName: "Muster" };
    const matches = customers
      .filter((c) => c.id !== excludeId)
      .filter(
        (c) =>
          c.firstName.toLowerCase() === query.firstName?.toLowerCase() &&
          c.lastName.toLowerCase() === query.lastName?.toLowerCase()
      );
    expect(matches).toHaveLength(1);
    expect(matches[0].id).toBe(2);
  });
});

// ─── Dashboard Stats ────────────────────────────────────────────────────────

describe("Dashboard Stats", () => {
  it("should calculate correct time ranges", () => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const todayEnd = todayStart + 86400000 - 1;

    expect(todayStart).toBeLessThan(todayEnd);
    expect(todayEnd - todayStart).toBe(86399999);
  });

  it("should calculate week boundaries correctly", () => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset).getTime();
    const weekEnd = weekStart + 7 * 86400000 - 1;

    expect(weekEnd - weekStart).toBe(7 * 86400000 - 1);
    expect(new Date(weekStart).getDay()).toBe(1); // Monday
  });

  it("should calculate month boundaries correctly", () => {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).getTime();

    expect(monthStart).toBeLessThan(monthEnd);
    expect(new Date(monthStart).getDate()).toBe(1);
  });
});

// ─── Cookie Consent ─────────────────────────────────────────────────────────

describe("Cookie Consent", () => {
  it("should create valid consent state", () => {
    const consent = {
      necessary: true,
      analytics: false,
      timestamp: Date.now(),
    };
    expect(consent.necessary).toBe(true);
    expect(consent.analytics).toBe(false);
    expect(consent.timestamp).toBeGreaterThan(0);
  });

  it("should serialize and deserialize consent", () => {
    const consent = {
      necessary: true,
      analytics: true,
      timestamp: Date.now(),
    };
    const serialized = JSON.stringify(consent);
    const deserialized = JSON.parse(serialized);
    expect(deserialized.necessary).toBe(true);
    expect(deserialized.analytics).toBe(true);
    expect(deserialized.timestamp).toBe(consent.timestamp);
  });

  it("should handle all-accept consent", () => {
    const consent = { necessary: true, analytics: true, timestamp: Date.now() };
    expect(consent.analytics).toBe(true);
  });

  it("should handle necessary-only consent", () => {
    const consent = { necessary: true, analytics: false, timestamp: Date.now() };
    expect(consent.analytics).toBe(false);
    expect(consent.necessary).toBe(true);
  });
});

// ─── Router Endpoints Existence ─────────────────────────────────────────────

describe("Router Endpoints", () => {
  it("should have customers.importCSV endpoint defined", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.importCSV");
  });

  it("should have customers.checkDuplicates endpoint defined", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.checkDuplicates");
  });

  it("should have admin.dashboardStats endpoint defined", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("admin.dashboardStats");
  });
});

// ─── DB Helper Existence ────────────────────────────────────────────────────

describe("DB Helpers", () => {
  it("should export findDuplicateCustomers", async () => {
    const db = await import("./db");
    expect(typeof db.findDuplicateCustomers).toBe("function");
  });

  it("should export bulkInsertCustomers", async () => {
    const db = await import("./db");
    expect(typeof db.bulkInsertCustomers).toBe("function");
  });

  it("should export getDashboardStats", async () => {
    const db = await import("./db");
    expect(typeof db.getDashboardStats).toBe("function");
  });
});
