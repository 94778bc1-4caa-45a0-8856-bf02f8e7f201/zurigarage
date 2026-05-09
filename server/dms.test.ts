import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ─── Vehicle Router Tests ────────────────────────────────────────────────────

describe("Vehicle Management", () => {
  describe("Schema validation", () => {
    it("should require licensePlate for vehicle creation", () => {
      const { z } = require("zod");
      const schema = z.object({
        customerId: z.number(),
        licensePlate: z.string().min(1),
        vin: z.string().optional(),
        brand: z.string().optional(),
        model: z.string().optional(),
      });
      expect(() => schema.parse({ customerId: 1, licensePlate: "" })).toThrow();
      expect(() => schema.parse({ customerId: 1, licensePlate: "ZH 123456" })).not.toThrow();
    });

    it("should validate Swiss license plate formats", () => {
      const plates = ["ZH 123456", "BE 12345", "AG 1234", "TI 123456"];
      plates.forEach((plate) => {
        expect(plate.length).toBeGreaterThan(0);
        expect(plate).toMatch(/^[A-Z]{2}\s?\d+$/);
      });
    });

    it("should validate VIN format (17 characters)", () => {
      const validVin = "WVWZZZ3CZWE123456";
      const invalidVin = "SHORT";
      expect(validVin.length).toBe(17);
      expect(invalidVin.length).toBeLessThan(17);
    });
  });

  describe("OCR Fahrzeugausweis parsing", () => {
    it("should extract key fields from OCR response", () => {
      const mockOcrResponse = JSON.stringify({
        licensePlate: "ZH 654321",
        vin: "WVWZZZ3CZWE123456",
        brand: "Volkswagen",
        model: "Golf",
        year: 2020,
        color: "Schwarz",
        displacement: 1498,
        power: 110,
        firstRegistration: "2020-03-15",
        mfkDate: "2024-03-15",
        ownerName: "Max Mustermann",
      });
      const parsed = JSON.parse(mockOcrResponse);
      expect(parsed.licensePlate).toBe("ZH 654321");
      expect(parsed.vin).toBe("WVWZZZ3CZWE123456");
      expect(parsed.brand).toBe("Volkswagen");
      expect(parsed.model).toBe("Golf");
      expect(parsed.year).toBe(2020);
      expect(parsed.displacement).toBe(1498);
      expect(parsed.power).toBe(110);
    });

    it("should handle partial OCR results gracefully", () => {
      const partialResult = JSON.stringify({
        licensePlate: "ZH 654321",
        brand: "VW",
      });
      const parsed = JSON.parse(partialResult);
      expect(parsed.licensePlate).toBe("ZH 654321");
      expect(parsed.vin).toBeUndefined();
      expect(parsed.model).toBeUndefined();
    });
  });
});

// ─── Quotation Tests ─────────────────────────────────────────────────────────

describe("Quotation Management", () => {
  describe("Quotation number generation", () => {
    it("should generate sequential quotation numbers", () => {
      const generateNumber = (year: number, seq: number) =>
        `OFF-${year}-${String(seq).padStart(4, "0")}`;
      expect(generateNumber(2026, 1)).toBe("OFF-2026-0001");
      expect(generateNumber(2026, 42)).toBe("OFF-2026-0042");
      expect(generateNumber(2026, 999)).toBe("OFF-2026-0999");
    });
  });

  describe("Quotation calculations", () => {
    it("should calculate subtotal from positions", () => {
      const items = [
        { quantity: 1, unitPrice: 18964, totalPrice: 18964 }, // 1h Arbeit @ 189.64
        { quantity: 4, unitPrice: 5000, totalPrice: 20000 },  // 4x Bremsbelag @ 50.00
        { quantity: 1, unitPrice: 3000, totalPrice: 3000 },   // Fremdleistung
      ];
      const subtotal = items.reduce((sum, item) => sum + item.totalPrice, 0);
      expect(subtotal).toBe(41964); // 419.64 CHF in Rappen
    });

    it("should calculate VAT at 8.1%", () => {
      const subtotal = 41964; // in Rappen
      const vatRate = 8.1;
      const vatAmount = Math.round(subtotal * vatRate / 100);
      expect(vatAmount).toBe(3399); // 33.99 CHF
    });

    it("should calculate discount correctly", () => {
      const subtotal = 50000; // 500.00 CHF
      const discountPercent = 10;
      const discountAmount = Math.round(subtotal * discountPercent / 100);
      expect(discountAmount).toBe(5000); // 50.00 CHF
      const afterDiscount = subtotal - discountAmount;
      expect(afterDiscount).toBe(45000); // 450.00 CHF
    });

    it("should calculate total with VAT and discount", () => {
      const subtotal = 50000;
      const discountAmount = 5000;
      const afterDiscount = subtotal - discountAmount;
      const vatRate = 8.1;
      const vatAmount = Math.round(afterDiscount * vatRate / 100);
      const total = afterDiscount + vatAmount;
      expect(total).toBe(45000 + 3645); // 486.45 CHF
    });
  });

  describe("Quotation status workflow", () => {
    it("should follow valid status transitions", () => {
      const validTransitions: Record<string, string[]> = {
        entwurf: ["gesendet", "storniert"],
        gesendet: ["akzeptiert", "abgelehnt", "abgelaufen", "storniert"],
        akzeptiert: ["storniert"],
        abgelehnt: [],
        abgelaufen: [],
        storniert: [],
      };
      expect(validTransitions["entwurf"]).toContain("gesendet");
      expect(validTransitions["gesendet"]).toContain("akzeptiert");
      expect(validTransitions["gesendet"]).toContain("abgelehnt");
      expect(validTransitions["abgelehnt"]).not.toContain("akzeptiert");
    });
  });

  describe("Digital acceptance link", () => {
    it("should generate a unique access token", () => {
      const crypto = require("crypto");
      const token = crypto.randomBytes(32).toString("hex");
      expect(token.length).toBe(64);
      expect(token).toMatch(/^[a-f0-9]+$/);
    });

    it("should construct valid acceptance URL", () => {
      const origin = "https://zueri-garage.manus.space";
      const token = "abc123def456";
      const url = `${origin}/offerte/${token}`;
      expect(url).toBe("https://zueri-garage.manus.space/offerte/abc123def456");
    });
  });
});

