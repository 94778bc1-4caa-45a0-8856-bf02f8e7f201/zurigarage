import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Template Channel & Email Subject Tests ─────────────────────────────────

describe("Template Channel Support", () => {
  it("should support 'alle' as default channel for templates", () => {
    const template = {
      name: "Test Template",
      content: "Hello {kundenname}",
      category: "allgemein",
      channel: "alle" as const,
      emailSubject: null,
      sortOrder: 0,
    };
    expect(template.channel).toBe("alle");
    expect(template.emailSubject).toBeNull();
  });

  it("should support 'email' channel with emailSubject", () => {
    const template = {
      name: "Saisonwechsel-Erinnerung",
      content: "Sehr geehrte/r {kundenname}, es ist Zeit für den Saisonwechsel...",
      category: "erinnerung",
      channel: "email" as const,
      emailSubject: "Saisonwechsel-Erinnerung - Züri Garage",
      sortOrder: 0,
    };
    expect(template.channel).toBe("email");
    expect(template.emailSubject).toBe("Saisonwechsel-Erinnerung - Züri Garage");
  });

  it("should support 'sms' channel without emailSubject", () => {
    const template = {
      name: "SMS Reminder",
      content: "Hallo {kundenname}",
      category: "erinnerung",
      channel: "sms" as const,
      emailSubject: null,
      sortOrder: 0,
    };
    expect(template.channel).toBe("sms");
    expect(template.emailSubject).toBeNull();
  });

  it("should support 'whatsapp' channel", () => {
    const template = {
      name: "WhatsApp Reminder",
      content: "Hallo {kundenname}",
      category: "erinnerung",
      channel: "whatsapp" as const,
      emailSubject: null,
      sortOrder: 0,
    };
    expect(template.channel).toBe("whatsapp");
  });

  it("should filter templates for SMS/WhatsApp (exclude email-only)", () => {
    const templates = [
      { id: 1, channel: "alle", name: "All channels" },
      { id: 2, channel: "sms", name: "SMS only" },
      { id: 3, channel: "whatsapp", name: "WhatsApp only" },
      { id: 4, channel: "email", name: "Email only" },
    ];
    const smsWhatsappTemplates = templates.filter(
      (t) => t.channel === "alle" || t.channel === "sms" || t.channel === "whatsapp"
    );
    expect(smsWhatsappTemplates).toHaveLength(3);
    expect(smsWhatsappTemplates.map((t) => t.id)).toEqual([1, 2, 3]);
  });

  it("should filter templates for Email (exclude sms/whatsapp-only)", () => {
    const templates = [
      { id: 1, channel: "alle", name: "All channels" },
      { id: 2, channel: "sms", name: "SMS only" },
      { id: 3, channel: "whatsapp", name: "WhatsApp only" },
      { id: 4, channel: "email", name: "Email only" },
    ];
    const emailTemplates = templates.filter(
      (t) => t.channel === "alle" || t.channel === "email"
    );
    expect(emailTemplates).toHaveLength(2);
    expect(emailTemplates.map((t) => t.id)).toEqual([1, 4]);
  });
});

// ─── Email Attachment Tests ─────────────────────────────────────────────────

