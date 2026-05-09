/**
 * PDF Generation Service for Offerten and Rechnungen
 * Uses PDFKit + SwissQRBill for professional Swiss business documents
 */
import PDFDocument from "pdfkit";
import { SwissQRBill } from "swissqrbill/pdf";
import { mm2pt } from "swissqrbill/utils";

// ─── Types ──────────────────────────────────────────────────────────────────

interface CompanyInfo {
  name: string;
  address: string;
  zip: string;
  city: string;
  phone: string;
  email: string;
  website: string;
  iban: string;
  uid: string; // MwSt-Nummer
}

interface CustomerInfo {
  name: string;
  company?: string | null;
  address?: string | null;
  zip?: string | null;
  city?: string | null;
  email?: string | null;
}

interface DocumentPosition {
  position: number;
  description: string;
  type: "arbeit" | "material" | "fremdleistung";
  quantity: number;
  unit: string;
  unitPrice: number; // in Rappen
  total: number; // in Rappen
  laborMinutes?: number;
}

interface QuotationPdfData {
  quotationNumber: string;
  date: number; // Unix ms
  validUntil: number; // Unix ms
  customer: CustomerInfo;
  vehicle?: { brand: string; model: string; licensePlate: string; year?: number | null } | null;
  positions: DocumentPosition[];
  subtotal: number; // in Rappen
  vatRate: number; // e.g. 8.1
  vatAmount: number; // in Rappen
  total: number; // in Rappen
  notes?: string | null;
  hourlyRate: number; // in Rappen (e.g. 18964)
}

interface InvoicePdfData {
  invoiceNumber: string;
  date: number; // Unix ms
  dueDate: number; // Unix ms
  customer: CustomerInfo;
  vehicle?: { brand: string; model: string; licensePlate: string; year?: number | null } | null;
  workOrderNumber?: string | null;
  positions: DocumentPosition[];
  subtotal: number; // in Rappen
  vatRate: number;
  vatAmount: number; // in Rappen
  total: number; // in Rappen
  notes?: string | null;
  hourlyRate: number; // in Rappen
  paymentTerms?: string | null;
  qrReference?: string | null;
}

// ─── Company defaults ───────────────────────────────────────────────────────

const COMPANY: CompanyInfo = {
  name: "Züri Garage",
  address: "Musterstrasse 1",
  zip: "8000",
  city: "Zürich",
  phone: "+41 44 000 00 00",
  email: "info@zuerigarage.ch",
  website: "www.zuerigarage.ch",
  iban: "CH93 0076 2011 6238 5295 7", // Placeholder – must be configured
  uid: "CHE-000.000.000 MWST",
};

// ─── Helpers ────────────────────────────────────────────────────────────────

