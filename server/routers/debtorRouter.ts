import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { managerProcedure, staffProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  invoices,
  customers,
  paymentRecords,
  dunningRecords,
  vehicles,
} from "../../drizzle/schema";
import { and, eq, sql, desc, lte, or, gte, inArray } from "drizzle-orm";

export const debtorRouter = router({
  /** Dashboard KPIs: total open, overdue, paid this month, dunning count */
  dashboard: staffProcedure.query(async () => {
    const db = (await getDb())!;
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // Open invoices (not fully paid, not storniert)
    const openInvoices = await db
      .select({
        count: sql<number>`COUNT(*)`,
        totalOpen: sql<number>`COALESCE(SUM(${invoices.total} - ${invoices.paidAmount}), 0)`,
      })
      .from(invoices)
      .where(
        inArray(invoices.status, ["versendet", "ueberfaellig", "teilbezahlt"] as const),
      );

    // Overdue invoices
    const overdueInvoices = await db
      .select({
        count: sql<number>`COUNT(*)`,
        totalOverdue: sql<number>`COALESCE(SUM(${invoices.total} - ${invoices.paidAmount}), 0)`,
      })
      .from(invoices)
      .where(and(
        inArray(invoices.status, ["versendet", "ueberfaellig", "teilbezahlt"] as const),
        lte(invoices.dueDate, now),
      ));

    // Payments this month
    const monthPayments = await db
      .select({
        count: sql<number>`COUNT(*)`,
        totalPaid: sql<number>`COALESCE(SUM(${paymentRecords.amount}), 0)`,
      })
      .from(paymentRecords)
      .where(gte(paymentRecords.paymentDate, monthStart));

    // Active dunning
    const activeDunning = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(dunningRecords)
      .where(inArray(dunningRecords.status, ["erstellt", "versendet"]));

    return {
      openCount: openInvoices[0]?.count || 0,
      openAmount: openInvoices[0]?.totalOpen || 0,
      overdueCount: overdueInvoices[0]?.count || 0,
      overdueAmount: overdueInvoices[0]?.totalOverdue || 0,
      monthPaymentCount: monthPayments[0]?.count || 0,
      monthPaymentAmount: monthPayments[0]?.totalPaid || 0,
      activeDunningCount: activeDunning[0]?.count || 0,
    };
  }),

  /** List open invoices (debtors view) with customer info */
  openInvoices: staffProcedure
    .input(z.object({
      search: z.string().optional(),
      ageFilter: z.enum(["all", "30", "60", "90", "120"]).optional(),
      limit: z.number().default(100),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const now = new Date();
      const conditions: any[] = [
        inArray(invoices.status, ["versendet", "ueberfaellig", "teilbezahlt"] as const),
      ];

      if (input.ageFilter && input.ageFilter !== "all") {
        const days = parseInt(input.ageFilter);
        const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
        conditions.push(lte(invoices.dueDate, cutoff));
      }

      if (input.search) {
        const term = `%${input.search}%`;
        conditions.push(
          or(
            sql`${invoices.invoiceNumber} LIKE ${term}`,
            sql`CONCAT(${customers.firstName}, ' ', ${customers.lastName}) LIKE ${term}`,
            sql`${customers.companyName} LIKE ${term}`,
          )
        );
      }

      const rows = await db
        .select({
          id: invoices.id,
          invoiceNumber: invoices.invoiceNumber,
          customerId: invoices.customerId,
          customerName: sql<string>`CONCAT(${customers.firstName}, ' ', ${customers.lastName})`.as('customerName'),
          customerCompany: customers.companyName,
          title: invoices.title,
          total: invoices.total,
          paidAmount: invoices.paidAmount,
          status: invoices.status,
          invoiceDate: invoices.invoiceDate,
          dueDate: invoices.dueDate,
          reminderCount: invoices.reminderCount,
          lastReminderAt: invoices.lastReminderAt,
        })
        .from(invoices)
        .leftJoin(customers, eq(invoices.customerId, customers.id))
        .where(and(...conditions))
        .orderBy(invoices.dueDate)
        .limit(input.limit);

      return rows.map(r => ({
        ...r,
        openAmount: r.total - r.paidAmount,
        daysOverdue: r.dueDate ? Math.max(0, Math.floor((now.getTime() - new Date(r.dueDate).getTime()) / (24 * 60 * 60 * 1000))) : 0,
      }));
    }),

  /** Age structure analysis (Altersstruktur) */
  ageStructure: staffProcedure.query(async () => {
    const db = (await getDb())!;
    const now = new Date();
    const d30 = new Date(now.getTime() - 30 * 86400000);
    const d60 = new Date(now.getTime() - 60 * 86400000);
    const d90 = new Date(now.getTime() - 90 * 86400000);
    const d120 = new Date(now.getTime() - 120 * 86400000);

    const openStatuses = ["versendet", "ueberfaellig", "teilbezahlt"];

    const buckets = await db
      .select({
        bucket: sql<string>`CASE
          WHEN ${invoices.dueDate} > ${now} THEN 'nicht_faellig'
          WHEN ${invoices.dueDate} > ${d30} THEN '0_30'
          WHEN ${invoices.dueDate} > ${d60} THEN '30_60'
          WHEN ${invoices.dueDate} > ${d90} THEN '60_90'
          WHEN ${invoices.dueDate} > ${d120} THEN '90_120'
          ELSE '120_plus'
        END`,
        count: sql<number>`COUNT(*)`,
        totalOpen: sql<number>`COALESCE(SUM(${invoices.total} - ${invoices.paidAmount}), 0)`,
      })
      .from(invoices)
      .where(inArray(invoices.status, ["versendet", "ueberfaellig", "teilbezahlt"] as const))
      .groupBy(sql`1`);

    const result: Record<string, { count: number; amount: number }> = {
      nicht_faellig: { count: 0, amount: 0 },
      "0_30": { count: 0, amount: 0 },
      "30_60": { count: 0, amount: 0 },
      "60_90": { count: 0, amount: 0 },
      "90_120": { count: 0, amount: 0 },
      "120_plus": { count: 0, amount: 0 },
    };

    for (const row of buckets) {
      const key = row.bucket as string;
      if (result[key]) {
        result[key] = { count: row.count, amount: row.totalOpen };
      }
    }

    return result;
  }),

  /** Record a payment against an invoice */
  recordPayment: managerProcedure
    .input(z.object({
      invoiceId: z.number(),
      amount: z.number().min(1),
      paymentMethod: z.enum(["ueberweisung", "bar", "karte", "twint", "lsv", "sonstige"]),
      paymentDate: z.string().optional(),
      bankReference: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = (await getDb())!;
      const invoice = await db.select().from(invoices).where(eq(invoices.id, input.invoiceId)).then(r => r[0]);
      if (!invoice) throw new TRPCError({ code: "NOT_FOUND", message: "Rechnung nicht gefunden" });

      const newPaidAmount = invoice.paidAmount + input.amount;
      const newStatus = newPaidAmount >= invoice.total ? "bezahlt" : "teilbezahlt";

      await db.insert(paymentRecords).values({
        invoiceId: input.invoiceId,
        customerId: invoice.customerId,
        amount: input.amount,
        paymentDate: input.paymentDate ? new Date(input.paymentDate) : new Date(),
        paymentMethod: input.paymentMethod,
        bankReference: input.bankReference || "",
        notes: input.notes || null,
        recordedBy: ctx.user.id,
        source: "manual",
      });

      await db.update(invoices).set({
        paidAmount: newPaidAmount,
        status: newStatus,
        paidAt: newStatus === "bezahlt" ? new Date() : invoice.paidAt,
        paymentMethod: input.paymentMethod,
      }).where(eq(invoices.id, input.invoiceId));

      return { success: true, newPaidAmount, newStatus };
    }),

  /** List payment history for an invoice */
  paymentHistory: staffProcedure
    .input(z.object({ invoiceId: z.number() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      return db
        .select()
        .from(paymentRecords)
        .where(eq(paymentRecords.invoiceId, input.invoiceId))
        .orderBy(desc(paymentRecords.paymentDate));
    }),

  /** Create a dunning record (Mahnung) */
  createDunning: managerProcedure
    .input(z.object({
      invoiceId: z.number(),
      fee: z.number().default(0),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = (await getDb())!;
      const invoice = await db.select().from(invoices).where(eq(invoices.id, input.invoiceId)).then(r => r[0]);
      if (!invoice) throw new TRPCError({ code: "NOT_FOUND", message: "Rechnung nicht gefunden" });

      // Determine next dunning level
      const existing = await db
        .select({ maxLevel: sql<number>`COALESCE(MAX(${dunningRecords.level}), 0)` })
        .from(dunningRecords)
        .where(eq(dunningRecords.invoiceId, input.invoiceId));
      const nextLevel = Math.min((existing[0]?.maxLevel || 0) + 1, 3);

      // Default fees: Mahnung 1 = 0, Mahnung 2 = CHF 20, Mahnung 3 = CHF 40
      const defaultFees: Record<number, number> = { 1: 0, 2: 2000, 3: 4000 };
      const fee = input.fee || defaultFees[nextLevel] || 0;

      // Due date: 10 days for level 1, 10 days for level 2, 10 days for level 3
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 10);

      await db.insert(dunningRecords).values({
        invoiceId: input.invoiceId,
        customerId: invoice.customerId,
        level: nextLevel,
        fee,
        dueDate,
        notes: input.notes || null,
        createdBy: ctx.user.id,
      });

      // Update invoice reminder count
      await db.update(invoices).set({
        reminderCount: nextLevel,
        lastReminderAt: new Date(),
        status: "ueberfaellig",
      }).where(eq(invoices.id, input.invoiceId));

      return { success: true, level: nextLevel, fee, dueDate };
    }),

  /** List dunning history for an invoice */
  dunningHistory: staffProcedure
    .input(z.object({ invoiceId: z.number() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      return db
        .select()
        .from(dunningRecords)
        .where(eq(dunningRecords.invoiceId, input.invoiceId))
        .orderBy(desc(dunningRecords.createdAt));
    }),

  /** Batch dunning run - create dunnings for all overdue invoices */
  batchDunningRun: managerProcedure.mutation(async ({ ctx }) => {
    const db = (await getDb())!;
    const now = new Date();

    // Find all overdue invoices without max dunning level
    const overdueInvoices = await db
      .select()
      .from(invoices)
      .where(and(
        inArray(invoices.status, ["versendet", "ueberfaellig", "teilbezahlt"] as const),
        lte(invoices.dueDate, now),
        sql`${invoices.reminderCount} < 3`,
      ));

    let created = 0;
    for (const inv of overdueInvoices) {
      const nextLevel = Math.min(inv.reminderCount + 1, 3);
      const defaultFees: Record<number, number> = { 1: 0, 2: 2000, 3: 4000 };
      const fee = defaultFees[nextLevel] || 0;
      const dueDate = new Date();
      dueDate.setDate(dueDate.getDate() + 10);

      await db.insert(dunningRecords).values({
        invoiceId: inv.id,
        customerId: inv.customerId,
        level: nextLevel,
        fee,
        dueDate,
        createdBy: ctx.user.id,
      });

      await db.update(invoices).set({
        reminderCount: nextLevel,
        lastReminderAt: new Date(),
        status: "ueberfaellig",
      }).where(eq(invoices.id, inv.id));

      created++;
    }

    return { created, message: `${created} Mahnungen erstellt` };
  }),

  /** Import CSV bank payments (simplified: parse CSV, match to invoices) */
  importBankPayments: managerProcedure
    .input(z.object({
      payments: z.array(z.object({
        bankReference: z.string(),
        amount: z.number(),
        paymentDate: z.string(),
        description: z.string().optional(),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = (await getDb())!;
      let matched = 0;
      let unmatched = 0;

      for (const p of input.payments) {
        // Try to match by QR reference or invoice number in description
        let invoice = null;
        if (p.bankReference) {
          const found = await db.select().from(invoices)
            .where(eq(invoices.qrReference, p.bankReference))
            .then(r => r[0]);
          if (found) invoice = found;
        }

        if (!invoice && p.description) {
          // Try to find invoice number in description
          const match = p.description.match(/RE-\d{4}-\d+/);
          if (match) {
            const found = await db.select().from(invoices)
              .where(eq(invoices.invoiceNumber, match[0]))
              .then(r => r[0]);
            if (found) invoice = found;
          }
        }

        if (invoice) {
          const newPaid = invoice.paidAmount + p.amount;
          const newStatus = newPaid >= invoice.total ? "bezahlt" : "teilbezahlt";

          await db.insert(paymentRecords).values({
            invoiceId: invoice.id,
            customerId: invoice.customerId,
            amount: p.amount,
            paymentDate: new Date(p.paymentDate),
            paymentMethod: "ueberweisung",
            bankReference: p.bankReference,
            recordedBy: ctx.user.id,
            source: "csv_import",
          });

          await db.update(invoices).set({
            paidAmount: newPaid,
            status: newStatus,
            paidAt: newStatus === "bezahlt" ? new Date() : invoice.paidAt,
            paymentMethod: "ueberweisung",
          }).where(eq(invoices.id, invoice.id));

          matched++;
        } else {
          unmatched++;
        }
      }

      return { matched, unmatched, message: `${matched} zugeordnet, ${unmatched} nicht zugeordnet` };
    }),
});
