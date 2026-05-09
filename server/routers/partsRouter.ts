import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { staffProcedure, managerProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  partsCatalog,
  supplierPrices,
  partsCart,
  partsOrders,
  partsOrderItems,
  partsSearchLog,
  suppliers,
  supplierOrders,
  supplierOrderItems,
  vehicleTypeCerts,
} from "../../drizzle/schema";
import { eq, and, or, like, desc, sql, inArray } from "drizzle-orm";
import {
  searchVehicleByTypenschein,
  getVehicleCategories,
  getSupplierArticles,
  searchByOeNummer,
  searchArticlesByKeyword,
  liveCompareSearch,
} from "../connectors";

// ═══════════════════════════════════════════════════════════════════════════════
// Availability labels for display
// ═══════════════════════════════════════════════════════════════════════════════
const VERFUEGBARKEIT_LABELS: Record<string, string> = {
  sofort: "Sofort lieferbar",
  lager: "Ab Lager",
  "1-2_tage": "1-2 Tage",
  "3-5_tage": "3-5 Tage",
  auf_anfrage: "Auf Anfrage",
  nicht_verfuegbar: "Nicht verfügbar",
};

const VERFUEGBARKEIT_SORT: Record<string, number> = {
  sofort: 0,
  lager: 1,
  "1-2_tage": 2,
  "3-5_tage": 3,
  auf_anfrage: 4,
  nicht_verfuegbar: 5,
};