function formatCHF(rappen: number): string {
  return (rappen / 100).toLocaleString("de-CH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString("de-CH", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function typeLabel(t: string): string {
  switch (t) {
    case "arbeit": return "Arbeit";
    case "material": return "Material";
    case "fremdleistung": return "Fremdleistung";
    default: return t;
  }
}

// ─── Shared document layout ────────────────────────────────────────────────

function drawHeader(doc: PDFKit.PDFDocument, title: string, docNumber: string, date: number) {
  // Company name (top left)
  doc.fontSize(18).font("Helvetica-Bold").text(COMPANY.name, 50, 50);
  doc.fontSize(8).font("Helvetica")
    .text(`${COMPANY.address}, ${COMPANY.zip} ${COMPANY.city}`, 50, 72)
    .text(`Tel: ${COMPANY.phone} | ${COMPANY.email}`, 50, 82)
    .text(`UID: ${COMPANY.uid}`, 50, 92);

  // Document title (top right)
  doc.fontSize(22).font("Helvetica-Bold").text(title, 350, 50, { align: "right" });
  doc.fontSize(10).font("Helvetica")
    .text(`Nr: ${docNumber}`, 350, 78, { align: "right" })
    .text(`Datum: ${formatDate(date)}`, 350, 92, { align: "right" });

  // Horizontal line
  doc.moveTo(50, 115).lineTo(545, 115).strokeColor("#cccccc").lineWidth(0.5).stroke();
}

function drawCustomerBlock(doc: PDFKit.PDFDocument, customer: CustomerInfo, y: number): number {
  doc.fontSize(9).font("Helvetica").fillColor("#666666").text("Kunde:", 50, y);
  y += 14;
  doc.fontSize(10).font("Helvetica-Bold").fillColor("#000000");
  if (customer.company) {
    doc.text(customer.company, 50, y);
    y += 14;
  }
  doc.text(customer.name, 50, y);
  y += 14;
  doc.font("Helvetica");
  if (customer.address) {
    doc.text(customer.address, 50, y);
    y += 14;
  }
  if (customer.zip || customer.city) {
    doc.text(`${customer.zip || ""} ${customer.city || ""}`.trim(), 50, y);
    y += 14;
  }
  if (customer.email) {
    doc.text(customer.email, 50, y);
    y += 14;
  }
  return y;
}

function drawVehicleBlock(doc: PDFKit.PDFDocument, vehicle: { brand: string; model: string; licensePlate: string; year?: number | null }, y: number): number {
  doc.fontSize(9).font("Helvetica").fillColor("#666666").text("Fahrzeug:", 300, y - 14 * 4);
  doc.fontSize(10).font("Helvetica-Bold").fillColor("#000000")
    .text(`${vehicle.brand} ${vehicle.model}`, 300, y - 14 * 3);
  doc.font("Helvetica")
    .text(`Kontrollschild: ${vehicle.licensePlate}`, 300, y - 14 * 2);
  if (vehicle.year) {
    doc.text(`Jahrgang: ${vehicle.year}`, 300, y - 14);
  }
  return y;
}

function drawPositionsTable(doc: PDFKit.PDFDocument, positions: DocumentPosition[], startY: number): number {
  let y = startY;

  // Table header
  doc.fontSize(8).font("Helvetica-Bold").fillColor("#ffffff");
  doc.rect(50, y, 495, 18).fill("#333333");
  doc.text("Pos", 54, y + 4, { width: 25 });
  doc.text("Beschreibung", 82, y + 4, { width: 195 });
  doc.text("Typ", 280, y + 4, { width: 60 });
  doc.text("Menge", 340, y + 4, { width: 40, align: "right" });
  doc.text("Einheit", 385, y + 4, { width: 35 });
  doc.text("Preis", 425, y + 4, { width: 50, align: "right" });
  doc.text("Total", 480, y + 4, { width: 60, align: "right" });
  y += 22;

  // Table rows
  doc.font("Helvetica").fillColor("#000000");
  positions.forEach((pos, idx) => {
    // Check page break
    if (y > 650) {
      doc.addPage();
      y = 50;
    }

    const bgColor = idx % 2 === 0 ? "#f9f9f9" : "#ffffff";
    doc.rect(50, y, 495, 18).fill(bgColor);
    doc.fillColor("#000000").fontSize(8);
    doc.text(String(pos.position), 54, y + 4, { width: 25 });
    doc.text(pos.description, 82, y + 4, { width: 195 });
    doc.text(typeLabel(pos.type), 280, y + 4, { width: 60 });
    doc.text(String(pos.quantity), 340, y + 4, { width: 40, align: "right" });
    doc.text(pos.unit, 385, y + 4, { width: 35 });
    doc.text(formatCHF(pos.unitPrice), 425, y + 4, { width: 50, align: "right" });
    doc.text(formatCHF(pos.total), 480, y + 4, { width: 60, align: "right" });
    y += 20;
  });

  // Bottom line
  doc.moveTo(50, y).lineTo(545, y).strokeColor("#cccccc").lineWidth(0.5).stroke();
  return y + 5;
}

function drawTotals(doc: PDFKit.PDFDocument, subtotal: number, vatRate: number, vatAmount: number, total: number, y: number): number {
  const x = 380;

  doc.fontSize(9).font("Helvetica");
  doc.text("Zwischensumme:", x, y, { width: 100 });
  doc.text(`CHF ${formatCHF(subtotal)}`, 480, y, { width: 60, align: "right" });
  y += 16;

  doc.text(`MwSt ${vatRate}%:`, x, y, { width: 100 });
  doc.text(`CHF ${formatCHF(vatAmount)}`, 480, y, { width: 60, align: "right" });
  y += 16;

  doc.moveTo(x, y).lineTo(545, y).strokeColor("#333333").lineWidth(1).stroke();
  y += 6;

  doc.fontSize(11).font("Helvetica-Bold");
  doc.text("Total:", x, y, { width: 100 });
  doc.text(`CHF ${formatCHF(total)}`, 480, y, { width: 60, align: "right" });
  y += 20;

  return y;
}

function drawNotes(doc: PDFKit.PDFDocument, notes: string, y: number): number {
  if (y > 650) {
    doc.addPage();
    y = 50;
  }
  doc.fontSize(9).font("Helvetica").fillColor("#666666").text("Bemerkungen:", 50, y);
  y += 14;
  doc.fillColor("#000000").text(notes, 50, y, { width: 495 });
  y += doc.heightOfString(notes, { width: 495 }) + 10;
  return y;
}

function drawFooter(doc: PDFKit.PDFDocument) {
  const y = 760;
  doc.fontSize(7).font("Helvetica").fillColor("#999999");
  doc.text(`${COMPANY.name} | ${COMPANY.address}, ${COMPANY.zip} ${COMPANY.city} | ${COMPANY.phone} | ${COMPANY.email}`, 50, y, { align: "center", width: 495 });
  doc.text(`IBAN: ${COMPANY.iban} | ${COMPANY.uid}`, 50, y + 10, { align: "center", width: 495 });
}

// ─── Public API ─────────────────────────────────────────────────────────────

export async function generateQuotationPdf(data: QuotationPdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Header
    drawHeader(doc, "Offerte", data.quotationNumber, data.date);

    // Valid until
    let y = 125;
    doc.fontSize(9).font("Helvetica").fillColor("#666666")
      .text(`Gültig bis: ${formatDate(data.validUntil)}`, 350, y, { align: "right" });
    doc.fillColor("#000000");
    y += 20;

    // Customer
    y = drawCustomerBlock(doc, data.customer, y);

    // Vehicle
    if (data.vehicle) {
      drawVehicleBlock(doc, data.vehicle, y);
    }

    y += 15;

    // Hourly rate info
    doc.fontSize(8).font("Helvetica").fillColor("#666666")
      .text(`Stundensatz: CHF ${formatCHF(data.hourlyRate)} exkl. MwSt`, 50, y);
    doc.fillColor("#000000");
    y += 20;

    // Positions table
    y = drawPositionsTable(doc, data.positions, y);

    // Totals
    y = drawTotals(doc, data.subtotal, data.vatRate, data.vatAmount, data.total, y + 10);

    // Notes
    if (data.notes) {
      y = drawNotes(doc, data.notes, y + 10);
    }

    // Acceptance note
    if (y > 680) {
      doc.addPage();
      y = 50;
    }
    y += 10;
    doc.fontSize(9).font("Helvetica-Bold").fillColor("#333333")
      .text("Diese Offerte kann online akzeptiert werden über den zugesandten Link.", 50, y, { width: 495 });

    // Footer
    drawFooter(doc);

    doc.end();
  });
}

