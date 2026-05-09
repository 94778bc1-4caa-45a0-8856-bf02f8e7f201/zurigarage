import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { staffProcedure, managerProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { suppliers, supplierOrders, supplierOrderItems } from "../../drizzle/schema";
import { eq, and, desc, sql } from "drizzle-orm";
import crypto from "crypto";

// Simple encryption for credentials (AES-256-GCM)
const ENCRYPTION_KEY = process.env.JWT_SECRET?.slice(0, 32).padEnd(32, "0") || "0".repeat(32);

function encryptCredentials(data: Record<string, string>): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-gcm", Buffer.from(ENCRYPTION_KEY), iv);
  let encrypted = cipher.update(JSON.stringify(data), "utf8", "hex");
  encrypted += cipher.final("hex");
  const tag = cipher.getAuthTag().toString("hex");
  return `${iv.toString("hex")}:${tag}:${encrypted}`;
}

function decryptCredentials(encrypted: string): Record<string, string> {
  try {
    const [ivHex, tagHex, data] = encrypted.split(":");
    const decipher = crypto.createDecipheriv("aes-256-gcm", Buffer.from(ENCRYPTION_KEY), Buffer.from(ivHex, "hex"));
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    let decrypted = decipher.update(data, "hex", "utf8");
    decrypted += decipher.final("utf8");
    return JSON.parse(decrypted);
  } catch {
    return {};
  }
}

