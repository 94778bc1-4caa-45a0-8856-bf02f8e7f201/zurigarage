import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { managerProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  invoices,
  vatPeriods,
  paymentRecords,
  posTransactions,
  supplierOrders,
} from "../../drizzle/schema";
import { and, eq, sql, desc, gte, lte, between } from "drizzle-orm";

export const financeRouter = router({
  /** Revenue overview: monthly/yearly totals */
  revenueOverview: managerProcedure
    .input(z.object({
      year: z.number().default(new Date().getFullYear()),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const yearStart = new Date(input.year, 0, 1);
      const yearEnd = new Date(input.year, 11, 31, 23, 59, 59);

      // Monthly revenue from paid invoices
      const monthlyRevenue = await db
        .select({
          month: sql<number>`MONTH(${invoices.paidAt})`,
          revenue: sql<number>`COALESCE(SUM(${invoices.total}), 0)`,
          vatAmount: sql<number>`COALESCE(SUM(${invoices.vatAmount}), 0)`,
          count: sql<number>`COUNT(*)`,
        })
        .from(invoices)
        .where(and(
          eq(invoices.status, "bezahlt"),
          gte(invoices.paidAt, yearStart),
          lte(invoices.paidAt, yearEnd),
        ))
        .groupBy(sql`MONTH(${invoices.paidAt})`)
        .orderBy(sql`MONTH(${invoices.paidAt})`);

      // Yearly totals
      const yearlyTotal = await db
        .select({
          totalRevenue: sql<number>`COALESCE(SUM(${invoices.total}), 0)`,
          totalVat: sql<number>`COALESCE(SUM(${invoices.vatAmount}), 0)`,
          totalNet: sql<number>`COALESCE(SUM(${invoices.subtotal}), 0)`,
          invoiceCount: sql<number>`COUNT(*)`,
        })
        .from(invoices)
        .where(and(
          eq(invoices.status, "bezahlt"),
          gte(invoices.paidAt, yearStart),
          lte(invoices.paidAt, yearEnd),
        ));

      // Open invoices total
      const openTotal = await db
        .select({
          totalOpen: sql<number>`COALESCE(SUM(${invoices.total} - ${invoices.paidAmount}), 0)`,
          count: sql<number>`COUNT(*)`,
        })
        .from(invoices)
        .where(sql`${invoices.status} IN ('versendet', 'ueberfaellig', 'teilbezahlt')`);

      // Monthly data array (fill all 12 months)
      const months = Array.from({ length: 12 }, (_, i) => {
        const found = monthlyRevenue.find(m => m.month === i + 1);
        return {
          month: i + 1,
          revenue: found?.revenue || 0,
          vatAmount: found?.vatAmount || 0,
          count: found?.count || 0,
        };
      });

      return {
        year: input.year,
        months,
        yearlyTotal: {
          revenue: yearlyTotal[0]?.totalRevenue || 0,
          vat: yearlyTotal[0]?.totalVat || 0,
          net: yearlyTotal[0]?.totalNet || 0,
          invoiceCount: yearlyTotal[0]?.invoiceCount || 0,
        },
        openInvoices: {
          amount: openTotal[0]?.totalOpen || 0,
          count: openTotal[0]?.count || 0,
        },
      };
    }),

  /** VAT period management */
  vatPeriodsList: managerProcedure
    .input(z.object({
      year: z.number().default(new Date().getFullYear()),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      return db
        .select()
        .from(vatPeriods)
        .where(eq(vatPeriods.year, input.year))
        .orderBy(vatPeriods.periodNumber);
    }),

  /** Create VAT period */
  createVatPeriod: managerProcedure
    .input(z.object({
      periodType: z.enum(["quartal", "halbjahr", "jahr"]),
      year: z.number(),
      periodNumber: z.number(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = (await getDb())!;

      // Calculate start/end dates
      let startDate: Date, endDate: Date;
      if (input.periodType === "quartal") {
        const startMonth = (input.periodNumber - 1) * 3;
        startDate = new Date(input.year, startMonth, 1);
        endDate = new Date(input.year, startMonth + 3, 0, 23, 59, 59);
      } else if (input.periodType === "halbjahr") {
        const startMonth = (input.periodNumber - 1) * 6;
        startDate = new Date(input.year, startMonth, 1);
        endDate = new Date(input.year, startMonth + 6, 0, 23, 59, 59);
      } else {
        startDate = new Date(input.year, 0, 1);
        endDate = new Date(input.year, 11, 31, 23, 59, 59);
      }

      await db.insert(vatPeriods).values({
        periodType: input.periodType,
        year: input.year,
        periodNumber: input.periodNumber,
        startDate,
        endDate,
        createdBy: ctx.user.id,
      });

      return { success: true };
    }),

  /** Calculate VAT for a period */
  calculateVatPeriod: managerProcedure
    .input(z.object({ periodId: z.number() }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      const period = await db.select().from(vatPeriods).where(eq(vatPeriods.id, input.periodId)).then(r => r[0]);
      if (!period) throw new TRPCError({ code: "NOT_FOUND" });

      // Calculate revenue and VAT from paid invoices in this period
      const invoiceData = await db
        .select({
          revenue: sql<number>`COALESCE(SUM(${invoices.total}), 0)`,
          vatCollected: sql<number>`COALESCE(SUM(${invoices.vatAmount}), 0)`,
        })
        .from(invoices)
        .where(and(
          eq(invoices.status, "bezahlt"),
          gte(invoices.paidAt, period.startDate),
          lte(invoices.paidAt, period.endDate),
        ));

      // Calculate input VAT from supplier orders (Vorsteuer)
      const supplierData = await db
        .select({
          inputVat: sql<number>`COALESCE(SUM(ROUND(${supplierOrders.totalAmount} * 0.081)), 0)`,
        })
        .from(supplierOrders)
        .where(and(
          eq(supplierOrders.status, "geliefert"),
          gte(supplierOrders.createdAt, period.startDate),
          lte(supplierOrders.createdAt, period.endDate),
        ));

      const revenue = invoiceData[0]?.revenue || 0;
      const vatCollected = invoiceData[0]?.vatCollected || 0;
      const inputVat = supplierData[0]?.inputVat || 0;
      const netVat = vatCollected - inputVat;

      await db.update(vatPeriods).set({
        revenue,
        vatCollected,
        inputVat,
        netVat,
        status: "berechnet",
      }).where(eq(vatPeriods.id, input.periodId));

      return { revenue, vatCollected, inputVat, netVat };
    }),

  /** Mark VAT period as submitted */
  submitVatPeriod: managerProcedure
    .input(z.object({ periodId: z.number() }))
    .mutation(async ({ input }) => {
      const db = (await getDb())!;
      await db.update(vatPeriods).set({
        status: "eingereicht",
        submittedAt: new Date(),
      }).where(eq(vatPeriods.id, input.periodId));
      return { success: true };
    }),

  /** Payment method breakdown for a period */
  paymentMethodBreakdown: managerProcedure
    .input(z.object({
      startDate: z.string(),
      endDate: z.string(),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const start = new Date(input.startDate);
      const end = new Date(input.endDate);

      const breakdown = await db
        .select({
          method: paymentRecords.paymentMethod,
          count: sql<number>`COUNT(*)`,
          total: sql<number>`COALESCE(SUM(${paymentRecords.amount}), 0)`,
        })
        .from(paymentRecords)
        .where(and(
          gte(paymentRecords.paymentDate, start),
          lte(paymentRecords.paymentDate, end),
        ))
        .groupBy(paymentRecords.paymentMethod);

      return breakdown;
    }),

  /** CSV Export: Revenue data for Treuhänder/Buchhaltung */
  exportRevenueCSV: managerProcedure
    .input(z.object({
      year: z.number(),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const yearStart = new Date(input.year, 0, 1);
      const yearEnd = new Date(input.year, 11, 31, 23, 59, 59);

      const rows = await db
        .select({
          invoiceNumber: invoices.invoiceNumber,
          date: invoices.paidAt,
          customerId: invoices.customerId,
          subtotal: invoices.subtotal,
          vatAmount: invoices.vatAmount,
          total: invoices.total,
          status: invoices.status,
        })
        .from(invoices)
        .where(and(
          eq(invoices.status, "bezahlt"),
          gte(invoices.paidAt, yearStart),
          lte(invoices.paidAt, yearEnd),
        ))
        .orderBy(invoices.paidAt);

      // Build CSV
      const header = "Rechnungsnr;Datum;Kunden-ID;Netto (Rp);MwSt (Rp);Brutto (Rp);Status";
      const lines = rows.map(r => {
        const dateStr = r.date ? new Date(r.date).toLocaleDateString("de-CH") : "";
        return `${r.invoiceNumber};${dateStr};${r.customerId || ""};${r.subtotal};${r.vatAmount};${r.total};${r.status}`;
      });

      return { csv: [header, ...lines].join("\n"), filename: `umsatz_${input.year}.csv`, rowCount: rows.length };
    }),

  /** CSV Export: VAT period summary */
  exportVatCSV: managerProcedure
    .input(z.object({
      year: z.number(),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const periods = await db
        .select()
        .from(vatPeriods)
        .where(eq(vatPeriods.year, input.year))
        .orderBy(vatPeriods.periodNumber);

      const header = "Periode;Typ;Von;Bis;Umsatz (Rp);MwSt Umsatz (Rp);Vorsteuer (Rp);Netto MwSt (Rp);Status;Eingereicht";
      const lines = periods.map(p => {
        const von = new Date(p.startDate).toLocaleDateString("de-CH");
        const bis = new Date(p.endDate).toLocaleDateString("de-CH");
        const eingereicht = p.submittedAt ? new Date(p.submittedAt).toLocaleDateString("de-CH") : "";
        return `${p.periodType} ${p.periodNumber};${p.periodType};${von};${bis};${p.revenue};${p.vatCollected};${p.inputVat};${p.netVat};${p.status};${eingereicht}`;
      });

      return { csv: [header, ...lines].join("\n"), filename: `mwst_${input.year}.csv`, rowCount: periods.length };
    }),

  /** CSV Export: Payment records */
  exportPaymentsCSV: managerProcedure
    .input(z.object({
      year: z.number(),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const yearStart = new Date(input.year, 0, 1);
      const yearEnd = new Date(input.year, 11, 31, 23, 59, 59);

      const rows = await db
        .select({
          id: paymentRecords.id,
          invoiceId: paymentRecords.invoiceId,
          amount: paymentRecords.amount,
          method: paymentRecords.paymentMethod,
          date: paymentRecords.paymentDate,
          bankRef: paymentRecords.bankReference,
        })
        .from(paymentRecords)
        .where(and(
          gte(paymentRecords.paymentDate, yearStart),
          lte(paymentRecords.paymentDate, yearEnd),
        ))
        .orderBy(paymentRecords.paymentDate);

      const header = "ID;Rechnungs-ID;Betrag (Rp);Zahlungsart;Datum;Bank-Referenz";
      const lines = rows.map(r => {
        const dateStr = r.date ? new Date(r.date).toLocaleDateString("de-CH") : "";
        return `${r.id};${r.invoiceId};${r.amount};${r.method};${dateStr};${r.bankRef || ""}`;
      });

      return { csv: [header, ...lines].join("\n"), filename: `zahlungen_${input.year}.csv`, rowCount: rows.length };
    }),

  /** Year comparison (current vs previous year) */
  yearComparison: managerProcedure
    .input(z.object({
      year: z.number().default(new Date().getFullYear()),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const years = [input.year, input.year - 1];
      const results: Record<number, { revenue: number; vat: number; invoiceCount: number }> = {};

      for (const y of years) {
        const start = new Date(y, 0, 1);
        const end = new Date(y, 11, 31, 23, 59, 59);

        const data = await db
          .select({
            revenue: sql<number>`COALESCE(SUM(${invoices.total}), 0)`,
            vat: sql<number>`COALESCE(SUM(${invoices.vatAmount}), 0)`,
            count: sql<number>`COUNT(*)`,
          })
          .from(invoices)
          .where(and(
            eq(invoices.status, "bezahlt"),
            gte(invoices.paidAt, start),
            lte(invoices.paidAt, end),
          ));

        results[y] = {
          revenue: data[0]?.revenue || 0,
          vat: data[0]?.vat || 0,
          invoiceCount: data[0]?.count || 0,
        };
      }

      return results;
    }),
});
