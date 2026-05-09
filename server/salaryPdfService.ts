/**
 * Salary PDF Generation Service (Lohnabrechnung)
 * Swiss-style salary statement with company header, gross/deductions/net breakdown
 */
import PDFDocument from "pdfkit";

// ─── Types ──────────────────────────────────────────────────────────────────
interface CompanyInfo {
  name: string;
  address: string;
  zip: string;
  city: string;
  phone: string;
  email: string;
  uid: string; // MwSt-Nummer
}

interface EmployeeInfo {
  name: string;
  department?: string | null;
  ahvNr?: string | null;
  role: string;
}

interface SalaryData {
  month: string; // YYYY-MM
  employmentType: "stundenlohn" | "monatslohn";
  workedHours: string;
  targetHours: string;
  overtimeHours: string;
  hourlyRate?: string | null;
  monthlySalary?: string | null;
  overtimeMultiplier?: string | null;
  grossSalary: string;
  ahvDeduction: string;
  alvDeduction: string;
  bvgDeduction: string;
  nbuDeduction: string;
  ktgDeduction: string;
  otherDeductions: string;
  additionalDeductionDetails?: { name: string; amount: string }[];
  totalDeductions: string;
  netSalary: string;
  ahvRate?: string;
  alvRate?: string;
}

export interface SalaryPdfInput {
  company: CompanyInfo;
  employee: EmployeeInfo;
  salary: SalaryData;
}

