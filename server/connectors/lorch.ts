// ═══════════════════════════════════════════════════════════════════════════════
// Lorch Centro (Bosch) Connector – Stub
// API endpoints need to be discovered/documented before full implementation.
// This stub implements the SupplierConnector interface so it can be registered
// in ConnectorManager and will activate once credentials + API docs are available.
// ═══════════════════════════════════════════════════════════════════════════════

import type { SupplierConnector, VehicleResult, PartsCategory, SupplierArticle } from "./types";

// Known Lorch Centro URLs (to be confirmed with API documentation)
const BASE_URL = "https://www.lorch.ch";
const CENTRO_URL = "https://centro.lorch.ch";

export class LorchConnector implements SupplierConnector {
  readonly name = "Lorch (Bosch)";
  readonly supportsTypenschein = true;
  readonly supportsOeNummer = true;
  readonly supportsVin = false;

  private sessionToken: string | null = null;
  private lastError: string = "";

  async login(credentials: Record<string, string>): Promise<boolean> {
    const username = credentials.username || credentials.benutzername || "";
    const password = credentials.password || credentials.passwort || "";

    if (!username || !password) {
      this.lastError = "Fehlende Zugangsdaten (Benutzername/Passwort)";
      console.log("[Lorch] Missing credentials");
      return false;
    }

    try {
      // Attempt login to Lorch Centro portal
      // NOTE: The exact API endpoint needs to be discovered.
      // Common patterns for Bosch-based systems:
      // - POST /api/auth/login
      // - POST /centro/api/v1/authenticate
      // - POST /api/v1/session
      const loginEndpoints = [
        `${CENTRO_URL}/api/auth/login`,
        `${CENTRO_URL}/api/v1/authenticate`,
        `${BASE_URL}/api/auth/login`,
      ];

      for (const endpoint of loginEndpoints) {
        try {
          const res = await fetch(endpoint, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Accept": "application/json",
              "User-Agent": "ZueriGarage/1.0",
            },
            body: JSON.stringify({ username, password }),
          });

          if (res.ok) {
            const data = await res.json();
            this.sessionToken = data.token || data.sessionId || data.access_token || null;
            if (this.sessionToken) {
              console.log(`[Lorch] Login successful via ${endpoint}`);
              return true;
            }
          }
        } catch {
          // Try next endpoint
          continue;
        }
      }

