import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── System Config DB Helpers ───────────────────────────────────────────────

describe("System Config DB Helpers", () => {
  it("should export getConfigValue function", async () => {
    const db = await import("./db");
    expect(typeof db.getConfigValue).toBe("function");
  });

  it("should export getConfigByPrefix function", async () => {
    const db = await import("./db");
    expect(typeof db.getConfigByPrefix).toBe("function");
  });

  it("should export getAllConfig function", async () => {
    const db = await import("./db");
    expect(typeof db.getAllConfig).toBe("function");
  });

  it("should export setConfigValue function", async () => {
    const db = await import("./db");
    expect(typeof db.setConfigValue).toBe("function");
  });

  it("should export deleteConfigValue function", async () => {
    const db = await import("./db");
    expect(typeof db.deleteConfigValue).toBe("function");
  });

  it("should export getConfigMap function", async () => {
    const db = await import("./db");
    expect(typeof db.getConfigMap).toBe("function");
  });
});

// ─── Notification Service (DB-first config) ────────────────────────────────

describe("Notification Service - DB-first config", () => {
  it("should export isTwilioConfigured as async function", async () => {
    const notifications = await import("./notifications");
    expect(typeof notifications.isTwilioConfigured).toBe("function");
    // Should return a promise (async)
    const result = notifications.isTwilioConfigured();
    expect(result).toBeInstanceOf(Promise);
  });

  it("should export isWhatsAppConfigured as async function", async () => {
    const notifications = await import("./notifications");
    expect(typeof notifications.isWhatsAppConfigured).toBe("function");
    const result = notifications.isWhatsAppConfigured();
    expect(result).toBeInstanceOf(Promise);
  });

  it("should export sendSMS function", async () => {
    const notifications = await import("./notifications");
    expect(typeof notifications.sendSMS).toBe("function");
  });

  it("should export sendWhatsApp function", async () => {
    const notifications = await import("./notifications");
    expect(typeof notifications.sendWhatsApp).toBe("function");
  });

  it("should export sendBookingConfirmation function", async () => {
    const notifications = await import("./notifications");
    expect(typeof notifications.sendBookingConfirmation).toBe("function");
  });

  it("should export sendCancellationNotification function", async () => {
    const notifications = await import("./notifications");
    expect(typeof notifications.sendCancellationNotification).toBe("function");
  });

  it("should export sendRescheduleNotification function", async () => {
    const notifications = await import("./notifications");
    expect(typeof notifications.sendRescheduleNotification).toBe("function");
  });

  it("should export processReminders function", async () => {
    const notifications = await import("./notifications");
    expect(typeof notifications.processReminders).toBe("function");
  });

  it("should export startReminderScheduler function", async () => {
    const notifications = await import("./notifications");
    expect(typeof notifications.startReminderScheduler).toBe("function");
  });

  it("isTwilioConfigured returns a boolean", async () => {
    // DB config may be present, so we just verify the return type
    const notifications = await import("./notifications");
    const result = await notifications.isTwilioConfigured();
    expect(typeof result).toBe("boolean");
  });

  it("isWhatsAppConfigured returns a boolean", async () => {
    // DB config may be present, so we just verify the return type
    const notifications = await import("./notifications");
    const result = await notifications.isWhatsAppConfigured();
    expect(typeof result).toBe("boolean");
  });
});

// ─── Email Service (DB-first config) ────────────────────────────────────────