// ─── Helpers ────────────────────────────────────────────────────────────────
function formatCHF(value: string | number): string {
  const num = typeof value === "string" ? parseFloat(value) : value;
  return `CHF ${num.toLocaleString("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatMonth(month: string): string {
  const [year, m] = month.split("-");
  const months = [
    "Januar", "Februar", "März", "April", "Mai", "Juni",
    "Juli", "August", "September", "Oktober", "November", "Dezember",
  ];
  return `${months[parseInt(m, 10) - 1]} ${year}`;
}

function formatHours(hours: string): string {
  return `${parseFloat(hours).toFixed(1)} Std.`;
}

// ─── PDF Generation ─────────────────────────────────────────────────────────
export async function generateSalaryPdf(input: SalaryPdfInput): Promise<Buffer> {
  const { company, employee, salary } = input;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const pageWidth = doc.page.width - 100; // margins
    const rightCol = doc.page.width - 50;

    // ─── Company Header ───────────────────────────────────────────────
    doc.fontSize(16).font("Helvetica-Bold").text(company.name, 50, 50);
    doc.fontSize(9).font("Helvetica")
      .text(company.address, 50, 70)
      .text(`${company.zip} ${company.city}`, 50, 82)
      .text(`Tel: ${company.phone}`, 50, 94)
      .text(`E-Mail: ${company.email}`, 50, 106);
    if (company.uid) {
      doc.text(`UID: ${company.uid}`, 50, 118);
    }

    // ─── Title ────────────────────────────────────────────────────────
    const titleY = 150;
    doc.fontSize(18).font("Helvetica-Bold")
      .text("Lohnabrechnung", 50, titleY);
    doc.fontSize(12).font("Helvetica")
      .text(formatMonth(salary.month), 50, titleY + 25);

    // ─── Employee Info ────────────────────────────────────────────────
    const empY = titleY + 60;
    doc.fontSize(10).font("Helvetica-Bold").text("Mitarbeiter", 50, empY);
    doc.moveTo(50, empY + 14).lineTo(rightCol, empY + 14).lineWidth(0.5).stroke("#cccccc");

    let y = empY + 22;
    const labelX = 50;
    const valueX = 200;

    doc.font("Helvetica").fontSize(9);
    doc.text("Name:", labelX, y);
    doc.text(employee.name, valueX, y);
    y += 16;

    if (employee.department) {
      doc.text("Abteilung:", labelX, y);
      doc.text(employee.department, valueX, y);
      y += 16;
    }

    doc.text("Funktion:", labelX, y);
    const roleLabels: Record<string, string> = {
      mitarbeiter: "Mitarbeiter",
      werkstatt: "Werkstatt-Mechaniker",
      werkstattchef: "Werkstattchef",
      hr: "HR",
      buchhalter: "Buchhalter",
      admin: "Administrator",
      geschaeftsfuehrer: "Geschäftsführer",
    };
    doc.text(roleLabels[employee.role] || employee.role, valueX, y);
    y += 16;

    doc.text("Beschäftigungsart:", labelX, y);
    doc.text(salary.employmentType === "stundenlohn" ? "Stundenlohn" : "Monatslohn", valueX, y);
    y += 16;

    if (employee.ahvNr) {
      doc.text("AHV-Nr:", labelX, y);
      doc.text(employee.ahvNr, valueX, y);
      y += 16;
    }

    // ─── Arbeitszeit ──────────────────────────────────────────────────
    y += 10;
    doc.fontSize(10).font("Helvetica-Bold").text("Arbeitszeit", 50, y);
    doc.moveTo(50, y + 14).lineTo(rightCol, y + 14).lineWidth(0.5).stroke("#cccccc");
    y += 22;

    doc.font("Helvetica").fontSize(9);
    doc.text("Soll-Stunden:", labelX, y);
    doc.text(formatHours(salary.targetHours), valueX, y);
    y += 16;

    doc.text("Ist-Stunden:", labelX, y);
    doc.text(formatHours(salary.workedHours), valueX, y);
    y += 16;

    doc.text("Überstunden:", labelX, y);
    const overtime = parseFloat(salary.overtimeHours);
    doc.text(formatHours(salary.overtimeHours), valueX, y);
    if (overtime > 0 && salary.overtimeMultiplier) {
      doc.text(`(× ${salary.overtimeMultiplier})`, valueX + 80, y);
    }
    y += 16;

    // ─── Bruttolohn ───────────────────────────────────────────────────
    y += 10;
    doc.fontSize(10).font("Helvetica-Bold").text("Bruttolohn", 50, y);
    doc.moveTo(50, y + 14).lineTo(rightCol, y + 14).lineWidth(0.5).stroke("#cccccc");
    y += 22;

    doc.font("Helvetica").fontSize(9);

    if (salary.employmentType === "stundenlohn" && salary.hourlyRate) {
      const regularHours = Math.min(parseFloat(salary.workedHours), parseFloat(salary.targetHours));
      const regularPay = regularHours * parseFloat(salary.hourlyRate);
      doc.text(`Grundlohn (${regularHours.toFixed(1)} Std. × CHF ${parseFloat(salary.hourlyRate).toFixed(2)})`, labelX, y);
      doc.text(formatCHF(regularPay), rightCol - 100, y, { width: 100, align: "right" });
      y += 16;

      if (overtime > 0) {
        const overtimePay = parseFloat(salary.grossSalary) - regularPay;
        doc.text(`Überstunden (${overtime.toFixed(1)} Std. × CHF ${parseFloat(salary.hourlyRate).toFixed(2)} × ${salary.overtimeMultiplier || "1.25"})`, labelX, y);
        doc.text(formatCHF(overtimePay), rightCol - 100, y, { width: 100, align: "right" });
        y += 16;
      }
    } else if (salary.monthlySalary) {
      doc.text("Monatslohn:", labelX, y);
      doc.text(formatCHF(salary.monthlySalary), rightCol - 100, y, { width: 100, align: "right" });
      y += 16;

      if (overtime > 0) {
        const overtimePay = parseFloat(salary.grossSalary) - parseFloat(salary.monthlySalary);
        doc.text(`Überstunden-Zuschlag:`, labelX, y);
        doc.text(formatCHF(overtimePay), rightCol - 100, y, { width: 100, align: "right" });
        y += 16;
      }
    }

    // Gross total line
    doc.moveTo(rightCol - 150, y).lineTo(rightCol, y).lineWidth(0.5).stroke("#333333");
    y += 6;
    doc.font("Helvetica-Bold").fontSize(10);
    doc.text("Bruttolohn Total:", labelX, y);
    doc.text(formatCHF(salary.grossSalary), rightCol - 100, y, { width: 100, align: "right" });
    y += 20;

    // ─── Abzüge ───────────────────────────────────────────────────────
    y += 5;
    doc.fontSize(10).font("Helvetica-Bold").text("Abzüge (Arbeitnehmeranteil)", 50, y);
    doc.moveTo(50, y + 14).lineTo(rightCol, y + 14).lineWidth(0.5).stroke("#cccccc");
    y += 22;

    doc.font("Helvetica").fontSize(9);

    const ahvRate = salary.ahvRate ? `${parseFloat(salary.ahvRate).toFixed(1)}%` : "5.3%";
    doc.text(`AHV/IV/EO (${ahvRate}):`, labelX, y);
    doc.text(`- ${formatCHF(salary.ahvDeduction)}`, rightCol - 100, y, { width: 100, align: "right" });
    y += 16;

    const alvRate = salary.alvRate ? `${parseFloat(salary.alvRate).toFixed(1)}%` : "1.1%";
    doc.text(`ALV (${alvRate}):`, labelX, y);
    doc.text(`- ${formatCHF(salary.alvDeduction)}`, rightCol - 100, y, { width: 100, align: "right" });
    y += 16;

    if (parseFloat(salary.bvgDeduction) > 0) {
      doc.text("BVG (Pensionskasse):", labelX, y);
      doc.text(`- ${formatCHF(salary.bvgDeduction)}`, rightCol - 100, y, { width: 100, align: "right" });
      y += 16;
    }

    if (parseFloat(salary.nbuDeduction) > 0) {
      doc.text("NBU (Nichtberufsunfall):", labelX, y);
      doc.text(`- ${formatCHF(salary.nbuDeduction)}`, rightCol - 100, y, { width: 100, align: "right" });
      y += 16;
    }

    if (parseFloat(salary.ktgDeduction) > 0) {
      doc.text("KTG (Krankentaggeld):", labelX, y);
      doc.text(`- ${formatCHF(salary.ktgDeduction)}`, rightCol - 100, y, { width: 100, align: "right" });
      y += 16;
    }

    // Additional deductions
    if (salary.additionalDeductionDetails && salary.additionalDeductionDetails.length > 0) {
      for (const d of salary.additionalDeductionDetails) {
        doc.text(`${d.name}:`, labelX, y);
        doc.text(`- ${formatCHF(d.amount)}`, rightCol - 100, y, { width: 100, align: "right" });
        y += 16;
      }
    }

    // Total deductions line
    doc.moveTo(rightCol - 150, y).lineTo(rightCol, y).lineWidth(0.5).stroke("#333333");
    y += 6;
    doc.font("Helvetica-Bold").fontSize(10);
    doc.text("Total Abzüge:", labelX, y);
    doc.text(`- ${formatCHF(salary.totalDeductions)}`, rightCol - 100, y, { width: 100, align: "right" });
    y += 25;

    // ─── Nettolohn ────────────────────────────────────────────────────
    // Draw a highlighted box for net salary
    doc.rect(45, y - 5, pageWidth + 10, 35).fill("#f0f0f0");
    doc.fill("#000000");
    doc.fontSize(13).font("Helvetica-Bold");
    doc.text("Nettolohn (Auszahlung):", labelX, y + 5);
    doc.text(formatCHF(salary.netSalary), rightCol - 120, y + 5, { width: 120, align: "right" });
    y += 45;

    // ─── Footer ───────────────────────────────────────────────────────
    doc.fontSize(8).font("Helvetica").fillColor("#666666");
    doc.text(
      "Diese Lohnabrechnung wurde maschinell erstellt und ist ohne Unterschrift gültig.",
      50,
      y + 10,
    );
    doc.text(
      `Erstellt am: ${new Date().toLocaleDateString("de-CH")}`,
      50,
      y + 22,
    );

    // Page footer
    const footerY = doc.page.height - 40;
    doc.fontSize(7).fillColor("#999999");
    doc.text(
      `${company.name} | ${company.address}, ${company.zip} ${company.city} | ${company.email} | ${company.uid}`,
      50,
      footerY,
      { width: pageWidth, align: "center" },
    );

    doc.end();
  });
}