      this.lastError = "Login fehlgeschlagen – API-Endpunkt nicht erreichbar. Bitte API-Dokumentation von Lorch anfordern.";
      console.log("[Lorch] All login endpoints failed – API documentation needed");
      return false;
    } catch (err: any) {
      this.lastError = `Verbindungsfehler: ${err.message}`;
      console.error("[Lorch] Login error:", err.message);
      return false;
    }
  }

  getLastError(): string {
    return this.lastError;
  }

  async searchByTypenschein(typenscheinNr: string): Promise<VehicleResult[]> {
    if (!this.sessionToken) return [];

    try {
      // Typical Bosch Centro API pattern for Typenschein search
      const res = await fetch(`${CENTRO_URL}/api/v1/vehicles/typenschein/${encodeURIComponent(typenscheinNr)}`, {
        headers: {
          "Authorization": `Bearer ${this.sessionToken}`,
          "Accept": "application/json",
        },
      });

      if (!res.ok) return [];

      const data = await res.json();
      const vehicles = Array.isArray(data) ? data : data.vehicles || data.results || [];

      return vehicles.map((v: any) => ({
        vehicleId: v.vehicleId || v.id || "",
        ktype: v.ktype || v.ktypeId || 0,
        marke: v.brand || v.marke || "",
        modell: v.model || v.modell || "",
        ausfuehrung: v.variant || v.ausfuehrung || "",
        displayName: v.displayName || `${v.brand || ""} ${v.model || ""}`.trim(),
        baujahrVon: v.yearFrom || v.baujahrVon || "",
        baujahrBis: v.yearTo || v.baujahrBis || "",
        karosserieform: v.bodyType || v.karosserieform || "",
        treibstoff: v.fuelType || v.treibstoff || "",
        motorcode: v.engineCode || v.motorcode || "",
        leistungKw: v.powerKw || v.leistungKw || 0,
        antrieb: v.driveType || v.antrieb || "",
        source: "Lorch (Bosch)",
      }));
    } catch (err: any) {
      console.error("[Lorch] Typenschein search error:", err.message);
      return [];
    }
  }

  async getCategories(vehicleId: string): Promise<PartsCategory[]> {
    if (!this.sessionToken) return [];

    try {
      const res = await fetch(`${CENTRO_URL}/api/v1/vehicles/${encodeURIComponent(vehicleId)}/categories`, {
        headers: {
          "Authorization": `Bearer ${this.sessionToken}`,
          "Accept": "application/json",
        },
      });

      if (!res.ok) return [];

      const data = await res.json();
      const categories = Array.isArray(data) ? data : data.categories || [];

      return categories.map((c: any) => ({
        categoryId: c.id || c.categoryId || "",
        name: c.name || c.label || "",
        parentId: c.parentId || null,
        articleCount: c.articleCount || c.count || 0,
      }));
    } catch (err: any) {
      console.error("[Lorch] Categories error:", err.message);
      return [];
    }
  }

  async getArticles(vehicleId: string, categoryId: string): Promise<SupplierArticle[]> {
    if (!this.sessionToken) return [];

    try {
      const res = await fetch(
        `${CENTRO_URL}/api/v1/vehicles/${encodeURIComponent(vehicleId)}/categories/${encodeURIComponent(categoryId)}/articles`,
        {
          headers: {
            "Authorization": `Bearer ${this.sessionToken}`,
            "Accept": "application/json",
          },
        }
      );

      if (!res.ok) return [];

      const data = await res.json();
      const articles = Array.isArray(data) ? data : data.articles || data.results || [];

      return this.mapArticles(articles);
    } catch (err: any) {
      console.error("[Lorch] Articles error:", err.message);
      return [];
    }
  }

  async searchByOeNummer(oeNummer: string): Promise<SupplierArticle[]> {
    if (!this.sessionToken) return [];

    try {
      const res = await fetch(`${CENTRO_URL}/api/v1/articles/search?oeNumber=${encodeURIComponent(oeNummer)}`, {
        headers: {
          "Authorization": `Bearer ${this.sessionToken}`,
          "Accept": "application/json",
        },
      });

      if (!res.ok) return [];

      const data = await res.json();
      const articles = Array.isArray(data) ? data : data.articles || data.results || [];

      return this.mapArticles(articles);
    } catch (err: any) {
      console.error("[Lorch] OE search error:", err.message);
      return [];
    }
  }

  async searchArticlesByKeyword(keyword: string, vehicleId?: string): Promise<SupplierArticle[]> {
    if (!this.sessionToken) return [];

    try {
      const params = new URLSearchParams({ q: keyword });
      if (vehicleId) params.set("vehicleId", vehicleId);

      const res = await fetch(`${CENTRO_URL}/api/v1/articles/search?${params}`, {
        headers: {
          "Authorization": `Bearer ${this.sessionToken}`,
          "Accept": "application/json",
        },
      });

      if (!res.ok) return [];

      const data = await res.json();
      const articles = Array.isArray(data) ? data : data.articles || data.results || [];

      return this.mapArticles(articles);
    } catch (err: any) {
      console.error("[Lorch] Keyword search error:", err.message);
      return [];
    }
  }

  private mapArticles(articles: any[]): SupplierArticle[] {
    return articles.map((a: any) => ({
      artikelNr: a.articleNumber || a.artikelNr || a.partNumber || "",
      oeNummer: a.oeNumber || a.oeNummer || "",
      bezeichnung: a.description || a.bezeichnung || a.name || "",
      hersteller: a.brand || a.hersteller || a.manufacturer || "",
      preis: a.price || a.preis || a.netPrice || 0,
      listenpreis: a.listPrice || a.listenpreis || a.grossPrice || 0,
      rabatt: a.discount || a.rabatt || 0,
      verfuegbarkeit: this.mapAvailability(a.availability || a.verfuegbarkeit || ""),
      lieferzeitStunden: a.deliveryTimeHours || a.lieferzeitStunden || 0,
      lagerbestand: a.stock || a.lagerbestand || 0,
      teilTyp: a.partType === "original" ? "original" : a.partType === "universal" ? "universal" : "ident",
      source: "Lorch (Bosch)",
      imageUrl: a.imageUrl || a.image || undefined,
      info: a.info || a.notes || undefined,
    }));
  }

  private mapAvailability(status: string): SupplierArticle["verfuegbarkeit"] {
    const s = String(status).toLowerCase();
    if (s.includes("sofort") || s.includes("immediate") || s.includes("green")) return "sofort";
    if (s.includes("lager") || s.includes("stock")) return "lager";
    if (s.includes("1") || s.includes("2")) return "1-2_tage";
    if (s.includes("3") || s.includes("5")) return "3-5_tage";
    if (s.includes("anfrage") || s.includes("request")) return "auf_anfrage";
    return "nicht_verfuegbar";
  }

  async dispose(): Promise<void> {
    this.sessionToken = null;
  }
}
