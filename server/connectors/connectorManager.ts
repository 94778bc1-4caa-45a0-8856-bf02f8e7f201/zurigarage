// ═══════════════════════════════════════════════════════════════════════════════
// Connector Manager – handles session caching, credential retrieval,
// and parallel supplier queries
// ═══════════════════════════════════════════════════════════════════════════════

import crypto from "crypto";
import { getDb } from "../db";
import { suppliers } from "../../drizzle/schema";
import { eq, and } from "drizzle-orm";
import type { SupplierConnector, ConnectorSession, VehicleResult, PartsCategory, SupplierArticle } from "./types";
import { DerendingerConnector } from "./derendinger";
import { RhiagConnector } from "./rhiag";
import { EsaConnector } from "./esa";
import { LorchConnector } from "./lorch";
import { KrautliConnector } from "./krautli";

// Credential decryption (same as supplierRouter)
const ENCRYPTION_KEY = process.env.JWT_SECRET?.slice(0, 32).padEnd(32, "0") || "0".repeat(32);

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

// Session cache: supplierId → active session
const sessionCache = new Map<number, ConnectorSession>();

// Session TTL: 25 minutes (most shop sessions expire after 30 min)
const SESSION_TTL = 25 * 60 * 1000;

/** Map supplier names to connector constructors */
const CONNECTOR_MAP: Record<string, () => SupplierConnector> = {
  "derendinger": () => new DerendingerConnector(),
  "derendinger (sag)": () => new DerendingerConnector(),
  "rhiag": () => new RhiagConnector(),
  "rhiag (lkq)": () => new RhiagConnector(),
  "esa": () => new EsaConnector(),
  "lorch (bosch)": () => new LorchConnector(),
  "lorch": () => new LorchConnector(),
  "krautli": () => new KrautliConnector(),
};

/** Supplier names that support Typenschein search */
const TYPENSCHEIN_SUPPLIERS = [
  "derendinger (sag)",
  "rhiag (lkq)",
  "esa",
  "lorch (bosch)",
  "lorch",
  "krautli",
];

/**
 * Get or create a connector session for a supplier.
 * Handles credential retrieval, login, and session caching.
 */
