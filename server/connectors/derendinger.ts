// ═══════════════════════════════════════════════════════════════════════════════
// Derendinger (D-Store / SAG Connect8) Connector
// REST API based – fast and reliable
// Auth: OAuth2 password grant to /auth-server-ch-ax/oauth/token
// ═══════════════════════════════════════════════════════════════════════════════

import type { SupplierConnector, VehicleResult, PartsCategory, SupplierArticle } from "./types";

const BASE_URL = "https://d-store.ch";
const AUTH_URL = `${BASE_URL}/auth-server-ch-ax/oauth/token`;
const API_BASE = `${BASE_URL}/rest-ch-ax`;

// Client credentials discovered from the D-Store Angular SPA
const CLIENT_ID = "eshop-web";
const CLIENT_SECRET = "eshop-web-yztAhGpFW";
const BASIC_AUTH = Buffer.from(`${CLIENT_ID}:${CLIENT_SECRET}`).toString("base64");

export class DerendingerConnector implements SupplierConnector {
  readonly name = "Derendinger (SAG)";
  readonly supportsTypenschein = true;
  readonly supportsOeNummer = true;
  readonly supportsVin = false;

  private token: string | null = null;
  private tokenExpiry = 0;

  async login(credentials: Record<string, string>): Promise<boolean> {
    const username = credentials.username || credentials.benutzername || "";
    const password = credentials.password || credentials.passwort || "";

    if (!username || !password) {
      console.log("[Derendinger] Missing credentials");
      return false;
    }

    try {
      const body = new URLSearchParams({
        grant_type: "password",
        username,
        password,
        scope: "read write",
        affiliate: "derendinger-ch",
        login_mode: "NORMAL",
        located_affiliate: "derendinger-ch",
      });

      const res = await fetch(AUTH_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Authorization": `Basic ${BASIC_AUTH}`,
          "Accept": "application/json",
        },
        body: body.toString(),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        console.log(`[Derendinger] OAuth failed: ${res.status} ${errText.substring(0, 200)}`);
        return false;
      }

      const data = await res.json();
      this.token = data.access_token;
      // Token expires in ~12 hours, refresh 5 min before
      this.tokenExpiry = Date.now() + (data.expires_in - 300) * 1000;
      console.log(`[Derendinger] Login OK – expires in ${data.expires_in}s`);
      return true;
    } catch (err: any) {
      console.error("[Derendinger] Login error:", err.message);
      return false;
    }
  }

  async searchByTypenschein(typenscheinNr: string): Promise<VehicleResult[]> {
    try {
      const res = await fetch(`${API_BASE}/search/vehicles?size=10&page=0`, {
        method: "POST",
        headers: {
          ...this.getHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ term: { vehicleData: typenscheinNr } }),
      });

      if (!res.ok) {
        console.log("[Derendinger] Vehicle search failed:", res.status);
        return [];
      }

      const data = await res.json();
      const vehicles = data?.vehicles?.content || data?.content || [];

      return vehicles.map((v: any) => ({
        vehicleId: v.id || v.vehid || "",
        ktype: v.ktype || 0,
        marke: v.vehicle_brand || v.vehicleBrand || "",
        modell: v.vehicle_model || v.vehicleModel || "",
        ausfuehrung: v.vehicle_name || v.vehicleName || "",
        displayName: v.vehicleInfo || `${v.vehicle_brand || ""} ${v.vehicle_model || ""} ${v.vehicle_name || ""}`.trim(),
        baujahrVon: v.vehicle_built_year_from || "",
        baujahrBis: v.vehicle_built_year_till || "",
        karosserieform: v.vehicle_body_type || "",
        treibstoff: v.vehicle_fuel_type || "",
        motorcode: v.vehicle_engine_code || "",
        leistungKw: parseInt(v.vehicle_power_kw || "0") || 0,
        antrieb: v.vehicle_drive_type || "",
        source: "Derendinger",
      }));
    } catch (err: any) {
      console.error("[Derendinger] Typenschein search error:", err.message);
      return [];
    }
  }

  async getCategories(_vehicleId: string): Promise<PartsCategory[]> {
    // D-Store categories require a YQ navigation token that is only available
    // through the browser-based SPA flow. Server-side access is not possible.
    // Return empty array – the UI will fall back to direct article search.
    console.log("[Derendinger] Categories not available via server API – use article search instead");
    return [];
  }

  async getArticles(_vehicleId: string, _categoryId: string): Promise<SupplierArticle[]> {
    // Categories are not accessible, so this method is not used.
    // Use searchByOeNummer or searchArticlesByKeyword instead.
    return [];
  }

  /**
   * Search articles by OE number using the working artNr endpoint.
   * POST /rest-ch-ax/search/articles?artNr={oeNummer}
   * Then fetch prices via POST /rest-ch-ax/articles/price
   */
  async searchByOeNummer(oeNummer: string): Promise<SupplierArticle[]> {
    try {
      // Step 1: Search articles by artNr (works for OE numbers)
      const res = await fetch(`${API_BASE}/search/articles?artNr=${encodeURIComponent(oeNummer)}`, {
        method: "POST",
        headers: {
          ...this.getHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        console.log("[Derendinger] OE search failed:", res.status);
        return [];
      }

      const data = await res.json();
      const articles = data?.content || [];

      if (articles.length === 0) {
        // Fallback: try the filter endpoint with ARTICLE_NUMBER mode
        return this.searchArticlesViaFilter(oeNummer);
      }

      // Step 2: Fetch prices for each article (batch up to 10)
      const results = await Promise.all(
        articles.slice(0, 20).map((a: any) => this.enrichWithPrice(a, oeNummer))
      );

      return results.filter(Boolean) as SupplierArticle[];
    } catch (err: any) {
      console.error("[Derendinger] OE search error:", err.message);
      return [];
    }
  }

  /**
   * Search articles by keyword using the filter endpoint.
   * POST /rest-ch-ax/search/articles/filter
   * Tries ARTICLE_NUMBER first (fast, for OE/article numbers), then FREE_TEXT (slow but comprehensive).
   */
  async searchArticlesByKeyword(keyword: string): Promise<SupplierArticle[]> {
    // If keyword looks like a number/code, try ARTICLE_NUMBER first (fast)
    const isCode = /^[A-Z0-9\-\.\s]{4,}$/i.test(keyword.trim());
    if (isCode) {
      const results = await this.searchArticlesViaFilter(keyword, "ARTICLE_NUMBER");
      if (results.length > 0) return results;
    }
    // Fall back to FREE_TEXT (comprehensive but slower)
    return this.searchArticlesViaFilter(keyword, "FREE_TEXT");
  }

  async dispose(): Promise<void> {
    this.token = null;
    this.tokenExpiry = 0;
  }

  isTokenExpired(): boolean {
    return !this.token || Date.now() > this.tokenExpiry;
  }

  // ─── Private helpers ───────────────────────────────────────────────────────

  private getHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Accept": "application/json",
      "Accept-Language": "de",
      "X-Client-Version": "5.21.2",
    };
    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`;
    }
    return headers;
  }

  /**
   * Search articles via the filter endpoint.
   * @param filterMode - "ARTICLE_NUMBER" for codes, "FREE_TEXT" for text search
   */
  private async searchArticlesViaFilter(keyword: string, filterMode = "FREE_TEXT"): Promise<SupplierArticle[]> {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 60000); // 60s timeout

      const res = await fetch(`${API_BASE}/search/articles/filter`, {
        method: "POST",
        headers: {
          ...this.getHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          filter_mode: filterMode,
          keyword,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!res.ok) {
        console.log("[Derendinger] Filter search failed:", res.status);
        return [];
      }

      const data = await res.json();
      const articles = data?.articles?.content || [];

      // Fetch prices for articles
      const results = await Promise.all(
        articles.slice(0, 20).map((a: any) => this.enrichWithPrice(a, keyword))
      );

      return results.filter(Boolean) as SupplierArticle[];
    } catch (err: any) {
      console.error("[Derendinger] Filter search error:", err.message);
      return [];
    }
  }

  /**
   * Enrich an article object with price data from the /articles/price endpoint.
   * POST /rest-ch-ax/articles/price with { pimId, amount }
   */
  private async enrichWithPrice(article: any, searchTerm: string): Promise<SupplierArticle | null> {
    try {
      const pimId = article.id_pim || article.id || article.artid;
      let priceData: any = null;

      if (pimId) {
        try {
          const priceRes = await fetch(`${API_BASE}/articles/price`, {
            method: "POST",
            headers: {
              ...this.getHeaders(),
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              pimId: String(pimId),
              amount: parseInt(article.salesQuantity || "1") || 1,
            }),
          });

          if (priceRes.ok) {
            const priceJson = await priceRes.json();
            const priceContent = priceJson?.content?.[0];
            priceData = priceContent?.price?.price || null;
          }
        } catch (priceErr: any) {
          console.log(`[Derendinger] Price fetch failed for ${pimId}: ${priceErr.message}`);
        }
      }

      // Extract OE numbers from the nested object
      const oeNumbers = article.oeNumbers || {};
      const allOeNums = new Set<string>();
      for (const brand of Object.values(oeNumbers)) {
        if (Array.isArray(brand)) {
          brand.forEach((n: string) => allOeNums.add(n));
        }
      }

      // Extract image URL
      const images = article.images || [];
      const imageUrl = images.length > 0 ? images[0].ref : undefined;

      // Map availability from stock data
      const totalStock = article.totalAxStock || article.deliverableStock || 0;
      const verfuegbarkeit = this.mapStockAvailability(totalStock);

      return {
        artikelNr: article.artnr_display || article.artnr || "",
        oeNummer: Array.from(allOeNums).slice(0, 5).join(", ") || searchTerm,
        bezeichnung: article.name || article.freetextDisplayDesc || "",
        hersteller: article.product_brand || article.supplier || "",
        preis: priceData?.netPrice || 0,
        listenpreis: priceData?.grossPrice || 0,
        rabatt: priceData?.discountInPercent || 0,
        verfuegbarkeit,
        lieferzeitStunden: verfuegbarkeit === "sofort" ? 2 : verfuegbarkeit === "lager" ? 4 : 24,
        lagerbestand: Math.round(totalStock),
        teilTyp: article.oePart ? "original" as const : "ident" as const,
        source: "Derendinger",
        imageUrl,
        info: article.partDescNewDesign
          ? article.partDescNewDesign.replace(/<[^>]+>/g, "").substring(0, 200)
          : undefined,
      };
    } catch (err: any) {
      console.error("[Derendinger] Article mapping error:", err.message);
      return null;
    }
  }

  private mapStockAvailability(stock: number): SupplierArticle["verfuegbarkeit"] {
    if (stock >= 4) return "sofort";
    if (stock >= 1) return "lager";
    return "auf_anfrage";
  }
}
