// ═══════════════════════════════════════════════════════════════════════════════
// ESA Shop Connector (TM2 CarParts-Cat / TecAlliance PartCat)
// Same TM.Next platform as Rhiag (ec24), different auth credentials.
//
// Auth strategy (tried in order):
//   1. Direct PartCat login via GetAuthToken (if ESA provides direct credentials)
//   2. SSO flow: login to www.esa.ch Spryker shop → extract PartCat redirect token
//
// Base: tm2.carparts-cat.com | authId: "qdjq" | appId: 86 | identifier: "esa"
// ═══════════════════════════════════════════════════════════════════════════════

import type { SupplierConnector, VehicleResult, PartsCategory, SupplierArticle } from "./types";

const BASE_URL = "https://tm2.carparts-cat.com";
const AUTH_ID = "qdjq"; // ESA PartCat authId (from GetLoginConfig?identifier=esa)
const APP_ID = 86;      // ESA-specific appId

const ESA_SHOP_URL = "https://www.esa.ch";
const ESA_LOGIN_URL = `${ESA_SHOP_URL}/de/login_check`;
const ESA_LOGIN_PAGE = `${ESA_SHOP_URL}/de/login`;

export class EsaConnector implements SupplierConnector {
  readonly name = "ESA";
  readonly supportsTypenschein = true;
  readonly supportsOeNummer = true;
  readonly supportsVin = false;

  private token: string | null = null;
  private tokenExpiry: number = 0;
  private lastError: string = "";

  async login(credentials: Record<string, string>): Promise<boolean> {
    const username = credentials.username || credentials.benutzername || credentials.email || "";
    const password = credentials.password || credentials.passwort || "";

    if (!username || !password) {
      this.lastError = "Fehlende Zugangsdaten (Benutzername/Passwort)";
      console.log("[ESA] Missing credentials");
      return false;
    }

    // Strategy 1: Try direct PartCat login (works if ESA provides direct API credentials)
    const directLogin = await this.tryDirectPartCatLogin(username, password);
    if (directLogin) return true;

    // Strategy 2: Try SSO flow via ESA Spryker shop
    const ssoLogin = await this.trySsoLogin(username, password);
    if (ssoLogin) return true;

    // Strategy 3: Try with customerNo extracted from password (e.g. "0558006Garage" → customerNo=0558006)
    const customerNoMatch = password.match(/^(\d{5,8})(.+)$/);
    if (customerNoMatch) {
      const customerNo = customerNoMatch[1];
      const actualPassword = customerNoMatch[2];
      const directWithCustomerNo = await this.tryDirectPartCatLogin(username, actualPassword, customerNo);
      if (directWithCustomerNo) return true;
    }

    console.log(`[ESA] All login strategies failed. Last error: ${this.lastError}`);
    return false;
  }

