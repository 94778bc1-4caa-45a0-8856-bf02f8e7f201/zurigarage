// ═══════════════════════════════════════════════════════════════════════════════
// Rhiag (ec24 4.0 / TM5 CarParts-Cat) Connector
// JWT Bearer token authentication via GetAuthToken endpoint
// ═══════════════════════════════════════════════════════════════════════════════

import type { SupplierConnector, VehicleResult, PartsCategory, SupplierArticle } from "./types";

const BASE_URL = "https://tm5.carparts-cat.com";
const AUTH_ID = "so5h"; // ec24 catalog authId from login config

export class RhiagConnector implements SupplierConnector {
  readonly name = "Rhiag (LKQ)";
  readonly supportsTypenschein = true;
  readonly supportsOeNummer = true;
  readonly supportsVin = false;

  private token: string | null = null;
  private tokenExpiry: number = 0;

  async login(credentials: Record<string, string>): Promise<boolean> {
    const username = credentials.username || credentials.benutzername || credentials.email || "";
    const password = credentials.password || credentials.passwort || "";

    if (!username || !password) {
      console.log("[Rhiag] Missing credentials");
      return false;
    }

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
          customerNo: "",
          loginInterface: "frontend",
          clearExistingSessions: true,
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        console.log("[Rhiag] Login failed, status:", res.status, errBody.substring(0, 200));
        return false;
      }

      const data = await res.json();
      if (!data.token) {
        console.log("[Rhiag] No token in response");
        return false;
      }

      this.token = data.token;

      // Decode JWT to get expiry
      try {
        const payload = JSON.parse(Buffer.from(data.token.split(".")[1], "base64").toString());
        this.tokenExpiry = (payload.exp || 0) * 1000;
      } catch {
        this.tokenExpiry = Date.now() + 12 * 60 * 60 * 1000;
      }

      console.log("[Rhiag] Login successful, token expires:", new Date(this.tokenExpiry).toISOString());
      return true;
    } catch (err: any) {
      console.error("[Rhiag] Login error:", err.message);
      return false;
    }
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
        console.log("[Rhiag] VRM lookup failed:", vrmRes.status);
        return [];
      }

      const data = await vrmRes.json();
      const models = data?.models || [];

      return models.map((v: any) => {
        // The modelId is in registrationNoDetails.modelId or the id field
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
          source: "Rhiag",
        };
      });
    } catch (err: any) {
      console.error("[Rhiag] Typenschein search error:", err.message);
      return [];
    }
  }

  async getCategories(vehicleId: string): Promise<PartsCategory[]> {
    if (!this.isAuthenticated()) return [];

    try {
      const res = await fetch(
        `${BASE_URL}/data/TM.Next.Catalog/Articles/SearchTree` +
        `?modelId=${encodeURIComponent(vehicleId)}&vehicleType=1&treeId=42&loadSecondLevel=true`,
        { headers: this.getHeaders() }
      );

      if (!res.ok) {
        console.log("[Rhiag] Categories failed:", res.status);
        return [];
      }

      const data = await res.json();
      const nodes = data?.nodes || [];
      return this.parseCategoryNodes(nodes);
    } catch (err: any) {
      console.error("[Rhiag] Categories error:", err.message);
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
        console.log("[Rhiag] Articles failed:", res.status);
        return [];
      }

      const data = await res.json();
      const articles = data?.articles || [];
      return articles.map((a: any) => this.mapArticle(a));
    } catch (err: any) {
      console.error("[Rhiag] Articles error:", err.message);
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
      // searchType=2 is OE number search - works reliably
      const res = await fetch(
        `${BASE_URL}/data/TM.Next.Catalog/Articles` +
        `?query=${encodeURIComponent(oeNummer)}&searchType=2&vehicleType=1&pageSize=50`,
        { headers: this.getHeaders() }
      );

      if (!res.ok) {
        console.log("[Rhiag] OE search failed:", res.status);
        return [];
      }

      const data = await res.json();
      const articles = data?.articles || [];
      return articles.map((a: any) => this.mapArticle(a, oeNummer));
    } catch (err: any) {
      console.error("[Rhiag] OE search error:", err.message);
      return [];
    }
  }

  /**
   * Search articles by keyword (OE number or article number).
   * The ec24 API only supports OE number search (searchType=2),
   * so we treat the keyword as an OE/article number.
   */
  async searchArticlesByKeyword(keyword: string, vehicleId?: string): Promise<SupplierArticle[]> {
    if (!this.isAuthenticated()) return [];

    try {
      // searchType=0 = general search (works for OE numbers, article numbers, and text)
      const res = await fetch(
        `${BASE_URL}/data/TM.Next.Catalog/Articles` +
        `?query=${encodeURIComponent(keyword)}&searchType=0&vehicleType=1&pageSize=50`,
        { headers: this.getHeaders() }
      );

      if (!res.ok) {
        console.log("[Rhiag] Keyword search failed:", res.status);
        return [];
      }

      const data = await res.json();
      const articles = data?.articles || [];
      return articles.map((a: any) => this.mapArticle(a, keyword));
    } catch (err: any) {
      console.error("[Rhiag] Keyword search error:", err.message);
      return [];
    }
  }

  async dispose(): Promise<void> {
    this.token = null;
    this.tokenExpiry = 0;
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

    // Prices from the response (may be empty - ec24 loads prices via separate ERP call)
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
      verfuegbarkeit: "auf_anfrage" as const, // Prices/availability loaded via separate ERP call
      lieferzeitStunden: 0,
      lagerbestand: 0,
      teilTyp: "ident" as const,
      source: "Rhiag",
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
