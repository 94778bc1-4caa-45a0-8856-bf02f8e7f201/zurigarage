// ═══════════════════════════════════════════════════════════════════════════════
// Krautli Shop Connector – Stub
// API endpoints need to be discovered/documented before full implementation.
// This stub implements the SupplierConnector interface so it can be registered
// in ConnectorManager and will activate once credentials + API docs are available.
// ═══════════════════════════════════════════════════════════════════════════════

import type { SupplierConnector, VehicleResult, PartsCategory, SupplierArticle } from "./types";

// Known Krautli URLs (to be confirmed with API documentation)
const BASE_URL = "https://shop.krautli.ch";
const API_BASE = `${BASE_URL}/api`;

export class KrautliConnector implements SupplierConnector {
  readonly name = "Krautli";
  readonly supportsTypenschein = true;
  readonly supportsOeNummer = true;
  readonly supportsVin = false;

  private sessionCookie: string | null = null;
  private lastError: string = "";

  async login(credentials: Record<string, string>): Promise<boolean> {
    const username = credentials.username || credentials.benutzername || "";
    const password = credentials.password || credentials.passwort || "";

    if (!username || !password) {
      this.lastError = "Fehlende Zugangsdaten (Benutzername/Passwort)";
      console.log("[Krautli] Missing credentials");
      return false;
    }

    try {
      // Attempt login to Krautli shop
      // NOTE: The exact API endpoint needs to be discovered.
      // Common patterns for Swiss auto parts shops:
      // - POST /api/auth/login
      // - POST /api/v1/session
      // - POST /login (form-based)
      const loginEndpoints = [
        { url: `${API_BASE}/auth/login`, type: "json" },
        { url: `${API_BASE}/v1/session`, type: "json" },
        { url: `${BASE_URL}/login`, type: "form" },
      ];

      for (const endpoint of loginEndpoints) {
        try {
          const headers: Record<string, string> = {
            "Accept": "application/json",
            "User-Agent": "ZueriGarage/1.0",
          };

          let body: string;
          if (endpoint.type === "form") {
            headers["Content-Type"] = "application/x-www-form-urlencoded";
            body = new URLSearchParams({ username, password }).toString();
          } else {
            headers["Content-Type"] = "application/json";
            body = JSON.stringify({ username, password });
          }

          const res = await fetch(endpoint.url, {
            method: "POST",
            headers,
            body,
            redirect: "manual",
          });

          // Check for session cookie in response
          const setCookie = res.headers.get("set-cookie");
          if (setCookie) {
            this.sessionCookie = setCookie.split(";")[0];
          }

          if (res.ok || res.status === 302) {
            if (this.sessionCookie) {
              console.log(`[Krautli] Login successful via ${endpoint.url}`);
              return true;
            }

            // Try to extract token from JSON response
            try {
              const data = await res.json();
              const token = data.token || data.sessionId || data.access_token;
              if (token) {
                this.sessionCookie = `Authorization=Bearer ${token}`;
                console.log(`[Krautli] Login successful via ${endpoint.url} (token)`);
                return true;
              }
            } catch {
              // Not JSON response
            }
          }
        } catch {
          // Try next endpoint
          continue;
        }
      }

      this.lastError = "Login fehlgeschlagen – API-Endpunkt nicht erreichbar. Bitte API-Dokumentation von Krautli anfordern.";
      console.log("[Krautli] All login endpoints failed – API documentation needed");
      return false;
    } catch (err: any) {
      this.lastError = `Verbindungsfehler: ${err.message}`;
      console.error("[Krautli] Login error:", err.message);
      return false;
    }
  }

  getLastError(): string {
    return this.lastError;
  }

  async searchByTypenschein(typenscheinNr: string): Promise<VehicleResult[]> {
    if (!this.sessionCookie) return [];

    try {
      const res = await fetch(`${API_BASE}/v1/vehicles/typenschein/${encodeURIComponent(typenscheinNr)}`, {
        headers: {
          "Cookie": this.sessionCookie,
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
        source: "Krautli",
      }));
    } catch (err: any) {
      console.error("[Krautli] Typenschein search error:", err.message);
      return [];
    }
  }

  async getCategories(vehicleId: string): Promise<PartsCategory[]> {
    if (!this.sessionCookie) return [];

    try {
      const res = await fetch(`${API_BASE}/v1/vehicles/${encodeURIComponent(vehicleId)}/categories`, {
        headers: {
          "Cookie": this.sessionCookie,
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
      console.error("[Krautli] Categories error:", err.message);
      return [];
    }
  }

  async getArticles(vehicleId: string, categoryId: string): Promise<SupplierArticle[]> {
    if (!this.sessionCookie) return [];

    try {
      const res = await fetch(
        `${API_BASE}/v1/vehicles/${encodeURIComponent(vehicleId)}/categories/${encodeURIComponent(categoryId)}/articles`,
        {
          headers: {
            "Cookie": this.sessionCookie,
            "Accept": "application/json",
          },
        }
      );

      if (!res.ok) return [];

      const data = await res.json();
      const articles = Array.isArray(data) ? data : data.articles || data.results || [];

      return this.mapArticles(articles);
    } catch (err: any) {
      console.error("[Krautli] Articles error:", err.message);
      return [];
    }
  }

  async searchByOeNummer(oeNummer: string): Promise<SupplierArticle[]> {
    if (!this.sessionCookie) return [];

    try {
      const res = await fetch(`${API_BASE}/v1/articles/search?oeNumber=${encodeURIComponent(oeNummer)}`, {
        headers: {
          "Cookie": this.sessionCookie,
          "Accept": "application/json",
        },
      });

      if (!res.ok) return [];

      const data = await res.json();
      const articles = Array.isArray(data) ? data : data.articles || data.results || [];

      return this.mapArticles(articles);
    } catch (err: any) {
      console.error("[Krautli] OE search error:", err.message);
      return [];
    }
  }

  async searchArticlesByKeyword(keyword: string, vehicleId?: string): Promise<SupplierArticle[]> {
    if (!this.sessionCookie) return [];

    try {
      const params = new URLSearchParams({ q: keyword });
      if (vehicleId) params.set("vehicleId", vehicleId);

      const res = await fetch(`${API_BASE}/v1/articles/search?${params}`, {
        headers: {
          "Cookie": this.sessionCookie,
          "Accept": "application/json",
        },
      });

      if (!res.ok) return [];

      const data = await res.json();
      const articles = Array.isArray(data) ? data : data.articles || data.results || [];

      return this.mapArticles(articles);
    } catch (err: any) {
      console.error("[Krautli] Keyword search error:", err.message);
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
      source: "Krautli",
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
    this.sessionCookie = null;
  }
}