export async function generateInvoicePdf(data: InvoicePdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Header
    drawHeader(doc, "Rechnung", data.invoiceNumber, data.date);

    let y = 125;

    // Due date and work order reference
    doc.fontSize(9).font("Helvetica").fillColor("#666666");
    doc.text(`Fällig am: ${formatDate(data.dueDate)}`, 350, y, { align: "right" });
    if (data.workOrderNumber) {
      doc.text(`Auftrag: ${data.workOrderNumber}`, 350, y + 12, { align: "right" });
    }
    doc.fillColor("#000000");
    y += 30;

    // Customer
    y = drawCustomerBlock(doc, data.customer, y);

    // Vehicle
    if (data.vehicle) {
      drawVehicleBlock(doc, data.vehicle, y);
    }

    y += 15;

    // Hourly rate info
    doc.fontSize(8).font("Helvetica").fillColor("#666666")
      .text(`Stundensatz: CHF ${formatCHF(data.hourlyRate)} exkl. MwSt`, 50, y);
    doc.fillColor("#000000");
    y += 20;

    // Positions table
    y = drawPositionsTable(doc, data.positions, y);

    // Totals
    y = drawTotals(doc, data.subtotal, data.vatRate, data.vatAmount, data.total, y + 10);

    // Payment terms
    if (data.paymentTerms) {
      doc.fontSize(9).font("Helvetica").fillColor("#666666")
        .text(`Zahlungsbedingungen: ${data.paymentTerms}`, 50, y);
      y += 16;
    }

    // Notes
    if (data.notes) {
      y = drawNotes(doc, data.notes, y + 5);
    }

    // Footer (above QR bill)
    doc.fontSize(7).font("Helvetica").fillColor("#999999");
    doc.text(`${COMPANY.name} | ${COMPANY.address}, ${COMPANY.zip} ${COMPANY.city} | ${COMPANY.phone} | ${COMPANY.email}`, 50, 620, { align: "center", width: 495 });

    // Swiss QR Bill on a new page
    doc.addPage();

    try {
      const qrData: any = {
        currency: "CHF",
        amount: data.total / 100,
        creditor: {
          name: COMPANY.name,
          address: COMPANY.address,
          zip: parseInt(COMPANY.zip),
          city: COMPANY.city,
          account: COMPANY.iban.replace(/\s/g, ""),
          country: "CH",
        },
        debtor: {
          name: data.customer.company || data.customer.name,
          address: data.customer.address || "",
          zip: parseInt(data.customer.zip || "0"),
          city: data.customer.city || "",
          country: "CH",
        },
      };

      if (data.qrReference) {
        qrData.reference = data.qrReference;
      }

      const qrBill = new SwissQRBill(qrData);
      qrBill.attachTo(doc);
    } catch (e: any) {
      // If QR bill generation fails, add a note instead
      doc.fontSize(10).font("Helvetica").fillColor("#cc0000")
        .text("QR-Zahlungsteil konnte nicht generiert werden.", 50, 400);
      doc.fontSize(8).fillColor("#666666")
        .text(`Bitte überweisen Sie CHF ${formatCHF(data.total)} auf IBAN: ${COMPANY.iban}`, 50, 420);
      doc.text(`Referenz: ${data.invoiceNumber}`, 50, 435);
      console.error("[PdfService] QR Bill generation error:", e.message);
    }

    doc.end();
  });
}
