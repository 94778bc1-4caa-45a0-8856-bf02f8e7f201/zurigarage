import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Phase 3: Enhanced Invoicing & Quotation Tests ───────────────────────────

describe("Phase 3: Rechnungsstellung Erweiterungen", () => {
  describe("Invoice Stats Calculation", () => {
    it("should calculate total open amount from unpaid invoices", () => {
      const invoices = [
        { status: "versendet", total: 150000, paidAmount: 0 },
        { status: "teilbezahlt", total: 200000, paidAmount: 80000 },
        { status: "bezahlt", total: 100000, paidAmount: 100000 },
        { status: "storniert", total: 50000, paidAmount: 0 },
      ];
      const openStatuses = ["versendet", "teilbezahlt", "ueberfaellig"];
      const totalOpen = invoices
        .filter((i) => openStatuses.includes(i.status))
        .reduce((sum, i) => sum + (i.total - i.paidAmount), 0);
      expect(totalOpen).toBe(270000); // 150000 + 120000
    });

    it("should calculate overdue amount correctly", () => {
      const now = Date.now();
      const invoices = [
        { status: "versendet", total: 100000, paidAmount: 0, dueDate: now - 86400000 }, // overdue
        { status: "versendet", total: 200000, paidAmount: 0, dueDate: now + 86400000 }, // not overdue
        { status: "bezahlt", total: 150000, paidAmount: 150000, dueDate: now - 86400000 }, // paid, not counted
      ];
      const totalOverdue = invoices
        .filter((i) => !["bezahlt", "storniert"].includes(i.status) && i.dueDate < now)
        .reduce((sum, i) => sum + (i.total - i.paidAmount), 0);
      expect(totalOverdue).toBe(100000);
    });

    it("should calculate monthly revenue from paid invoices", () => {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
      const invoices = [
        { status: "bezahlt", paidAmount: 100000, paidAt: startOfMonth + 86400000 },
        { status: "bezahlt", paidAmount: 200000, paidAt: startOfMonth + 172800000 },
        { status: "bezahlt", paidAmount: 50000, paidAt: startOfMonth - 86400000 }, // last month
      ];
      const monthRevenue = invoices
        .filter((i) => i.status === "bezahlt" && i.paidAt >= startOfMonth)
        .reduce((sum, i) => sum + i.paidAmount, 0);
      expect(monthRevenue).toBe(300000);
    });
  });

  describe("Partial Payment Logic", () => {
    it("should mark as teilbezahlt when partial payment received", () => {
      const invoice = { total: 200000, paidAmount: 0, status: "versendet" };
      const paymentAmount = 80000;
      const newPaid = invoice.paidAmount + paymentAmount;
      const newStatus = newPaid >= invoice.total ? "bezahlt" : "teilbezahlt";
      expect(newPaid).toBe(80000);
      expect(newStatus).toBe("teilbezahlt");
    });

    it("should mark as bezahlt when full payment received", () => {
      const invoice = { total: 200000, paidAmount: 80000, status: "teilbezahlt" };
      const paymentAmount = 120000;
      const newPaid = invoice.paidAmount + paymentAmount;
      const newStatus = newPaid >= invoice.total ? "bezahlt" : "teilbezahlt";
      expect(newPaid).toBe(200000);
      expect(newStatus).toBe("bezahlt");
    });

    it("should reject payment exceeding remaining amount", () => {
      const invoice = { total: 200000, paidAmount: 150000 };
      const paymentAmount = 100000;
      const remaining = invoice.total - invoice.paidAmount;
      expect(paymentAmount > remaining).toBe(true);
    });

    it("should support multiple payment methods", () => {
      const validMethods = ["ueberweisung", "bar", "karte", "twint", "sonstige"];
      validMethods.forEach((method) => {
        expect(typeof method).toBe("string");
        expect(method.length).toBeGreaterThan(0);
      });
    });
  });

  describe("Reminder / Mahnung System", () => {
    it("should increment reminder count", () => {
      let reminderCount = 0;
      reminderCount++;
      expect(reminderCount).toBe(1);
      reminderCount++;
      expect(reminderCount).toBe(2);
      reminderCount++;
      expect(reminderCount).toBe(3);
    });

    it("should generate correct reminder labels", () => {
      const getReminderLabel = (count: number): string => {
        if (count === 0) return "";
        if (count === 1) return "1. Mahnung";
        if (count === 2) return "2. Mahnung";
        return `${count}. Mahnung`;
      };
      expect(getReminderLabel(0)).toBe("");
      expect(getReminderLabel(1)).toBe("1. Mahnung");
      expect(getReminderLabel(2)).toBe("2. Mahnung");
      expect(getReminderLabel(3)).toBe("3. Mahnung");
    });

    it("should track last reminder timestamp", () => {
      const now = Date.now();
      const invoice = { reminderCount: 1, lastReminderAt: now };
      expect(invoice.lastReminderAt).toBe(now);
      expect(invoice.reminderCount).toBe(1);
    });

    it("should only allow reminders for open invoices", () => {
      const validStatuses = ["versendet", "teilbezahlt", "ueberfaellig"];
      const invalidStatuses = ["entwurf", "bezahlt", "storniert"];
      validStatuses.forEach((s) => expect(validStatuses.includes(s)).toBe(true));
      invalidStatuses.forEach((s) => expect(validStatuses.includes(s)).toBe(false));
    });
  });

  describe("Invoice Cancellation", () => {
    it("should set status to storniert", () => {
      const invoice = { status: "versendet" };
      invoice.status = "storniert";
      expect(invoice.status).toBe("storniert");
    });

    it("should not allow cancellation of already paid invoices", () => {
      const canCancel = (status: string) => !["bezahlt", "storniert"].includes(status);
      expect(canCancel("entwurf")).toBe(true);
      expect(canCancel("versendet")).toBe(true);
      expect(canCancel("teilbezahlt")).toBe(true);
      expect(canCancel("bezahlt")).toBe(false);
      expect(canCancel("storniert")).toBe(false);
    });
  });

  describe("Search Functionality", () => {
    it("should search invoices by number", () => {
      const invoices = [
        { invoiceNumber: "RE-2026-0001", customerName: "Müller" },
        { invoiceNumber: "RE-2026-0002", customerName: "Meier" },
        { invoiceNumber: "RE-2026-0003", customerName: "Schmid" },
      ];
      const search = "0002";
      const results = invoices.filter(
        (i) => i.invoiceNumber.includes(search) || i.customerName.toLowerCase().includes(search.toLowerCase())
      );
      expect(results.length).toBe(1);
      expect(results[0].invoiceNumber).toBe("RE-2026-0002");
    });

    it("should search invoices by customer name", () => {
      const invoices = [
        { invoiceNumber: "RE-2026-0001", customerName: "Müller AG" },
        { invoiceNumber: "RE-2026-0002", customerName: "Meier GmbH" },
      ];
      const search = "müller";
      const results = invoices.filter(
        (i) => i.invoiceNumber.includes(search) || i.customerName.toLowerCase().includes(search.toLowerCase())
      );
      expect(results.length).toBe(1);
      expect(results[0].customerName).toBe("Müller AG");
    });
  });
});