export const partsRouter = router({
  // ═══════════════════════════════════════════════════════════════════════════
  // CATALOG MANAGEMENT
  // ═══════════════════════════════════════════════════════════════════════════

  /** Search parts catalog by article number, OE number, or description */
  search: staffProcedure
    .input(z.object({
      query: z.string().min(1),
      searchType: z.enum(["artikelnr", "oe_nummer", "bezeichnung"]).default("artikelnr"),
      limit: z.number().default(50),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      const q = `%${input.query}%`;
      let whereClause;

      if (input.searchType === "artikelnr") {
        whereClause = or(
          like(partsCatalog.artikelNr, q),
          like(partsCatalog.ean, q)
        );
      } else if (input.searchType === "oe_nummer") {
        whereClause = like(partsCatalog.oeNummer, q);
      } else {
        whereClause = or(
          like(partsCatalog.bezeichnung, q),
          like(partsCatalog.hersteller, q),
          like(partsCatalog.kategorie, q)
        );
      }

      const results = await db
        .select()
        .from(partsCatalog)
        .where(whereClause)
        .orderBy(partsCatalog.bezeichnung)
        .limit(input.limit);

      // Log the search
      await db.insert(partsSearchLog).values({
        userId: ctx.user.id,
        suchbegriff: input.query,
        suchtyp: input.searchType,
        resultCount: results.length,
        supplierCount: 0,
        cheapestPrice: 0,
      });

      return results;
    }),

  /** Get price comparison for a specific part across all suppliers */
  comparePreise: staffProcedure
    .input(z.object({
      partId: z.number(),
      sortBy: z.enum(["preis", "lieferzeit", "verfuegbarkeit"]).default("preis"),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      // Get the part info
      const [part] = await db.select().from(partsCatalog).where(eq(partsCatalog.id, input.partId)).limit(1);
      if (!part) throw new TRPCError({ code: "NOT_FOUND", message: "Artikel nicht gefunden" });

      // Get all prices from active suppliers
      const prices = await db
        .select({
          priceId: supplierPrices.id,
          partId: supplierPrices.partId,
          supplierId: supplierPrices.supplierId,
          supplierArtikelNr: supplierPrices.supplierArtikelNr,
          preis: supplierPrices.preis,
          listenpreis: supplierPrices.listenpreis,
          rabatt: supplierPrices.rabatt,
          verfuegbarkeit: supplierPrices.verfuegbarkeit,
          lieferzeitStunden: supplierPrices.lieferzeitStunden,
          lagerbestand: supplierPrices.lagerbestand,
          lastUpdated: supplierPrices.lastUpdated,
          supplierName: suppliers.name,
          supplierType: suppliers.supplierType,
          connectionStatus: suppliers.connectionStatus,
        })
        .from(supplierPrices)
        .innerJoin(suppliers, eq(supplierPrices.supplierId, suppliers.id))
        .where(
          and(
            eq(supplierPrices.partId, input.partId),
            eq(supplierPrices.isActive, true),
            eq(suppliers.isActive, true)
          )
        );

      // Sort based on preference
      const sorted = [...prices].sort((a, b) => {
        if (input.sortBy === "preis") {
          return a.preis - b.preis;
        } else if (input.sortBy === "lieferzeit") {
          return a.lieferzeitStunden - b.lieferzeitStunden;
        } else {
          return (VERFUEGBARKEIT_SORT[a.verfuegbarkeit] || 99) - (VERFUEGBARKEIT_SORT[b.verfuegbarkeit] || 99);
        }
      });

      // Find cheapest and fastest
      const cheapest = sorted.length > 0 ? sorted.reduce((min, p) => p.preis < min.preis ? p : min) : null;
      const fastest = sorted.length > 0 ? sorted.reduce((min, p) => p.lieferzeitStunden < min.lieferzeitStunden ? p : min) : null;

      return {
        part,
        prices: sorted.map(p => ({
          ...p,
          verfuegbarkeitLabel: VERFUEGBARKEIT_LABELS[p.verfuegbarkeit] || p.verfuegbarkeit,
          isCheapest: cheapest ? p.priceId === cheapest.priceId : false,
          isFastest: fastest ? p.priceId === fastest.priceId : false,
          ersparnis: cheapest && p.preis > cheapest.preis
            ? Math.round(((p.preis - cheapest.preis) / p.preis) * 100)
            : 0,
        })),
        summary: {
          totalSuppliers: sorted.length,
          cheapestPrice: cheapest?.preis || 0,
          cheapestSupplier: cheapest?.supplierName || "",
          fastestDelivery: fastest?.lieferzeitStunden || 0,
          fastestSupplier: fastest?.supplierName || "",
          avgPrice: sorted.length > 0 ? Math.round(sorted.reduce((sum, p) => sum + p.preis, 0) / sorted.length) : 0,
        },
      };
    }),

  /** Full search: search parts and get prices in one call */
  searchWithPrices: staffProcedure
    .input(z.object({
      query: z.string().min(1),
      searchType: z.enum(["artikelnr", "oe_nummer", "bezeichnung"]).default("artikelnr"),
      limit: z.number().default(20),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      const q = `%${input.query}%`;
      let whereClause;

      if (input.searchType === "artikelnr") {
        whereClause = or(
          like(partsCatalog.artikelNr, q),
          like(partsCatalog.ean, q)
        );
      } else if (input.searchType === "oe_nummer") {
        whereClause = like(partsCatalog.oeNummer, q);
      } else {
        whereClause = or(
          like(partsCatalog.bezeichnung, q),
          like(partsCatalog.hersteller, q),
          like(partsCatalog.kategorie, q)
        );
      }

      const parts = await db
        .select()
        .from(partsCatalog)
        .where(whereClause)
        .orderBy(partsCatalog.bezeichnung)
        .limit(input.limit);

      if (parts.length === 0) {
        // Log the search
        await db.insert(partsSearchLog).values({
          userId: ctx.user.id,
          suchbegriff: input.query,
          suchtyp: input.searchType,
          resultCount: 0,
          supplierCount: 0,
          cheapestPrice: 0,
        });
        return { results: [], totalParts: 0 };
      }

      const partIds = parts.map(p => p.id);

      // Get all prices for found parts
      const allPrices = await db
        .select({
          priceId: supplierPrices.id,
          partId: supplierPrices.partId,
          supplierId: supplierPrices.supplierId,
          supplierArtikelNr: supplierPrices.supplierArtikelNr,
          preis: supplierPrices.preis,
          listenpreis: supplierPrices.listenpreis,
          rabatt: supplierPrices.rabatt,
          verfuegbarkeit: supplierPrices.verfuegbarkeit,
          lieferzeitStunden: supplierPrices.lieferzeitStunden,
          lagerbestand: supplierPrices.lagerbestand,
          lastUpdated: supplierPrices.lastUpdated,
          supplierName: suppliers.name,
          supplierType: suppliers.supplierType,
        })
        .from(supplierPrices)
        .innerJoin(suppliers, eq(supplierPrices.supplierId, suppliers.id))
        .where(
          and(
            inArray(supplierPrices.partId, partIds),
            eq(supplierPrices.isActive, true),
            eq(suppliers.isActive, true)
          )
        );

      // Group prices by part
      const pricesByPart: Record<number, typeof allPrices> = {};
      for (const price of allPrices) {
        if (!pricesByPart[price.partId]) pricesByPart[price.partId] = [];
        pricesByPart[price.partId].push(price);
      }

      const results = parts.map(part => {
        const prices = (pricesByPart[part.id] || []).sort((a, b) => a.preis - b.preis);
        const cheapest = prices[0] || null;
        const fastest = prices.length > 0
          ? prices.reduce((min, p) => p.lieferzeitStunden < min.lieferzeitStunden ? p : min)
          : null;

        return {
          part,
          prices: prices.map(p => ({
            ...p,
            verfuegbarkeitLabel: VERFUEGBARKEIT_LABELS[p.verfuegbarkeit] || p.verfuegbarkeit,
            isCheapest: cheapest ? p.priceId === cheapest.priceId : false,
            isFastest: fastest ? p.priceId === fastest.priceId : false,
          })),
          cheapestPrice: cheapest?.preis || 0,
          cheapestSupplier: cheapest?.supplierName || "",
          supplierCount: prices.length,
        };
      });

      // Log the search
      const totalSuppliers = new Set(allPrices.map(p => p.supplierId)).size;
      const cheapestOverall = allPrices.length > 0 ? Math.min(...allPrices.map(p => p.preis)) : 0;
      await db.insert(partsSearchLog).values({
        userId: ctx.user.id,
        suchbegriff: input.query,
        suchtyp: input.searchType,
        resultCount: parts.length,
        supplierCount: totalSuppliers,
        cheapestPrice: cheapestOverall,
      });

      return { results, totalParts: parts.length };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // CATALOG CRUD (Manager only)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Add a part to the catalog */
  addPart: managerProcedure
    .input(z.object({
      artikelNr: z.string().min(1),
      oeNummer: z.string().default(""),
      bezeichnung: z.string().min(1),
      kategorie: z.string().default(""),
      hersteller: z.string().default(""),
      fahrzeugtyp: z.string().default(""),
      ean: z.string().default(""),
      teilTyp: z.enum(["original", "ident", "universal"]).default("ident"),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [result] = await db.insert(partsCatalog).values(input);
      return { id: result.insertId };
    }),

  /** Update a part */
  updatePart: managerProcedure
    .input(z.object({
      id: z.number(),
      artikelNr: z.string().optional(),
      oeNummer: z.string().optional(),
      bezeichnung: z.string().optional(),
      kategorie: z.string().optional(),
      hersteller: z.string().optional(),
      fahrzeugtyp: z.string().optional(),
      ean: z.string().optional(),
      teilTyp: z.enum(["original", "ident", "universal"]).optional(),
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
        await db.update(partsCatalog).set(cleanUpdates).where(eq(partsCatalog.id, id));
      }
      return { success: true };
    }),

  /** Delete a part from catalog */
  deletePart: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      // Delete associated prices first
      await db.delete(supplierPrices).where(eq(supplierPrices.partId, input.id));
      await db.delete(partsCatalog).where(eq(partsCatalog.id, input.id));
      return { success: true };
    }),

  /** List all parts (paginated) */
  listParts: staffProcedure
    .input(z.object({
      offset: z.number().default(0),
      limit: z.number().default(50),
      kategorie: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      let query = db.select().from(partsCatalog);
      if (input.kategorie) {
        query = query.where(eq(partsCatalog.kategorie, input.kategorie)) as any;
      }

      const results = await query
        .orderBy(desc(partsCatalog.updatedAt))
        .limit(input.limit)
        .offset(input.offset);

      const [countResult] = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(partsCatalog);

      return { parts: results, total: countResult.count };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // SUPPLIER PRICES
  // ═══════════════════════════════════════════════════════════════════════════

  /** Set/update price for a part at a specific supplier */
  setPrice: managerProcedure
    .input(z.object({
      partId: z.number(),
      supplierId: z.number(),
      supplierArtikelNr: z.string().default(""),
      preis: z.number().min(0),
      listenpreis: z.number().default(0),
      rabatt: z.number().default(0),
      verfuegbarkeit: z.enum(["sofort", "lager", "1-2_tage", "3-5_tage", "auf_anfrage", "nicht_verfuegbar"]).default("auf_anfrage"),
      lieferzeitStunden: z.number().default(0),
      lagerbestand: z.number().default(0),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      // Check if price already exists for this part+supplier
      const [existing] = await db
        .select()
        .from(supplierPrices)
        .where(and(
          eq(supplierPrices.partId, input.partId),
          eq(supplierPrices.supplierId, input.supplierId)
        ))
        .limit(1);

      if (existing) {
        await db.update(supplierPrices).set({
          ...input,
          lastUpdated: Date.now(),
        }).where(eq(supplierPrices.id, existing.id));
        return { id: existing.id, updated: true };
      } else {
        const [result] = await db.insert(supplierPrices).values({
          ...input,
          lastUpdated: Date.now(),
        });
        return { id: result.insertId, updated: false };
      }
    }),

  /** Bulk import prices (for batch updates) */
  bulkImportPrices: managerProcedure
    .input(z.object({
      prices: z.array(z.object({
        artikelNr: z.string(),
        bezeichnung: z.string(),
        oeNummer: z.string().default(""),
        hersteller: z.string().default(""),
        kategorie: z.string().default(""),
        teilTyp: z.enum(["original", "ident", "universal"]).default("ident"),
        supplierId: z.number(),
        preis: z.number(),
        listenpreis: z.number().default(0),
        rabatt: z.number().default(0),
        verfuegbarkeit: z.enum(["sofort", "lager", "1-2_tage", "3-5_tage", "auf_anfrage", "nicht_verfuegbar"]).default("auf_anfrage"),
        lieferzeitStunden: z.number().default(0),
        lagerbestand: z.number().default(0),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      let created = 0;
      let updated = 0;

      for (const item of input.prices) {
        // Find or create the part
        let [part] = await db
          .select()
          .from(partsCatalog)
          .where(eq(partsCatalog.artikelNr, item.artikelNr))
          .limit(1);

        if (!part) {
          const [result] = await db.insert(partsCatalog).values({
            artikelNr: item.artikelNr,
            bezeichnung: item.bezeichnung,
            oeNummer: item.oeNummer,
            hersteller: item.hersteller,
            kategorie: item.kategorie,
            teilTyp: item.teilTyp,
          });
          part = { id: result.insertId } as any;
          created++;
        }

        // Upsert the price
        const [existingPrice] = await db
          .select()
          .from(supplierPrices)
          .where(and(
            eq(supplierPrices.partId, part.id),
            eq(supplierPrices.supplierId, item.supplierId)
          ))
          .limit(1);

        if (existingPrice) {
          await db.update(supplierPrices).set({
            preis: item.preis,
            listenpreis: item.listenpreis,
            rabatt: item.rabatt,
            verfuegbarkeit: item.verfuegbarkeit,
            lieferzeitStunden: item.lieferzeitStunden,
            lagerbestand: item.lagerbestand,
            lastUpdated: Date.now(),
          }).where(eq(supplierPrices.id, existingPrice.id));
          updated++;
        } else {
          await db.insert(supplierPrices).values({
            partId: part.id,
            supplierId: item.supplierId,
            preis: item.preis,
            listenpreis: item.listenpreis,
            rabatt: item.rabatt,
            verfuegbarkeit: item.verfuegbarkeit,
            lieferzeitStunden: item.lieferzeitStunden,
            lagerbestand: item.lagerbestand,
            lastUpdated: Date.now(),
          });
          created++;
        }
      }

      return { created, updated, total: input.prices.length };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // SHOPPING CART
  // ═══════════════════════════════════════════════════════════════════════════

  /** Get current user's cart (grouped by supplier) */
  getCart: staffProcedure
    .query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      const items = await db
        .select()
        .from(partsCart)
        .where(eq(partsCart.userId, ctx.user.id))
        .orderBy(desc(partsCart.createdAt));

      // Group by supplier source
      const bySupplier: Record<string, {
        source: string;
        items: typeof items;
        total: number;
      }> = {};

      for (const item of items) {
        if (!bySupplier[item.source]) {
          bySupplier[item.source] = {
            source: item.source,
            items: [],
            total: 0,
          };
        }
        bySupplier[item.source].items.push(item);
        bySupplier[item.source].total += parseFloat(String(item.preis)) * item.menge;
      }

      return {
        items,
        bySupplier: Object.values(bySupplier),
        totalItems: items.length,
        totalAmount: items.reduce((sum, i) => sum + parseFloat(String(i.preis)) * i.menge, 0),
      };
    }),

  /** Add item to cart from live comparison results */
  addToCart: staffProcedure
    .input(z.object({
      artikelNr: z.string(),
      oeNummer: z.string().default(""),
      bezeichnung: z.string(),
      hersteller: z.string(),
      source: z.string(),
      preis: z.string(), // decimal as string
      listenpreis: z.string().default("0"),
      rabatt: z.string().default("0"),
      menge: z.number().min(1).default(1),
      verfuegbarkeit: z.string().default(""),
      lieferzeitStunden: z.number().default(0),
      lagerbestand: z.number().default(0),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      // Check if same article+source already in cart
      const [existing] = await db
        .select()
        .from(partsCart)
        .where(and(
          eq(partsCart.userId, ctx.user.id),
          eq(partsCart.artikelNr, input.artikelNr),
          eq(partsCart.source, input.source),
          eq(partsCart.hersteller, input.hersteller)
        ))
        .limit(1);

      if (existing) {
        // Update quantity
        await db.update(partsCart).set({
          menge: existing.menge + input.menge,
        }).where(eq(partsCart.id, existing.id));
        return { id: existing.id, updated: true };
      }

      const [result] = await db.insert(partsCart).values({
        userId: ctx.user.id,
        ...input,
      });
      return { id: result.insertId, updated: false };
    }),

  /** Update cart item quantity */
  updateCartItem: staffProcedure
    .input(z.object({
      cartId: z.number(),
      menge: z.number().min(1),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      await db.update(partsCart).set({ menge: input.menge })
        .where(and(eq(partsCart.id, input.cartId), eq(partsCart.userId, ctx.user.id)));
      return { success: true };
    }),

  /** Remove item from cart */
  removeFromCart: staffProcedure
    .input(z.object({ cartId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      await db.delete(partsCart)
        .where(and(eq(partsCart.id, input.cartId), eq(partsCart.userId, ctx.user.id)));
      return { success: true };
    }),

  /** Clear entire cart */
  clearCart: staffProcedure
    .mutation(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      await db.delete(partsCart).where(eq(partsCart.userId, ctx.user.id));
      return { success: true };
    }),

  /** Clear cart for a specific supplier */
  clearCartBySupplier: staffProcedure
    .input(z.object({ source: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      await db.delete(partsCart)
        .where(and(eq(partsCart.userId, ctx.user.id), eq(partsCart.source, input.source)));
      return { success: true };
    }),

  /** Get cart item count for badge */
  getCartCount: staffProcedure
    .query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) return { count: 0 };
      const [result] = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(partsCart)
        .where(eq(partsCart.userId, ctx.user.id));
      return { count: result?.count ?? 0 };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // ORDER PLACEMENT (Sammelbestellung pro Lieferant)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Place orders from cart (grouped by supplier source) */
  placeOrders: staffProcedure
    .input(z.object({
      notizen: z.string().optional(),
      /** Optionally only order for specific suppliers */
      sources: z.array(z.string()).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      // Get cart items (optionally filtered by source)
      let cartQuery = db
        .select()
        .from(partsCart)
        .where(eq(partsCart.userId, ctx.user.id));

      const cartItems = await cartQuery;

      // Filter by sources if specified
      const filteredItems = input.sources && input.sources.length > 0
        ? cartItems.filter(i => input.sources!.includes(i.source))
        : cartItems;

      if (filteredItems.length === 0) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Warenkorb ist leer" });
      }

      // Group by supplier source
      const bySupplier: Record<string, typeof filteredItems> = {};
      for (const item of filteredItems) {
        if (!bySupplier[item.source]) bySupplier[item.source] = [];
        bySupplier[item.source].push(item);
      }

      const orderIds: number[] = [];

      // Create one order per supplier
      for (const [source, items] of Object.entries(bySupplier)) {
        const totalAmount = items.reduce((sum, i) => sum + parseFloat(String(i.preis)) * i.menge, 0);

        const [order] = await db.insert(partsOrders).values({
          userId: ctx.user.id,
          source,
          status: "pending",
          totalPreis: totalAmount.toFixed(2),
          anzahlArtikel: items.length,
          notizen: input.notizen || null,
        });

        // Create order items
        for (const item of items) {
          await db.insert(partsOrderItems).values({
            orderId: order.insertId,
            artikelNr: item.artikelNr,
            oeNummer: item.oeNummer,
            bezeichnung: item.bezeichnung,
            hersteller: item.hersteller,
            source: item.source,
            preis: String(item.preis),
            listenpreis: String(item.listenpreis),
            menge: item.menge,
          });
        }

        orderIds.push(order.insertId);
      }

      // Clear ordered items from cart
      const orderedItemIds = filteredItems.map(i => i.id);
      if (orderedItemIds.length > 0) {
        await db.delete(partsCart)
          .where(and(
            eq(partsCart.userId, ctx.user.id),
            inArray(partsCart.id, orderedItemIds)
          ));
      }

      return {
        orderIds,
        orderCount: orderIds.length,
        message: `${orderIds.length} Sammelbestellung(en) bei ${Object.keys(bySupplier).length} Lieferant(en) erstellt`,
      };
    }),

  /** Get order history */
  getOrders: staffProcedure
    .input(z.object({
      limit: z.number().default(20),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      const orders = await db
        .select()
        .from(partsOrders)
        .where(eq(partsOrders.userId, ctx.user.id))
        .orderBy(desc(partsOrders.createdAt))
        .limit(input.limit);

      // Get items for each order
      const ordersWithItems = await Promise.all(
        orders.map(async (order) => {
          const items = await db
            .select()
            .from(partsOrderItems)
            .where(eq(partsOrderItems.orderId, order.id));
          return { ...order, items };
        })
      );

      return ordersWithItems;
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // SEARCH ANALYTICS
  // ═══════════════════════════════════════════════════════════════════════════

  /** Get recent searches for the current user */
  recentSearches: staffProcedure
    .query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      return db
        .select()
        .from(partsSearchLog)
        .where(eq(partsSearchLog.userId, ctx.user.id))
        .orderBy(desc(partsSearchLog.createdAt))
        .limit(20);
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // TYPENSCHEIN (Vehicle Type Certificate) LOOKUP
  // ═══════════════════════════════════════════════════════════════════════════

  // ═══════════════════════════════════════════════════════════════════════════
  // LIVE SUPPLIER SEARCH (Typenschein → Shop APIs)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Search vehicle by Typenschein across all configured supplier shops */
  searchTypenschein: staffProcedure
    .input(z.object({
      typenscheinNr: z.string().min(1),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();

      // Query all supplier shops in parallel
      const result = await searchVehicleByTypenschein(input.typenscheinNr);

      // Log the search
      if (db) {
        try {
          await db.insert(partsSearchLog).values({
            userId: ctx.user.id,
            suchbegriff: input.typenscheinNr,
            suchtyp: "bezeichnung", // closest match for typenschein
            resultCount: result.vehicles.length,
            supplierCount: result.supplierResults.filter(s => s.count > 0).length,
            cheapestPrice: 0,
          });
        } catch {}
      }

      return {
        vehicles: result.vehicles,
        supplierResults: result.supplierResults,
      };
    }),

  /** Get parts categories for a vehicle from a specific supplier */
  liveCategories: staffProcedure
    .input(z.object({
      supplierId: z.number(),
      vehicleId: z.string(),
    }))
    .query(async ({ ctx, input }) => {
      const categories = await getVehicleCategories(input.supplierId, input.vehicleId);
      return categories;
    }),

  /** Get articles for a vehicle + category from a specific supplier */
  liveArticles: staffProcedure
    .input(z.object({
      supplierId: z.number(),
      vehicleId: z.string(),
      categoryId: z.string(),
    }))
    .query(async ({ ctx, input }) => {
      const articles = await getSupplierArticles(
        input.supplierId,
        input.vehicleId,
        input.categoryId
      );
      return articles;
    }),

  /** Search articles across all suppliers by OE number */
  liveOeSearch: staffProcedure
    .input(z.object({
      oeNummer: z.string().min(1),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();

      const result = await searchByOeNummer(input.oeNummer);

      // Log the search
      if (db) {
        try {
          const cheapest = result.articles.reduce((min, a) => a.preis > 0 && a.preis < min ? a.preis : min, Infinity);
          await db.insert(partsSearchLog).values({
            userId: ctx.user.id,
            suchbegriff: input.oeNummer,
            suchtyp: "oe_nummer",
            resultCount: result.articles.length,
            supplierCount: result.supplierResults.filter(s => s.count > 0).length,
            cheapestPrice: cheapest === Infinity ? 0 : Math.round(cheapest * 100),
          });
        } catch {}
      }

      return {
        articles: result.articles,
        supplierResults: result.supplierResults,
      };
    }),

  /** Search articles by keyword from a specific supplier (fallback when categories unavailable) */
  liveArticleSearch: staffProcedure
    .input(z.object({
      supplierId: z.number(),
      keyword: z.string().min(1),
      vehicleId: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const articles = await searchArticlesByKeyword(
        input.supplierId,
        input.keyword,
        input.vehicleId
      );
      return articles;
    }),

  /** Live search across ALL suppliers for the Suche & Vergleich tab */
  liveCompare: staffProcedure
    .input(z.object({
      keyword: z.string().min(1),
    }))
    .query(async ({ ctx, input }) => {
      const result = await liveCompareSearch(input.keyword);
      return result;
    }),

  /** Get parts compatible with a vehicle (legacy local DB fallback) */
  getPartsForVehicle: staffProcedure
    .input(z.object({
      marke: z.string(),
      modell: z.string(),
      baujahr: z.number().optional(),
      kategorie: z.string().optional(),
      limit: z.number().default(50),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      const vehicleStr = `%${input.marke}%${input.modell}%`;
      let whereClause = like(partsCatalog.fahrzeugtyp, vehicleStr);

      if (input.kategorie) {
        whereClause = and(whereClause, eq(partsCatalog.kategorie, input.kategorie)) as any;
      }

      const parts = await db
        .select()
        .from(partsCatalog)
        .where(whereClause)
        .orderBy(partsCatalog.kategorie, partsCatalog.bezeichnung)
        .limit(input.limit);

      return parts;
    }),

  /** CRUD for vehicle type certificates */
  addTypenschein: managerProcedure
    .input(z.object({
      typenscheinNr: z.string().min(1),
      marke: z.string().min(1),
      modell: z.string().min(1),
      ausfuehrung: z.string().default(""),
      baujahr: z.number().optional(),
      baujahrBis: z.number().optional(),
      motortyp: z.string().default(""),
      motorcode: z.string().default(""),
      treibstoff: z.enum(["benzin", "diesel", "hybrid", "elektro", "gas"]).default("benzin"),
      leistungKw: z.number().optional(),
      leistungPs: z.number().optional(),
      hubraum: z.number().optional(),
      karosserieform: z.string().default(""),
      tueren: z.number().optional(),
      antrieb: z.string().default(""),
      getriebe: z.string().default(""),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [result] = await db.insert(vehicleTypeCerts).values(input);
      return { id: result.insertId };
    }),

  /** List all Typenschein entries */
  listTypenscheine: staffProcedure
    .input(z.object({
      offset: z.number().default(0),
      limit: z.number().default(50),
      marke: z.string().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      let query = db.select().from(vehicleTypeCerts);
      if (input.marke) {
        query = query.where(eq(vehicleTypeCerts.marke, input.marke)) as any;
      }

      const results = await query
        .orderBy(vehicleTypeCerts.marke, vehicleTypeCerts.modell)
        .limit(input.limit)
        .offset(input.offset);

      const [countResult] = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(vehicleTypeCerts);

      return { entries: results, total: countResult.count };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // ORDER HISTORY
  // ═══════════════════════════════════════════════════════════════════════════

  /** Get order history with supplier details and items */
  orderHistory: staffProcedure
    .input(z.object({
      supplierId: z.number().optional(),
      status: z.string().optional(),
      limit: z.number().default(50),
      offset: z.number().default(0),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      // Build where conditions
      const conditions: any[] = [];
      if (input.supplierId) conditions.push(eq(supplierOrders.supplierId, input.supplierId));
      if (input.status) conditions.push(eq(supplierOrders.status, input.status as any));

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const orders = await db
        .select({
          id: supplierOrders.id,
          supplierId: supplierOrders.supplierId,
          supplierOrderNumber: supplierOrders.supplierOrderNumber,
          internalReference: supplierOrders.internalReference,
          status: supplierOrders.status,
          totalAmount: supplierOrders.totalAmount,
          orderDate: supplierOrders.orderDate,
          expectedDelivery: supplierOrders.expectedDelivery,
          actualDelivery: supplierOrders.actualDelivery,
          deliveryNote: supplierOrders.deliveryNote,
          notes: supplierOrders.notes,
          orderedByName: supplierOrders.orderedByName,
          createdAt: supplierOrders.createdAt,
          supplierName: suppliers.name,
        })
        .from(supplierOrders)
        .leftJoin(suppliers, eq(supplierOrders.supplierId, suppliers.id))
        .where(whereClause)
        .orderBy(desc(supplierOrders.createdAt))
        .limit(input.limit)
        .offset(input.offset);

      // Get items for each order
      const orderIds = orders.map(o => o.id);
      let items: any[] = [];
      if (orderIds.length > 0) {
        items = await db
          .select()
          .from(supplierOrderItems)
          .where(inArray(supplierOrderItems.supplierOrderId, orderIds));
      }

      // Group items by order
      const itemsByOrder: Record<number, typeof items> = {};
      for (const item of items) {
        if (!itemsByOrder[item.supplierOrderId]) itemsByOrder[item.supplierOrderId] = [];
        itemsByOrder[item.supplierOrderId].push(item);
      }

      // Get total count
      const [countResult] = await db
        .select({ count: sql<number>`COUNT(*)` })
        .from(supplierOrders)
        .where(whereClause);

      return {
        orders: orders.map(o => ({
          ...o,
          items: itemsByOrder[o.id] || [],
        })),
        total: countResult?.count || 0,
      };
    }),

  /** Get order statistics per supplier */
  orderStats: staffProcedure
    .query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      const stats = await db
        .select({
          supplierId: supplierOrders.supplierId,
          supplierName: suppliers.name,
          orderCount: sql<number>`COUNT(*)`,
          totalSpent: sql<number>`SUM(${supplierOrders.totalAmount})`,
          avgOrderValue: sql<number>`AVG(${supplierOrders.totalAmount})`,
          lastOrderDate: sql<number>`MAX(${supplierOrders.orderDate})`,
        })
        .from(supplierOrders)
        .leftJoin(suppliers, eq(supplierOrders.supplierId, suppliers.id))
        .groupBy(supplierOrders.supplierId, suppliers.name)
        .orderBy(desc(sql`SUM(${supplierOrders.totalAmount})`));

      return stats;
    }),

  /** Update order status */
  updateOrderStatus: staffProcedure
    .input(z.object({
      orderId: z.number(),
      status: z.enum(["entwurf", "bestellt", "bestaetigt", "versendet", "geliefert", "teilgeliefert", "storniert"]),
      supplierOrderNumber: z.string().optional(),
      deliveryNote: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      const updateData: any = { status: input.status };
      if (input.supplierOrderNumber !== undefined) updateData.supplierOrderNumber = input.supplierOrderNumber;
      if (input.deliveryNote !== undefined) updateData.deliveryNote = input.deliveryNote;
      if (input.notes !== undefined) updateData.notes = input.notes;
      if (input.status === "geliefert" || input.status === "teilgeliefert") {
        updateData.actualDelivery = Date.now();
      }

      await db.update(supplierOrders).set(updateData).where(eq(supplierOrders.id, input.orderId));
      return { success: true };
    }),

  /** Get available categories */
  categories: staffProcedure
    .query(async ({ ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const results = await db
        .select({
          kategorie: partsCatalog.kategorie,
          count: sql<number>`COUNT(*)`,
        })
        .from(partsCatalog)
        .groupBy(partsCatalog.kategorie)
        .orderBy(desc(sql`COUNT(*)`));
      return results.filter(r => r.kategorie);
    }),
});