// Default suppliers for Swiss auto market
const DEFAULT_SUPPLIERS = [
  {
    name: "ESA",
    supplierType: "teilelieferant" as const,
    website: "https://www.esa.ch",
    description: "Einkaufsorganisation des Schweizerischen Auto- und Motorfahrzeuggewerbes. Grösster Ersatzteil-Grosshändler der Schweiz mit über 200'000 Artikeln.",
    sortOrder: 1,
  },
  {
    name: "Derendinger (SAG)",
    supplierType: "teilelieferant" as const,
    website: "https://www.derendinger.ch",
    description: "Swiss Automotive Group – führender Ersatzteil-Distributor mit Expresslieferung. Breites Sortiment für alle Fahrzeugmarken.",
    sortOrder: 2,
  },
  {
    name: "Rhiag (LKQ)",
    supplierType: "grosshandel" as const,
    website: "https://www.rhiag.ch",
    description: "Teil der LKQ Corporation – grösster Aftermarket-Teile-Grosshändler weltweit. Breites Sortiment an Ersatz- und Verschleissteilen.",
    sortOrder: 3,
  },
  {
    name: "Hostettler Autotechnik",
    supplierType: "teilelieferant" as const,
    website: "https://www.autotechnik.ch",
    description: "Schweizer Grosshändler für Autoteile und Werkstattausrüstung. Spezialist für Bremsen, Fahrwerk und Motorenteile.",
    sortOrder: 4,
  },
  {
    name: "AMAG Import",
    supplierType: "oe_teile" as const,
    website: "https://www.amag-import.ch",
    description: "Offizieller Importeur für VW, Audi, SEAT, Škoda, Cupra und Porsche. OE-Teile und Zubehör direkt vom Hersteller.",
    sortOrder: 5,
  },
  {
    name: "Emil Frey",
    supplierType: "oe_teile" as const,
    website: "https://www.emilfrey.ch",
    description: "Grösster Automobil-Händler Europas. OE-Teile für Toyota, Lexus, Mitsubishi, Subaru, Suzuki und weitere Marken.",
    sortOrder: 6,
  },
  {
    name: "Lorch (Bosch)",
    supplierType: "teilelieferant" as const,
    website: "https://www.lorch-gruppe.com",
    description: "Bosch-Vertragshändler und Spezialist für Fahrzeugelektrik, Diagnose und Werkstattausrüstung. Autorisierter Bosch Car Service Partner.",
    sortOrder: 7,
  },
  {
    name: "Audatex Schweiz",
    supplierType: "kalkulation" as const,
    website: "https://www.audatex.ch",
    description: "Marktführer für Schadenkalkulation und Reparaturkostenberechnung. Schnittstelle zu Versicherungen und Expertisen.",
    sortOrder: 8,
  },
  {
    name: "Partslink24",
    supplierType: "teilekatalog" as const,
    website: "https://www.partslink24.com",
    description: "OE-Teilekatalog mit Explosionszeichnungen für über 40 Fahrzeugmarken. Direktbestellung bei Markenvertretungen.",
    sortOrder: 9,
  },
  {
    name: "TecAlliance (TecDoc)",
    supplierType: "teilekatalog" as const,
    website: "https://www.tecalliance.net",
    description: "Internationaler Teilekatalog-Standard. Verknüpfung von Fahrzeug-Identifikation mit passenden Ersatzteilen aller Hersteller.",
    sortOrder: 10,
  },
  {
    name: "HaynesPro WorkshopData",
    supplierType: "werkstattdaten" as const,
    website: "https://www.haynespro.com",
    description: "Technische Werkstattdaten: Reparaturanleitungen, Arbeitswerte (Richtzeiten), Schaltpläne und Serviceintervalle für alle Marken.",
    sortOrder: 11,
  },
  {
    name: "AutoData",
    supplierType: "werkstattdaten" as const,
    website: "https://www.autodata-group.com",
    description: "Technische Reparaturdaten, Schaltpläne, Einstellwerte und Serviceanleitungen. Umfassende Werkstattinformationen für alle Marken.",
    sortOrder: 12,
  },
  {
    name: "Würth",
    supplierType: "werkstattbedarf" as const,
    website: "https://www.wuerth.ch",
    description: "Weltmarktführer für Montage- und Befestigungsmaterial. Werkzeuge, Chemie, Schrauben und Werkstattbedarf.",
    sortOrder: 13,
  },
  {
    name: "Motorex",
    supplierType: "schmierstoffe" as const,
    website: "https://www.motorex.com",
    description: "Schweizer Premium-Schmierstoffhersteller. Motorenöle, Getriebeöle, Bremsflüssigkeit und Pflegeprodukte.",
    sortOrder: 14,
  },
  {
    name: "Bosch Car Service",
    supplierType: "werkstattnetz" as const,
    website: "https://www.boschcarservice.com",
    description: "Grösstes markenunabhängiges Werkstattnetzwerk weltweit. Zugang zu Bosch-Diagnose, Schulungen und Marketing.",
    sortOrder: 15,
  },
  {
    name: "Technomag",
    supplierType: "teilelieferant" as const,
    website: "https://www.technomag.ch",
    description: "Schweizer Grosshändler für Ersatzteile, Zubehör und Werkstattbedarf. Teil der SAG (Swiss Automotive Group).",
    sortOrder: 16,
  },
  {
    name: "Krautli (Schweiz)",
    supplierType: "teilelieferant" as const,
    website: "https://www.krautli.ch",
    description: "Unabhängiger Schweizer Grosshändler für Kfz-Ersatzteile und Werkstattbedarf. Breites Sortiment mit schneller Lieferung.",
    sortOrder: 17,
  },
  {
    name: "Lorch Autoersatzteile",
    supplierType: "teilelieferant" as const,
    website: "https://www.lorch.ch",
    description: "Schweizer Spezialist für Autoersatzteile und Verschleissteile. Schnelle Lieferung und kompetente Beratung.",
    sortOrder: 18,
  },
  {
    name: "ALFAH",
    supplierType: "teilelieferant" as const,
    website: "https://alfah.de",
    description: "Deutscher Ersatzteil-Händler mit breitem Online-Sortiment für PKW und Nutzfahrzeuge. Schnelle Lieferung in die Schweiz.",
    sortOrder: 19,
  },
];