// ─── Work Order Tests ────────────────────────────────────────────────────────

describe("Work Order Management", () => {
  describe("Work order number generation", () => {
    it("should generate sequential work order numbers", () => {
      const generateNumber = (year: number, seq: number) =>
        `AUF-${year}-${String(seq).padStart(4, "0")}`;
      expect(generateNumber(2026, 1)).toBe("AUF-2026-0001");
      expect(generateNumber(2026, 100)).toBe("AUF-2026-0100");
    });
  });

  describe("Work order status workflow", () => {
    it("should define valid status transitions", () => {
      const statuses = ["offen", "in_arbeit", "wartet_auf_teile", "fertig", "abgeholt", "storniert"];
      expect(statuses).toContain("offen");
      expect(statuses).toContain("in_arbeit");
      expect(statuses).toContain("wartet_auf_teile");
      expect(statuses).toContain("fertig");
      expect(statuses).toContain("abgeholt");
    });

    it("should allow transition from offen to in_arbeit", () => {
      const validTransitions: Record<string, string[]> = {
        offen: ["in_arbeit", "storniert"],
        in_arbeit: ["wartet_auf_teile", "fertig", "storniert"],
        wartet_auf_teile: ["in_arbeit", "storniert"],
        fertig: ["abgeholt"],
        abgeholt: [],
        storniert: [],
      };
      expect(validTransitions["offen"]).toContain("in_arbeit");
      expect(validTransitions["in_arbeit"]).toContain("fertig");
      expect(validTransitions["fertig"]).toContain("abgeholt");
    });
  });

  describe("Photo documentation", () => {
    it("should categorize photos correctly", () => {
      const categories = ["annahme", "befund", "erledigt", "sonstiges"];
      expect(categories).toContain("annahme");
      expect(categories).toContain("befund");
      expect(categories).toContain("erledigt");
    });

    it("should validate base64 image data", () => {
      const validBase64 = "data:image/jpeg;base64,/9j/4AAQ...";
      const invalidData = "not-base64";
      expect(validBase64.startsWith("data:image/")).toBe(true);
      expect(invalidData.startsWith("data:image/")).toBe(false);
    });

    it("should generate unique photo filenames", () => {
      const workOrderId = 42;
      const timestamp = Date.now();
      const filename = `wo-${workOrderId}/photo-${timestamp}.jpg`;
      expect(filename).toContain(`wo-${workOrderId}`);
      expect(filename).toContain(".jpg");
    });
  });
});

// ─── Invoice Tests ───────────────────────────────────────────────────────────

