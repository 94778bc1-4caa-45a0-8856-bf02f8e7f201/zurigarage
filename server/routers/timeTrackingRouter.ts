import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { staffProcedure, managerProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { timeEntries, users } from "../../drizzle/schema";
import { eq, and, gte, lte, desc, isNull, sql } from "drizzle-orm";
import crypto from "crypto";

// QR code tokens: map token -> userId (in-memory, regenerated on restart)
const qrTokens = new Map<string, { userId: number; userName: string; createdAt: number }>();

export const timeTrackingRouter = router({
  /** Get current running time entry for the logged-in user */
  currentEntry: staffProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
    const [entry] = await db
      .select()
      .from(timeEntries)
      .where(and(eq(timeEntries.userId, ctx.user.id), isNull(timeEntries.endTime)))
      .orderBy(desc(timeEntries.startTime))
      .limit(1);
    return entry || null;
  }),

  /** Start a new time entry (clock in) */
  clockIn: staffProcedure
    .input(z.object({
      entryType: z.enum(["arbeit", "pause", "fahrt", "reinigung", "verwaltung"]).default("arbeit"),
      workOrderId: z.number().optional(),
      description: z.string().optional(),
      isQrScan: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      // Check if there's already a running entry
      const [running] = await db
        .select()
        .from(timeEntries)
        .where(and(eq(timeEntries.userId, ctx.user.id), isNull(timeEntries.endTime)))
        .limit(1);
      if (running) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Es läuft bereits eine Zeiterfassung. Bitte zuerst ausstempeln." });
      }
      const now = Date.now();
      const [result] = await db.insert(timeEntries).values({
        userId: ctx.user.id,
        workOrderId: input.workOrderId || null,
        entryType: input.entryType,
        startTime: now,
        description: input.description || "",
        isQrScan: input.isQrScan,
      });
      return { id: result.insertId, startTime: now };
    }),

  /** Stop the current time entry (clock out) */
  clockOut: staffProcedure
    .input(z.object({
      breakMinutes: z.number().min(0).default(0),
      description: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [running] = await db
        .select()
        .from(timeEntries)
        .where(and(eq(timeEntries.userId, ctx.user.id), isNull(timeEntries.endTime)))
        .orderBy(desc(timeEntries.startTime))
        .limit(1);
      if (!running) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Keine laufende Zeiterfassung gefunden." });
      }
      const now = Date.now();
      await db.update(timeEntries)
        .set({
          endTime: now,
          breakMinutes: input.breakMinutes,
          description: input.description || running.description,
          notes: input.notes || null,
        })
        .where(eq(timeEntries.id, running.id));
      return { id: running.id, startTime: running.startTime, endTime: now };
    }),

  /** Switch to a different work order or entry type without clocking out */
  switchTask: staffProcedure
    .input(z.object({
      entryType: z.enum(["arbeit", "pause", "fahrt", "reinigung", "verwaltung"]).default("arbeit"),
      workOrderId: z.number().optional(),
      description: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [running] = await db
        .select()
        .from(timeEntries)
        .where(and(eq(timeEntries.userId, ctx.user.id), isNull(timeEntries.endTime)))
        .limit(1);
      const now = Date.now();
      if (running) {
        await db.update(timeEntries).set({ endTime: now }).where(eq(timeEntries.id, running.id));
      }
      const [result] = await db.insert(timeEntries).values({
        userId: ctx.user.id,
        workOrderId: input.workOrderId || null,
        entryType: input.entryType,
        startTime: now,
        description: input.description || "",
      });
      return { id: result.insertId, startTime: now };
    }),

  /** List time entries for a user within a date range */
  list: staffProcedure
    .input(z.object({
      userId: z.number().optional(),
      startDate: z.number(),
      endDate: z.number(),
      workOrderId: z.number().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const targetUserId = input.userId || ctx.user.id;
      if (targetUserId !== ctx.user.id && !["admin", "geschaeftsfuehrer", "werkstattchef", "hr"].includes(ctx.user.role)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Keine Berechtigung." });
      }
      const conditions = [
        eq(timeEntries.userId, targetUserId),
        gte(timeEntries.startTime, input.startDate),
        lte(timeEntries.startTime, input.endDate),
      ];
      if (input.workOrderId) {
        conditions.push(eq(timeEntries.workOrderId, input.workOrderId));
      }
      const entries = await db
        .select()
        .from(timeEntries)
        .where(and(...conditions))
        .orderBy(desc(timeEntries.startTime));
      return entries;
    }),

  /** Get daily/weekly/monthly summary for a user */
  summary: staffProcedure
    .input(z.object({
      userId: z.number().optional(),
      startDate: z.number(),
      endDate: z.number(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const targetUserId = input.userId || ctx.user.id;
      if (targetUserId !== ctx.user.id && !["admin", "geschaeftsfuehrer", "werkstattchef", "hr"].includes(ctx.user.role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const entries = await db
        .select()
        .from(timeEntries)
        .where(and(
          eq(timeEntries.userId, targetUserId),
          gte(timeEntries.startTime, input.startDate),
          lte(timeEntries.startTime, input.endDate),
        ));

      let totalMinutes = 0;
      let totalBreakMinutes = 0;
      let arbeitMinutes = 0;
      let pauseMinutes = 0;
      let fahrtMinutes = 0;
      let verwaltungMinutes = 0;
      let targetMinutesTotal = 0;

      for (const e of entries) {
        if (!e.endTime) continue;
        const dur = Math.round((e.endTime - e.startTime) / 60000) - e.breakMinutes;
        totalMinutes += dur;
        totalBreakMinutes += e.breakMinutes;
        targetMinutesTotal += e.targetMinutes;
        switch (e.entryType) {
          case "arbeit": arbeitMinutes += dur; break;
          case "pause": pauseMinutes += dur; break;
          case "fahrt": fahrtMinutes += dur; break;
          case "verwaltung": verwaltungMinutes += dur; break;
        }
      }

      const productivity = targetMinutesTotal > 0
        ? Math.round((arbeitMinutes / targetMinutesTotal) * 100)
        : 0;

      return {
        totalMinutes,
        totalBreakMinutes,
        arbeitMinutes,
        pauseMinutes,
        fahrtMinutes,
        verwaltungMinutes,
        targetMinutesTotal,
        productivity,
        entryCount: entries.length,
      };
    }),

  /** Admin: Get all employees' time overview */
  allEmployees: managerProcedure
    .input(z.object({
      startDate: z.number(),
      endDate: z.number(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const employees = await db.select({ id: users.id, name: users.name, role: users.role })
        .from(users)
        .where(sql`${users.role} IN ('mitarbeiter', 'werkstatt', 'werkstattchef', 'hr', 'buchhalter', 'manager', 'admin', 'geschaeftsfuehrer')`);

      const result = [];
      for (const emp of employees) {
        const entries = await db
          .select()
          .from(timeEntries)
          .where(and(
            eq(timeEntries.userId, emp.id),
            gte(timeEntries.startTime, input.startDate),
            lte(timeEntries.startTime, input.endDate),
          ));

        let totalMinutes = 0;
        let arbeitMinutes = 0;
        let targetMinutes = 0;
        const isRunning = entries.some((e: typeof entries[number]) => !e.endTime);

        for (const e of entries) {
          if (!e.endTime) continue;
          const dur = Math.round((e.endTime - e.startTime) / 60000) - e.breakMinutes;
          totalMinutes += dur;
          if (e.entryType === "arbeit") arbeitMinutes += dur;
          targetMinutes += e.targetMinutes;
        }

        result.push({
          userId: emp.id,
          userName: emp.name || "Unbekannt",
          role: emp.role,
          totalMinutes,
          arbeitMinutes,
          targetMinutes,
          productivity: targetMinutes > 0 ? Math.round((arbeitMinutes / targetMinutes) * 100) : 0,
          entryCount: entries.length,
          isRunning,
        });
      }
      return result;
    }),

  /** Generate QR code token for an employee */
  generateQrToken: staffProcedure
    .input(z.object({ userId: z.number().optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const targetUserId = input.userId || ctx.user.id;
      if (targetUserId !== ctx.user.id && ctx.user.role !== "admin") {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const [user] = await db.select().from(users).where(eq(users.id, targetUserId)).limit(1);
      if (!user) throw new TRPCError({ code: "NOT_FOUND" });

      const token = crypto.randomBytes(32).toString("hex");
      qrTokens.set(token, { userId: targetUserId, userName: user.name || "Unbekannt", createdAt: Date.now() });
      return { token, userId: targetUserId, userName: user.name };
    }),

  /** Clock in/out via QR token */
  qrStamp: staffProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const tokenData = qrTokens.get(input.token);
      if (!tokenData) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Ungültiger QR-Code." });
      }
      if (Date.now() - tokenData.createdAt > 24 * 60 * 60 * 1000) {
        qrTokens.delete(input.token);
        throw new TRPCError({ code: "BAD_REQUEST", message: "QR-Code abgelaufen. Bitte neuen generieren." });
      }

      const [running] = await db
        .select()
        .from(timeEntries)
        .where(and(eq(timeEntries.userId, tokenData.userId), isNull(timeEntries.endTime)))
        .limit(1);

      const now = Date.now();
      if (running) {
        await db.update(timeEntries).set({ endTime: now }).where(eq(timeEntries.id, running.id));
        return { action: "clockOut" as const, userId: tokenData.userId, userName: tokenData.userName, time: now };
      } else {
        const [result] = await db.insert(timeEntries).values({
          userId: tokenData.userId,
          startTime: now,
          entryType: "arbeit",
          isQrScan: true,
        });
        return { action: "clockIn" as const, userId: tokenData.userId, userName: tokenData.userName, time: now, entryId: result.insertId };
      }
    }),

  /** Update a time entry */
  update: staffProcedure
    .input(z.object({
      id: z.number(),
      workOrderId: z.number().nullable().optional(),
      entryType: z.enum(["arbeit", "pause", "fahrt", "reinigung", "verwaltung"]).optional(),
      startTime: z.number().optional(),
      endTime: z.number().nullable().optional(),
      breakMinutes: z.number().min(0).optional(),
      description: z.string().optional(),
      targetMinutes: z.number().min(0).optional(),
      notes: z.string().nullable().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [entry] = await db.select().from(timeEntries).where(eq(timeEntries.id, input.id)).limit(1);
      if (!entry) throw new TRPCError({ code: "NOT_FOUND" });
      if (entry.userId !== ctx.user.id && !["admin", "geschaeftsfuehrer", "werkstattchef", "hr"].includes(ctx.user.role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      const { id, ...updates } = input;
      const cleanUpdates: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(updates)) {
        if (v !== undefined) cleanUpdates[k] = v;
      }
      if (Object.keys(cleanUpdates).length > 0) {
        await db.update(timeEntries).set(cleanUpdates).where(eq(timeEntries.id, id));
      }
      return { success: true };
    }),

  /** Delete a time entry */
  delete: staffProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [entry] = await db.select().from(timeEntries).where(eq(timeEntries.id, input.id)).limit(1);
      if (!entry) throw new TRPCError({ code: "NOT_FOUND" });
      if (entry.userId !== ctx.user.id && !["admin", "geschaeftsfuehrer", "werkstattchef", "hr"].includes(ctx.user.role)) {
        throw new TRPCError({ code: "FORBIDDEN" });
      }
      await db.delete(timeEntries).where(eq(timeEntries.id, input.id));
      return { success: true };
    }),

  /** Get time entries for a specific work order */
  byWorkOrder: staffProcedure
    .input(z.object({ workOrderId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const entries = await db
        .select()
        .from(timeEntries)
        .where(eq(timeEntries.workOrderId, input.workOrderId))
        .orderBy(desc(timeEntries.startTime));

      let totalMinutes = 0;
      let targetMinutes = 0;
      for (const e of entries) {
        if (!e.endTime) continue;
        totalMinutes += Math.round((e.endTime - e.startTime) / 60000) - e.breakMinutes;
        targetMinutes += e.targetMinutes;
      }

      return {
        entries,
        totalMinutes,
        targetMinutes,
        productivity: targetMinutes > 0 ? Math.round((totalMinutes / targetMinutes) * 100) : 0,
      };
    }),
});
