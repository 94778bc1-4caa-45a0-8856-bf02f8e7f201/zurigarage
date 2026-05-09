import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { managerProcedure, staffProcedure, router } from "../_core/trpc";
import {
  listServiceCatalogItems,
  getServiceCatalogItemById,
  createServiceCatalogItem,
  updateServiceCatalogItem,
  deleteServiceCatalogItem,
} from "../db";

const categoryEnum = z.enum([
  "reifen", "service", "bremsen", "karosserie", "elektrik",
  "motor", "getriebe", "fahrwerk", "klima", "inspektion", "sonstiges",
]);

const itemTypeEnum = z.enum(["arbeit", "material", "fremdleistung"]);

export const serviceCatalogRouter = router({
  /** List all catalog items with optional filters */
  list: staffProcedure
    .input(z.object({
      category: categoryEnum.optional(),
      itemType: itemTypeEnum.optional(),
      isActive: z.boolean().optional(),
    }).optional())
    .query(async ({ input }) => {
      return listServiceCatalogItems(input || {});
    }),

  /** Get a single catalog item */
  getById: staffProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const item = await getServiceCatalogItemById(input.id);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Stammdaten-Position nicht gefunden" });
      return item;
    }),

  /** Create a new catalog item */
  create: managerProcedure
    .input(z.object({
      category: categoryEnum,
      name: z.string().min(1, "Name ist erforderlich"),
      description: z.string().optional(),
      itemType: itemTypeEnum,
      unit: z.string().default("Stk."),
      unitPrice: z.number().int().min(0),
      laborMinutes: z.number().int().min(0).optional(),
      isFixedPrice: z.boolean().default(true),
      sortOrder: z.number().int().optional(),
      articleNumber: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const id = await createServiceCatalogItem({
        category: input.category,
        name: input.name,
        description: input.description || null,
        itemType: input.itemType,
        unit: input.unit,
        unitPrice: input.unitPrice,
        laborMinutes: input.laborMinutes || 0,
        isFixedPrice: input.isFixedPrice,
        sortOrder: input.sortOrder || 0,
        articleNumber: input.articleNumber || "",
      });
      return { id };
    }),

  /** Update a catalog item */
  update: managerProcedure
    .input(z.object({
      id: z.number(),
      category: categoryEnum.optional(),
      name: z.string().min(1).optional(),
      description: z.string().nullable().optional(),
      itemType: itemTypeEnum.optional(),
      unit: z.string().optional(),
      unitPrice: z.number().int().min(0).optional(),
      laborMinutes: z.number().int().min(0).optional(),
      isFixedPrice: z.boolean().optional(),
      isActive: z.boolean().optional(),
      sortOrder: z.number().int().optional(),
      articleNumber: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const existing = await getServiceCatalogItemById(input.id);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });
      const { id, ...data } = input;
      await updateServiceCatalogItem(id, data as any);
      return { success: true };
    }),

  /** Delete a catalog item (hard delete) */
  delete: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const existing = await getServiceCatalogItemById(input.id);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });
      await deleteServiceCatalogItem(input.id);
      return { success: true };
    }),

  /** Import catalog items from CSV data */
  importCSV: managerProcedure
    .input(z.object({
      rows: z.array(z.object({
        name: z.string().min(1),
        description: z.string().optional(),
        category: categoryEnum,
        itemType: itemTypeEnum,
        unit: z.string().default("Stk."),
        unitPrice: z.number().int().min(0),
        laborMinutes: z.number().int().min(0).optional(),
        isFixedPrice: z.boolean().default(true),
        articleNumber: z.string().optional(),
      })),
    }))
    .mutation(async ({ input }) => {
      let created = 0;
      let errors = 0;
      for (const row of input.rows) {
        try {
          await createServiceCatalogItem({
            category: row.category,
            name: row.name,
            description: row.description || null,
            itemType: row.itemType,
            unit: row.unit,
            unitPrice: row.unitPrice,
            laborMinutes: row.laborMinutes || 0,
            isFixedPrice: row.isFixedPrice,
            sortOrder: 0,
            articleNumber: row.articleNumber || "",
          });
          created++;
        } catch {
          errors++;
        }
      }
      return { created, errors, total: input.rows.length };
    }),

  /** Toggle active status */
  toggleActive: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const existing = await getServiceCatalogItemById(input.id);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });
      await updateServiceCatalogItem(input.id, { isActive: !existing.isActive });
      return { success: true, isActive: !existing.isActive };
    }),
});
