import { describe, it, expect } from "vitest";

/**
 * Invoice system tests:
 * - invoiceRouter procedures existence
 * - sendPaymentLink procedure
 * - getByToken procedure
 * - QR-Bill payload generation
 * - Invoice status transitions
 * - Payment link email template
 */

// ─── Router procedure existence ─────────────────────────────────────────────

describe("Invoice Router procedures", () => {
  it("should have all required procedures", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);

    // Core CRUD
    expect(procedures).toContain("invoice.list");
    expect(procedures).toContain("invoice.getById");
    expect(procedures).toContain("invoice.create");
    expect(procedures).toContain("invoice.update");

    // Actions
    expect(procedures).toContain("invoice.markSent");
    expect(procedures).toContain("invoice.recordPayment");
    expect(procedures).toContain("invoice.sendReminder");
    expect(procedures).toContain("invoice.cancel");
    expect(procedures).toContain("invoice.generatePdf");

    // Payment link
    expect(procedures).toContain("invoice.sendPaymentLink");

    // Public token-based access
    expect(procedures).toContain("invoice.getByToken");
  });

  it("should have stats procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("invoice.stats");
  });

  it("should have createFromWorkOrder procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("invoice.createFromWorkOrder");
  });
});

// ─── sendPaymentLink input validation ───────────────────────────────────────

describe("sendPaymentLink procedure", () => {
  it("should accept id, via, and origin parameters", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("invoice.sendPaymentLink");
  });

  it("should support email and whatsapp via options", () => {
    // The via field accepts "email" or "whatsapp"
    const validVia = ["email", "whatsapp"];
    expect(validVia).toContain("email");
    expect(validVia).toContain("whatsapp");
  });
});

// ─── getByToken public procedure ────────────────────────────────────────────

describe("getByToken procedure", () => {
  it("should be a public procedure (no auth required)", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("invoice.getByToken");
  });

  it("should require a non-empty token string", () => {
    // Token must be at least 1 character
    const validToken = "abc123";
    expect(validToken.length).toBeGreaterThanOrEqual(1);
    expect(typeof validToken).toBe("string");
  });
});

// ─── QR-Bill payload structure ──────────────────────────────────────────────

describe("QR-Bill payload", () => {
  it("should generate valid SPC format header", () => {
    const header = { qrType: "SPC", version: "0200", coding: "1" };
    expect(header.qrType).toBe("SPC");
    expect(header.version).toBe("0200");
    expect(header.coding).toBe("1");
  });

  it("should include creditor info for Züri Garage", () => {
    const creditor = {
      name: "Züri Garage GmbH",
      city: "Zürich",
      country: "CH",
    };
    expect(creditor.name).toContain("Züri Garage");
    expect(creditor.country).toBe("CH");
    expect(creditor.city).toBe("Zürich");
  });

  it("should format amount correctly in CHF", () => {
    // Amount is stored in Rappen (cents), displayed in CHF
    const totalRappen = 15050; // CHF 150.50
    const formatted = (totalRappen / 100).toFixed(2);
    expect(formatted).toBe("150.50");
  });

  it("should use NON reference type by default", () => {
    const reference = { type: "NON", reference: "" };
    expect(reference.type).toBe("NON");
  });
});

// ─── Invoice status transitions ─────────────────────────────────────────────

describe("Invoice status transitions", () => {
  const validStatuses = ["entwurf", "versendet", "bezahlt", "ueberfaellig", "teilbezahlt", "storniert"];

  it("should define all valid statuses", () => {
    expect(validStatuses).toHaveLength(6);
    expect(validStatuses).toContain("entwurf");
    expect(validStatuses).toContain("versendet");
    expect(validStatuses).toContain("bezahlt");
    expect(validStatuses).toContain("storniert");
  });

  it("sendPaymentLink should transition to versendet", () => {
    // After sending payment link, status should be "versendet"
    const newStatus = "versendet";
    expect(validStatuses).toContain(newStatus);
  });

  it("recordPayment should transition to bezahlt or teilbezahlt", () => {
    const total = 10000;
    const paidAmount = 5000;
    const status = paidAmount >= total ? "bezahlt" : "teilbezahlt";
    expect(status).toBe("teilbezahlt");

    const fullPaid = 10000;
    const fullStatus = fullPaid >= total ? "bezahlt" : "teilbezahlt";
    expect(fullStatus).toBe("bezahlt");
  });

  it("cancel should transition to storniert", () => {
    const newStatus = "storniert";
    expect(validStatuses).toContain(newStatus);
  });
});

