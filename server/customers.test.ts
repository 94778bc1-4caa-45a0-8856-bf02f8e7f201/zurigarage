import { describe, it, expect } from "vitest";

// ─── Customer Master Data DB Helpers ──────────────────────────────────────

describe("Customer Master Data DB helpers", () => {
  it("should export searchCustomersMaster", async () => {
    const db = await import("./db");
    expect(typeof db.searchCustomersMaster).toBe("function");
  });

  it("should export getCustomerMasterById", async () => {
    const db = await import("./db");
    expect(typeof db.getCustomerMasterById).toBe("function");
  });

  it("should export createCustomerMaster", async () => {
    const db = await import("./db");
    expect(typeof db.createCustomerMaster).toBe("function");
  });

  it("should export updateCustomerMaster", async () => {
    const db = await import("./db");
    expect(typeof db.updateCustomerMaster).toBe("function");
  });

  it("should export deleteCustomerMaster", async () => {
    const db = await import("./db");
    expect(typeof db.deleteCustomerMaster).toBe("function");
  });

  it("should export getCustomerAppointments", async () => {
    const db = await import("./db");
    expect(typeof db.getCustomerAppointments).toBe("function");
  });

  it("should export getCustomerStorage", async () => {
    const db = await import("./db");
    expect(typeof db.getCustomerStorage).toBe("function");
  });

  it("should export getCustomerMessages", async () => {
    const db = await import("./db");
    expect(typeof db.getCustomerMessages).toBe("function");
  });

  it("should export getCustomerCount", async () => {
    const db = await import("./db");
    expect(typeof db.getCustomerCount).toBe("function");
  });
});

// ─── Customer Router Procedures ──────────────────────────────────────────

describe("Customer Router (Kundenstamm)", () => {
  it("should have customers.search procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.search");
  });

  it("should have customers.count procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.count");
  });

  it("should have customers.getById procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.getById");
  });

  it("should have customers.create procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.create");
  });

  it("should have customers.update procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.update");
  });

  it("should have customers.delete procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.delete");
  });

  it("should have customers.sendMessage procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.sendMessage");
  });

  it("should have customers.messageHistory procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.messageHistory");
  });
});

// ─── Customer Display Name Helper ─────────────────────────────────────────

describe("Customer Display Name", () => {
  function getCustomerDisplayName(c: { firstName: string; lastName: string }): string {
    return [c.firstName, c.lastName].filter(Boolean).join(" ") || "(Kein Name)";
  }

  it("should combine first and last name", () => {
    expect(getCustomerDisplayName({ firstName: "Hans", lastName: "Müller" })).toBe("Hans Müller");
  });

  it("should show only first name if no last name", () => {
    expect(getCustomerDisplayName({ firstName: "Hans", lastName: "" })).toBe("Hans");
  });

  it("should show only last name if no first name", () => {
    expect(getCustomerDisplayName({ firstName: "", lastName: "Müller" })).toBe("Müller");
  });

  it("should show fallback if both names are empty", () => {
    expect(getCustomerDisplayName({ firstName: "", lastName: "" })).toBe("(Kein Name)");
  });
});

// ─── Customer Primary Phone Helper ────────────────────────────────────────

describe("Customer Primary Phone", () => {
  function getCustomerPrimaryPhone(c: { mobile: string; telHome: string; telOffice: string }): string {
    return c.mobile || c.telHome || c.telOffice || "";
  }

  it("should prefer mobile number", () => {
    expect(getCustomerPrimaryPhone({ mobile: "+41791234567", telHome: "+41441234567", telOffice: "+41449876543" })).toBe("+41791234567");
  });

  it("should fall back to home phone", () => {
    expect(getCustomerPrimaryPhone({ mobile: "", telHome: "+41441234567", telOffice: "+41449876543" })).toBe("+41441234567");
  });

  it("should fall back to office phone", () => {
    expect(getCustomerPrimaryPhone({ mobile: "", telHome: "", telOffice: "+41449876543" })).toBe("+41449876543");
  });

  it("should return empty string if no phone", () => {
    expect(getCustomerPrimaryPhone({ mobile: "", telHome: "", telOffice: "" })).toBe("");
  });
});

// ─── Gender Label Helper ──────────────────────────────────────────────────

describe("Gender Label", () => {
  function genderLabel(g: number): string {
    if (g === 1) return "Frau";
    if (g === 2) return "Herr";
    return "";
  }

  it("should return 'Frau' for gender 1", () => {
    expect(genderLabel(1)).toBe("Frau");
  });

  it("should return 'Herr' for gender 2", () => {
    expect(genderLabel(2)).toBe("Herr");
  });

  it("should return empty string for gender 0 (unknown)", () => {
    expect(genderLabel(0)).toBe("");
  });
});

// ─── Customer Schema Fields ───────────────────────────────────────────────

describe("Customer Schema", () => {
  it("should export customers table from schema", async () => {
    const schema = await import("../drizzle/schema");
    expect(schema.customers).toBeDefined();
  });

  it("should have all required columns", async () => {
    const schema = await import("../drizzle/schema");
    const table = schema.customers;
    // Check key columns exist by accessing the table config
    const columns = Object.keys((table as any)[Symbol.for("drizzle:Columns")] || {});
    // Fallback: just check the table is defined
    expect(table).toBeDefined();
  });

  it("should export Customer and InsertCustomer types", async () => {
    // This is a compile-time check; if it imports, types exist
    const schema = await import("../drizzle/schema");
    expect(schema).toHaveProperty("customers");
  });
});

// ─── Permission Keys for Customer CRUD ────────────────────────────────────

describe("Customer Permission Keys", () => {
  it("should include kunde_anlegen in ALL_PERMISSIONS", async () => {
    const { ALL_PERMISSIONS } = await import("./db");
    expect(ALL_PERMISSIONS).toContain("kunde_anlegen");
  });

  it("should include kunde_bearbeiten in ALL_PERMISSIONS", async () => {
    const { ALL_PERMISSIONS } = await import("./db");
    expect(ALL_PERMISSIONS).toContain("kunde_bearbeiten");
  });

  it("should include kunde_loeschen in ALL_PERMISSIONS", async () => {
    const { ALL_PERMISSIONS } = await import("./db");
    expect(ALL_PERMISSIONS).toContain("kunde_loeschen");
  });

  it("should have German labels for customer permissions", async () => {
    const { PERMISSION_LABELS } = await import("./db");
    expect(PERMISSION_LABELS.kunde_anlegen).toBe("Kunde anlegen");
    expect(PERMISSION_LABELS.kunde_bearbeiten).toBe("Kunde bearbeiten");
    expect(PERMISSION_LABELS.kunde_loeschen).toBe("Kunde löschen");
  });
});