async function getConnectorSession(supplierId: number): Promise<ConnectorSession | null> {
  // Check cache
  const cached = sessionCache.get(supplierId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  // Clean up expired session
  if (cached) {
    try { await cached.connector.dispose(); } catch {}
    sessionCache.delete(supplierId);
  }

  // Get supplier info and credentials from DB
  const db = await getDb();
  if (!db) return null;

  const [supplier] = await db
    .select()
    .from(suppliers)
    .where(eq(suppliers.id, supplierId))
    .limit(1);

  if (!supplier || !supplier.credentials) return null;

  // Find the right connector
  const supplierKey = supplier.name.toLowerCase();
  const createConnector = CONNECTOR_MAP[supplierKey];
  if (!createConnector) return null;

  // Decrypt credentials and login
  const creds = decryptCredentials(supplier.credentials);
  if (!creds || Object.keys(creds).length === 0) return null;

  const connector = createConnector();
  try {
    const loggedIn = await connector.login(creds);
    if (!loggedIn) {
      // Surface detailed error from connector if available
      const detailError = (connector as any).getLastError?.() || "";
      console.log(`[ConnectorManager] Login failed for ${supplier.name}${detailError ? `: ${detailError}` : ""}`);
      await connector.dispose();
      return null;
    }

    const session: ConnectorSession = {
      connector,
      loginTime: Date.now(),
      expiresAt: Date.now() + SESSION_TTL,
    };
    sessionCache.set(supplierId, session);
    console.log(`[ConnectorManager] Logged in to ${supplier.name}`);
    return session;
  } catch (err: any) {
    console.error(`[ConnectorManager] Login error for ${supplier.name}:`, err.message);
    try { await connector.dispose(); } catch {}
    return null;
  }
}

/**
 * Get all suppliers that support Typenschein search and have credentials configured.
 */
async function getTypenscheinSuppliers(): Promise<Array<{ id: number; name: string }>> {
  const db = await getDb();
  if (!db) return [];

  const allSuppliers = await db
    .select({ id: suppliers.id, name: suppliers.name, credentials: suppliers.credentials })
    .from(suppliers)
    .where(eq(suppliers.isActive, true));

  return allSuppliers.filter(s => {
    const key = s.name.toLowerCase();
    return TYPENSCHEIN_SUPPLIERS.includes(key) && s.credentials;
  }).map(s => ({ id: s.id, name: s.name }));
}

/**
 * Search for a vehicle by Typenschein across all configured suppliers.
 * Returns deduplicated results merged from all suppliers.
 */
export async function searchVehicleByTypenschein(typenscheinNr: string): Promise<{
  vehicles: VehicleResult[];
  supplierResults: Array<{ supplier: string; supplierId: number; count: number; error?: string }>;
}> {
  const typSuppliers = await getTypenscheinSuppliers();
  if (typSuppliers.length === 0) {
    return { vehicles: [], supplierResults: [] };
  }

  const allVehicles: VehicleResult[] = [];
  const supplierResults: Array<{ supplier: string; supplierId: number; count: number; error?: string }> = [];

  // Query all suppliers in parallel
  const results = await Promise.allSettled(
    typSuppliers.map(async (s) => {
      const session = await getConnectorSession(s.id);
      if (!session) {
        return { supplierId: s.id, supplier: s.name, vehicles: [] as VehicleResult[], error: "Login fehlgeschlagen" };
      }
      const vehicles = await session.connector.searchByTypenschein(typenscheinNr);
      return { supplierId: s.id, supplier: s.name, vehicles, error: undefined };
    })
  );

  for (const result of results) {
    if (result.status === "fulfilled") {
      const { supplierId, supplier, vehicles, error } = result.value;
      supplierResults.push({ supplier, supplierId, count: vehicles.length, error });
      allVehicles.push(...vehicles);
    } else {
      supplierResults.push({ supplier: "Unbekannt", supplierId: 0, count: 0, error: result.reason?.message || "Fehler" });
    }
  }

  // Deduplicate by ktype (TecDoc standard ID)
  const seen = new Map<number, VehicleResult>();
  const noKtype: VehicleResult[] = [];
  for (const v of allVehicles) {
    if (v.ktype && !seen.has(v.ktype)) {
      seen.set(v.ktype, v);
    } else if (v.ktype && seen.has(v.ktype)) {
      // Merge: keep the one with more info
      const existing = seen.get(v.ktype)!;
      if (v.displayName.length > existing.displayName.length) {
        seen.set(v.ktype, { ...v, source: `${existing.source}, ${v.source}` });
      } else {
        seen.set(v.ktype, { ...existing, source: `${existing.source}, ${v.source}` });
      }
    } else if (!v.ktype) {
      // No ktype, add as-is
      noKtype.push(v);
    }
  }

  return {
    vehicles: [...Array.from(seen.values()), ...noKtype],
    supplierResults,
  };
}

/**
 * Get parts categories for a vehicle from a specific supplier.
 */
export async function getVehicleCategories(
  supplierId: number,
  vehicleId: string
): Promise<PartsCategory[]> {
  const session = await getConnectorSession(supplierId);
  if (!session) return [];
  return session.connector.getCategories(vehicleId);
}

/**
 * Get articles for a vehicle + category from a specific supplier.
 */
export async function getSupplierArticles(
  supplierId: number,
  vehicleId: string,
  categoryId: string
): Promise<SupplierArticle[]> {
  const session = await getConnectorSession(supplierId);
  if (!session) return [];
  return session.connector.getArticles(vehicleId, categoryId);
}

/**
 * Search articles across all suppliers that support OE number search.
 */
export async function searchByOeNummer(oeNummer: string): Promise<{
  articles: SupplierArticle[];
  supplierResults: Array<{ supplier: string; count: number; error?: string }>;
}> {
  const db = await getDb();
  if (!db) return { articles: [], supplierResults: [] };

  const allSuppliers = await db
    .select({ id: suppliers.id, name: suppliers.name, credentials: suppliers.credentials })
    .from(suppliers)
    .where(eq(suppliers.isActive, true));

  const oeSuppliers = allSuppliers.filter(s => {
    const key = s.name.toLowerCase();
    return Object.keys(CONNECTOR_MAP).includes(key) && s.credentials;
  });

  const allArticles: SupplierArticle[] = [];
  const supplierResults: Array<{ supplier: string; count: number; error?: string }> = [];

  const results = await Promise.allSettled(
    oeSuppliers.map(async (s) => {
      const session = await getConnectorSession(s.id);
      if (!session || !session.connector.searchByOeNummer) {
        return { supplier: s.name, articles: [] as SupplierArticle[], error: "Nicht verfügbar" };
      }
      const articles = await session.connector.searchByOeNummer(oeNummer);
      return { supplier: s.name, articles, error: undefined };
    })
  );

  for (const result of results) {
    if (result.status === "fulfilled") {
      const { supplier, articles, error } = result.value;
      supplierResults.push({ supplier, count: articles.length, error });
      allArticles.push(...articles);
    } else {
      supplierResults.push({ supplier: "Unbekannt", count: 0, error: result.reason?.message || "Fehler" });
    }
  }

  return { articles: allArticles, supplierResults };
}

/**
 * Search articles by keyword from a specific supplier.
 * Used as fallback when category browsing is not available.
 */
export async function searchArticlesByKeyword(
  supplierId: number,
  keyword: string,
  vehicleId?: string
): Promise<SupplierArticle[]> {
  const session = await getConnectorSession(supplierId);
  if (!session || !session.connector.searchArticlesByKeyword) return [];
  return session.connector.searchArticlesByKeyword(keyword, vehicleId);
}

/**
 * Search articles by keyword across ALL suppliers in parallel.
 * Used for the "Suche & Vergleich" tab to compare prices across suppliers.
 */
export async function liveCompareSearch(
  keyword: string
): Promise<{
  articles: SupplierArticle[];
  supplierResults: Array<{ supplier: string; supplierId: number; count: number; error?: string }>;
}> {
  const db = await getDb();
  if (!db) return { articles: [], supplierResults: [] };

  const allSuppliers = await db
    .select({ id: suppliers.id, name: suppliers.name, credentials: suppliers.credentials })
    .from(suppliers)
    .where(eq(suppliers.isActive, true));

  const activeSuppliers = allSuppliers.filter(s => {
    const key = s.name.toLowerCase();
    return Object.keys(CONNECTOR_MAP).includes(key) && s.credentials;
  });

  const allArticles: SupplierArticle[] = [];
  const supplierResults: Array<{ supplier: string; supplierId: number; count: number; error?: string }> = [];

  const results = await Promise.allSettled(
    activeSuppliers.map(async (s) => {
      const session = await getConnectorSession(s.id);
      if (!session) {
        // Try to get detailed error from a fresh connector
        const tempConnector = CONNECTOR_MAP[s.name.toLowerCase()]?.();
        const detailError = (tempConnector as any)?.getLastError?.() || "Login fehlgeschlagen";
        if (tempConnector) try { await tempConnector.dispose(); } catch {}
        return { supplier: s.name, supplierId: s.id, articles: [] as SupplierArticle[], error: detailError || "Login fehlgeschlagen" };
      }
      // Use searchArticlesByKeyword if available, otherwise try searchByOeNummer
      let articles: SupplierArticle[] = [];
      if (session.connector.searchArticlesByKeyword) {
        articles = await session.connector.searchArticlesByKeyword(keyword);
      } else if (session.connector.searchByOeNummer) {
        articles = await session.connector.searchByOeNummer(keyword);
      }
      return { supplier: s.name, supplierId: s.id, articles, error: undefined };
    })
  );

  for (const result of results) {
    if (result.status === "fulfilled") {
      const { supplier, supplierId, articles, error } = result.value;
      supplierResults.push({ supplier, supplierId, count: articles.length, error });
      allArticles.push(...articles);
    } else {
      supplierResults.push({ supplier: "Unbekannt", supplierId: 0, count: 0, error: result.reason?.message || "Fehler" });
    }
  }

  return { articles: allArticles, supplierResults };
}

/** Clear all cached sessions */
export async function clearAllSessions(): Promise<void> {
  const entries = Array.from(sessionCache.entries());
  for (const [id, session] of entries) {
    try { await session.connector.dispose(); } catch {}
  }
  sessionCache.clear();
}