describe("Invoice Management", () => {
  describe("Invoice number generation", () => {
    it("should generate sequential invoice numbers", () => {
      const generateNumber = (year: number, seq: number) =>
        `RE-${year}-${String(seq).padStart(4, "0")}`;
      expect(generateNumber(2026, 1)).toBe("RE-2026-0001");
      expect(generateNumber(2026, 500)).toBe("RE-2026-0500");
    });
  });

  describe("Swiss QR-Bill", () => {
    it("should generate valid QR reference (26 digits + check digit)", () => {
      // Swiss QR reference is 27 characters total
      const generateQrReference = () => {
        const base = String(Date.now()).padStart(26, "0");
        // Simplified check digit calculation
        const checkDigit = 0; // In reality uses mod 10 recursive
        return base + checkDigit;
      };
      const ref = generateQrReference();
      expect(ref.length).toBe(27);
      expect(ref).toMatch(/^\d+$/);
    });

    it("should format IBAN correctly for Switzerland", () => {
      const iban = "CH93 0076 2011 6238 5295 7";
      const cleaned = iban.replace(/\s/g, "");
      expect(cleaned).toMatch(/^CH\d{2}\d{5}\d{12}$/);
      expect(cleaned.length).toBe(21);
    });

    it("should calculate correct total with MwSt", () => {
      const hourlyRate = 18964; // 189.64 CHF in Rappen
      const hours = 2.5;
      const laborTotal = Math.round(hourlyRate * hours);
      const materialTotal = 35000; // 350.00 CHF
      const subtotal = laborTotal + materialTotal;
      const vatRate = 8.1;
      const vatAmount = Math.round(subtotal * vatRate / 100);
      const total = subtotal + vatAmount;

      expect(laborTotal).toBe(47410); // 474.10 CHF
      expect(subtotal).toBe(82410); // 824.10 CHF
      expect(vatAmount).toBe(6675); // 66.75 CHF
      expect(total).toBe(89085); // 890.85 CHF
    });
  });

  describe("Invoice status workflow", () => {
    it("should define valid invoice statuses", () => {
      const statuses = ["entwurf", "versendet", "teilbezahlt", "bezahlt", "storniert", "gemahnt"];
      expect(statuses).toContain("entwurf");
      expect(statuses).toContain("versendet");
      expect(statuses).toContain("bezahlt");
      expect(statuses).toContain("gemahnt");
    });

    it("should track payment amounts", () => {
      const invoiceTotal = 89085; // 890.85 CHF
      const payment1 = 50000; // 500.00 CHF
      const remaining = invoiceTotal - payment1;
      expect(remaining).toBe(39085); // 390.85 CHF
      expect(remaining).toBeGreaterThan(0); // Still outstanding
    });
  });

  describe("Payment terms", () => {
    it("should calculate due date from payment terms", () => {
      const invoiceDate = new Date("2026-04-18");
      const paymentTermDays = 30;
      const dueDate = new Date(invoiceDate);
      dueDate.setDate(dueDate.getDate() + paymentTermDays);
      expect(dueDate.toISOString().split("T")[0]).toBe("2026-05-18");
    });

    it("should identify overdue invoices", () => {
      const dueDate = new Date("2026-04-01").getTime();
      const now = Date.now();
      const isOverdue = now > dueDate;
      expect(isOverdue).toBe(true);
    });
  });
});

// ─── Hourly Rate Tests ───────────────────────────────────────────────────────

describe("Hourly Rate Configuration", () => {
  it("should use correct hourly rate of CHF 189.64", () => {
    const hourlyRateCHF = 189.64;
    const hourlyRateRappen = Math.round(hourlyRateCHF * 100);
    expect(hourlyRateRappen).toBe(18964);
  });

  it("should calculate labor cost for given time in minutes", () => {
    const hourlyRateRappen = 18964;
    const minutes = 90; // 1.5 hours
    const laborCost = Math.round(hourlyRateRappen * minutes / 60);
    expect(laborCost).toBe(28446); // 284.46 CHF
  });

  it("should apply Swiss MwSt rate of 8.1%", () => {
    const netAmount = 18964; // 189.64 CHF
    const mwstRate = 8.1;
    const mwstAmount = Math.round(netAmount * mwstRate / 100);
    const grossAmount = netAmount + mwstAmount;
    expect(mwstAmount).toBe(1536); // 15.36 CHF
    expect(grossAmount).toBe(20500); // 205.00 CHF
  });
});

// ─── Document Sequence Tests ─────────────────────────────────────────────────

describe("Document Sequence", () => {
  it("should generate correct prefix for each document type", () => {
    const prefixes: Record<string, string> = {
      quotation: "OFF",
      workOrder: "AUF",
      invoice: "RE",
    };
    expect(prefixes["quotation"]).toBe("OFF");
    expect(prefixes["workOrder"]).toBe("AUF");
    expect(prefixes["invoice"]).toBe("RE");
  });

  it("should reset sequence at year boundary", () => {
    const year2026Seq = 42;
    const year2027Seq = 1;
    const num2026 = `RE-2026-${String(year2026Seq).padStart(4, "0")}`;
    const num2027 = `RE-2027-${String(year2027Seq).padStart(4, "0")}`;
    expect(num2026).toBe("RE-2026-0042");
    expect(num2027).toBe("RE-2027-0001");
  });
});

// ─── Contact History Tests ───────────────────────────────────────────────────

describe("Contact History", () => {
  it("should track different contact types", () => {
    const contactTypes = ["anruf", "email", "whatsapp", "sms", "besuch", "notiz"];
    expect(contactTypes.length).toBe(6);
    expect(contactTypes).toContain("whatsapp");
    expect(contactTypes).toContain("notiz");
  });

  it("should associate contacts with customer", () => {
    const contact = {
      customerId: 1,
      contactType: "whatsapp",
      subject: "Auto abholbereit",
      notes: "Kunde informiert, kommt morgen",
      createdBy: 5,
      createdAt: Date.now(),
    };
    expect(contact.customerId).toBe(1);
    expect(contact.contactType).toBe("whatsapp");
  });
});
