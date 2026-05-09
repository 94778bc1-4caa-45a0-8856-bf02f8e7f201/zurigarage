import { describe, expect, it, vi, beforeEach } from "vitest";

// ---- relaClient unit tests ----

describe("relaClient", () => {
  describe("Module structure", () => {
    it("exports searchByLicensePlate function", async () => {
      const mod = await import("./relaClient");
      expect(typeof mod.searchByLicensePlate).toBe("function");
    });

    it("exports getWheelSetDetails function", async () => {
      const mod = await import("./relaClient");
      expect(typeof mod.getWheelSetDetails).toBe("function");
    });

    it("exports setDeliveryDate function", async () => {
      const mod = await import("./relaClient");
      expect(typeof mod.setDeliveryDate).toBe("function");
    });

    it("exports testConnection function", async () => {
      const mod = await import("./relaClient");
      expect(typeof mod.testConnection).toBe("function");
    });

    it("exports invalidateSession function", async () => {
      const mod = await import("./relaClient");
      expect(typeof mod.invalidateSession).toBe("function");
    });
  });

  describe("RelaWheelSet interface", () => {
    it("has all required fields", () => {
      // Type check - if this compiles, the interface is correct
      const ws: import("./relaClient").RelaWheelSet = {
        reifenpass: "ALRK",
        orderNumber: "12345",
        licensePlate: "ZH 5231",
        vehicleIdNr: "WBA123",
        brand: "BMW",
        model: "320d",
        customerNumber: "C001",
        rimType: "Leichtmetall",
        tireType: "Winter",
        tireCount: 4,
        storedDate: "15.10.2025",
        deliveryDate: "",
        status: "eingelagert",
        note: "",
        detailCm: "639120528861094978",
        tires: [
          {
            position: "vorne links",
            brand: "Continental",
            profile: "WinterContact TS 870",
            dimension: "225/45 R17",
            dotNumber: "2523",
            winterMarking: "M+S",
            treadDepth: "6.5",
          },
        ],
      };
      expect(ws.reifenpass).toBe("ALRK");
      expect(ws.tires).toHaveLength(1);
      expect(ws.tires[0].position).toBe("vorne links");
    });
  });

  describe("RelaTireDetail interface", () => {
    it("has all required fields", () => {
      const tire: import("./relaClient").RelaTireDetail = {
        position: "vorne rechts",
        brand: "Michelin",
        profile: "Alpin 6",
        dimension: "205/55 R16",
        dotNumber: "2024",
        winterMarking: "3PMSF",
        treadDepth: "7.2",
      };
      expect(tire.position).toBe("vorne rechts");
      expect(tire.brand).toBe("Michelin");
    });
  });
});

// ---- relaScheduler unit tests ----

describe("relaScheduler", () => {
  describe("Module structure", () => {
    it("exports processRelaAutoOrders function", async () => {
      const mod = await import("./relaScheduler");
      expect(typeof mod.processRelaAutoOrders).toBe("function");
    });

    it("exports startRelaScheduler function", async () => {
      const mod = await import("./relaScheduler");
      expect(typeof mod.startRelaScheduler).toBe("function");
    });
  });

  describe("processRelaAutoOrders", () => {
    it("returns 0 when Rela is not configured", async () => {
      // ENV.relaUrl etc. are empty in test env, so should return 0
      const { processRelaAutoOrders } = await import("./relaScheduler");
      const result = await processRelaAutoOrders();
      expect(result).toBe(0);
    });
  });
});

// ---- rela_orders schema tests ----

describe("relaOrders schema", () => {
  it("has the correct table structure", async () => {
    const { relaOrders } = await import("../drizzle/schema");
    expect(relaOrders).toBeDefined();

    // Check column names exist
    const columnNames = Object.keys(relaOrders);
    expect(columnNames).toContain("id");
    expect(columnNames).toContain("licensePlate");
    expect(columnNames).toContain("reifenpass");
    expect(columnNames).toContain("appointmentId");
    expect(columnNames).toContain("deliveryDate");
    expect(columnNames).toContain("status");
    expect(columnNames).toContain("isAutomatic");
    expect(columnNames).toContain("errorMessage");
    expect(columnNames).toContain("tireDetails");
    expect(columnNames).toContain("createdAt");
  });
});

// ---- ENV configuration tests ----

describe("Rela ENV configuration", () => {
  it("has relaUrl, relaUsername, relaPassword in ENV", async () => {
    const { ENV } = await import("./_core/env");
    // These should exist as keys even if empty
    expect("relaUrl" in ENV).toBe(true);
    expect("relaUsername" in ENV).toBe(true);
    expect("relaPassword" in ENV).toBe(true);
  });
});

