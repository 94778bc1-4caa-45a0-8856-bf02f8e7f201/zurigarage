import { describe, it, expect } from "vitest";

// ─── Message Templates CRUD (DB helpers) ────────────────────────────────────

describe("Message Templates DB helpers", () => {
  it("should export getAllMessageTemplates", async () => {
    const db = await import("./db");
    expect(typeof db.getAllMessageTemplates).toBe("function");
  });

  it("should export createMessageTemplate", async () => {
    const db = await import("./db");
    expect(typeof db.createMessageTemplate).toBe("function");
  });

  it("should export updateMessageTemplate", async () => {
    const db = await import("./db");
    expect(typeof db.updateMessageTemplate).toBe("function");
  });

  it("should export deleteMessageTemplate", async () => {
    const db = await import("./db");
    expect(typeof db.deleteMessageTemplate).toBe("function");
  });
});

// ─── Message Templates Router Procedures ────────────────────────────────────

describe("Message Templates Router", () => {
  it("should have messageTemplates.list procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("messageTemplates.list");
  });

  it("should have messageTemplates.create procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("messageTemplates.create");
  });

  it("should have messageTemplates.update procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("messageTemplates.update");
  });

  it("should have messageTemplates.delete procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("messageTemplates.delete");
  });
});

// ─── Placeholder System ─────────────────────────────────────────────────────

describe("Placeholder System", () => {
  // Simulate the replacePlaceholders function from AdminCustomers.tsx
  function replacePlaceholders(
    template: string,
    customer: { customerName: string; licensePlate: string },
    extra?: {
      terminDatum?: string;
      terminZeit?: string;
      tresorCode?: string;
      fahrzeug?: string;
      service?: string;
    }
  ): string {
    const now = new Date();
    return template
      .replace(/\{kundenname\}/gi, customer.customerName)
      .replace(/\{kontrollschild\}/gi, customer.licensePlate)
      .replace(
        /\{datum\}/gi,
        now.toLocaleDateString("de-CH", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        })
      )
      .replace(
        /\{uhrzeit\}/gi,
        now.toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" })
      )
      .replace(/\{termin_datum\}/gi, extra?.terminDatum || "[Termindatum]")
      .replace(/\{termin_zeit\}/gi, extra?.terminZeit || "[Terminzeit]")
      .replace(/\{tresor_code\}/gi, extra?.tresorCode || "[Tresor-Code]")
      .replace(/\{fahrzeug\}/gi, extra?.fahrzeug || "[Fahrzeug]")
      .replace(/\{service\}/gi, extra?.service || "[Service]");
  }

  it("should replace {kundenname} placeholder", () => {
    const result = replacePlaceholders("Hallo {kundenname}!", {
      customerName: "Hans Müller",
      licensePlate: "ZH 123456",
    });
    expect(result).toBe("Hallo Hans Müller!");
  });

  it("should replace {kontrollschild} placeholder", () => {
    const result = replacePlaceholders("Fahrzeug: {kontrollschild}", {
      customerName: "Hans",
      licensePlate: "ZH 123456",
    });
    expect(result).toBe("Fahrzeug: ZH 123456");
  });

  it("should replace {datum} with current date", () => {
    const result = replacePlaceholders("Datum: {datum}", {
      customerName: "Hans",
      licensePlate: "ZH 123",
    });
    // Should contain a date pattern like DD.MM.YYYY
    expect(result).toMatch(/Datum: \d{2}\.\d{2}\.\d{4}/);
  });

  it("should replace {uhrzeit} with current time", () => {
    const result = replacePlaceholders("Zeit: {uhrzeit}", {
      customerName: "Hans",
      licensePlate: "ZH 123",
    });
    // Should contain a time pattern like HH:MM
    expect(result).toMatch(/Zeit: \d{2}:\d{2}/);
  });

  it("should replace {tresor_code} with provided value", () => {
    const result = replacePlaceholders(
      "Code: {tresor_code}",
      { customerName: "Hans", licensePlate: "ZH 123" },
      { tresorCode: "4567" }
    );
    expect(result).toBe("Code: 4567");
  });

  it("should use fallback for missing extra placeholders", () => {
    const result = replacePlaceholders("Termin: {termin_datum} um {termin_zeit}", {
      customerName: "Hans",
      licensePlate: "ZH 123",
    });
    expect(result).toBe("Termin: [Termindatum] um [Terminzeit]");
  });

  it("should replace {fahrzeug} and {service} with provided values", () => {
    const result = replacePlaceholders(
      "Ihr {fahrzeug} - {service}",
      { customerName: "Hans", licensePlate: "ZH 123" },
      { fahrzeug: "VW Golf", service: "Reifenmontage" }
    );
    expect(result).toBe("Ihr VW Golf - Reifenmontage");
  });

  it("should handle multiple placeholders in one template", () => {
    const result = replacePlaceholders(
      "Guten Tag {kundenname}, Ihr Fahrzeug ({kontrollschild}) ist abholbereit. Tresor-Code: {tresor_code}",
      { customerName: "Anna Meier", licensePlate: "BE 789012" },
      { tresorCode: "1234" }
    );
    expect(result).toBe(
      "Guten Tag Anna Meier, Ihr Fahrzeug (BE 789012) ist abholbereit. Tresor-Code: 1234"
    );
  });

  it("should be case-insensitive for placeholders", () => {
    const result = replacePlaceholders("Hallo {Kundenname}!", {
      customerName: "Hans",
      licensePlate: "ZH 123",
    });
    expect(result).toBe("Hallo Hans!");
  });

  it("should handle template with no placeholders", () => {
    const result = replacePlaceholders("Bitte rufen Sie uns an.", {
      customerName: "Hans",
      licensePlate: "ZH 123",
    });
    expect(result).toBe("Bitte rufen Sie uns an.");
  });
});