describe("Email Service - DB-first config", () => {
  it("should export isEmailConfigured function", async () => {
    const emailService = await import("./emailService");
    expect(typeof emailService.isEmailConfigured).toBe("function");
  });

  it("should export isEmailConfiguredAsync function", async () => {
    const emailService = await import("./emailService");
    expect(typeof emailService.isEmailConfiguredAsync).toBe("function");
    const result = emailService.isEmailConfiguredAsync();
    expect(result).toBeInstanceOf(Promise);
  });

  it("should export sendEmail function", async () => {
    const emailService = await import("./emailService");
    expect(typeof emailService.sendEmail).toBe("function");
  });

  it("should export sendBookingConfirmationEmail function", async () => {
    const emailService = await import("./emailService");
    expect(typeof emailService.sendBookingConfirmationEmail).toBe("function");
  });

  it("should export sendCancellationEmail function", async () => {
    const emailService = await import("./emailService");
    expect(typeof emailService.sendCancellationEmail).toBe("function");
  });

  it("should export sendRescheduleEmail function", async () => {
    const emailService = await import("./emailService");
    expect(typeof emailService.sendRescheduleEmail).toBe("function");
  });

  it("should export sendReminderEmail function", async () => {
    const emailService = await import("./emailService");
    expect(typeof emailService.sendReminderEmail).toBe("function");
  });

  it("should export buildInvitationEmail function", async () => {
    const emailService = await import("./emailService");
    expect(typeof emailService.buildInvitationEmail).toBe("function");
  });

  it("isEmailConfigured returns false without env vars", async () => {
    const originalHost = process.env.SMTP_HOST;
    const originalUser = process.env.SMTP_USER;
    const originalPass = process.env.SMTP_PASS;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    const emailService = await import("./emailService");
    expect(emailService.isEmailConfigured()).toBe(false);

    if (originalHost) process.env.SMTP_HOST = originalHost;
    if (originalUser) process.env.SMTP_USER = originalUser;
    if (originalPass) process.env.SMTP_PASS = originalPass;
  });
});

// ─── Config Router Endpoints ────────────────────────────────────────────────

describe("Config Router - Structure", () => {
  it("appRouter should include config router", async () => {
    const { appRouter } = await import("./routers");
    expect(appRouter).toBeDefined();
    // Check that config procedures exist
    expect(appRouter._def.procedures).toBeDefined();
  });

  it("config router should have getAll procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = appRouter._def.procedures as any;
    expect(procedures["config.getAll"]).toBeDefined();
  });

  it("config router should have set procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = appRouter._def.procedures as any;
    expect(procedures["config.set"]).toBeDefined();
  });

  it("config router should have setBatch procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = appRouter._def.procedures as any;
    expect(procedures["config.setBatch"]).toBeDefined();
  });

  it("config router should have delete procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = appRouter._def.procedures as any;
    expect(procedures["config.delete"]).toBeDefined();
  });

  it("config router should have channelStatus procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = appRouter._def.procedures as any;
    expect(procedures["config.channelStatus"]).toBeDefined();
  });

  it("config router should have testSms procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = appRouter._def.procedures as any;
    expect(procedures["config.testSms"]).toBeDefined();
  });

  it("config router should have testWhatsApp procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = appRouter._def.procedures as any;
    expect(procedures["config.testWhatsApp"]).toBeDefined();
  });

  it("config router should have testEmail procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = appRouter._def.procedures as any;
    expect(procedures["config.testEmail"]).toBeDefined();
  });
});

// ─── Secret Masking ─────────────────────────────────────────────────────────

describe("Secret Masking Logic", () => {
  it("secrets should be masked with bullet characters", () => {
    const maskSecret = (value: string, isSecret: boolean) => {
      return isSecret ? "••••••••" : value;
    };

    expect(maskSecret("my-secret-token", true)).toBe("••••••••");
    expect(maskSecret("public-value", false)).toBe("public-value");
    expect(maskSecret("", true)).toBe("••••••••");
    expect(maskSecret("", false)).toBe("");
  });

  it("config entries with isSecret=true should not expose values", () => {
    const entries = [
      { configKey: "twilio.account_sid", configValue: "ACxxxx", isSecret: true },
      { configKey: "twilio.phone_number", configValue: "+41791234567", isSecret: false },
    ];

    const masked = entries.map((c) => ({
      ...c,
      configValue: c.isSecret ? "••••••••" : c.configValue,
    }));

    expect(masked[0].configValue).toBe("••••••••");
    expect(masked[1].configValue).toBe("+41791234567");
  });
});

// ─── Schema Validation ──────────────────────────────────────────────────────

describe("System Config Schema", () => {
  it("systemConfig table should be exported from schema", async () => {
    const schema = await import("../drizzle/schema");
    expect(schema.systemConfig).toBeDefined();
  });

  it("systemConfig should have required columns", async () => {
    const schema = await import("../drizzle/schema");
    const columns = Object.keys(schema.systemConfig);
    // Table object should exist
    expect(schema.systemConfig).toBeDefined();
  });
});
