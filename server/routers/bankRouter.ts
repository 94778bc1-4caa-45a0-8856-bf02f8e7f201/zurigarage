import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  protectedProcedure,
  financeProcedure,
  adminProcedure,
  ownerProcedure,
} from "../_core/trpc";
import { router } from "../_core/trpc";
import {
  createBankImportLog,
  updateBankImportLog,
  listBankImportLogs,
  createBankTransaction,
  createBankTransactionsBatch,
  listBankTransactions,
  getBankTransactionById,
  updateBankTransactionMatch,
  findDuplicateTransaction,
  createPaymentMatch,
  listPaymentMatches,
  deletePaymentMatch,
  getSalarySettings,
  listAllSalarySettings,
  createSalarySetting,
  updateSalarySetting,
  createSalaryRecord,
  getSalaryRecord,
  listSalaryRecords,
  listSalaryRecordsByUser,
  updateSalaryRecord,
  deleteSalaryRecord,
  getStaffUsers,
} from "../db";
import { detectAndParse, type ParsedTransaction } from "../bankParser";
import { getDb } from "../db";
import { invoices, customers, bankTransactions as bankTxTable, users, companySettings as companySettingsTable } from "../../drizzle/schema";
import type { InsertBankTransaction } from "../../drizzle/schema";
import { eq, and, or, like, sql, inArray } from "drizzle-orm";

// ─── Matching Engine ─────────────────────────────────────────────────────────

interface MatchSuggestion {
  transactionId: number;
  invoiceId: number;
  invoiceNumber: string;
  customerName: string;
  invoiceTotal: number;
  matchedAmount: number;
  matchType: "auto_reference" | "auto_amount";
  confidence: number;
}

async function runMatchingEngine(bankAccountId?: number): Promise<MatchSuggestion[]> {
  const db = await getDb();
  if (!db) return [];

  // Get unmatched transactions (credits only - incoming payments)
  const unmatchedTxns = await db.select().from(bankTxTable)
    .where(and(
      eq(bankTxTable.matchStatus, "unmatched"),
      eq(bankTxTable.creditDebit, "credit"),
      bankAccountId ? eq(bankTxTable.bankAccountId, bankAccountId) : undefined,
    ))
    .limit(200);

  if (unmatchedTxns.length === 0) return [];

  // Get open invoices (versendet, ueberfaellig, teilbezahlt)
  const openInvoices = await db.select({
    id: invoices.id,
    invoiceNumber: invoices.invoiceNumber,
    total: invoices.total,
    paidAmount: invoices.paidAmount,
    qrReference: invoices.qrReference,
    customerId: invoices.customerId,
    status: invoices.status,
  }).from(invoices)
    .where(sql`${invoices.status} IN ('versendet', 'ueberfaellig', 'teilbezahlt')`);

  if (openInvoices.length === 0) return [];

  // Get customer names for fuzzy matching
    const customerIds = Array.from(new Set(openInvoices.map(i => i.customerId)));
  const customerRows = customerIds.length > 0
    ? await db.select({ id: customers.id, firstName: customers.firstName, lastName: customers.lastName, companyName: customers.companyName })
        .from(customers)
        .where(inArray(customers.id, customerIds))
    : [];
  const customerMap = new Map(customerRows.map(c => [c.id, { ...c, fullName: `${c.firstName} ${c.lastName}`.trim() }]));

  const suggestions: MatchSuggestion[] = [];

  for (const txn of unmatchedTxns) {
    const txnAmount = Math.round(parseFloat(txn.amount) * 100); // Convert to Rappen

    // 1. Try QR reference matching (highest confidence)
    if (txn.paymentReference) {
      const ref = txn.paymentReference.replace(/\s/g, "");
      for (const inv of openInvoices) {
        if (inv.qrReference && inv.qrReference.replace(/\s/g, "") === ref) {
          const remaining = inv.total - inv.paidAmount;
          suggestions.push({
            transactionId: txn.id,
            invoiceId: inv.id,
            invoiceNumber: inv.invoiceNumber,
            customerName: customerMap.get(inv.customerId)?.fullName || "Unbekannt",
            invoiceTotal: inv.total,
            matchedAmount: Math.min(txnAmount, remaining),
            matchType: "auto_reference",
            confidence: 95,
          });
          break;
        }
      }
    }

    // 2. Try invoice number in remittance info
    if (txn.remittanceInfo && !suggestions.find(s => s.transactionId === txn.id)) {
      const info = txn.remittanceInfo.toUpperCase();
      for (const inv of openInvoices) {
        if (info.includes(inv.invoiceNumber.toUpperCase())) {
          const remaining = inv.total - inv.paidAmount;
          suggestions.push({
            transactionId: txn.id,
            invoiceId: inv.id,
            invoiceNumber: inv.invoiceNumber,
            customerName: customerMap.get(inv.customerId)?.fullName || "Unbekannt",
            invoiceTotal: inv.total,
            matchedAmount: Math.min(txnAmount, remaining),
            matchType: "auto_reference",
            confidence: 85,
          });
          break;
        }
      }
    }

    // 3. Try amount + counterparty name matching (lower confidence)
    if (!suggestions.find(s => s.transactionId === txn.id) && txn.counterpartyName) {
      const counterparty = txn.counterpartyName.toLowerCase();
      for (const inv of openInvoices) {
        const remaining = inv.total - inv.paidAmount;
        if (Math.abs(txnAmount - remaining) <= 5) { // Within 5 Rappen tolerance
          const customer = customerMap.get(inv.customerId);
          if (customer) {
            const name = (customer.fullName || "").toLowerCase();
            const company = (customer.companyName || "").toLowerCase();
            if (
              (name && counterparty.includes(name)) ||
              (company && counterparty.includes(company)) ||
              (name && name.includes(counterparty))
            ) {
              suggestions.push({
                transactionId: txn.id,
                invoiceId: inv.id,
                invoiceNumber: inv.invoiceNumber,
                customerName: customer.fullName || "Unbekannt",
                invoiceTotal: inv.total,
                matchedAmount: txnAmount,
                matchType: "auto_amount",
                confidence: 65,
              });
              break;
            }
          }
        }
      }
    }
  }

  return suggestions;
}

