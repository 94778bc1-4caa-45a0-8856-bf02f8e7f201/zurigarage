import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  financeProcedure,
  ownerProcedure,
  adminProcedure,
  hrProcedure,
} from "../_core/trpc";
import { router } from "../_core/trpc";
import {
  listDunningSettings,
  getDunningSettingByLevel,
  upsertDunningSetting,
  createDunningRecord,
  listDunningRecordsByInvoice,
  listDunningRecordsByCustomer,
  listAllDunningRecords,
  getLatestDunningForInvoice,
  getOverdueInvoicesForDunning,
  getVacationBalance,
  upsertVacationBalance,
  listVacationBalancesByYear,
  countUsedVacationDays,
  getDb,
} from "../db";
import { sendEmail } from "../emailService";
import { sendSMS } from "../notifications";
import {
  invoices,
  customers,
  dunningRecords,
  users,
  workOrders,
  workOrderTimeLogs,
  bankTransactions,
  salaryRecords,
} from "../../drizzle/schema";
import { eq, and, sql, gte, lte, desc, between } from "drizzle-orm";

export const dunningRouter = router({
  // ─── Dunning Settings ─────────────────────────────────────────────────
  listSettings: financeProcedure.query(async () => {
    return listDunningSettings();
  }),

  updateSetting: financeProcedure
    .input(z.object({
      level: z.number().min(1).max(3),
      daysAfterDue: z.number().min(1),
      fee: z.number().min(0),
      newPaymentDays: z.number().min(1),
      emailSubject: z.string().optional(),
      emailBody: z.string().optional(),
      smsText: z.string().optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ input }) => {
      await upsertDunningSetting(input);
      return { success: true };
    }),

  // ─── Dunning History (all records) ────────────────────────────────────
  getDunningHistory: financeProcedure
    .input(z.object({ limit: z.number().min(1).max(200).default(50) }).optional())
    .query(async ({ input }) => {
      return listAllDunningRecords(input?.limit ?? 50);
    }),

  // ─── Dunning Records ──────────────────────────────────────────────────
  listByInvoice: financeProcedure
    .input(z.object({ invoiceId: z.number() }))
    .query(async ({ input }) => {
      return listDunningRecordsByInvoice(input.invoiceId);
    }),

  listByCustomer: financeProcedure
    .input(z.object({ customerId: z.number() }))
    .query(async ({ input }) => {
      return listDunningRecordsByCustomer(input.customerId);
    }),

  // ─── Get overdue invoices needing dunning ─────────────────────────────
  getOverdueInvoices: financeProcedure.query(async () => {
    return getOverdueInvoicesForDunning();
  }),

  // ─── Send dunning for a specific invoice ──────────────────────────────
  sendDunning: financeProcedure
    .input(z.object({
      invoiceId: z.number(),
      channel: z.enum(["email", "sms", "manual"]),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      // Get invoice with customer
      const invoiceRows = await db.select()
        .from(invoices)
        .where(eq(invoices.id, input.invoiceId))
        .limit(1);
      if (!invoiceRows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Rechnung nicht gefunden" });
      const invoice = invoiceRows[0];

      const customerRows = await db.select()
        .from(customers)
        .where(eq(customers.id, invoice.customerId))
        .limit(1);
      if (!customerRows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Kunde nicht gefunden" });
      const customer = customerRows[0];

      // Determine dunning level
      const latestDunning = await getLatestDunningForInvoice(input.invoiceId);
      const nextLevel = latestDunning ? Math.min(latestDunning.level + 1, 3) : 1;

      // Get settings for this level
      const settings = await getDunningSettingByLevel(nextLevel);
      if (!settings) throw new TRPCError({ code: "NOT_FOUND", message: `Mahnungs-Einstellungen für Stufe ${nextLevel} nicht gefunden` });

      const customerName = customer.companyName || `${customer.firstName} ${customer.lastName}`;
      const amount = (Number(invoice.total) / 100).toFixed(2);
      const dueDate = invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString("de-CH") : "unbekannt";

      // Calculate new due date
      const newDueDate = new Date();
      newDueDate.setDate(newDueDate.getDate() + settings.newPaymentDays);

      let sendStatus: "gesendet" | "fehlgeschlagen" = "gesendet";

      // Replace placeholders in templates
      const replacePlaceholders = (template: string) => {
        return template
          .replace(/{customerName}/g, customerName)
          .replace(/{invoiceNumber}/g, invoice.invoiceNumber || `R-${invoice.id}`)
          .replace(/{amount}/g, amount)
          .replace(/{dueDate}/g, dueDate)
          .replace(/{fee}/g, (settings.fee / 100).toFixed(2))
          .replace(/{newDueDate}/g, newDueDate.toLocaleDateString("de-CH"));
      };

      if (input.channel === "email" && customer.email) {
        try {
          const subject = replacePlaceholders(settings.emailSubject || `Mahnung Stufe ${nextLevel}`);
          const body = replacePlaceholders(settings.emailBody || "");
          const html = `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: ${nextLevel === 3 ? '#dc2626' : nextLevel === 2 ? '#ea580c' : '#2563eb'}">
              ${nextLevel === 1 ? 'Zahlungserinnerung' : nextLevel === 2 ? '2. Mahnung' : 'Letzte Mahnung'}
            </h2>
            <p>${body.replace(/\n/g, '<br>')}</p>
            ${settings.fee > 0 ? `<p><strong>Mahngebühr: CHF ${(settings.fee / 100).toFixed(2)}</strong></p>` : ''}
            <p><strong>Neues Zahlungsziel: ${newDueDate.toLocaleDateString("de-CH")}</strong></p>
          </div>`;
          await sendEmail(customer.email, subject, html);
        } catch {
          sendStatus = "fehlgeschlagen";
        }
      } else if (input.channel === "sms" && customer.mobile) {
        try {
          const smsText = replacePlaceholders(settings.smsText || `Mahnung Stufe ${nextLevel}: Rechnung ${invoice.invoiceNumber} über CHF ${amount}`);
          await sendSMS(customer.mobile, smsText);
        } catch {
          sendStatus = "fehlgeschlagen";
        }
      } else if (input.channel === "manual") {
        sendStatus = "gesendet";
      }

      // Create dunning record
      const recordId = await createDunningRecord({
        invoiceId: input.invoiceId,
        customerId: invoice.customerId,
        level: nextLevel,
        fee: settings.fee,
        dueDate: newDueDate,
        status: sendStatus === "gesendet" ? "versendet" : "erstellt",
        sentVia: input.channel === "manual" ? "hand" : input.channel === "sms" ? "post" : input.channel as "email" | "post" | "hand",
        sentAt: new Date(),
        notes: input.notes || null,
        createdBy: ctx.user.id,
      });

      return { success: true, recordId, level: nextLevel, status: sendStatus };
    }),

  // ─── Vacation Balance ─────────────────────────────────────────────────
  getVacationBalance: hrProcedure
    .input(z.object({ userId: z.number(), year: z.number() }))
    .query(async ({ input }) => {
      const balance = await getVacationBalance(input.userId, input.year);
      const usedDays = await countUsedVacationDays(input.userId, input.year);
      if (!balance) {
        return {
          balance: null,
          usedDays,
          remainingDays: 0,
          totalEntitlement: 0,
        };
      }
      const totalEntitlement = balance.entitlement + balance.carryOver + balance.additionalDays + balance.adjustment;
      return {
        balance,
        usedDays,
        remainingDays: totalEntitlement - usedDays,
        totalEntitlement,
      };
    }),

  listVacationBalances: hrProcedure
    .input(z.object({ year: z.number() }))
    .query(async ({ input }) => {
      const balances = await listVacationBalancesByYear(input.year);
      const result = [];
      for (const b of balances) {
        const usedDays = await countUsedVacationDays(b.balance.userId, input.year);
        const totalEntitlement = b.balance.entitlement + b.balance.carryOver + b.balance.additionalDays + b.balance.adjustment;
        result.push({
          ...b,
          usedDays,
          remainingDays: totalEntitlement - usedDays,
          totalEntitlement,
        });
      }
      return result;
    }),

  upsertVacationBalance: hrProcedure
    .input(z.object({
      userId: z.number(),
      year: z.number(),
      entitlement: z.number().min(0).optional(),
      carryOver: z.number().min(0).optional(),
      additionalDays: z.number().min(0).optional(),
      adjustment: z.number().optional(),
      adjustmentNote: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      await upsertVacationBalance(input);
      return { success: true };
    }),

  initVacationBalancesForYear: hrProcedure
    .input(z.object({ year: z.number(), defaultEntitlement: z.number().default(20) }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
      // Get all active staff
      const staffUsers = await db.select().from(users).where(
        and(eq(users.isActive, true))
      );
      let created = 0;
      for (const user of staffUsers) {
        if (user.role === "user") continue;
        const existing = await getVacationBalance(user.id, input.year);
        if (!existing) {
          // Check if there's a previous year balance for carry-over
          const prevBalance = await getVacationBalance(user.id, input.year - 1);
          let carryOver = 0;
          if (prevBalance) {
            const prevUsed = await countUsedVacationDays(user.id, input.year - 1);
            const prevTotal = prevBalance.entitlement + prevBalance.carryOver + prevBalance.additionalDays + prevBalance.adjustment;
            carryOver = Math.max(0, prevTotal - prevUsed);
          }
          await upsertVacationBalance({
            userId: user.id,
            year: input.year,
            entitlement: input.defaultEntitlement,
            carryOver,
          });
          created++;
        }
      }
      return { success: true, created };
    }),

  // ─── Monthly Closing Report ───────────────────────────────────────────
  getMonthlyReport: ownerProcedure
    .input(z.object({ year: z.number(), month: z.number().min(1).max(12) }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const startDate = new Date(input.year, input.month - 1, 1);
      const endDate = new Date(input.year, input.month, 0, 23, 59, 59);

      // Revenue: invoices created this month
      const revenueRows = await db.select({
        totalRevenue: sql<number>`COALESCE(SUM(totalAmount), 0)`,
        invoiceCount: sql<number>`COUNT(*)`,
        paidCount: sql<number>`SUM(CASE WHEN status = 'bezahlt' THEN 1 ELSE 0 END)`,
        paidAmount: sql<number>`COALESCE(SUM(CASE WHEN status = 'bezahlt' THEN totalAmount ELSE 0 END), 0)`,
        openCount: sql<number>`SUM(CASE WHEN status = 'offen' THEN 1 ELSE 0 END)`,
        openAmount: sql<number>`COALESCE(SUM(CASE WHEN status = 'offen' THEN totalAmount ELSE 0 END), 0)`,
      }).from(invoices).where(between(invoices.createdAt, startDate, endDate));

      // Work orders completed this month
      const workOrderRows = await db.select({
        completedCount: sql<number>`COUNT(*)`,
        totalTargetMinutes: sql<number>`COALESCE(SUM(targetMinutesTotal), 0)`,
        totalActualMinutes: sql<number>`COALESCE(SUM(actualMinutesTotal), 0)`,
      }).from(workOrders).where(and(
        sql`${workOrders.status} = 'fertig'`,
        between(workOrders.updatedAt, startDate, endDate)
      ));

      // Bank transactions this month
      const bankRows = await db.select({
        totalCredits: sql<number>`COALESCE(SUM(CASE WHEN creditDebit = 'credit' THEN amount ELSE 0 END), 0)`,
        totalDebits: sql<number>`COALESCE(SUM(CASE WHEN creditDebit = 'debit' THEN amount ELSE 0 END), 0)`,
        transactionCount: sql<number>`COUNT(*)`,
      }).from(bankTransactions).where(and(
        gte(bankTransactions.bookingDate, `${input.year}-${String(input.month).padStart(2, '0')}-01`),
        lte(bankTransactions.bookingDate, `${input.year}-${String(input.month).padStart(2, '0')}-31`)
      ));

      // Salary costs this month
      const monthStr = `${input.year}-${String(input.month).padStart(2, '0')}`;
      const salaryRows = await db.select({
        totalGross: sql<number>`COALESCE(SUM(grossSalary), 0)`,
        totalNet: sql<number>`COALESCE(SUM(netSalary), 0)`,
        totalDeductions: sql<number>`COALESCE(SUM(totalDeductions), 0)`,
        employeeCount: sql<number>`COUNT(*)`,
      }).from(salaryRecords).where(
        eq(salaryRecords.month, monthStr)
      );

      // Dunning stats this month
      const dunningRows = await db.select({
        dunningCount: sql<number>`COUNT(*)`,
        totalFees: sql<number>`COALESCE(SUM(fee), 0)`,
      }).from(dunningRecords).where(between(dunningRecords.createdAt, startDate, endDate));

      // Employee productivity
      const productivityRows = await db.select({
        userId: workOrderTimeLogs.userId,
        userName: users.name,
        totalMinutes: sql<number>`COALESCE(SUM(${workOrderTimeLogs.durationMinutes}), 0)`,
        orderCount: sql<number>`COUNT(DISTINCT ${workOrderTimeLogs.workOrderId})`,
      })
        .from(workOrderTimeLogs)
        .innerJoin(users, eq(workOrderTimeLogs.userId, users.id))
        .where(and(
          between(workOrderTimeLogs.createdAt, startDate, endDate),
          sql`${workOrderTimeLogs.endTime} IS NOT NULL`
        ))
        .groupBy(workOrderTimeLogs.userId, users.name);

      const revenue = revenueRows[0];
      const wo = workOrderRows[0];
      const bank = bankRows[0];
      const salary = salaryRows[0];
      const dunning = dunningRows[0];

      return {
        period: { year: input.year, month: input.month },
        revenue: {
          totalRevenue: Number(revenue?.totalRevenue ?? 0),
          invoiceCount: Number(revenue?.invoiceCount ?? 0),
          paidCount: Number(revenue?.paidCount ?? 0),
          paidAmount: Number(revenue?.paidAmount ?? 0),
          openCount: Number(revenue?.openCount ?? 0),
          openAmount: Number(revenue?.openAmount ?? 0),
        },
        workOrders: {
          completedCount: Number(wo?.completedCount ?? 0),
          totalTargetMinutes: Number(wo?.totalTargetMinutes ?? 0),
          totalActualMinutes: Number(wo?.totalActualMinutes ?? 0),
          efficiency: Number(wo?.totalTargetMinutes ?? 0) > 0
            ? Math.round((Number(wo?.totalTargetMinutes ?? 0) / Number(wo?.totalActualMinutes ?? 1)) * 100)
            : 0,
        },
        banking: {
          totalCredits: Number(bank?.totalCredits ?? 0),
          totalDebits: Number(bank?.totalDebits ?? 0),
          transactionCount: Number(bank?.transactionCount ?? 0),
          netCashflow: Number(bank?.totalCredits ?? 0) - Number(bank?.totalDebits ?? 0),
        },
        salary: {
          totalGross: Number(salary?.totalGross ?? 0),
          totalNet: Number(salary?.totalNet ?? 0),
          totalDeductions: Number(salary?.totalDeductions ?? 0),
          employeeCount: Number(salary?.employeeCount ?? 0),
        },
        dunning: {
          dunningCount: Number(dunning?.dunningCount ?? 0),
          totalFees: Number(dunning?.totalFees ?? 0),
        },
        productivity: productivityRows.map(p => ({
          userId: p.userId,
          userName: p.userName,
          totalMinutes: Number(p.totalMinutes),
          orderCount: Number(p.orderCount),
        })),
      };
    }),
});
