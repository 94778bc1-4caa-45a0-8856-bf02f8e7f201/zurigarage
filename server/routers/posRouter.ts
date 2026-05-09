import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { staffProcedure, managerProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  posTransactions,
  invoices,
  customers,
  paymentRecords,
} from "../../drizzle/schema";
import { and, eq, sql, desc, gte, lte, inArray } from "drizzle-orm";

export const posRouter = router({
  /** POS Dashboard: today's totals, transaction count */
  todaySummary: staffProcedure.query(async () => {
    const db = (await getDb())!;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const summary = await db
      .select({
        count: sql<number>`COUNT(*)`,
        totalAmount: sql<number>`COALESCE(SUM(CASE WHEN ${posTransactions.transactionType} = 'zahlung' THEN ${posTransactions.amount} ELSE -${posTransactions.amount} END), 0)`,
        barAmount: sql<number>`COALESCE(SUM(CASE WHEN ${posTransactions.paymentMethod} = 'bar' AND ${posTransactions.transactionType} = 'zahlung' THEN ${posTransactions.amount} ELSE 0 END), 0)`,
        karteAmount: sql<number>`COALESCE(SUM(CASE WHEN ${posTransactions.paymentMethod} = 'karte' AND ${posTransactions.transactionType} = 'zahlung' THEN ${posTransactions.amount} ELSE 0 END), 0)`,
        twintAmount: sql<number>`COALESCE(SUM(CASE WHEN ${posTransactions.paymentMethod} = 'twint' AND ${posTransactions.transactionType} = 'zahlung' THEN ${posTransactions.amount} ELSE 0 END), 0)`,
      })
      .from(posTransactions)
      .where(and(
        gte(posTransactions.transactionDate, todayStart),
        eq(posTransactions.status, "abgeschlossen"),
      ));

    return {
      transactionCount: summary[0]?.count || 0,
      totalAmount: summary[0]?.totalAmount || 0,
      barAmount: summary[0]?.barAmount || 0,
      karteAmount: summary[0]?.karteAmount || 0,
      twintAmount: summary[0]?.twintAmount || 0,
    };
  }),

  /** Process a POS payment (cash register transaction) */
  processPayment: staffProcedure
    .input(z.object({
      invoiceId: z.number().optional(),
      customerId: z.number().optional(),
      paymentMethod: z.enum(["bar", "karte", "twint", "ueberweisung", "gemischt"]),
      amount: z.number().min(1),
      cashGiven: z.number().default(0),
      description: z.string().optional(),
      terminalId: z.string().optional(),
      externalRef: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = (await getDb())!;

      const changeReturned = input.paymentMethod === "bar" && input.cashGiven > input.amount
        ? input.cashGiven - input.amount
        : 0;

      // Create POS transaction
      const result = await db.insert(posTransactions).values({
        invoiceId: input.invoiceId || null,
        customerId: input.customerId || null,
        transactionType: "zahlung",
        paymentMethod: input.paymentMethod,
        amount: input.amount,
        cashGiven: input.cashGiven,
        changeReturned,
        terminalId: input.terminalId || "",
        externalRef: input.externalRef || "",
        description: input.description || "",
        cashierId: ctx.user.id,
      });

      // If linked to an invoice, also record the payment
      if (input.invoiceId) {
        const invoice = await db.select().from(invoices).where(eq(invoices.id, input.invoiceId)).then(r => r[0]);
        if (invoice) {
          const newPaid = invoice.paidAmount + input.amount;
          const newStatus = newPaid >= invoice.total ? "bezahlt" : "teilbezahlt";

          await db.insert(paymentRecords).values({
            invoiceId: input.invoiceId,
            customerId: invoice.customerId,
            amount: input.amount,
            paymentMethod: input.paymentMethod === "gemischt" ? "sonstige" : input.paymentMethod as any,
            recordedBy: ctx.user.id,
            source: "pos",
          });

          await db.update(invoices).set({
            paidAmount: newPaid,
            status: newStatus,
            paidAt: newStatus === "bezahlt" ? new Date() : invoice.paidAt,
            paymentMethod: input.paymentMethod === "gemischt" ? "sonstige" : input.paymentMethod as any,
          }).where(eq(invoices.id, input.invoiceId));
        }
      }

      return { success: true, changeReturned, transactionId: result[0].insertId };
    }),

  /** Process a refund */
  processRefund: managerProcedure
    .input(z.object({
      originalTransactionId: z.number().optional(),
      invoiceId: z.number().optional(),
      customerId: z.number().optional(),
      paymentMethod: z.enum(["bar", "karte", "twint", "ueberweisung", "gemischt"]),
      amount: z.number().min(1),
      description: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = (await getDb())!;

      await db.insert(posTransactions).values({
        invoiceId: input.invoiceId || null,
        customerId: input.customerId || null,
        transactionType: "rueckerstattung",
        paymentMethod: input.paymentMethod,
        amount: input.amount,
        description: input.description || "Rückerstattung",
        cashierId: ctx.user.id,
      });

      return { success: true };
    }),

  /** Void/storno a transaction */
  voidTransaction: managerProcedure
    .input(z.object({ transactionId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = (await getDb())!;
      const tx = await db.select().from(posTransactions).where(eq(posTransactions.id, input.transactionId)).then(r => r[0]);
      if (!tx) throw new TRPCError({ code: "NOT_FOUND" });
      if (tx.status === "storniert") throw new TRPCError({ code: "BAD_REQUEST", message: "Bereits storniert" });

      await db.update(posTransactions).set({ status: "storniert" }).where(eq(posTransactions.id, input.transactionId));

      // If linked to invoice, reverse the payment
      if (tx.invoiceId && tx.transactionType === "zahlung") {
        const invoice = await db.select().from(invoices).where(eq(invoices.id, tx.invoiceId)).then(r => r[0]);
        if (invoice) {
          const newPaid = Math.max(0, invoice.paidAmount - tx.amount);
          await db.update(invoices).set({
            paidAmount: newPaid,
            status: newPaid === 0 ? "versendet" : "teilbezahlt",
          }).where(eq(invoices.id, tx.invoiceId));
        }
      }

      return { success: true };
    }),

  /** List transactions with filters */
  list: staffProcedure
    .input(z.object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      paymentMethod: z.enum(["bar", "karte", "twint", "ueberweisung", "gemischt", "all"]).optional(),
      limit: z.number().default(100),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const conditions: any[] = [];

      if (input.startDate) {
        conditions.push(gte(posTransactions.transactionDate, new Date(input.startDate)));
      }
      if (input.endDate) {
        conditions.push(lte(posTransactions.transactionDate, new Date(input.endDate)));
      }
      if (input.paymentMethod && input.paymentMethod !== "all") {
        conditions.push(eq(posTransactions.paymentMethod, input.paymentMethod));
      }

      const rows = await db
        .select({
          id: posTransactions.id,
          invoiceId: posTransactions.invoiceId,
          customerId: posTransactions.customerId,
          transactionType: posTransactions.transactionType,
          paymentMethod: posTransactions.paymentMethod,
          amount: posTransactions.amount,
          cashGiven: posTransactions.cashGiven,
          changeReturned: posTransactions.changeReturned,
          terminalId: posTransactions.terminalId,
          externalRef: posTransactions.externalRef,
          description: posTransactions.description,
          status: posTransactions.status,
          transactionDate: posTransactions.transactionDate,
          customerName: sql<string>`CONCAT(${customers.firstName}, ' ', ${customers.lastName})`.as('customerName'),
        })
        .from(posTransactions)
        .leftJoin(customers, eq(posTransactions.customerId, customers.id))
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(desc(posTransactions.transactionDate))
        .limit(input.limit);

      return rows;
    }),

  /** Daily closing / Tagesabschluss */
  dailyClosing: managerProcedure
    .input(z.object({ date: z.string().optional() }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const targetDate = input.date ? new Date(input.date) : new Date();
      const dayStart = new Date(targetDate);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(targetDate);
      dayEnd.setHours(23, 59, 59, 999);

      const transactions = await db
        .select()
        .from(posTransactions)
        .where(and(
          gte(posTransactions.transactionDate, dayStart),
          lte(posTransactions.transactionDate, dayEnd),
          eq(posTransactions.status, "abgeschlossen"),
        ))
        .orderBy(posTransactions.transactionDate);

      let barTotal = 0, karteTotal = 0, twintTotal = 0, ueberweisungTotal = 0;
      let zahlungCount = 0, rueckerstattungCount = 0;

      for (const tx of transactions) {
        const sign = tx.transactionType === "zahlung" ? 1 : -1;
        const amt = tx.amount * sign;
        switch (tx.paymentMethod) {
          case "bar": barTotal += amt; break;
          case "karte": karteTotal += amt; break;
          case "twint": twintTotal += amt; break;
          case "ueberweisung": ueberweisungTotal += amt; break;
          case "gemischt": barTotal += amt; break; // simplified
        }
        if (tx.transactionType === "zahlung") zahlungCount++;
        else rueckerstattungCount++;
      }

      return {
        date: dayStart.toISOString(),
        transactionCount: transactions.length,
        zahlungCount,
        rueckerstattungCount,
        barTotal,
        karteTotal,
        twintTotal,
        ueberweisungTotal,
        grandTotal: barTotal + karteTotal + twintTotal + ueberweisungTotal,
        transactions,
      };
    }),
});
