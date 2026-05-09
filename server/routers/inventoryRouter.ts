import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { staffProcedure, managerProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { inventoryItems, inventoryMovements, suppliers } from "../../drizzle/schema";
import { eq, and, gte, lte, desc, like, or, sql } from "drizzle-orm";

export const inventoryRouter = router({
  /** List inventory items with search and filter */
  list: staffProcedure
    .input(z.object({
      search: z.string().optional(),
      category: z.string().optional(),
      lowStock: z.boolean().optional(),
      supplierId: z.number().optional(),
      limit: z.number().min(1).max(200).default(50),
      offset: z.number().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      const conditions = [eq(inventoryItems.isActive, true)];

      if (input.search) {
        const s = `%${input.search}%`;
        conditions.push(or(
          like(inventoryItems.name, s),
          like(inventoryItems.artikelNr, s),
          like(inventoryItems.barcode, s),
          like(inventoryItems.oeNumber, s),
          like(inventoryItems.tecDocNr, s),
        )!);
      }
      if (input.category) {
        conditions.push(eq(inventoryItems.category, input.category));
      }
      if (input.supplierId) {
        conditions.push(eq(inventoryItems.supplierId, input.supplierId));
      }
      if (input.lowStock) {
        conditions.push(sql`${inventoryItems.stock} <= ${inventoryItems.minStock}`);
      }

      const items = await db
        .select()
        .from(inventoryItems)
        .where(and(...conditions))
        .orderBy(inventoryItems.name)
        .limit(input.limit)
        .offset(input.offset);

      const [countResult] = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(inventoryItems)
        .where(and(...conditions));

      return { items, total: countResult?.count || 0 };
    }),

  /** Get a single inventory item by ID */
  getById: staffProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [item] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, input.id)).limit(1);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Artikel nicht gefunden." });

      // Get supplier info if linked
      let supplier = null;
      if (item.supplierId) {
        const [s] = await db.select().from(suppliers).where(eq(suppliers.id, item.supplierId)).limit(1);
        supplier = s || null;
      }

      return { ...item, supplier };
    }),

  /** Create a new inventory item */
  create: managerProcedure
    .input(z.object({
      artikelNr: z.string().min(1),
      name: z.string().min(1),
      description: z.string().optional(),
      category: z.string().default("Allgemein"),
      unit: z.string().default("Stk."),
      purchasePrice: z.number().min(0).default(0),
      sellingPrice: z.number().min(0).default(0),
      stock: z.number().min(0).default(0),
      minStock: z.number().min(0).default(0),
      maxStock: z.number().min(0).default(0),
      location: z.string().optional(),
      supplierId: z.number().optional(),
      supplierArtikelNr: z.string().optional(),
      barcode: z.string().optional(),
      tecDocNr: z.string().optional(),
      oeNumber: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [result] = await db.insert(inventoryItems).values({
        artikelNr: input.artikelNr,
        name: input.name,
        description: input.description || null,
        category: input.category,
        unit: input.unit,
        purchasePrice: input.purchasePrice,
        sellingPrice: input.sellingPrice,
        stock: input.stock,
        minStock: input.minStock,
        maxStock: input.maxStock,
        location: input.location || "",
        supplierId: input.supplierId || null,
        supplierArtikelNr: input.supplierArtikelNr || "",
        barcode: input.barcode || "",
        tecDocNr: input.tecDocNr || "",
        oeNumber: input.oeNumber || "",
      });

      // If initial stock > 0, create an inventory movement
      if (input.stock > 0) {
        await db.insert(inventoryMovements).values({
          itemId: result.insertId,
          movementType: "inventur",
          quantity: input.stock,
          stockAfter: input.stock,
          reference: "Erstbestand",
          userId: ctx.user.id,
          userName: ctx.user.name || "System",
        });
      }

      return { id: result.insertId };
    }),

  /** Update an inventory item */
  update: managerProcedure
    .input(z.object({
      id: z.number(),
      artikelNr: z.string().optional(),
      name: z.string().optional(),
      description: z.string().nullable().optional(),
      category: z.string().optional(),
      unit: z.string().optional(),
      purchasePrice: z.number().min(0).optional(),
      sellingPrice: z.number().min(0).optional(),
      minStock: z.number().min(0).optional(),
      maxStock: z.number().min(0).optional(),
      location: z.string().optional(),
      supplierId: z.number().nullable().optional(),
      supplierArtikelNr: z.string().optional(),
      barcode: z.string().optional(),
      tecDocNr: z.string().optional(),
      oeNumber: z.string().optional(),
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
        await db.update(inventoryItems).set(cleanUpdates).where(eq(inventoryItems.id, id));
      }
      return { success: true };
    }),

  /** Deactivate an inventory item (soft delete) */
  deactivate: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      await db.update(inventoryItems).set({ isActive: false }).where(eq(inventoryItems.id, input.id));
      return { success: true };
    }),

  /** Record an inventory movement (stock in/out/correction) */
  addMovement: staffProcedure
    .input(z.object({
      itemId: z.number(),
      movementType: z.enum(["eingang", "ausgang", "korrektur", "retoure", "inventur"]),
      quantity: z.number(),
      reference: z.string().optional(),
      workOrderId: z.number().optional(),
      supplierOrderId: z.number().optional(),
      unitPrice: z.number().min(0).optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      // Get current item
      const [item] = await db.select().from(inventoryItems).where(eq(inventoryItems.id, input.itemId)).limit(1);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Artikel nicht gefunden." });

      // Calculate new stock
      let quantityChange = input.quantity;
      if (input.movementType === "ausgang") {
        quantityChange = -Math.abs(input.quantity);
      } else if (input.movementType === "retoure" || input.movementType === "eingang") {
        quantityChange = Math.abs(input.quantity);
      }
      // For korrektur and inventur, use the signed value as-is

      const newStock = item.stock + quantityChange;
      if (newStock < 0 && input.movementType !== "korrektur") {
        throw new TRPCError({ code: "BAD_REQUEST", message: `Nicht genügend Bestand. Aktuell: ${item.stock}` });
      }

      // Insert movement
      const [result] = await db.insert(inventoryMovements).values({
        itemId: input.itemId,
        movementType: input.movementType,
        quantity: quantityChange,
        stockAfter: newStock,
        reference: input.reference || "",
        workOrderId: input.workOrderId || null,
        supplierOrderId: input.supplierOrderId || null,
        unitPrice: input.unitPrice || 0,
        notes: input.notes || null,
        userId: ctx.user.id,
        userName: ctx.user.name || "System",
      });

      // Update stock
      await db.update(inventoryItems).set({ stock: newStock }).where(eq(inventoryItems.id, input.itemId));

      return { id: result.insertId, newStock };
    }),

  /** Get movement history for an item */
  movements: staffProcedure
    .input(z.object({
      itemId: z.number(),
      limit: z.number().min(1).max(200).default(50),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const movements = await db
        .select()
        .from(inventoryMovements)
        .where(eq(inventoryMovements.itemId, input.itemId))
        .orderBy(desc(inventoryMovements.createdAt))
        .limit(input.limit);
      return movements;
    }),

  /** Get low stock items (below minimum) */
  lowStock: staffProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
    const items = await db
      .select()
      .from(inventoryItems)
      .where(and(
        eq(inventoryItems.isActive, true),
        sql`${inventoryItems.stock} <= ${inventoryItems.minStock}`,
        sql`${inventoryItems.minStock} > 0`,
      ))
      .orderBy(inventoryItems.name);
    return items;
  }),

  /** Get inventory categories */
  categories: staffProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
    const result = await db
      .select({ category: inventoryItems.category, count: sql<number>`COUNT(*)` })
      .from(inventoryItems)
      .where(eq(inventoryItems.isActive, true))
      .groupBy(inventoryItems.category)
      .orderBy(inventoryItems.category);
    return result;
  }),

  /** Generate reorder suggestions for items below minimum stock */
  reorderSuggestions: managerProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
    const items = await db
      .select({
        id: inventoryItems.id,
        artikelNr: inventoryItems.artikelNr,
        name: inventoryItems.name,
        category: inventoryItems.category,
        stock: inventoryItems.stock,
        minStock: inventoryItems.minStock,
        unit: inventoryItems.unit,
        purchasePrice: inventoryItems.purchasePrice,
        supplierId: inventoryItems.supplierId,
        supplierName: suppliers.name,
      })
      .from(inventoryItems)
      .leftJoin(suppliers, eq(inventoryItems.supplierId, suppliers.id))
      .where(and(
        eq(inventoryItems.isActive, true),
        sql`${inventoryItems.stock} <= ${inventoryItems.minStock}`,
        sql`${inventoryItems.minStock} > 0`,
      ))
      .orderBy(sql`(${inventoryItems.minStock} - ${inventoryItems.stock}) DESC`);

    return items.map(item => ({
      ...item,
      deficit: (item.minStock || 0) - (item.stock || 0),
      suggestedOrderQty: Math.max((item.minStock || 0) * 2 - (item.stock || 0), 1),
      estimatedCost: Math.max((item.minStock || 0) * 2 - (item.stock || 0), 1) * (item.purchasePrice || 0),
    }));
  }),

  /** Get inventory value summary */
  valueSummary: managerProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
    const [result] = await db
      .select({
        totalItems: sql<number>`COUNT(*)`,
        totalStock: sql<number>`SUM(${inventoryItems.stock})`,
        totalPurchaseValue: sql<number>`SUM(${inventoryItems.stock} * ${inventoryItems.purchasePrice})`,
        totalSellingValue: sql<number>`SUM(${inventoryItems.stock} * ${inventoryItems.sellingPrice})`,
        lowStockCount: sql<number>`SUM(CASE WHEN ${inventoryItems.stock} <= ${inventoryItems.minStock} AND ${inventoryItems.minStock} > 0 THEN 1 ELSE 0 END)`,
      })
      .from(inventoryItems)
      .where(eq(inventoryItems.isActive, true));
    return result;
  }),
});