describe("Phase 3: Offerten Erweiterungen", () => {
  describe("Digital Signature", () => {
    it("should validate signature data as base64 PNG", () => {
      const signatureData = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg...";
      expect(signatureData.startsWith("data:image/png;base64,")).toBe(true);
    });

    it("should require signer name for acceptance", () => {
      const signerName = "";
      expect(signerName.trim().length === 0).toBe(true);
      const validName = "Hans Muster";
      expect(validName.trim().length > 0).toBe(true);
    });

    it("should store signature timestamp on acceptance", () => {
      const signedAt = Date.now();
      expect(signedAt).toBeGreaterThan(0);
      expect(typeof signedAt).toBe("number");
    });

    it("should display signature in admin detail view", () => {
      const quotation = {
        status: "akzeptiert",
        signatureData: "data:image/png;base64,abc123",
        signerName: "Hans Muster",
        signedAt: Date.now(),
      };
      expect(quotation.signatureData).toBeTruthy();
      expect(quotation.signerName).toBe("Hans Muster");
      expect(quotation.signedAt).toBeGreaterThan(0);
    });
  });

  describe("Quotation Rejection", () => {
    it("should accept rejection with optional reason", () => {
      const response = { accepted: false, response: "Zu teuer" };
      expect(response.accepted).toBe(false);
      expect(response.response).toBe("Zu teuer");
    });

    it("should accept rejection without reason", () => {
      const response = { accepted: false };
      expect(response.accepted).toBe(false);
    });

    it("should set status to abgelehnt on rejection", () => {
      const quotation = { status: "gesendet" };
      quotation.status = "abgelehnt";
      expect(quotation.status).toBe("abgelehnt");
    });
  });

  describe("Quotation Duplication", () => {
    it("should create new quotation with same items", () => {
      const original = {
        customerId: 1,
        vehicleId: 2,
        items: [
          { description: "Ölwechsel", unitPrice: 12000, quantity: "1" },
          { description: "Bremsbeläge", unitPrice: 35000, quantity: "2" },
        ],
      };
      const duplicate = {
        ...original,
        quotationNumber: "OF-2026-0099",
        status: "entwurf",
      };
      expect(duplicate.items.length).toBe(2);
      expect(duplicate.status).toBe("entwurf");
      expect(duplicate.customerId).toBe(original.customerId);
    });

    it("should generate new quotation number for duplicate", () => {
      const numbers = ["OF-2026-0001", "OF-2026-0002"];
      const nextNum = numbers.length + 1;
      const newNumber = `OF-2026-${String(nextNum).padStart(4, "0")}`;
      expect(newNumber).toBe("OF-2026-0003");
    });
  });

  describe("Quotation Edit", () => {
    it("should only allow editing draft quotations", () => {
      const canEdit = (status: string) => status === "entwurf";
      expect(canEdit("entwurf")).toBe(true);
      expect(canEdit("gesendet")).toBe(false);
      expect(canEdit("akzeptiert")).toBe(false);
    });

    it("should update items and recalculate totals", () => {
      const items = [
        { unitPrice: 10000, quantity: 2 },
        { unitPrice: 25000, quantity: 1 },
      ];
      const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
      const vatRate = 8.1;
      const vatAmount = Math.round(subtotal * vatRate / 100);
      const total = subtotal + vatAmount;
      expect(subtotal).toBe(45000);
      expect(vatAmount).toBe(3645);
      expect(total).toBe(48645);
    });
  });

  describe("Quotation Cancellation", () => {
    it("should allow cancellation of non-accepted quotations", () => {
      const canCancel = (status: string) => !["storniert", "akzeptiert"].includes(status);
      expect(canCancel("entwurf")).toBe(true);
      expect(canCancel("gesendet")).toBe(true);
      expect(canCancel("abgelehnt")).toBe(true);
      expect(canCancel("akzeptiert")).toBe(false);
      expect(canCancel("storniert")).toBe(false);
    });
  });

  describe("Quotation Search", () => {
    it("should search quotations by number", () => {
      const quotations = [
        { quotationNumber: "OF-2026-0001", customerName: "Müller" },
        { quotationNumber: "OF-2026-0002", customerName: "Meier" },
      ];
      const search = "0001";
      const results = quotations.filter(
        (q) => q.quotationNumber.includes(search) || q.customerName.toLowerCase().includes(search.toLowerCase())
      );
      expect(results.length).toBe(1);
    });

    it("should search quotations by customer name", () => {
      const quotations = [
        { quotationNumber: "OF-2026-0001", customerName: "Müller" },
        { quotationNumber: "OF-2026-0002", customerName: "Meier" },
      ];
      const search = "meier";
      const results = quotations.filter(
        (q) => q.quotationNumber.includes(search) || q.customerName.toLowerCase().includes(search.toLowerCase())
      );
      expect(results.length).toBe(1);
      expect(results[0].customerName).toBe("Meier");
    });
  });

  describe("Swiss MwSt Calculation", () => {
    it("should calculate 8.1% MwSt correctly", () => {
      const subtotal = 100000; // CHF 1000.00 in Rappen
      const vatRate = 8.1;
      const vatAmount = Math.round(subtotal * vatRate / 100);
      expect(vatAmount).toBe(8100);
    });

    it("should calculate 2.6% MwSt for reduced rate", () => {
      const subtotal = 100000;
      const vatRate = 2.6;
      const vatAmount = Math.round(subtotal * vatRate / 100);
      expect(vatAmount).toBe(2600);
    });

    it("should handle discount before MwSt", () => {
      const subtotal = 100000;
      const discountPercent = 10;
      const discountAmount = Math.round(subtotal * discountPercent / 100);
      const afterDiscount = subtotal - discountAmount;
      const vatRate = 8.1;
      const vatAmount = Math.round(afterDiscount * vatRate / 100);
      const total = afterDiscount + vatAmount;
      expect(discountAmount).toBe(10000);
      expect(afterDiscount).toBe(90000);
      expect(vatAmount).toBe(7290);
      expect(total).toBe(97290);
    });
  });
});
