import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { staffProcedure, managerProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { workshopResources, workshopSlots, workOrders, users } from "../../drizzle/schema";
import { eq, and, gte, lte, desc, sql, or } from "drizzle-orm";

export const workshopPlannerRouter = router({
  // ─── Resources ─────────────────────────────────────────────────
  /** List all workshop resources */
  listResources: staffProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
    const resources = await db
      .select()
      .from(workshopResources)
      .where(eq(workshopResources.isActive, true))
      .orderBy(workshopResources.sortOrder, workshopResources.name);
    return resources;
  }),

  /** Create a workshop resource */
  createResource: managerProcedure
    .input(z.object({
      name: z.string().min(1),
      resourceType: z.enum(["hebebuehne", "arbeitsplatz", "spezialwerkzeug", "diagnose", "lackierkabine"]),
      description: z.string().optional(),
      sortOrder: z.number().default(0),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [result] = await db.insert(workshopResources).values({
        name: input.name,
        resourceType: input.resourceType,
        description: input.description || null,
        sortOrder: input.sortOrder,
      });
      return { id: result.insertId };
    }),

  /** Update a workshop resource */
  updateResource: managerProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      resourceType: z.enum(["hebebuehne", "arbeitsplatz", "spezialwerkzeug", "diagnose", "lackierkabine"]).optional(),
      status: z.enum(["verfuegbar", "belegt", "wartung", "defekt"]).optional(),
      description: z.string().nullable().optional(),
      sortOrder: z.number().optional(),
      isActive: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const { id, ...updates } = input;
      const cleanUpdates: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(updates)) {
        if (v !== undefined) cleanUpdates[k] = v;
      }
      if (Object.keys(cleanUpdates).length > 0) {
        await db.update(workshopResources).set(cleanUpdates).where(eq(workshopResources.id, id));
      }
      return { success: true };
    }),

  // ─── Slots / Planning ─────────────────────────────────────────
  /** Get slots for a date range (for calendar view) */
  getSlots: staffProcedure
    .input(z.object({
      startDate: z.number(), // UTC ms
      endDate: z.number(),
      resourceId: z.number().optional(),
      mechanicId: z.number().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      const conditions = [
        gte(workshopSlots.startTime, input.startDate),
        lte(workshopSlots.startTime, input.endDate),
      ];
      if (input.resourceId) {
        conditions.push(eq(workshopSlots.resourceId, input.resourceId));
      }
      if (input.mechanicId) {
        conditions.push(eq(workshopSlots.mechanicId, input.mechanicId));
      }

      const slots = await db
        .select()
        .from(workshopSlots)
        .where(and(...conditions))
        .orderBy(workshopSlots.startTime);

      return slots;
    }),

  /** Create a workshop slot (schedule work) */
  createSlot: staffProcedure
    .input(z.object({
      resourceId: z.number(),
      workOrderId: z.number().optional(),
      mechanicId: z.number().optional(),
      startTime: z.number(),
      endTime: z.number(),
      title: z.string().optional(),
      color: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      // Check for conflicts (overlapping slots on same resource)
      const conflicts = await db
        .select()
        .from(workshopSlots)
        .where(and(
          eq(workshopSlots.resourceId, input.resourceId),
          or(
            and(
              lte(workshopSlots.startTime, input.startTime),
              gte(workshopSlots.endTime, input.startTime),
            ),
            and(
              lte(workshopSlots.startTime, input.endTime),
              gte(workshopSlots.endTime, input.endTime),
            ),
            and(
              gte(workshopSlots.startTime, input.startTime),
              lte(workshopSlots.endTime, input.endTime),
            ),
          )!,
          sql`${workshopSlots.status} != 'storniert'`,
        ));

      if (conflicts.length > 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: `Zeitkonflikt: Die Ressource ist in diesem Zeitraum bereits belegt (${conflicts.length} Überschneidung(en)).`,
        });
      }

      // Get mechanic name if provided
      let mechanicName = "";
      if (input.mechanicId) {
        const [user] = await db.select().from(users).where(eq(users.id, input.mechanicId)).limit(1);
        mechanicName = user?.name || "Unbekannt";
      }

      const [result] = await db.insert(workshopSlots).values({
        resourceId: input.resourceId,
        workOrderId: input.workOrderId || null,
        mechanicId: input.mechanicId || null,
        mechanicName,
        startTime: input.startTime,
        endTime: input.endTime,
        title: input.title || "",
        color: input.color || "#3b82f6",
        notes: input.notes || null,
      });

      return { id: result.insertId };
    }),

  /** Update a workshop slot */
  updateSlot: staffProcedure
    .input(z.object({
      id: z.number(),
      resourceId: z.number().optional(),
      workOrderId: z.number().nullable().optional(),
      mechanicId: z.number().nullable().optional(),
      startTime: z.number().optional(),
      endTime: z.number().optional(),
      title: z.string().optional(),
      status: z.enum(["geplant", "aktiv", "abgeschlossen", "storniert"]).optional(),
      color: z.string().optional(),
      notes: z.string().nullable().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const { id, ...updates } = input;

      // Get mechanic name if mechanicId changed
      if (updates.mechanicId) {
        const [user] = await db.select().from(users).where(eq(users.id, updates.mechanicId)).limit(1);
        (updates as Record<string, unknown>).mechanicName = user?.name || "Unbekannt";
      }

      const cleanUpdates: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(updates)) {
        if (v !== undefined) cleanUpdates[k] = v;
      }
      if (Object.keys(cleanUpdates).length > 0) {
        await db.update(workshopSlots).set(cleanUpdates).where(eq(workshopSlots.id, id));
      }
      return { success: true };
    }),

  /** Delete a workshop slot */
  deleteSlot: staffProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      await db.delete(workshopSlots).where(eq(workshopSlots.id, input.id));
      return { success: true };
    }),

  /** Get daily utilization for resources */
  utilization: staffProcedure
    .input(z.object({
      date: z.number(), // UTC ms for start of day
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const dayEnd = input.date + 24 * 60 * 60 * 1000;

      const resources = await db
        .select()
        .from(workshopResources)
        .where(eq(workshopResources.isActive, true))
        .orderBy(workshopResources.sortOrder);

      const result = [];
      for (const res of resources) {
        const slots = await db
          .select()
          .from(workshopSlots)
          .where(and(
            eq(workshopSlots.resourceId, res.id),
            gte(workshopSlots.startTime, input.date),
            lte(workshopSlots.startTime, dayEnd),
            sql`${workshopSlots.status} != 'storniert'`,
          ));

        let bookedMinutes = 0;
        for (const s of slots) {
          bookedMinutes += Math.round((s.endTime - s.startTime) / 60000);
        }

        // Assume 9h workday = 540 minutes
        const totalMinutes = 540;
        const utilizationPercent = Math.min(100, Math.round((bookedMinutes / totalMinutes) * 100));

        result.push({
          resource: res,
          slotCount: slots.length,
          bookedMinutes,
          totalMinutes,
          utilizationPercent,
          slots,
        });
      }
      return result;
    }),

  /** Get employees for mechanic assignment */
  mechanics: staffProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
    const employees = await db
      .select({ id: users.id, name: users.name, role: users.role })
      .from(users)
      .where(sql`${users.role} IN ('mitarbeiter', 'werkstatt', 'werkstattchef', 'hr', 'buchhalter', 'manager', 'admin', 'geschaeftsfuehrer')`);
    return employees;
  }),
});