// ─── Router ──────────────────────────────────────────────────────────────────

export const bankRouter = router({
  // ─── Import ──────────────────────────────────────────────────────────────
  importStatement: financeProcedure
    .input(z.object({
      bankAccountId: z.number(),
      fileName: z.string(),
      fileContent: z.string(), // Base64 or raw text
    }))
    .mutation(async ({ input, ctx }) => {
      // Decode if base64
      let content: string;
      try {
        content = Buffer.from(input.fileContent, "base64").toString("utf-8");
        // If it doesn't look like text, use raw
        if (content.includes("\ufffd")) content = input.fileContent;
      } catch {
        content = input.fileContent;
      }

      // Create import log
      const logId = await createBankImportLog({
        bankAccountId: input.bankAccountId,
        fileName: input.fileName,
        fileFormat: "camt053", // Will be updated
        status: "processing",
        importedBy: ctx.user.id,
      });

      try {
        // Parse the file
        const result = detectAndParse(content, input.fileName);

        // Update format
        await updateBankImportLog(logId, { fileFormat: result.format });

        // Check for duplicates and insert
        let imported = 0;
        let duplicates = 0;

        for (const txn of result.transactions) {
          const existing = await findDuplicateTransaction(
            input.bankAccountId,
            txn.bookingDate,
            txn.amount,
            txn.paymentReference || null,
          );

          if (existing) {
            duplicates++;
            continue;
          }

          await createBankTransaction({
            bankAccountId: input.bankAccountId,
            importLogId: logId,
            bookingDate: txn.bookingDate,
            valueDate: txn.valueDate,
            amount: txn.amount,
            currency: txn.currency,
            creditDebit: txn.creditDebit,
            counterpartyName: txn.counterpartyName,
            counterpartyIban: txn.counterpartyIban,
            paymentReference: txn.paymentReference,
            remittanceInfo: txn.remittanceInfo,
            endToEndId: txn.endToEndId,
            bankTransactionCode: txn.bankTransactionCode,
          });
          imported++;
        }

        await updateBankImportLog(logId, {
          status: "completed",
          transactionCount: imported,
          duplicateCount: duplicates,
          errorCount: result.errors.length,
          errorDetails: result.errors.length > 0 ? JSON.stringify(result.errors) : null,
        });

        return {
          logId,
          imported,
          duplicates,
          errors: result.errors,
          format: result.format,
        };
      } catch (e: any) {
        await updateBankImportLog(logId, {
          status: "failed",
          errorDetails: JSON.stringify([e.message]),
        });
        throw new TRPCError({ code: "BAD_REQUEST", message: `Import fehlgeschlagen: ${e.message}` });
      }
    }),

  // Preview import without saving
  previewImport: financeProcedure
    .input(z.object({
      fileName: z.string(),
      fileContent: z.string(),
    }))
    .mutation(async ({ input }) => {
      let content: string;
      try {
        content = Buffer.from(input.fileContent, "base64").toString("utf-8");
        if (content.includes("\ufffd")) content = input.fileContent;
      } catch {
        content = input.fileContent;
      }
      const result = detectAndParse(content, input.fileName);
      return {
        transactions: result.transactions.slice(0, 100), // Limit preview
        totalCount: result.transactions.length,
        errors: result.errors,
        format: result.format,
      };
    }),

  // ─── Transactions ────────────────────────────────────────────────────────
  listTransactions: financeProcedure
    .input(z.object({
      bankAccountId: z.number().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      matchStatus: z.string().optional(),
      creditDebit: z.string().optional(),
      search: z.string().optional(),
      limit: z.number().default(50),
      offset: z.number().default(0),
    }))
    .query(async ({ input }) => {
      return listBankTransactions(input);
    }),

  getTransaction: financeProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      return getBankTransactionById(input.id);
    }),

  // ─── Import Logs ─────────────────────────────────────────────────────────
  listImportLogs: financeProcedure
    .input(z.object({ bankAccountId: z.number().optional() }))
    .query(async ({ input }) => {
      return listBankImportLogs(input.bankAccountId);
    }),

  // ─── Matching ────────────────────────────────────────────────────────────
  runMatching: financeProcedure
    .input(z.object({ bankAccountId: z.number().optional() }))
    .mutation(async ({ input }) => {
      const suggestions = await runMatchingEngine(input.bankAccountId);
      return { suggestions, count: suggestions.length };
    }),

  applyMatch: financeProcedure
    .input(z.object({
      transactionId: z.number(),
      invoiceId: z.number(),
      matchedAmount: z.number(), // in Rappen
      matchType: z.enum(["auto_reference", "auto_amount", "manual"]),
      confidence: z.number().default(100),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Create match record
      await createPaymentMatch({
        bankTransactionId: input.transactionId,
        invoiceId: input.invoiceId,
        matchedAmount: (input.matchedAmount / 100).toFixed(2),
        matchType: input.matchType,
        confidence: input.confidence,
        matchedBy: ctx.user.id,
      });

      // Update transaction status
      await updateBankTransactionMatch(input.transactionId, input.matchType === "manual" ? "manual_matched" : "auto_matched", input.invoiceId);

      // Update invoice paid amount
      const [inv] = await db.select().from(invoices).where(eq(invoices.id, input.invoiceId)).limit(1);
      if (inv) {
        const newPaid = inv.paidAmount + input.matchedAmount;
        const newStatus = newPaid >= inv.total ? "bezahlt" : "teilbezahlt";
        await db.update(invoices).set({
          paidAmount: newPaid,
          status: newStatus,
          paidAt: newPaid >= inv.total ? new Date() : undefined,
          paymentMethod: "banküberweisung",
        }).where(eq(invoices.id, input.invoiceId));
      }

      return { success: true };
    }),

  ignoreTransaction: financeProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await updateBankTransactionMatch(input.id, "ignored");
      return { success: true };
    }),

  unmatchTransaction: financeProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await updateBankTransactionMatch(input.id, "unmatched", undefined);
      // TODO: also revert invoice paidAmount if needed
      return { success: true };
    }),

  // ─── Salary Settings ─────────────────────────────────────────────────────
  getSalarySettings: ownerProcedure
    .input(z.object({ userId: z.number() }))
    .query(async ({ input }) => {
      return getSalarySettings(input.userId);
    }),

  listAllSalarySettings: ownerProcedure
    .query(async () => {
      return listAllSalarySettings();
    }),

  saveSalarySettings: ownerProcedure
    .input(z.object({
      userId: z.number(),
      employmentType: z.enum(["stundenlohn", "monatslohn"]),
      hourlyRate: z.string().optional(),
      monthlySalary: z.string().optional(),
      targetHoursPerMonth: z.string().default("173.33"),
      overtimeMultiplier: z.string().default("1.25"),
      ahvRate: z.string().default("5.300"),
      alvRate: z.string().default("1.100"),
      bvgDeduction: z.string().default("0"),
      nbuDeduction: z.string().default("0"),
      ktgDeduction: z.string().default("0"),
      additionalDeductions: z.string().optional(),
      validFrom: z.string(),
    }))
    .mutation(async ({ input }) => {
      const id = await createSalarySetting(input);
      return { id };
    }),

  // ─── Salary Records ──────────────────────────────────────────────────────
  calculateSalary: ownerProcedure
    .input(z.object({
      userId: z.number(),
      month: z.string(), // YYYY-MM
    }))
    .mutation(async ({ input }) => {
      const settings = await getSalarySettings(input.userId);
      if (!settings) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Keine Lohneinstellungen für diesen Mitarbeiter gefunden" });
      }

      // Get worked hours from attendance sessions for the month
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const monthStart = `${input.month}-01`;
      const monthEnd = `${input.month}-31`;

      // Sum attendance hours from attendance_sessions
      const [hoursResult] = await db.execute(
        sql`SELECT COALESCE(SUM(TIMESTAMPDIFF(MINUTE, clockIn, COALESCE(clockOut, NOW())) - COALESCE(breakMinutes, 0)), 0) as totalMinutes
            FROM attendance_sessions
            WHERE userId = ${input.userId}
            AND DATE(clockIn) BETWEEN ${monthStart} AND ${monthEnd}`
      );
      const totalMinutes = (hoursResult as any)?.[0]?.totalMinutes || 0;
      const workedHours = totalMinutes / 60;

      const targetHours = parseFloat(settings.targetHoursPerMonth || "173.33");
      const overtimeHours = Math.max(0, workedHours - targetHours);

      // Calculate gross salary
      let grossSalary: number;
      if (settings.employmentType === "stundenlohn") {
        const hourlyRate = parseFloat(settings.hourlyRate || "0");
        const overtimeMultiplier = parseFloat(settings.overtimeMultiplier || "1.25");
        const regularHours = Math.min(workedHours, targetHours);
        grossSalary = (regularHours * hourlyRate) + (overtimeHours * hourlyRate * overtimeMultiplier);
      } else {
        const monthlySalary = parseFloat(settings.monthlySalary || "0");
        const overtimeMultiplier = parseFloat(settings.overtimeMultiplier || "1.25");
        const hourlyEquivalent = monthlySalary / targetHours;
        grossSalary = monthlySalary + (overtimeHours * hourlyEquivalent * overtimeMultiplier);
      }

      // Calculate deductions
      const ahvRate = parseFloat(settings.ahvRate || "5.3") / 100;
      const alvRate = parseFloat(settings.alvRate || "1.1") / 100;
      const ahvDeduction = grossSalary * ahvRate;
      const alvDeduction = grossSalary * alvRate;
      const bvgDeduction = parseFloat(settings.bvgDeduction || "0");
      const nbuDeduction = parseFloat(settings.nbuDeduction || "0");
      const ktgDeduction = parseFloat(settings.ktgDeduction || "0");

      // Additional deductions
      let otherDeductions = 0;
      if (settings.additionalDeductions) {
        try {
          const extras = JSON.parse(settings.additionalDeductions);
          otherDeductions = extras.reduce((sum: number, d: any) => sum + (parseFloat(d.amount) || 0), 0);
        } catch {}
      }

      const totalDeductions = ahvDeduction + alvDeduction + bvgDeduction + nbuDeduction + ktgDeduction + otherDeductions;
      const netSalary = grossSalary - totalDeductions;

      // Check if record already exists
      const existing = await getSalaryRecord(input.userId, input.month);
      if (existing) {
        await updateSalaryRecord(existing.id, {
          workedHours: workedHours.toFixed(2),
          targetHours: targetHours.toFixed(2),
          overtimeHours: overtimeHours.toFixed(2),
          grossSalary: grossSalary.toFixed(2),
          ahvDeduction: ahvDeduction.toFixed(2),
          alvDeduction: alvDeduction.toFixed(2),
          bvgDeduction: bvgDeduction.toFixed(2),
          nbuDeduction: nbuDeduction.toFixed(2),
          ktgDeduction: ktgDeduction.toFixed(2),
          otherDeductions: otherDeductions.toFixed(2),
          totalDeductions: totalDeductions.toFixed(2),
          netSalary: netSalary.toFixed(2),
        });
        return { id: existing.id, updated: true };
      }

      const id = await createSalaryRecord({
        userId: input.userId,
        month: input.month,
        workedHours: workedHours.toFixed(2),
        targetHours: targetHours.toFixed(2),
        overtimeHours: overtimeHours.toFixed(2),
        grossSalary: grossSalary.toFixed(2),
        ahvDeduction: ahvDeduction.toFixed(2),
        alvDeduction: alvDeduction.toFixed(2),
        bvgDeduction: bvgDeduction.toFixed(2),
        nbuDeduction: nbuDeduction.toFixed(2),
        ktgDeduction: ktgDeduction.toFixed(2),
        otherDeductions: otherDeductions.toFixed(2),
        totalDeductions: totalDeductions.toFixed(2),
        netSalary: netSalary.toFixed(2),
      });

      return { id, updated: false };
    }),

  listSalaryRecords: ownerProcedure
    .input(z.object({ month: z.string() }))
    .query(async ({ input }) => {
      return listSalaryRecords(input.month);
    }),

  listSalaryRecordsByUser: ownerProcedure
    .input(z.object({ userId: z.number() }))
    .query(async ({ input }) => {
      return listSalaryRecordsByUser(input.userId);
    }),

  updateSalaryStatus: ownerProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["entwurf", "freigegeben", "ausbezahlt"]),
    }))
    .mutation(async ({ ctx, input }) => {
      await updateSalaryRecord(input.id, {
        status: input.status,
        approvedBy: ctx.user.id,
      });
      return { success: true };
    }),

  deleteSalaryRecord: ownerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await deleteSalaryRecord(input.id);
      return { success: true };
    }),

  // Staff list for salary management
  getStaffList: ownerProcedure
    .query(async () => {
      return getStaffUsers();
    }),

  // Generate salary PDF
  generateSalaryPdf: ownerProcedure
    .input(z.object({
      userId: z.number(),
      month: z.string(),
    }))
    .mutation(async ({ input }) => {
      const { generateSalaryPdf } = await import("../salaryPdfService");
      const { storagePut } = await import("../storage");

      const record = await getSalaryRecord(input.userId, input.month);
      if (!record) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Keine Lohnabrechnung f\u00fcr diesen Monat gefunden" });
      }

      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      const [user] = await db.select().from(users).where(eq(users.id, input.userId)).limit(1);
      if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "Mitarbeiter nicht gefunden" });

      const settings = await getSalarySettings(input.userId);
      const [companyRow] = await db.select().from(companySettingsTable).limit(1);
      const company = companyRow || { companyName: "Z\u00fcri Garage", street: "", plz: "", city: "Z\u00fcrich", phone: "", email: "", mwstNr: "" };

      let additionalDeductionDetails: { name: string; amount: string }[] = [];
      if (settings?.additionalDeductions) {
        try { additionalDeductionDetails = JSON.parse(settings.additionalDeductions); } catch {}
      }

      const pdfBuffer = await generateSalaryPdf({
        company: {
          name: company.companyName || "Z\u00fcri Garage",
          address: company.street || "",
          zip: company.plz || "",
          city: company.city || "Z\u00fcrich",
          phone: company.phone || "",
          email: company.email || "",
          uid: company.mwstNr || "",
        },
        employee: {
          name: user.name || "Unbekannt",
          department: user.department,
          ahvNr: null,
          role: user.role,
        },
        salary: {
          month: input.month,
          employmentType: (settings?.employmentType as "stundenlohn" | "monatslohn") || "stundenlohn",
          workedHours: record.workedHours,
          targetHours: record.targetHours,
          overtimeHours: record.overtimeHours,
          hourlyRate: settings?.hourlyRate,
          monthlySalary: settings?.monthlySalary,
          overtimeMultiplier: settings?.overtimeMultiplier,
          grossSalary: record.grossSalary,
          ahvDeduction: record.ahvDeduction,
          alvDeduction: record.alvDeduction,
          bvgDeduction: record.bvgDeduction,
          nbuDeduction: record.nbuDeduction,
          ktgDeduction: record.ktgDeduction,
          otherDeductions: record.otherDeductions,
          additionalDeductionDetails,
          totalDeductions: record.totalDeductions,
          netSalary: record.netSalary,
          ahvRate: settings?.ahvRate || undefined,
          alvRate: settings?.alvRate || undefined,
        },
      });

      const fileKey = `salary-pdfs/${input.userId}-${input.month}-${Date.now()}.pdf`;
      const { url } = await storagePut(fileKey, pdfBuffer, "application/pdf");
      return { url, filename: `Lohnabrechnung-${input.month}-${user.name || input.userId}.pdf` };
    }),
});