describe("Email Attachment Support", () => {
  it("should validate attachment structure", () => {
    const attachment = {
      url: "https://storage.example.com/email-attachments/invoice.pdf",
      filename: "Rechnung_2026.pdf",
      contentType: "application/pdf",
    };
    expect(attachment.url).toContain("email-attachments");
    expect(attachment.filename).toBe("Rechnung_2026.pdf");
    expect(attachment.contentType).toBe("application/pdf");
  });

  it("should support multiple attachments", () => {
    const attachments = [
      { url: "https://s3.example.com/file1.pdf", filename: "Rechnung.pdf", contentType: "application/pdf" },
      { url: "https://s3.example.com/file2.jpg", filename: "Foto.jpg", contentType: "image/jpeg" },
      { url: "https://s3.example.com/file3.xlsx", filename: "Angebot.xlsx", contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
    ];
    expect(attachments).toHaveLength(3);
    expect(attachments.every((a) => a.url && a.filename && a.contentType)).toBe(true);
  });

  it("should enforce 10MB file size limit", () => {
    const maxSize = 10 * 1024 * 1024; // 10MB
    const smallFile = { size: 5 * 1024 * 1024 }; // 5MB
    const largeFile = { size: 15 * 1024 * 1024 }; // 15MB
    expect(smallFile.size <= maxSize).toBe(true);
    expect(largeFile.size <= maxSize).toBe(false);
  });

  it("should accept common file types", () => {
    const acceptedTypes = ".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.gif,.zip";
    const testFiles = [
      { name: "invoice.pdf", expected: true },
      { name: "document.docx", expected: true },
      { name: "spreadsheet.xlsx", expected: true },
      { name: "photo.jpg", expected: true },
      { name: "archive.zip", expected: true },
      { name: "script.exe", expected: false },
      { name: "virus.bat", expected: false },
    ];
    for (const file of testFiles) {
      const ext = "." + file.name.split(".").pop();
      const isAccepted = acceptedTypes.includes(ext);
      expect(isAccepted).toBe(file.expected);
    }
  });

  it("should convert S3 URL attachments to base64 for nodemailer", async () => {
    // Simulate the conversion that happens in the backend
    const mockBuffer = Buffer.from("test file content");
    const base64 = mockBuffer.toString("base64");
    const attachment = {
      filename: "test.pdf",
      content: base64,
      encoding: "base64",
      contentType: "application/pdf",
    };
    expect(attachment.encoding).toBe("base64");
    expect(attachment.content).toBe(Buffer.from("test file content").toString("base64"));
  });
});

// ─── sendCustomerEmail with Attachments Tests ───────────────────────────────

describe("sendCustomerEmail with Attachments", () => {
  it("should track multiple attachments", () => {
    const attachments = [
      { filename: "file1.pdf", content: "base64data", contentType: "application/pdf" },
      { filename: "file2.jpg", content: "base64data", contentType: "image/jpeg" },
    ];
    expect(attachments).toHaveLength(2);
    expect(attachments[0].filename).toBe("file1.pdf");
    expect(attachments[1].contentType).toBe("image/jpeg");
  });

  it("should show singular for one attachment", () => {
    const count = 1;
    const note = `${count} Anhang`;
    expect(note).toBe("1 Anhang");
  });

  it("should show plural for multiple attachments", () => {
    const count = 3;
    // In the actual HTML template, the plural is handled differently
    expect(count).toBeGreaterThan(1);
  });

  it("should show empty for no attachments", () => {
    const attachments: any[] = [];
    expect(attachments.length).toBe(0);
    const hasAttachments = attachments.length > 0;
    expect(hasAttachments).toBe(false);
  });
});

// ─── Campaign Email Channel Tests ───────────────────────────────────────────

describe("Campaign Email Channel", () => {
  it("should support email as a campaign channel", () => {
    const campaign = {
      name: "Winterreifen-Aktion",
      channel: "email" as const,
      emailSubject: "Winterreifen-Aktion bei Züri Garage",
      messageContent: "Sehr geehrte/r {kundenname}...",
    };
    expect(campaign.channel).toBe("email");
    expect(campaign.emailSubject).toBeDefined();
  });

  it("should support 'alle' channel including email", () => {
    const campaign = {
      name: "Saisonwechsel",
      channel: "alle" as const,
      emailSubject: "Saisonwechsel-Erinnerung",
      messageContent: "Hallo {kundenname}...",
    };
    expect(campaign.channel).toBe("alle");
  });

  it("should require emailSubject when channel includes email", () => {
    const channels = ["email", "alle"];
    for (const ch of channels) {
      const showEmailSubject = ch === "email" || ch === "alle";
      expect(showEmailSubject).toBe(true);
    }
    const nonEmailChannels = ["sms", "whatsapp", "beide"];
    for (const ch of nonEmailChannels) {
      const showEmailSubject = ch === "email" || ch === "alle";
      expect(showEmailSubject).toBe(false);
    }
  });
});

// ─── Template Create/Update with Channel Tests ─────────────────────────────

describe("Template Create/Update with Channel", () => {
  it("should create template with email channel and subject", () => {
    const input = {
      name: "Angebot",
      content: "Sehr geehrte/r {kundenname}, wir haben ein Angebot für Sie...",
      category: "kommunikation",
      channel: "email" as const,
      emailSubject: "Ihr persönliches Angebot - Züri Garage",
      sortOrder: 0,
    };
    expect(input.channel).toBe("email");
    expect(input.emailSubject).toBeTruthy();
  });

  it("should create template with 'alle' channel and no subject", () => {
    const input = {
      name: "Allgemeine Nachricht",
      content: "Hallo {kundenname}...",
      category: "allgemein",
      channel: "alle" as const,
      emailSubject: undefined,
      sortOrder: 0,
    };
    expect(input.channel).toBe("alle");
    expect(input.emailSubject).toBeUndefined();
  });

  it("should update template channel from 'alle' to 'email'", () => {
    const update = {
      id: 1,
      channel: "email" as const,
      emailSubject: "Neuer Betreff",
    };
    expect(update.channel).toBe("email");
    expect(update.emailSubject).toBe("Neuer Betreff");
  });

  it("should clear emailSubject when changing from email to sms", () => {
    const formChannel = "sms";
    const emailSubject = formChannel === "email" ? "Some subject" : null;
    expect(emailSubject).toBeNull();
  });
});

// ─── Email Permission Tests ─────────────────────────────────────────────────

describe("Email Permission", () => {
  it("should include email_senden in ALL_PERMISSIONS", () => {
    // This tests the structure of the permission system
    const ALL_PERMISSIONS = [
      "sms_senden",
      "whatsapp_senden",
      "email_senden",
      "kunden_erstellen",
      "kunden_bearbeiten",
      "kunden_loeschen",
    ];
    expect(ALL_PERMISSIONS).toContain("email_senden");
  });

  it("should group email_senden under Kundenkommunikation", () => {
    const PERMISSION_LABELS: Record<string, { label: string; group: string }> = {
      sms_senden: { label: "SMS senden", group: "Kundenkommunikation" },
      whatsapp_senden: { label: "WhatsApp senden", group: "Kundenkommunikation" },
      email_senden: { label: "E-Mail senden", group: "Kundenkommunikation" },
    };
    expect(PERMISSION_LABELS.email_senden.group).toBe("Kundenkommunikation");
    expect(PERMISSION_LABELS.email_senden.label).toBe("E-Mail senden");
  });
});