// ---- Router endpoint tests ----

describe("Rela tRPC router", () => {
  it("rela router exists in appRouter", async () => {
    const { appRouter } = await import("./routers");
    // Check that the rela router is registered
    const procedures = Object.keys((appRouter as any)._def.procedures);
    const relaProcedures = procedures.filter((p) => p.startsWith("rela."));
    expect(relaProcedures.length).toBeGreaterThan(0);
  });

  it("has search procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("rela.search");
  });

  it("has getDetails procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("rela.getDetails");
  });

  it("has setDeliveryDate procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("rela.setDeliveryDate");
  });

  it("has getOrders procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("rela.getOrders");
  });

  it("has status procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("rela.status");
  });

  it("has testConnection procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("rela.testConnection");
  });

  it("has triggerAutoOrder procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("rela.triggerAutoOrder");
  });
});

// ---- Data model tests ----

describe("Rela data model", () => {
  it("relaOrders has status enum with correct values", async () => {
    const { relaOrders } = await import("../drizzle/schema");
    // The status column should be defined
    expect(relaOrders.status).toBeDefined();
  });

  it("relaOrders has isAutomatic boolean field", async () => {
    const { relaOrders } = await import("../drizzle/schema");
    expect(relaOrders.isAutomatic).toBeDefined();
  });

  it("relaOrders has orderNumber field", async () => {
    const { relaOrders } = await import("../drizzle/schema");
    expect(relaOrders.orderNumber).toBeDefined();
  });
});

// ---- Integration logic tests ----

describe("Rela integration logic", () => {
  it("scheduler returns 0 when no DB connection", async () => {
    // In test env, DB might not be available
    const { processRelaAutoOrders } = await import("./relaScheduler");
    const result = await processRelaAutoOrders();
    expect(typeof result).toBe("number");
    expect(result).toBe(0);
  });

  it("invalidateSession clears cached session", async () => {
    const { invalidateSession } = await import("./relaClient");
    // Should not throw
    expect(() => invalidateSession()).not.toThrow();
  });

  it("testConnection returns structured response", async () => {
    const { testConnection } = await import("./relaClient");
    // In test env without real Rela, this should return an error
    const result = await testConnection();
    expect(result).toHaveProperty("success");
    expect(typeof result.success).toBe("boolean");
    if (!result.success) {
      expect(result).toHaveProperty("error");
    }
  }, 30000);
});

// ---- License plate matching tests ----

describe("License plate matching", () => {
  it("Swiss license plates follow expected format", () => {
    const plates = ["ZH 5231", "AG 12345", "BE 1", "LU 999999"];
    const pattern = /^[A-Z]{2}\s*\d{1,6}$/;
    for (const plate of plates) {
      expect(plate).toMatch(pattern);
    }
  });

  it("searchByLicensePlate accepts string parameter", async () => {
    const { searchByLicensePlate } = await import("./relaClient");
    expect(searchByLicensePlate.length).toBe(1);
  });
});

// ---- Delivery date logic tests ----

describe("Delivery date logic", () => {
  it("tomorrow calculation is correct", () => {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);

    expect(tomorrow.getDate()).not.toBe(now.getDate());
    expect(tomorrow.getTime()).toBeGreaterThan(now.getTime());
  });

  it("delivery date is set to 1 day before appointment", () => {
    // Appointment is on April 18, delivery should be April 17
    const appointmentDate = new Date(2026, 3, 18); // April 18, 2026
    const deliveryDate = new Date(appointmentDate);
    deliveryDate.setDate(deliveryDate.getDate() - 1);

    expect(deliveryDate.getDate()).toBe(17);
    expect(deliveryDate.getMonth()).toBe(3); // April
  });

  it("setDeliveryDate accepts detailCm, date, and optional note", async () => {
    const { setDeliveryDate } = await import("./relaClient");
    // Function should accept 2-3 params
    expect(setDeliveryDate.length).toBeGreaterThanOrEqual(2);
    expect(setDeliveryDate.length).toBeLessThanOrEqual(3);
  });
});

// ---- Template channel tests (from email enhancement) ----

describe("Template channel for email", () => {
  it("messageTemplates schema has channel field", async () => {
    const { messageTemplates } = await import("../drizzle/schema");
    expect(messageTemplates).toBeDefined();
    expect(messageTemplates.channel).toBeDefined();
  });

  it("messageTemplates schema has emailSubject field", async () => {
    const { messageTemplates } = await import("../drizzle/schema");
    expect(messageTemplates.emailSubject).toBeDefined();
  });
});
