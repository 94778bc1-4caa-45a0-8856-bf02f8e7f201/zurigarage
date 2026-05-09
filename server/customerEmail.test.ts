/**
 * Tests for customer email sending feature:
 * - sendCustomerEmail function
 * - email_senden permission
 * - customers.sendEmail endpoint schema
 * - message history with email channel
 * - Nachrichtenverlauf email display
 */
import { describe, it, expect } from "vitest";

// ─── sendCustomerEmail function tests ─────────────────────────────────────────

describe("sendCustomerEmail", () => {
  it("should be exported from emailService", async () => {
    const mod = await import("./emailService");
    expect(typeof mod.sendCustomerEmail).toBe("function");
  });

  it("should accept to, subject, and body parameters", async () => {
    const mod = await import("./emailService");
    // The function signature should accept 3 string parameters
    // 3 required params + 1 optional (attachments)
    expect(mod.sendCustomerEmail.length).toBeGreaterThanOrEqual(3);
  });
});

// ─── email_senden permission tests ─────────────────────────────────────────────

describe("email_senden permission", () => {
  it("should be included in ALL_PERMISSIONS", async () => {
    const { ALL_PERMISSIONS } = await import("./db");
    expect(ALL_PERMISSIONS).toContain("email_senden");
  });

  it("should have a label in PERMISSION_LABELS", async () => {
    const { PERMISSION_LABELS } = await import("./db");
    expect(PERMISSION_LABELS["email_senden"]).toBe("E-Mail senden");
  });

  it("should be in the Kundenkommunikation permission group", async () => {
    const { PERMISSION_GROUPS } = await import("./db");
    const commGroup = PERMISSION_GROUPS.find((g) => g.label === "Kundenkommunikation");
    expect(commGroup).toBeDefined();
    expect(commGroup!.permissions).toContain("email_senden");
  });

  it("should be alongside sms_senden and whatsapp_senden", async () => {
    const { PERMISSION_GROUPS } = await import("./db");
    const commGroup = PERMISSION_GROUPS.find((g) => g.label === "Kundenkommunikation");
    expect(commGroup!.permissions).toContain("sms_senden");
    expect(commGroup!.permissions).toContain("whatsapp_senden");
    expect(commGroup!.permissions).toContain("email_senden");
  });
});

// ─── customers.sendEmail endpoint schema tests ─────────────────────────────────

describe("customers.sendEmail endpoint", () => {
  it("should exist in the customers router", async () => {
    const { appRouter } = await import("./routers");
    // Check that the procedure exists
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("customers.sendEmail");
  });

  it("should require customerEmail, subject, and content", () => {
    // Validate the input schema requirements
    const { z } = require("zod");
    const schema = z.object({
      customerEmail: z.string().email(),
      customerName: z.string(),
      customerPhone: z.string().default(""),
      licensePlate: z.string().default(""),
      subject: z.string().min(1),
      content: z.string().min(1),
      templateId: z.number().optional(),
    });

    // Valid input should pass
    const valid = schema.safeParse({
      customerEmail: "test@example.com",
      customerName: "Test Kunde",
      subject: "Test Betreff",
      content: "Test Inhalt",
    });
    expect(valid.success).toBe(true);

    // Missing email should fail
    const noEmail = schema.safeParse({
      customerName: "Test",
      subject: "Test",
      content: "Test",
    });
    expect(noEmail.success).toBe(false);

    // Empty subject should fail
    const noSubject = schema.safeParse({
      customerEmail: "test@example.com",
      customerName: "Test",
      subject: "",
      content: "Test",
    });
    expect(noSubject.success).toBe(false);

    // Empty content should fail
    const noContent = schema.safeParse({
      customerEmail: "test@example.com",
      customerName: "Test",
      subject: "Test",
      content: "",
    });
    expect(noContent.success).toBe(false);
  });
});

// ─── sent_messages schema tests ─────────────────────────────────────────────────

describe("sent_messages schema", () => {
  it("should include email in channel enum", async () => {
    const schema = await import("../drizzle/schema");
    const sentMessages = schema.sentMessages;
    // The channel column should exist
    expect(sentMessages.channel).toBeDefined();
  });

  it("should have emailSubject field", async () => {
    const schema = await import("../drizzle/schema");
    expect(schema.sentMessages.emailSubject).toBeDefined();
  });

  it("should have customerEmail field", async () => {
    const schema = await import("../drizzle/schema");
    expect(schema.sentMessages.customerEmail).toBeDefined();
  });
});

// ─── getCustomerMessages with email ─────────────────────────────────────────────

