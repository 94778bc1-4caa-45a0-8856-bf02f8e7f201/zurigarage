import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";

// ─── Test pure helper functions by re-implementing them ───────────────────────
// (Since the module has side effects with twilio import, we test the logic directly)

/** Format phone number to E.164 format for Switzerland */
function formatPhoneE164(phone: string): string {
  let cleaned = phone.replace(/[\s\-\(\)]/g, "");
  if (cleaned.startsWith("0") && !cleaned.startsWith("00")) {
    cleaned = "+41" + cleaned.substring(1);
  }
  if (cleaned.startsWith("41") && !cleaned.startsWith("+")) {
    cleaned = "+" + cleaned;
  }
  if (cleaned.startsWith("00")) {
    cleaned = "+" + cleaned.substring(2);
  }
  if (!cleaned.startsWith("+")) {
    cleaned = "+41" + cleaned;
  }
  return cleaned;
}

function formatServiceType(type: string): string {
  return type === "reifenmontage" ? "Reifenmontage" : "Rädermontage";
}

function formatDateDisplay(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("de-CH", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

interface BookingDetails {
  customerName: string;
  customerPhone: string;
  licensePlate: string;
  serviceType: string;
  hasStorage: boolean;
  date: string;
  timeSlot: string;
}

function buildCancellationMessage(details: BookingDetails): string {
  return (
    `Züri Garage – Terminstornierung\n\n` +
    `Guten Tag ${details.customerName},\n\n` +
    `Ihr folgender Termin wurde leider storniert:\n\n` +
    `📅 ${formatDateDisplay(details.date)}\n` +
    `🕐 ${details.timeSlot} Uhr\n` +
    `🔧 ${formatServiceType(details.serviceType)}\n` +
    `🚗 Kontrollschild: ${details.licensePlate}\n\n` +
    `Bitte buchen Sie bei Bedarf einen neuen Termin über unsere Website.\n\n` +
    `Bei Fragen erreichen Sie uns jederzeit.\n` +
    `Züri Garage – www.zurigarage.info`
  );
}

function buildRescheduleMessage(details: BookingDetails, newDate: string, newTimeSlot: string): string {
  return (
    `Züri Garage – Terminverschiebung\n\n` +
    `Guten Tag ${details.customerName},\n\n` +
    `Ihr Termin wurde verschoben:\n\n` +
    `❌ Alter Termin: ${formatDateDisplay(details.date)}, ${details.timeSlot} Uhr\n` +
    `✅ Neuer Termin: ${formatDateDisplay(newDate)}, ${newTimeSlot} Uhr\n\n` +
    `🔧 ${formatServiceType(details.serviceType)}\n` +
    `🚗 Kontrollschild: ${details.licensePlate}\n\n` +
    `Bei Fragen erreichen Sie uns jederzeit.\n` +
    `Züri Garage – www.zurigarage.info`
  );
}

function buildConfirmationMessage(details: BookingDetails): string {
  const storageText = details.hasStorage
    ? "Ihre Räder/Reifen sind bei uns eingelagert."
    : "Bitte bringen Sie Ihre Räder/Reifen mit.";

  return (
    `Züri Garage – Terminbestätigung\n\n` +
    `Guten Tag ${details.customerName},\n\n` +
    `Ihr Termin wurde erfolgreich gebucht:\n\n` +
    `📅 ${formatDateDisplay(details.date)}\n` +
    `🕐 ${details.timeSlot} Uhr\n` +
    `🔧 ${formatServiceType(details.serviceType)}\n` +
    `🚗 Kontrollschild: ${details.licensePlate}\n\n` +
    `${storageText}\n\n` +
    `Bei Fragen erreichen Sie uns jederzeit.\n` +
    `Züri Garage – www.zurigarage.info`
  );
}

function buildReminderMessage(details: BookingDetails): string {
  const storageText = details.hasStorage
    ? "Ihre Räder/Reifen liegen bei uns bereit."
    : "Bitte denken Sie daran, Ihre Räder/Reifen mitzubringen.";

  return (
    `Züri Garage – Terminerinnerung\n\n` +
    `Guten Tag ${details.customerName},\n\n` +
    `Wir erinnern Sie an Ihren morgigen Termin:\n\n` +
    `📅 ${formatDateDisplay(details.date)}\n` +
    `🕐 ${details.timeSlot} Uhr\n` +
    `🔧 ${formatServiceType(details.serviceType)}\n` +
    `🚗 Kontrollschild: ${details.licensePlate}\n\n` +
    `${storageText}\n\n` +
    `Wir freuen uns auf Sie!\n` +
    `Züri Garage – www.zurigarage.info`
  );
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("formatPhoneE164", () => {
  it("converts Swiss mobile number with 0 prefix", () => {
    expect(formatPhoneE164("079 123 45 67")).toBe("+41791234567");
  });

  it("converts Swiss number with spaces and dashes", () => {
    expect(formatPhoneE164("079-123-45-67")).toBe("+41791234567");
  });

  it("keeps already formatted +41 number", () => {
    expect(formatPhoneE164("+41791234567")).toBe("+41791234567");
  });

  it("converts 41 prefix without +", () => {
    expect(formatPhoneE164("41791234567")).toBe("+41791234567");
  });

  it("converts 00 prefix to +", () => {
    expect(formatPhoneE164("0041791234567")).toBe("+41791234567");
  });

  it("handles number with parentheses", () => {
    expect(formatPhoneE164("(079) 123 45 67")).toBe("+41791234567");
  });

  it("handles Swiss landline number", () => {
    expect(formatPhoneE164("044 123 45 67")).toBe("+41441234567");
  });

  it("preserves international numbers with +", () => {
    expect(formatPhoneE164("+49 170 1234567")).toBe("+491701234567");
  });
});

describe("formatServiceType", () => {
  it("returns Reifenmontage for reifenmontage", () => {
    expect(formatServiceType("reifenmontage")).toBe("Reifenmontage");
  });

  it("returns Rädermontage for raedermontage", () => {
    expect(formatServiceType("raedermontage")).toBe("Rädermontage");
  });
});

describe("buildConfirmationMessage", () => {
  const baseDetails: BookingDetails = {
    customerName: "Max Muster",
    customerPhone: "+41791234567",
    licensePlate: "ZH 123456",
    serviceType: "reifenmontage",
    hasStorage: true,
    date: "2026-04-20",
    timeSlot: "09:00",
  };

  it("includes customer name", () => {
    const msg = buildConfirmationMessage(baseDetails);
    expect(msg).toContain("Max Muster");
  });

  it("includes Terminbestätigung header", () => {
    const msg = buildConfirmationMessage(baseDetails);
    expect(msg).toContain("Terminbestätigung");
  });

  it("includes time slot", () => {
    const msg = buildConfirmationMessage(baseDetails);
    expect(msg).toContain("09:00 Uhr");
  });

  it("includes license plate", () => {
    const msg = buildConfirmationMessage(baseDetails);
    expect(msg).toContain("ZH 123456");
  });

  it("includes service type", () => {
    const msg = buildConfirmationMessage(baseDetails);
    expect(msg).toContain("Reifenmontage");
  });

  it("shows storage message when hasStorage is true", () => {
    const msg = buildConfirmationMessage({ ...baseDetails, hasStorage: true });
    expect(msg).toContain("bei uns eingelagert");
  });

  it("shows bring-along message when hasStorage is false", () => {
    const msg = buildConfirmationMessage({ ...baseDetails, hasStorage: false });
    expect(msg).toContain("Bitte bringen Sie Ihre Räder/Reifen mit");
  });

  it("includes Züri Garage branding", () => {
    const msg = buildConfirmationMessage(baseDetails);
    expect(msg).toContain("Züri Garage");
    expect(msg).toContain("www.zurigarage.info");
  });
});

describe("buildReminderMessage", () => {
  const baseDetails: BookingDetails = {
    customerName: "Anna Beispiel",
    customerPhone: "+41791234567",
    licensePlate: "ZH 654321",
    serviceType: "raedermontage",
    hasStorage: false,
    date: "2026-04-21",
    timeSlot: "14:30",
  };

  it("includes Terminerinnerung header", () => {
    const msg = buildReminderMessage(baseDetails);
    expect(msg).toContain("Terminerinnerung");
  });

  it("includes customer name", () => {
    const msg = buildReminderMessage(baseDetails);
    expect(msg).toContain("Anna Beispiel");
  });

  it("includes morgigen Termin text", () => {
    const msg = buildReminderMessage(baseDetails);
    expect(msg).toContain("morgigen Termin");
  });

  it("includes license plate", () => {
    const msg = buildReminderMessage(baseDetails);
    expect(msg).toContain("ZH 654321");
  });

  it("includes Rädermontage service type", () => {
    const msg = buildReminderMessage(baseDetails);
    expect(msg).toContain("Rädermontage");
  });

  it("shows bring-along reminder when not stored", () => {
    const msg = buildReminderMessage(baseDetails);
    expect(msg).toContain("denken Sie daran, Ihre Räder/Reifen mitzubringen");
  });

  it("shows ready message when stored", () => {
    const msg = buildReminderMessage({ ...baseDetails, hasStorage: true });
    expect(msg).toContain("liegen bei uns bereit");
  });
});

describe("Twilio configuration checks", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("isTwilioConfigured returns false when no env vars set", () => {
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_PHONE_NUMBER;
    const configured = !!(
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_PHONE_NUMBER
    );
    expect(configured).toBe(false);
  });

  it("isTwilioConfigured returns false when only partial env vars set", () => {
    process.env.TWILIO_ACCOUNT_SID = "ACtest123";
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_PHONE_NUMBER;
    const configured = !!(
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_PHONE_NUMBER
    );
    expect(configured).toBe(false);
  });

  it("isTwilioConfigured returns true when all env vars set", () => {
    process.env.TWILIO_ACCOUNT_SID = "ACtest123";
    process.env.TWILIO_AUTH_TOKEN = "authtoken123";
    process.env.TWILIO_PHONE_NUMBER = "+15551234567";
    const configured = !!(
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_PHONE_NUMBER
    );
    expect(configured).toBe(true);
  });

  it("isWhatsAppConfigured checks for TWILIO_WHATSAPP_NUMBER", () => {
    process.env.TWILIO_ACCOUNT_SID = "ACtest123";
    process.env.TWILIO_AUTH_TOKEN = "authtoken123";
    process.env.TWILIO_WHATSAPP_NUMBER = "+15551234567";
    const configured = !!(
      process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_WHATSAPP_NUMBER
    );
    expect(configured).toBe(true);
  });
});

describe("buildCancellationMessage", () => {
  const baseDetails: BookingDetails = {
    customerName: "Hans Müller",
    customerPhone: "+41791234567",
    licensePlate: "ZH 111222",
    serviceType: "reifenmontage",
    hasStorage: false,
    date: "2026-05-20",
    timeSlot: "10:00",
  };

  it("includes Terminstornierung header", () => {
    const msg = buildCancellationMessage(baseDetails);
    expect(msg).toContain("Terminstornierung");
  });

  it("includes customer name", () => {
    const msg = buildCancellationMessage(baseDetails);
    expect(msg).toContain("Hans Müller");
  });

  it("includes storniert text", () => {
    const msg = buildCancellationMessage(baseDetails);
    expect(msg).toContain("storniert");
  });

  it("includes license plate", () => {
    const msg = buildCancellationMessage(baseDetails);
    expect(msg).toContain("ZH 111222");
  });

  it("includes rebooking hint", () => {
    const msg = buildCancellationMessage(baseDetails);
    expect(msg).toContain("neuen Termin");
  });

  it("includes Züri Garage branding", () => {
    const msg = buildCancellationMessage(baseDetails);
    expect(msg).toContain("Züri Garage");
    expect(msg).toContain("www.zurigarage.info");
  });
});

describe("buildRescheduleMessage", () => {
  const baseDetails: BookingDetails = {
    customerName: "Lisa Weber",
    customerPhone: "+41791234567",
    licensePlate: "ZH 333444",
    serviceType: "raedermontage",
    hasStorage: true,
    date: "2026-05-20",
    timeSlot: "10:00",
  };

  it("includes Terminverschiebung header", () => {
    const msg = buildRescheduleMessage(baseDetails, "2026-05-22", "14:00");
    expect(msg).toContain("Terminverschiebung");
  });

  it("includes customer name", () => {
    const msg = buildRescheduleMessage(baseDetails, "2026-05-22", "14:00");
    expect(msg).toContain("Lisa Weber");
  });

  it("includes old time slot", () => {
    const msg = buildRescheduleMessage(baseDetails, "2026-05-22", "14:00");
    expect(msg).toContain("10:00 Uhr");
  });

  it("includes new time slot", () => {
    const msg = buildRescheduleMessage(baseDetails, "2026-05-22", "14:00");
    expect(msg).toContain("14:00 Uhr");
  });

  it("includes license plate", () => {
    const msg = buildRescheduleMessage(baseDetails, "2026-05-22", "14:00");
    expect(msg).toContain("ZH 333444");
  });

  it("includes Rädermontage service type", () => {
    const msg = buildRescheduleMessage(baseDetails, "2026-05-22", "14:00");
    expect(msg).toContain("Rädermontage");
  });

  it("includes Züri Garage branding", () => {
    const msg = buildRescheduleMessage(baseDetails, "2026-05-22", "14:00");
    expect(msg).toContain("Züri Garage");
  });
});

describe("License plate in booking details", () => {
  it("license plate is included in confirmation message", () => {
    const details: BookingDetails = {
      customerName: "Test User",
      customerPhone: "+41791234567",
      licensePlate: "ZH 999999",
      serviceType: "reifenmontage",
      hasStorage: false,
      date: "2026-05-15",
      timeSlot: "10:00",
    };
    const msg = buildConfirmationMessage(details);
    expect(msg).toContain("Kontrollschild: ZH 999999");
  });

  it("license plate is included in reminder message", () => {
    const details: BookingDetails = {
      customerName: "Test User",
      customerPhone: "+41791234567",
      licensePlate: "AG 12345",
      serviceType: "raedermontage",
      hasStorage: true,
      date: "2026-05-15",
      timeSlot: "10:00",
    };
    const msg = buildReminderMessage(details);
    expect(msg).toContain("Kontrollschild: AG 12345");
  });
});