export const supplierRouter = router({
  /** List all suppliers */
  list: staffProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
    const result = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.isActive, true))
      .orderBy(suppliers.sortOrder, suppliers.name);
    // Strip credentials from response
    return result.map(s => ({ ...s, credentials: s.credentials ? "***" : null }));
  }),

  /** Get a single supplier with details (credentials masked) */
  getById: staffProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [supplier] = await db.select().from(suppliers).where(eq(suppliers.id, input.id)).limit(1);
      if (!supplier) throw new TRPCError({ code: "NOT_FOUND" });

      // Get order stats
      const [orderStats] = await db
        .select({
          totalOrders: sql<number>`COUNT(*)`,
          totalAmount: sql<number>`COALESCE(SUM(${supplierOrders.totalAmount}), 0)`,
        })
        .from(supplierOrders)
        .where(eq(supplierOrders.supplierId, input.id));

      // Mask credentials but show which fields are set
      let credentialFields: string[] = [];
      if (supplier.credentials) {
        const creds = decryptCredentials(supplier.credentials);
        credentialFields = Object.keys(creds);
      }

      return {
        ...supplier,
        credentials: null,
        credentialFields,
        orderStats,
      };
    }),

  /** Create a new supplier */
  create: managerProcedure
    .input(z.object({
      name: z.string().min(1),
      supplierType: z.enum(["teilelieferant", "oe_teile", "werkstattdaten", "kalkulation", "teilekatalog", "werkstattbedarf", "schmierstoffe", "werkstattnetz", "grosshandel"]),
      website: z.string().optional(),
      apiUrl: z.string().optional(),
      logoUrl: z.string().optional(),
      description: z.string().optional(),
      accountNumber: z.string().optional(),
      contactPerson: z.string().optional(),
      contactEmail: z.string().optional(),
      contactPhone: z.string().optional(),
      sortOrder: z.number().default(0),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [result] = await db.insert(suppliers).values({
        name: input.name,
        supplierType: input.supplierType,
        website: input.website || "",
        apiUrl: input.apiUrl || "",
        logoUrl: input.logoUrl || null,
        description: input.description || null,
        accountNumber: input.accountNumber || "",
        contactPerson: input.contactPerson || "",
        contactEmail: input.contactEmail || "",
        contactPhone: input.contactPhone || "",
        sortOrder: input.sortOrder,
      });
      return { id: result.insertId };
    }),

  /** Update a supplier */
  update: managerProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().optional(),
      supplierType: z.enum(["teilelieferant", "oe_teile", "werkstattdaten", "kalkulation", "teilekatalog", "werkstattbedarf", "schmierstoffe", "werkstattnetz", "grosshandel"]).optional(),
      website: z.string().optional(),
      apiUrl: z.string().optional(),
      logoUrl: z.string().nullable().optional(),
      description: z.string().nullable().optional(),
      accountNumber: z.string().optional(),
      contactPerson: z.string().optional(),
      contactEmail: z.string().optional(),
      contactPhone: z.string().optional(),
      sortOrder: z.number().optional(),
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
        await db.update(suppliers).set(cleanUpdates).where(eq(suppliers.id, id));
      }
      return { success: true };
    }),

  /** Get decrypted credentials for a supplier (manager only) */
  getCredentials: managerProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [supplier] = await db.select().from(suppliers).where(eq(suppliers.id, input.id)).limit(1);
      if (!supplier) throw new TRPCError({ code: "NOT_FOUND" });
      if (!supplier.credentials) return { credentials: {} };
      const creds = decryptCredentials(supplier.credentials);
      return { credentials: creds };
    }),

  /** Save credentials for a supplier (encrypted) */
  saveCredentials: managerProcedure
    .input(z.object({
      id: z.number(),
      credentials: z.record(z.string(), z.string()),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const encrypted = encryptCredentials(input.credentials as Record<string, string>);
      await db.update(suppliers).set({
        credentials: encrypted,
        connectionStatus: "konfiguriert",
      }).where(eq(suppliers.id, input.id));
      return { success: true };
    }),

  /** Test connection to a supplier */
  testConnection: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [supplier] = await db.select().from(suppliers).where(eq(suppliers.id, input.id)).limit(1);
      if (!supplier) throw new TRPCError({ code: "NOT_FOUND" });

      // For now, just check if website is reachable
      try {
        if (supplier.website) {
          const response = await fetch(supplier.website, {
            method: "HEAD",
            signal: AbortSignal.timeout(5000),
          });
          if (response.ok || response.status < 500) {
            await db.update(suppliers).set({
              connectionStatus: supplier.credentials ? "verbunden" : "konfiguriert",
              lastConnectionTest: new Date(),
            }).where(eq(suppliers.id, input.id));
            return { success: true, status: response.status, message: "Website erreichbar" };
          }
        }
        await db.update(suppliers).set({
          connectionStatus: "fehler",
          lastConnectionTest: new Date(),
        }).where(eq(suppliers.id, input.id));
        return { success: false, message: "Website nicht erreichbar" };
      } catch (err: any) {
        await db.update(suppliers).set({
          connectionStatus: "fehler",
          lastConnectionTest: new Date(),
        }).where(eq(suppliers.id, input.id));
        return { success: false, message: err.message || "Verbindungsfehler" };
      }
    }),

  /** Deactivate a supplier */
  deactivate: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      await db.update(suppliers).set({ isActive: false }).where(eq(suppliers.id, input.id));
      return { success: true };
    }),

  /** Seed default Swiss suppliers */
  seedDefaults: managerProcedure.mutation(async ({ ctx }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

    // Check if already seeded
    const existing = await db.select({ id: suppliers.id }).from(suppliers).limit(1);
    if (existing.length > 0) {
      return { message: "Lieferanten bereits vorhanden", count: 0 };
    }

    let count = 0;
    for (const s of DEFAULT_SUPPLIERS) {
      await db.insert(suppliers).values(s);
      count++;
    }
    return { message: `${count} Lieferanten angelegt`, count };
  }),

  // ─── Supplier Orders ─────────────────────────────────────────
  /** List orders for a supplier */
  listOrders: staffProcedure
    .input(z.object({
      supplierId: z.number().optional(),
      status: z.string().optional(),
      limit: z.number().min(1).max(100).default(50),
      offset: z.number().min(0).default(0),
    }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const conditions = [];
      if (input.supplierId) conditions.push(eq(supplierOrders.supplierId, input.supplierId));
      if (input.status) conditions.push(eq(supplierOrders.status, input.status as any));

      const orders = await db
        .select()
        .from(supplierOrders)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(supplierOrders.createdAt))
        .limit(input.limit)
        .offset(input.offset);

      return orders;
    }),

  /** Create a supplier order */
  createOrder: staffProcedure
    .input(z.object({
      supplierId: z.number(),
      workOrderId: z.number().optional(),
      notes: z.string().optional(),
      items: z.array(z.object({
        artikelNr: z.string(),
        description: z.string(),
        quantity: z.number().min(1),
        unit: z.string().default("Stk."),
        unitPrice: z.number().min(0).default(0),
      })),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });

      let totalAmount = 0;
      for (const item of input.items) {
        totalAmount += item.quantity * item.unitPrice;
      }

      const [orderResult] = await db.insert(supplierOrders).values({
        supplierId: input.supplierId,
        workOrderId: input.workOrderId || null,
        status: "entwurf",
        totalAmount,
        orderDate: Date.now(),
        notes: input.notes || null,
        orderedBy: ctx.user.id,
        orderedByName: ctx.user.name || "System",
      });

      for (const item of input.items) {
        await db.insert(supplierOrderItems).values({
          supplierOrderId: orderResult.insertId,
          artikelNr: item.artikelNr,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          unitPrice: item.unitPrice,
          totalPrice: item.quantity * item.unitPrice,
        });
      }

      return { id: orderResult.insertId };
    }),

  /** Get order by ID with items */
  getOrderById: staffProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [order] = await db.select().from(supplierOrders).where(eq(supplierOrders.id, input.id));
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Bestellung nicht gefunden" });
      const items = await db.select().from(supplierOrderItems).where(eq(supplierOrderItems.supplierOrderId, input.id));
      const [supplier] = await db.select().from(suppliers).where(eq(suppliers.id, order.supplierId));
      return { ...order, items, supplier };
    }),

  /** Update order status */
  updateOrderStatus: managerProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["entwurf", "bestellt", "bestaetigt", "versendet", "geliefert", "teilgeliefert", "storniert"]),
      deliveryNote: z.string().optional(),
      notes: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      const [order] = await db.select().from(supplierOrders).where(eq(supplierOrders.id, input.id));
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Bestellung nicht gefunden" });

      const updateData: any = { status: input.status };
      if (input.deliveryNote) updateData.deliveryNote = input.deliveryNote;
      if (input.notes !== undefined) updateData.notes = input.notes;
      if (["geliefert", "teilgeliefert"].includes(input.status)) {
        updateData.actualDelivery = Date.now();
      }

      await db.update(supplierOrders).set(updateData).where(eq(supplierOrders.id, input.id));
      return { success: true };
    }),

  /** Update received quantity for order item */
  updateOrderItemReceived: staffProcedure
    .input(z.object({
      itemId: z.number(),
      quantityReceived: z.number().min(0),
    }))
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB nicht verfügbar" });
      await db.update(supplierOrderItems)
        .set({ quantityReceived: input.quantityReceived })
        .where(eq(supplierOrderItems.id, input.itemId));
      return { success: true };
    }),

  /** Get supplier type labels */
  typeLabels: staffProcedure.query(async () => {
    return {
      teilelieferant: "Teilelieferant",
      oe_teile: "OE-Teile",
      werkstattdaten: "Werkstattdaten",
      kalkulation: "Kalkulation",
      teilekatalog: "Teilekatalog",
      werkstattbedarf: "Werkstattbedarf",
      schmierstoffe: "Schmierstoffe",
      werkstattnetz: "Werkstattnetzwerk",
      grosshandel: "Grosshandel",
    };
  }),
});
