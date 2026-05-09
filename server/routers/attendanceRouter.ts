import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { staffProcedure, managerProcedure, router } from "../_core/trpc";
import {
  getAttendanceToday,
  attendanceClockIn,
  attendanceClockOut,
  attendanceBreakStart,
  attendanceBreakEnd,
  getAttendanceRange,
  getAllAttendanceToday,
  getWorkOrderByQrToken,
  getActiveWorkOrderTimeLog,
  getAnyActiveWorkOrderTimeLog,
  startWorkOrderTimeLog,
  stopWorkOrderTimeLog,
  getWorkOrderTimeLogs,
  updateWorkOrderActualMinutes,
  setWorkOrderQrToken,
  getWorkOrderById,
  updateWorkOrder,
  getDb,
} from "../db";
import { notifyOwner } from "../_core/notification";
import { workOrders } from "../../drizzle/schema";
import { eq } from "drizzle-orm";
import crypto from "crypto";

/** Get Swiss date string (Europe/Zurich) */
function getSwissDateStr(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
}

export const attendanceRouter = router({
  // ─── Anwesenheitszeit (Attendance) ─────────────────────────────────────────

  /** Get today's attendance for the logged-in user */
  today: staffProcedure.query(async ({ ctx }) => {
    const dateStr = getSwissDateStr();
    return getAttendanceToday(ctx.user.id, dateStr);
  }),

  /** Clock in for the day */
  clockIn: staffProcedure.mutation(async ({ ctx }) => {
    const dateStr = getSwissDateStr();
    const existing = await getAttendanceToday(ctx.user.id, dateStr);
    if (existing) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Sie sind heute bereits eingestempelt." });
    }
    const result = await attendanceClockIn(ctx.user.id, dateStr);

    // Notify owner/admin about check-in
    const now = new Date();
    const timeStr = now.toLocaleTimeString("de-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit" });
    notifyOwner({
      title: `Anmeldung: ${ctx.user.name || "Mitarbeiter"}`,
      content: `${ctx.user.name || "Mitarbeiter"} (${ctx.user.role}) hat sich um ${timeStr} angemeldet.`,
    }).catch(console.error);

    return result;
  }),

  /** Clock out for the day */
  clockOut: staffProcedure.mutation(async ({ ctx }) => {
    const dateStr = getSwissDateStr();
    const session = await getAttendanceToday(ctx.user.id, dateStr);
    if (!session) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Keine aktive Anwesenheit gefunden." });
    }
    if (session.status === "completed") {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Sie sind heute bereits ausgestempelt." });
    }
    if (session.status === "on_break") {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Bitte beenden Sie zuerst Ihre Pause." });
    }
    return attendanceClockOut(session.id);
  }),

  /** Start break */
  breakStart: staffProcedure.mutation(async ({ ctx }) => {
    const dateStr = getSwissDateStr();
    const session = await getAttendanceToday(ctx.user.id, dateStr);
    if (!session || session.status !== "active") {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Keine aktive Anwesenheit gefunden." });
    }
    return attendanceBreakStart(session.id);
  }),

  /** End break */
  breakEnd: staffProcedure.mutation(async ({ ctx }) => {
    const dateStr = getSwissDateStr();
    const session = await getAttendanceToday(ctx.user.id, dateStr);
    if (!session || session.status !== "on_break") {
      throw new TRPCError({ code: "BAD_REQUEST", message: "Keine laufende Pause gefunden." });
    }
    const breakDuration = Math.round((Date.now() - (session.breakStart || Date.now())) / 60000);
    return attendanceBreakEnd(session.id, breakDuration);
  }),

  /** Get attendance history for a user */
  history: staffProcedure
    .input(z.object({
      userId: z.number().optional(),
      startDate: z.string(), // YYYY-MM-DD
      endDate: z.string(),   // YYYY-MM-DD
    }))
    .query(async ({ ctx, input }) => {
      const targetUserId = input.userId || ctx.user.id;
      if (targetUserId !== ctx.user.id && !["admin", "geschaeftsfuehrer", "werkstattchef", "hr"].includes(ctx.user.role)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Keine Berechtigung." });
      }
      return getAttendanceRange(targetUserId, input.startDate, input.endDate);
    }),

  /** Get all employees' attendance for today (manager+) */
  allToday: managerProcedure.query(async () => {
    const dateStr = getSwissDateStr();
    return getAllAttendanceToday(dateStr);
  }),

  // ─── Auftragszeit (Work Order Time via QR) ─────────────────────────────────

  /** Scan QR code to start/stop work on an order */
  scanQr: staffProcedure
    .input(z.object({ qrToken: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      // Check attendance first
      const dateStr = getSwissDateStr();
      const attendance = await getAttendanceToday(ctx.user.id, dateStr);
      if (!attendance || attendance.status === "completed") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Sie müssen sich zuerst anmelden (Anwesenheit einstempeln), bevor Sie an Aufträgen arbeiten können.",
        });
      }

      // Find work order by QR token
      const workOrder = await getWorkOrderByQrToken(input.qrToken);
      if (!workOrder) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Auftrag nicht gefunden. Ungültiger QR-Code." });
      }

      if (workOrder.status === "storniert" || workOrder.status === "abgeholt") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Auftrag ${workOrder.orderNumber} ist ${workOrder.status}.` });
      }

      // Check if there's an active time log for this user on this order
      const activeLog = await getActiveWorkOrderTimeLog(workOrder.id, ctx.user.id);

      if (activeLog) {
        // Stop working (scan out)
        const result = await stopWorkOrderTimeLog(activeLog.id);
        await updateWorkOrderActualMinutes(workOrder.id);

        // If work order was in_arbeit and all logs are closed, check if it's done
        return {
          action: "stop" as const,
          workOrderId: workOrder.id,
          orderNumber: workOrder.orderNumber,
          title: workOrder.title,
          durationMinutes: result.durationMinutes,
          endTime: result.endTime,
        };
      } else {
        // Stop any other active work order time log first
        const otherActive = await getAnyActiveWorkOrderTimeLog(ctx.user.id);
        if (otherActive) {
          await stopWorkOrderTimeLog(otherActive.id);
          await updateWorkOrderActualMinutes(otherActive.workOrderId);
        }

        // Start working (scan in)
        const result = await startWorkOrderTimeLog(workOrder.id, ctx.user.id, true);

        // Update work order status to in_arbeit if it was offen
        if (workOrder.status === "offen") {
          const db = await getDb();
          if (db) {
            await db.update(workOrders).set({
              status: "in_arbeit",
              actualStart: Date.now(),
              assignedTo: ctx.user.id,
            }).where(eq(workOrders.id, workOrder.id));
          }
        }

        return {
          action: "start" as const,
          workOrderId: workOrder.id,
          orderNumber: workOrder.orderNumber,
          title: workOrder.title,
          startTime: result.startTime,
          stoppedOther: otherActive ? true : false,
        };
      }
    }),

  /** Get time logs for a work order */
  workOrderLogs: staffProcedure
    .input(z.object({ workOrderId: z.number() }))
    .query(async ({ input }) => {
      return getWorkOrderTimeLogs(input.workOrderId);
    }),

  /** Get current active work order for the logged-in user */
  activeWorkOrder: staffProcedure.query(async ({ ctx }) => {
    const activeLog = await getAnyActiveWorkOrderTimeLog(ctx.user.id);
    if (!activeLog) return null;

    const workOrder = await getWorkOrderById(activeLog.workOrderId);
    return {
      log: activeLog,
      workOrder: workOrder ? {
        id: workOrder.id,
        orderNumber: workOrder.orderNumber,
        title: workOrder.title,
        status: workOrder.status,
      } : null,
    };
  }),

  /** Generate QR token for a work order (creates if not exists) */
  generateWorkOrderQr: managerProcedure
    .input(z.object({ workOrderId: z.number() }))
    .mutation(async ({ input }) => {
      const workOrder = await getWorkOrderById(input.workOrderId);
      if (!workOrder) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Auftrag nicht gefunden." });
      }

      // If already has a QR token, return it
      if (workOrder.qrToken) {
        return { qrToken: workOrder.qrToken, orderNumber: workOrder.orderNumber };
      }

      // Generate new token
      const qrToken = crypto.randomBytes(32).toString("hex");
      await setWorkOrderQrToken(input.workOrderId, qrToken);
      return { qrToken, orderNumber: workOrder.orderNumber };
    }),

  /** Mark work order as confirmed by service (Schlüsseleinwurf) */
  confirmKeyDrop: managerProcedure
    .input(z.object({ workOrderId: z.number() }))
    .mutation(async ({ input }) => {
      const workOrder = await getWorkOrderById(input.workOrderId);
      if (!workOrder) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Auftrag nicht gefunden." });
      }

      // Generate QR token if not exists
      let qrToken = workOrder.qrToken;
      if (!qrToken) {
        qrToken = crypto.randomBytes(32).toString("hex");
      }

      await updateWorkOrder(input.workOrderId, {
        isKeyDrop: true,
        isConfirmedByService: true,
        qrToken,
      } as any);

      return { success: true, qrToken };
    }),

  /** Mark work order as confirmed by customer signature */
  confirmSignature: managerProcedure
    .input(z.object({
      workOrderId: z.number(),
      signatureData: z.string().min(1),
    }))
    .mutation(async ({ input }) => {
      const workOrder = await getWorkOrderById(input.workOrderId);
      if (!workOrder) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Auftrag nicht gefunden." });
      }

      // Generate QR token if not exists
      let qrToken = workOrder.qrToken;
      if (!qrToken) {
        qrToken = crypto.randomBytes(32).toString("hex");
      }

      await updateWorkOrder(input.workOrderId, {
        customerSignature: input.signatureData,
        isConfirmedByService: true,
        qrToken,
      } as any);

      return { success: true, qrToken };
    }),

  /** Complete a work order (mark as fertig) */
  completeWorkOrder: staffProcedure
    .input(z.object({ workOrderId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const workOrder = await getWorkOrderById(input.workOrderId);
      if (!workOrder) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Auftrag nicht gefunden." });
      }

      // Stop any active time logs
      const activeLog = await getActiveWorkOrderTimeLog(input.workOrderId, ctx.user.id);
      if (activeLog) {
        await stopWorkOrderTimeLog(activeLog.id);
      }
      await updateWorkOrderActualMinutes(input.workOrderId);

      const db = await getDb();
      if (db) {
        await db.update(workOrders).set({
          status: "fertig",
          actualEnd: Date.now(),
        }).where(eq(workOrders.id, input.workOrderId));
      }

      return { success: true };
    }),
});