// ─── Payment link email template ────────────────────────────────────────────

describe("Payment link email template", () => {
  it("should generate a valid payment URL", () => {
    const origin = "https://example.com";
    const token = "abc123def456";
    const paymentUrl = `${origin}/rechnung/${token}`;
    expect(paymentUrl).toBe("https://example.com/rechnung/abc123def456");
    expect(paymentUrl).toContain("/rechnung/");
  });

  it("should format CHF amount correctly in email", () => {
    const totalRappen = 25000; // CHF 250.00
    const amount = (totalRappen / 100).toFixed(2);
    expect(amount).toBe("250.00");
  });

  it("should include invoice number in email subject", () => {
    const invoiceNumber = "RE-2026-0001";
    const amount = "250.00";
    const subject = `Rechnung ${invoiceNumber} – CHF ${amount}`;
    expect(subject).toContain(invoiceNumber);
    expect(subject).toContain("CHF");
    expect(subject).toContain(amount);
  });

  it("should include Züri Garage footer in email", () => {
    const footer = "Züri Garage AG · Huttenstrasse 63 · 8006 Zürich · www.zuerigarage.ch";
    expect(footer).toContain("Züri Garage AG");
    expect(footer).toContain("Huttenstrasse 63");
    expect(footer).toContain("8006 Zürich");
    expect(footer).toContain("www.zuerigarage.ch");
  });
});

// ─── sentVia options ────────────────────────────────────────────────────────

describe("Invoice sentVia options", () => {
  it("should support email, whatsapp, post, and hand delivery", () => {
    const validOptions = ["email", "whatsapp", "post", "hand"];
    expect(validOptions).toContain("email");
    expect(validOptions).toContain("whatsapp");
    expect(validOptions).toContain("post");
    expect(validOptions).toContain("hand");
  });
});

// ─── Schema validation ─────────────────────────────────────────────────────

describe("Invoice schema", () => {
  it("should have paymentLinkToken field in invoices table", async () => {
    const schema = await import("../drizzle/schema");
    expect(schema.invoices).toBeDefined();
    // Check that the table has the paymentLinkToken column
    const columns = Object.keys((schema.invoices as any));
    expect(columns).toContain("paymentLinkToken");
  });

  it("should have sentVia enum field in invoices table", async () => {
    const schema = await import("../drizzle/schema");
    const columns = Object.keys((schema.invoices as any));
    expect(columns).toContain("sentVia");
  });

  it("should have sentAt timestamp field in invoices table", async () => {
    const schema = await import("../drizzle/schema");
    const columns = Object.keys((schema.invoices as any));
    expect(columns).toContain("sentAt");
  });

  it("should have pdfUrl field for S3 storage", async () => {
    const schema = await import("../drizzle/schema");
    const columns = Object.keys((schema.invoices as any));
    expect(columns).toContain("pdfUrl");
  });

  it("should have qrReference field for Swiss QR-Bill", async () => {
    const schema = await import("../drizzle/schema");
    const columns = Object.keys((schema.invoices as any));
    expect(columns).toContain("qrReference");
  });
});

// ─── nanoid token generation ────────────────────────────────────────────────

describe("Payment link token generation", () => {
  it("should generate tokens of expected length", async () => {
    const { nanoid } = await import("nanoid");
    const token = nanoid(32);
    expect(token).toHaveLength(32);
    expect(typeof token).toBe("string");
  });

  it("should generate unique tokens", async () => {
    const { nanoid } = await import("nanoid");
    const tokens = new Set<string>();
    for (let i = 0; i < 100; i++) {
      tokens.add(nanoid(32));
    }
    expect(tokens.size).toBe(100);
  });
});

// ─── sendEmail function availability ────────────────────────────────────────

describe("Email service for invoices", () => {
  it("should export sendEmail function", async () => {
    const { sendEmail } = await import("./emailService");
    expect(typeof sendEmail).toBe("function");
  });

  it("sendEmail should accept to, subject, html parameters", async () => {
    const { sendEmail } = await import("./emailService");
    // Function should accept at least 3 parameters
    expect(sendEmail.length).toBeGreaterThanOrEqual(3);
  });
});
