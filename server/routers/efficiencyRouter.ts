import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { managerProcedure, staffProcedure, router } from "../_core/trpc";
import {
  getEmployeeEfficiencyStats,
  listShifts,
  createShift,
  updateShift,
  deleteShift,
  listAbsences,
  createAbsence,
  updateAbsence,
  deleteAbsence,
  getShiftConflicts,
  getAbsenceConflicts,
  getStaffUsers,
} from "../db";

export const efficiencyRouter = router({
  // ─── Efficiency Dashboard ─────────────────────────────────────────────────

  /** Get efficiency stats for all employees in a date range */
  stats: managerProcedure
    .input(z.object({
      startDate: z.string(), // YYYY-MM-DD
      endDate: z.string(),   // YYYY-MM-DD
    }))
    .query(async ({ input }) => {
      const startMs = new Date(input.startDate + "T00:00:00Z").getTime();
      const endMs = new Date(input.endDate + "T23:59:59Z").getTime();
      return getEmployeeEfficiencyStats(startMs, endMs);
    }),

  // ─── Shift Planning ───────────────────────────────────────────────────────

  /** List all staff users for shift assignment */
  staffUsers: managerProcedure.query(async () => {
    return getStaffUsers();
  }),

  /** List shifts for a date range */
  listShifts: staffProcedure
    .input(z.object({
      startDate: z.string(),
      endDate: z.string(),
    }))
    .query(async ({ input }) => {
      return listShifts(input.startDate, input.endDate);
    }),

  /** Create a new shift */
  createShift: managerProcedure
    .input(z.object({
      userId: z.number(),
      date: z.string(),
      shiftType: z.enum(["frueh", "spaet", "ganztag", "frei"]),
      startTime: z.string(),
      endTime: z.string(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      // Check for conflicts
      const conflicts = await getShiftConflicts(input.userId, input.date, input.startTime, input.endTime);
      if (conflicts.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Es gibt bereits eine Schicht für diesen Mitarbeiter zu dieser Zeit.",
        });
      }
      // Check for absences
      const absenceConflicts = await getAbsenceConflicts(input.userId, input.date, input.date);
      const approvedAbsences = absenceConflicts.filter(a => a.status !== "abgelehnt");
      if (approvedAbsences.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Der Mitarbeiter hat an diesem Tag eine Abwesenheit eingetragen.",
        });
      }
      const id = await createShift(input);
      return { id };
    }),

  /** Update a shift */
  updateShift: managerProcedure
    .input(z.object({
      id: z.number(),
      userId: z.number().optional(),
      date: z.string().optional(),
      shiftType: z.enum(["frueh", "spaet", "ganztag", "frei"]).optional(),
      startTime: z.string().optional(),
      endTime: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      if (data.date && data.startTime && data.endTime && data.userId) {
        const conflicts = await getShiftConflicts(data.userId, data.date, data.startTime, data.endTime, id);
        if (conflicts.length > 0) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Es gibt bereits eine Schicht für diesen Mitarbeiter zu dieser Zeit.",
          });
        }
      }
      await updateShift(id, data);
      return { success: true };
    }),

  /** Delete a shift */
  deleteShift: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await deleteShift(input.id);
      return { success: true };
    }),

  // ─── Absences ─────────────────────────────────────────────────────────────

  /** List absences for a date range */
  listAbsences: staffProcedure
    .input(z.object({
      startDate: z.string(),
      endDate: z.string(),
    }))
    .query(async ({ input }) => {
      return listAbsences(input.startDate, input.endDate);
    }),

  /** Create an absence */
  createAbsence: staffProcedure
    .input(z.object({
      userId: z.number(),
      startDate: z.string(),
      endDate: z.string(),
      absenceType: z.enum(["ferien", "krank", "frei", "weiterbildung", "militaer", "sonstiges"]),
      status: z.enum(["beantragt", "genehmigt", "abgelehnt"]).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      // Non-managers can only create for themselves
      if (input.userId !== ctx.user.id && !["admin", "geschaeftsfuehrer", "werkstattchef", "hr"].includes(ctx.user.role)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Keine Berechtigung." });
      }
      // Check for conflicts
      const conflicts = await getAbsenceConflicts(input.userId, input.startDate, input.endDate);
      if (conflicts.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "Es gibt bereits eine Abwesenheit in diesem Zeitraum.",
        });
      }
      const id = await createAbsence({
        ...input,
        status: input.status || (["admin", "geschaeftsfuehrer", "hr"].includes(ctx.user.role) ? "genehmigt" : "beantragt"),
      });
      return { id };
    }),

  /** Update an absence (approve/reject) */
  updateAbsence: managerProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["beantragt", "genehmigt", "abgelehnt"]).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      await updateAbsence(id, data);
      return { success: true };
    }),

  /** Delete an absence */
  deleteAbsence: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await deleteAbsence(input.id);
      return { success: true };
    }),
});