  /**
   * Strategy 1: Direct PartCat login via GetAuthToken.
   * Same as Rhiag but with ESA-specific authId and base URL.
   */
  private async tryDirectPartCatLogin(username: string, password: string, customerNo = ""): Promise<boolean> {
    try {
      const res = await fetch(`${BASE_URL}/data/TM.Next.Authority/authority/GetAuthToken`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json",
          "Accept-Language": "de",
          "LocalTimeZone": "UTC",
        },
        body: JSON.stringify({
          authId: AUTH_ID,
          languageId: 1,
          username,
          password,
          customerNo,
          loginInterface: "frontend",
          clearExistingSessions: true,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        this.lastError = `PartCat-Login fehlgeschlagen (${res.status})`;
        console.log(`[ESA] Direct PartCat login failed: ${res.status} ${errBody.substring(0, 200)}`);
        return false;
      }

      const data = await res.json();
      if (!data.token) {
        this.lastError = "Kein Token in der PartCat-Antwort";
        console.log("[ESA] No token in PartCat response");
        return false;
      }

      this.setToken(data.token);
      console.log("[ESA] Direct PartCat login successful");
      return true;
    } catch (err: any) {
      this.lastError = `PartCat-Verbindungsfehler: ${err.message}`;
      console.error("[ESA] Direct PartCat login error:", err.message);
      return false;
    }
  }

  /**
   * Strategy 2: SSO flow via ESA Spryker shop.
   * 1. GET /de/login → extract CSRF token
   * 2. POST /de/login_check → authenticate with ESA shop
   * 3. GET /de/vehicle/catalog or PartCat redirect → extract auth token
   */
  private async trySsoLogin(username: string, password: string): Promise<boolean> {
    try {
      // Step 1: Get login page and extract CSRF token
      const loginPageRes = await fetch(ESA_LOGIN_PAGE, {
        headers: {
          "Accept": "text/html",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
        redirect: "follow",
      });

      if (!loginPageRes.ok) {
        this.lastError = "ESA-Shop Login-Seite nicht erreichbar";
        console.log("[ESA] SSO: Could not load login page:", loginPageRes.status);
        return false;
      }

      const loginHtml = await loginPageRes.text();
      const tokenMatch = loginHtml.match(/loginForm\[_token\].*?value="([^"]+)"/);
      if (!tokenMatch) {
        this.lastError = "CSRF-Token auf ESA-Shop nicht gefunden";
        console.log("[ESA] SSO: Could not extract CSRF token");
        return false;
      }

      // Extract cookies from response
      const setCookies = loginPageRes.headers.getSetCookie?.() || [];
      const cookieStr = setCookies
        .map((c: string) => c.split(";")[0])
        .join("; ");

      // Step 2: POST login
      const formBody = new URLSearchParams({
        "loginForm[email]": username,
        "loginForm[password]": password,
        "loginForm[_redirect_url]": "",
        "loginForm[_token]": tokenMatch[1],
      });

      const loginRes = await fetch(ESA_LOGIN_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Accept": "text/html",
          "Origin": ESA_SHOP_URL,
          "Referer": ESA_LOGIN_PAGE,
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          "Cookie": cookieStr,
        },
        body: formBody.toString(),
        redirect: "manual", // Don't follow redirect - check location header
      });

      const redirectUrl = loginRes.headers.get("location") || "";

      // If redirect goes back to /de/login, credentials are wrong
      if (redirectUrl.includes("/login") || loginRes.status === 200) {
        this.lastError = "ESA-Shop Anmeldung fehlgeschlagen – Zugangsdaten prüfen";
        console.log("[ESA] SSO: Shop login failed (redirected back to login)");
        return false;
      }

      // Step 3: Follow redirect and look for PartCat auth token
      // The ESA shop creates a redirect URL like:
      // /esa?redirect={workTaskId}&{authToken}&l={languageId}
      // We need to navigate to the catalog page to trigger this redirect

      const newCookies = loginRes.headers.getSetCookie?.() || [];
      const allCookies = [
        cookieStr,
        ...newCookies.map((c: string) => c.split(";")[0]),
      ].filter(Boolean).join("; ");

      // Try to access the PartCat redirect page
      const catalogRes = await fetch(`${ESA_SHOP_URL}/de/vehicle/catalog`, {
        headers: {
          "Accept": "text/html",
          "Cookie": allCookies,
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
        redirect: "manual",
      });

      const catalogRedirect = catalogRes.headers.get("location") || "";
      
      // Check if we got a PartCat redirect with auth token
      if (catalogRedirect.includes("carparts-cat.com") || catalogRedirect.includes("redirect=")) {
        // Extract the auth token from the redirect URL
        const url = new URL(catalogRedirect, ESA_SHOP_URL);
        const redirectParam = url.searchParams.get("redirect");
        
        // The PartCat uses the redirect URL to create a session
        // We need to follow this redirect to get the JWT token
        const partcatRes = await fetch(catalogRedirect, {
          headers: {
            "Accept": "application/json, text/html",
          },
          redirect: "follow",
        });

        // Check if we got a token in the response
        if (partcatRes.ok) {
          const body = await partcatRes.text();
          try {
            const data = JSON.parse(body);
            if (data.token) {
              this.setToken(data.token);
              console.log("[ESA] SSO login successful via redirect");
              return true;
            }
          } catch {
            // HTML response - look for token in the page
            const tokenInPage = body.match(/token['":\s]+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)/);
            if (tokenInPage) {
              this.setToken(tokenInPage[1]);
              console.log("[ESA] SSO login successful via page token");
              return true;
            }
          }
        }
      }

      this.lastError = "ESA-Shop SSO-Weiterleitung zum PartCat fehlgeschlagen";
      console.log("[ESA] SSO: Could not extract PartCat token from redirect");
      return false;
    } catch (err: any) {
      this.lastError = `ESA-Shop SSO-Fehler: ${err.message}`;
      console.error("[ESA] SSO login error:", err.message);
      return false;
    }
  }

  private setToken(token: string): void {
    this.token = token;
    this.lastError = "";
    try {
      const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64").toString());
      this.tokenExpiry = (payload.exp || 0) * 1000;
    } catch {
      this.tokenExpiry = Date.now() + 12 * 60 * 60 * 1000;
    }
    console.log("[ESA] Token set, expires:", new Date(this.tokenExpiry).toISOString());
  }

  async searchByTypenschein(typenscheinNr: string): Promise<VehicleResult[]> {
    if (!this.isAuthenticated()) return [];

    try {
      // VRM Lookup (Swiss Typenschein = lookupTypeId 116)
      const vrmRes = await fetch(
        `${BASE_URL}/data/TM.Next.Vehicles/Vehicles/VrmLookup/ShowVehiclesByRegistrationNo` +
        `?registrationNo=${encodeURIComponent(typenscheinNr)}` +
        `&lookupTypeId=116&forceUpdateRegistrationNoDetails=true&vehicleType=1`,
        { headers: this.getHeaders() }
      );

      if (!vrmRes.ok) {
        console.log("[ESA] VRM lookup failed:", vrmRes.status);
        return [];
      }

      const data = await vrmRes.json();
      const models = data?.models || [];

      return models.map((v: any) => {
        const modelId = v.registrationNoDetails?.modelId || v.id || v.tecdocTypeId || "";
        return {
          vehicleId: String(modelId),
          ktype: parseInt(String(modelId)) || 0,
          marke: v.makeName || v.manufacturerName || "",
          modell: v.modelName || v.modelSeriesName || "",
          ausfuehrung: v.description || v.typeName || "",
          displayName: v.fullDescription || [v.makeName, v.modelName, v.description].filter(Boolean).join(" "),
          baujahrVon: this.formatDate(v.constructionYearFrom),
          baujahrBis: this.formatDate(v.constructionYearTo),
          karosserieform: v.bodyType || "",
          treibstoff: v.fuelType || "",
          motorcode: (v.engineCodes || []).join(", "),
          leistungKw: v.enginePowerKw || 0,
          antrieb: v.driveType || "",
          source: "ESA",
        };
      });
    } catch (err: any) {
      console.error("[ESA] Typenschein search error:", err.message);
      return [];
    }
  }

  async getCategories(vehicleId: string): Promise<PartsCategory[]> {
    if (!this.isAuthenticated()) return [];

    try {
      // SearchTree with treeId=42 (standard TecDoc tree), same as Rhiag
      const res = await fetch(
        `${BASE_URL}/data/TM.Next.Catalog/Articles/SearchTree` +
        `?modelId=${encodeURIComponent(vehicleId)}&vehicleType=1&treeId=42&loadSecondLevel=true`,
        { headers: this.getHeaders() }
      );

      if (!res.ok) {
        console.log("[ESA] Categories failed:", res.status);
        return [];
      }

      const data = await res.json();
      const nodes = data?.nodes || [];
      return this.parseCategoryNodes(nodes);
    } catch (err: any) {
      console.error("[ESA] Categories error:", err.message);
      return [];
    }
  }

  async getArticles(vehicleId: string, categoryId: string): Promise<SupplierArticle[]> {
    if (!this.isAuthenticated()) return [];

    try {
      const res = await fetch(
        `${BASE_URL}/data/TM.Next.Catalog/Articles` +
        `?modelId=${encodeURIComponent(vehicleId)}&nodeId=${encodeURIComponent(categoryId)}` +
        `&vehicleType=1&pageSize=50`,
        { headers: this.getHeaders() }
      );

      if (!res.ok) {
        console.log("[ESA] Articles failed:", res.status);
        return [];
      }

      const data = await res.json();
      const articles = data?.articles || [];
      return articles.map((a: any) => this.mapArticle(a));
    } catch (err: any) {
      console.error("[ESA] Articles error:", err.message);
      return [];
    }
  }

  /**
   * Search articles by OE number.
   * GET /data/TM.Next.Catalog/Articles?query={oeNummer}&searchType=2&pageSize=50
   */
  async searchByOeNummer(oeNummer: string): Promise<SupplierArticle[]> {
    if (!this.isAuthenticated()) return [];

    try {
      const res = await fetch(
        `${BASE_URL}/data/TM.Next.Catalog/Articles` +
        `?query=${encodeURIComponent(oeNummer)}&searchType=2&vehicleType=1&pageSize=50`,
        { headers: this.getHeaders() }
      );

      if (!res.ok) {
        console.log("[ESA] OE search failed:", res.status);
        return [];
      }

      const data = await res.json();
      const articles = data?.articles || [];
      return articles.map((a: any) => this.mapArticle(a, oeNummer));
    } catch (err: any) {
      console.error("[ESA] OE search error:", err.message);
      return [];
    }
  }

  /**
   * Search articles by keyword (OE number or article number).
   * Uses searchType=0 for general search (same as Rhiag).
   */
  async searchArticlesByKeyword(keyword: string, vehicleId?: string): Promise<SupplierArticle[]> {
    if (!this.isAuthenticated()) return [];

    try {
      const res = await fetch(
        `${BASE_URL}/data/TM.Next.Catalog/Articles` +
        `?query=${encodeURIComponent(keyword)}&searchType=0&vehicleType=1&pageSize=50`,
        { headers: this.getHeaders() }
      );

      if (!res.ok) {
        console.log("[ESA] Keyword search failed:", res.status);
        return [];
      }

      const data = await res.json();
      const articles = data?.articles || [];
      return articles.map((a: any) => this.mapArticle(a, keyword));
    } catch (err: any) {
      console.error("[ESA] Keyword search error:", err.message);
      return [];
    }
  }

  async dispose(): Promise<void> {
    this.token = null;
    this.tokenExpiry = 0;
    this.lastError = "";
  }

  /** Get the last error message (useful for UI display) */
  getLastError(): string {
    return this.lastError;
  }

  // ─── Private helpers ───────────────────────────────────────────────────────

  private isAuthenticated(): boolean {
    return !!this.token && Date.now() < this.tokenExpiry;
  }

  private getHeaders(): Record<string, string> {
    return {
      "Authorization": `Bearer ${this.token}`,
      "Accept": "application/json",
      "Content-Type": "application/json",
      "Accept-Language": "de",
    };
  }

  private formatDate(d: any): string {
    if (!d) return "";
    if (typeof d === "string") return d;
    if (d.year && d.month) return `${d.year}${String(d.month).padStart(2, "0")}`;
    return "";
  }

  private mapArticle(a: any, searchTerm?: string): SupplierArticle {
    // Extract OE references
    const refs = a.references || [];
    const oeRefs = refs
      .filter((r: any) => r.referenceType === 3 || r.description?.toLowerCase().includes("oe"))
      .map((r: any) => r.referenceNo)
      .filter(Boolean);

    // Extract specs from attributes
    const attrs = a.attributes || [];
    const topAttrs = attrs.length > 0 ? (attrs[0].topAttributes || []) : [];
    const specStr = topAttrs
      .map((t: any) => `${t.description || ""}: ${t.key_Ref || ""}`)
      .filter((s: string) => s.length > 2)
      .join(", ");

    // Prices from the response (may be empty - PartCat loads prices via separate ERP call)
    const prices = a.prices || [];
    let netPrice = 0;
    let grossPrice = 0;
    let discount = 0;
    if (prices.length > 0) {
      const p = prices[0];
      netPrice = p.netPrice || p.price || 0;
      grossPrice = p.grossPrice || p.listPrice || 0;
      discount = p.discount || 0;
    }

    return {
      artikelNr: a.supplierArticleNo || a.traderArticleNo || "",
      oeNummer: oeRefs.length > 0 ? oeRefs.join(", ") : (searchTerm || ""),
      bezeichnung: [
        a.productGroup?.name || "",
        a.description || "",
      ].filter(Boolean).join(" - ") || a.traderDescription || "",
      hersteller: a.supplier?.name || "",
      preis: netPrice,
      listenpreis: grossPrice,
      rabatt: discount,
      verfuegbarkeit: "auf_anfrage" as const,
      lieferzeitStunden: 0,
      lagerbestand: 0,
      teilTyp: "ident" as const,
      source: "ESA",
      imageUrl: a.thumbnail || undefined,
      info: specStr || undefined,
    };
  }

  private parseCategoryNodes(nodes: any[]): PartsCategory[] {
    if (!Array.isArray(nodes)) return [];

    return nodes.map((n: any) => ({
      categoryId: String(n.id || ""),
      name: n.name || n.description || "",
      parentId: null,
      articleCount: 0,
      children: n.childNodes ? this.parseCategoryNodes(n.childNodes) : undefined,
    }));
  }
}