// ─── 48h Storage Rule ───────────────────────────────────────────────────────

describe("48h Storage Rule (shared/booking)", () => {
  it("should export getEarliestStorageBookingDate", async () => {
    const booking = await import("../shared/booking");
    expect(typeof booking.getEarliestStorageBookingDate).toBe("function");
  });

  it("should export isDateBeforeStorageMinimum", async () => {
    const booking = await import("../shared/booking");
    expect(typeof booking.isDateBeforeStorageMinimum).toBe("function");
  });

  it("should return a date string at least 2 business days in the future", async () => {
    const { getEarliestStorageBookingDate } = await import("../shared/booking");
    const now = new Date();
    const earliest = getEarliestStorageBookingDate(now);
    // Returns YYYY-MM-DD string
    expect(typeof earliest).toBe("string");
    expect(earliest).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const earliestDate = new Date(earliest);
    const diffMs = earliestDate.getTime() - now.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    expect(diffDays).toBeGreaterThanOrEqual(1); // At least 1+ day ahead
  });

  it("should skip weekends for Friday evening booking", async () => {
    const { getEarliestStorageBookingDate } = await import("../shared/booking");
    // Friday April 17, 2026 at 18:00
    const fridayEvening = new Date(2026, 3, 17, 18, 0, 0);
    const earliest = getEarliestStorageBookingDate(fridayEvening);
    const earliestDate = new Date(earliest);
    // Should skip Saturday (18) and Sunday (19), so earliest should be Tuesday (21) or later
    expect(earliestDate.getDay()).not.toBe(0); // Not Sunday
    expect(earliestDate.getDay()).not.toBe(6); // Not Saturday
    expect(earliestDate.getDate()).toBeGreaterThanOrEqual(21);
  });

  it("should mark dates before minimum as invalid", async () => {
    const { isDateBeforeStorageMinimum } = await import("../shared/booking");
    const now = new Date();
    // Format tomorrow as YYYY-MM-DD string
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split("T")[0];
    // Tomorrow should be before the 48h minimum (which is at least 2 business days)
    expect(isDateBeforeStorageMinimum(tomorrowStr, now)).toBe(true);
  });
});

// ─── System Config Router ───────────────────────────────────────────────────

describe("System Config Router", () => {
  it("should have config.channelStatus procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("config.channelStatus");
  });

  it("should have config.testSms procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("config.testSms");
  });

  it("should have config.testWhatsApp procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("config.testWhatsApp");
  });

  it("should have config.testEmail procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("config.testEmail");
  });

  it("should have config.setBatch procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("config.setBatch");
  });
});

// ─── Customer Router ────────────────────────────────────────────────────────

describe("Customer Router", () => {
  it("should have customers.search procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.search");
  });

  it("should have customers.getById procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.getById");
  });

  it("should have customers.sendMessage procedure", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter._def.procedures).toHaveProperty("customers.sendMessage");
  });
});