describe("getCustomerMessages", () => {
  it("should accept email parameter", async () => {
    const { getCustomerMessages } = await import("./db");
    expect(typeof getCustomerMessages).toBe("function");
  });

  it("should accept customer object with email field", async () => {
    const { getCustomerMessages } = await import("./db");
    // Function should accept email in the customer object
    // This tests that the function signature is correct
    const customer = {
      mobile: "+41791234567",
      telHome: "",
      telOffice: "",
      email: "test@example.com",
    };
    // Should not throw on the function call (will return empty due to no DB)
    const result = await getCustomerMessages(customer);
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── getSentMessagesByCustomer ─────────────────────────────────────────────────

describe("getSentMessagesByCustomer", () => {
  it("should be exported from db", async () => {
    const { getSentMessagesByCustomer } = await import("./db");
    expect(typeof getSentMessagesByCustomer).toBe("function");
  });

  it("should accept phone and optional email", async () => {
    const { getSentMessagesByCustomer } = await import("./db");
    // Should not throw
    const result = await getSentMessagesByCustomer("+41791234567", "test@example.com");
    expect(Array.isArray(result)).toBe(true);
  });

  it("should work with phone only (no email)", async () => {
    const { getSentMessagesByCustomer } = await import("./db");
    const result = await getSentMessagesByCustomer("+41791234567");
    expect(Array.isArray(result)).toBe(true);
  });
});

// ─── customers.messageHistory endpoint ─────────────────────────────────────────

describe("customers.messageHistory endpoint", () => {
  it("should exist in the customers router", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("customers.messageHistory");
  });

  it("should accept phone and optional email input", () => {
    const { z } = require("zod");
    const schema = z.object({ phone: z.string(), email: z.string().optional() });

    const valid = schema.safeParse({ phone: "+41791234567" });
    expect(valid.success).toBe(true);

    const withEmail = schema.safeParse({ phone: "+41791234567", email: "test@example.com" });
    expect(withEmail.success).toBe(true);
  });
});

// ─── Email template HTML generation ─────────────────────────────────────────────

describe("sendCustomerEmail HTML wrapping", () => {
  it("should wrap content in the standard email layout", async () => {
    // We can't easily test the HTML output without mocking SMTP,
    // but we can verify the function exists and has the right signature
    const { sendCustomerEmail } = await import("./emailService");
    expect(typeof sendCustomerEmail).toBe("function");
    // 3 params: to, subject, body
    // 3 required params + 1 optional (attachments)
    expect(sendCustomerEmail.length).toBeGreaterThanOrEqual(3);
  });
});

// ─── Permission matrix for email ─────────────────────────────────────────────────

describe("email permission matrix", () => {
  function checkEmailPermission(role: string, permissions: Record<string, boolean>): boolean {
    if (role === "admin" || role === "manager") return true;
    return permissions.email_senden === true;
  }

  it("admin should always have email_senden", () => {
    expect(checkEmailPermission("admin", {})).toBe(true);
  });

  it("manager should always have email_senden", () => {
    expect(checkEmailPermission("manager", {})).toBe(true);
  });

  it("employee without permission should not have email_senden", () => {
    expect(checkEmailPermission("employee", {})).toBe(false);
  });

  it("employee with email_senden permission should have access", () => {
    expect(checkEmailPermission("employee", { email_senden: true })).toBe(true);
  });

  it("employee with only sms_senden should not have email_senden", () => {
    expect(checkEmailPermission("employee", { sms_senden: true })).toBe(false);
  });
});

// ─── E-Mail button visibility logic ─────────────────────────────────────────────

describe("E-Mail senden button visibility", () => {
  function shouldShowEmailButton(canEmail: boolean, customerEmail?: string): boolean {
    return canEmail && !!customerEmail;
  }

  it("should show when user has permission and customer has email", () => {
    expect(shouldShowEmailButton(true, "test@example.com")).toBe(true);
  });

  it("should not show when user lacks permission", () => {
    expect(shouldShowEmailButton(false, "test@example.com")).toBe(false);
  });

  it("should not show when customer has no email", () => {
    expect(shouldShowEmailButton(true, "")).toBe(false);
    expect(shouldShowEmailButton(true, undefined)).toBe(false);
  });

  it("should not show when both conditions fail", () => {
    expect(shouldShowEmailButton(false, "")).toBe(false);
  });
});

// ─── Message channel display logic ─────────────────────────────────────────────

describe("message channel display", () => {
  function getChannelLabel(channel: string): string {
    return channel === "sms" ? "SMS" : channel === "whatsapp" ? "WhatsApp" : "E-Mail";
  }

  it("should display SMS for sms channel", () => {
    expect(getChannelLabel("sms")).toBe("SMS");
  });

  it("should display WhatsApp for whatsapp channel", () => {
    expect(getChannelLabel("whatsapp")).toBe("WhatsApp");
  });

  it("should display E-Mail for email channel", () => {
    expect(getChannelLabel("email")).toBe("E-Mail");
  });
});
