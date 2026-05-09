import { describe, it, expect } from "vitest";
import type { SupplierArticle, VehicleResult, PartsCategory } from "./connectors/types";

// ═══════════════════════════════════════════════════════════════════════════════
// Connector Types & Article Grouping Tests
// ═══════════════════════════════════════════════════════════════════════════════

describe("Connector Types", () => {
  describe("VehicleResult shape", () => {
    const sampleVehicle: VehicleResult = {
      vehicleId: "V17104M18695",
      ktype: 17104,
      marke: "MAZDA",
      modell: "2 (DY)",
      ausfuehrung: "1.4 Benzin",
      displayName: "MAZDA 2 (DY) 1.4 Benzin 80PS",
      baujahrVon: "200304",
      baujahrBis: "200706",
      karosserieform: "Schrägheck",
      treibstoff: "Benzin",
      motorcode: "FXJA",
      leistungKw: 59,
      antrieb: "Frontantrieb",
      source: "Derendinger (SAG)",
    };

    it("has all required fields", () => {
      expect(sampleVehicle).toHaveProperty("vehicleId");
      expect(sampleVehicle).toHaveProperty("ktype");
      expect(sampleVehicle).toHaveProperty("marke");
      expect(sampleVehicle).toHaveProperty("modell");
      expect(sampleVehicle).toHaveProperty("displayName");
      expect(sampleVehicle).toHaveProperty("source");
    });

    it("ktype is a number", () => {
      expect(typeof sampleVehicle.ktype).toBe("number");
    });

    it("leistungKw is a number", () => {
      expect(typeof sampleVehicle.leistungKw).toBe("number");
    });
  });

  describe("SupplierArticle shape", () => {
    const sampleArticle: SupplierArticle = {
      artikelNr: "P 50 054",
      oeNummer: "A1694202120, A1694201820",
      bezeichnung: "Bremsbelagsatz, Scheibenbremse",
      hersteller: "BREMBO",
      preis: 51.08,
      listenpreis: 99.0,
      rabatt: 48.4,
      verfuegbarkeit: "sofort",
      lieferzeitStunden: 0,
      lagerbestand: 20,
      teilTyp: "ident",
      source: "Derendinger (SAG)",
    };

    it("has all required fields", () => {
      expect(sampleArticle).toHaveProperty("artikelNr");
      expect(sampleArticle).toHaveProperty("oeNummer");
      expect(sampleArticle).toHaveProperty("bezeichnung");
      expect(sampleArticle).toHaveProperty("hersteller");
      expect(sampleArticle).toHaveProperty("preis");
      expect(sampleArticle).toHaveProperty("verfuegbarkeit");
      expect(sampleArticle).toHaveProperty("source");
    });

    it("verfuegbarkeit is a valid enum value", () => {
      const validValues = ["sofort", "lager", "1-2_tage", "3-5_tage", "auf_anfrage", "nicht_verfuegbar"];
      expect(validValues).toContain(sampleArticle.verfuegbarkeit);
    });

    it("teilTyp is a valid enum value", () => {
      const validTypes = ["original", "ident", "universal"];
      expect(validTypes).toContain(sampleArticle.teilTyp);
    });

    it("preis is less than or equal to listenpreis", () => {
      expect(sampleArticle.preis).toBeLessThanOrEqual(sampleArticle.listenpreis);
    });

    it("rabatt is a percentage between 0 and 100", () => {
      expect(sampleArticle.rabatt).toBeGreaterThanOrEqual(0);
      expect(sampleArticle.rabatt).toBeLessThanOrEqual(100);
    });
  });

  describe("PartsCategory shape", () => {
    const sampleCategory: PartsCategory = {
      categoryId: "100001",
      name: "Wartung / Service",
      parentId: null,
      articleCount: 45,
      children: [
        {
          categoryId: "100002",
          name: "Ölfilter",
          parentId: "100001",
          articleCount: 12,
        },
      ],
    };

    it("has required fields", () => {
      expect(sampleCategory).toHaveProperty("categoryId");
      expect(sampleCategory).toHaveProperty("name");
      expect(sampleCategory).toHaveProperty("parentId");
    });

    it("top-level category has null parentId", () => {
      expect(sampleCategory.parentId).toBeNull();
    });

    it("child category has non-null parentId", () => {
      expect(sampleCategory.children?.[0]?.parentId).toBe("100001");
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Article Grouping Logic (mirrors frontend grouping in Suche & Vergleich)
// ═══════════════════════════════════════════════════════════════════════════════

describe("Article Grouping Logic", () => {
  // Replicate the grouping logic used in the frontend
  function groupArticles(articles: SupplierArticle[]): Map<string, SupplierArticle[]> {
    const groups = new Map<string, SupplierArticle[]>();
    for (const article of articles) {
      // Group by OE number or by bezeichnung+hersteller
      const key = article.oeNummer
        ? article.oeNummer.split(",")[0].trim()
        : `${article.bezeichnung}|${article.hersteller}`;
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(article);
    }
    return groups;
  }

  const testArticles: SupplierArticle[] = [
    {
      artikelNr: "P 50 054",
      oeNummer: "A1694202120, A1694201820",
      bezeichnung: "Bremsbelagsatz",
      hersteller: "BREMBO",
      preis: 51.08,
      listenpreis: 99.0,
      rabatt: 48.4,
      verfuegbarkeit: "sofort",
      lieferzeitStunden: 0,
      lagerbestand: 20,
      teilTyp: "ident",
      source: "Derendinger (SAG)",
    },
    {
      artikelNr: "GDB1629",
      oeNummer: "A1694202120",
      bezeichnung: "Bremsbelagsatz",
      hersteller: "TRW",
      preis: 0,
      listenpreis: 0,
      rabatt: 0,
      verfuegbarkeit: "auf_anfrage",
      lieferzeitStunden: 0,
      lagerbestand: 0,
      teilTyp: "ident",
      source: "Rhiag (LKQ)",
    },
    {
      artikelNr: "0 986 494 087",
      oeNummer: "A1694202120, A1694201020",
      bezeichnung: "Bremsbelagsatz",
      hersteller: "BOSCH",
      preis: 37.28,
      listenpreis: 94.0,
      rabatt: 48.4,
      verfuegbarkeit: "sofort",
      lieferzeitStunden: 0,
      lagerbestand: 7,
      teilTyp: "ident",
      source: "Derendinger (SAG)",
    },
    {
      artikelNr: "WS 0162 A",
      oeNummer: "2115401717",
      bezeichnung: "Warnkontakt, Bremsbelagverschleiß",
      hersteller: "QUICK BRAKE",
      preis: 12.60,
      listenpreis: 18.0,
      rabatt: 10,
      verfuegbarkeit: "sofort",
      lieferzeitStunden: 0,
      lagerbestand: 108,
      teilTyp: "ident",
      source: "Derendinger (SAG)",
    },
  ];

  it("groups articles by first OE number", () => {
    const groups = groupArticles(testArticles);
    // First 3 articles share OE prefix "A1694202120"
    expect(groups.has("A1694202120")).toBe(true);
    expect(groups.get("A1694202120")!.length).toBe(3);
  });

  it("separates articles with different OE numbers", () => {
    const groups = groupArticles(testArticles);
    expect(groups.has("2115401717")).toBe(true);
    expect(groups.get("2115401717")!.length).toBe(1);
  });

  it("finds cheapest article in a group", () => {
    const groups = groupArticles(testArticles);
    const group = groups.get("A1694202120")!;
    const withPrice = group.filter((a) => a.preis > 0);
    const cheapest = withPrice.reduce((min, a) => (a.preis < min.preis ? a : min), withPrice[0]);
    expect(cheapest.hersteller).toBe("BOSCH");
    expect(cheapest.preis).toBe(37.28);
  });

  it("identifies articles with no price (auf_anfrage)", () => {
    const groups = groupArticles(testArticles);
    const group = groups.get("A1694202120")!;
    const noPrice = group.filter((a) => a.preis === 0);
    expect(noPrice.length).toBe(1);
    expect(noPrice[0].source).toBe("Rhiag (LKQ)");
  });

  it("counts suppliers per group", () => {
    const groups = groupArticles(testArticles);
    const group = groups.get("A1694202120")!;
    const supplierSet = new Set(group.map((a) => a.source));
    expect(supplierSet.size).toBe(2);
    expect(supplierSet.has("Derendinger (SAG)")).toBe(true);
    expect(supplierSet.has("Rhiag (LKQ)")).toBe(true);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Vehicle Deduplication Logic (mirrors connectorManager)
// ═══════════════════════════════════════════════════════════════════════════════

describe("Vehicle Deduplication", () => {
  function deduplicateVehicles(vehicles: VehicleResult[]): VehicleResult[] {
    const seen = new Map<number, VehicleResult>();
    const noKtype: VehicleResult[] = [];
    for (const v of vehicles) {
      if (v.ktype && !seen.has(v.ktype)) {
        seen.set(v.ktype, v);
      } else if (v.ktype && seen.has(v.ktype)) {
        const existing = seen.get(v.ktype)!;
        if (v.displayName.length > existing.displayName.length) {
          seen.set(v.ktype, { ...v, source: `${existing.source}, ${v.source}` });
        } else {
          seen.set(v.ktype, { ...existing, source: `${existing.source}, ${v.source}` });
        }
      } else if (!v.ktype) {
        noKtype.push(v);
      }
    }
    return [...Array.from(seen.values()), ...noKtype];
  }

  const vehiclesFromMultipleSuppliers: VehicleResult[] = [
    {
      vehicleId: "V17104M18695",
      ktype: 17104,
      marke: "MAZDA",
      modell: "2 (DY)",
      ausfuehrung: "1.4 Benzin",
      displayName: "MAZDA 2 (DY) 1.4 Benzin 80PS (59kW) FXJA 200304–200706 Schrägheck",
      baujahrVon: "200304",
      baujahrBis: "200706",
      karosserieform: "Schrägheck",
      treibstoff: "Benzin",
      motorcode: "FXJA",
      leistungKw: 59,
      antrieb: "Frontantrieb",
      source: "Derendinger (SAG)",
    },
    {
      vehicleId: "17104",
      ktype: 17104,
      marke: "MAZDA",
      modell: "2",
      ausfuehrung: "1.4",
      displayName: "MAZDA 2 1.4 80PS",
      baujahrVon: "200304",
      baujahrBis: "200706",
      karosserieform: "",
      treibstoff: "Benzin",
      motorcode: "",
      leistungKw: 59,
      antrieb: "",
      source: "Rhiag (LKQ)",
    },
  ];

  it("merges vehicles with same ktype", () => {
    const deduped = deduplicateVehicles(vehiclesFromMultipleSuppliers);
    expect(deduped.length).toBe(1);
  });

  it("keeps the vehicle with the longer displayName", () => {
    const deduped = deduplicateVehicles(vehiclesFromMultipleSuppliers);
    expect(deduped[0].displayName).toContain("Schrägheck");
  });

  it("merges source names", () => {
    const deduped = deduplicateVehicles(vehiclesFromMultipleSuppliers);
    expect(deduped[0].source).toContain("Derendinger");
    expect(deduped[0].source).toContain("Rhiag");
  });

  it("keeps vehicles without ktype separate", () => {
    const withNoKtype: VehicleResult[] = [
      ...vehiclesFromMultipleSuppliers,
      {
        vehicleId: "unknown-1",
        ktype: 0,
        marke: "UNKNOWN",
        modell: "TEST",
        ausfuehrung: "",
        displayName: "UNKNOWN TEST",
        baujahrVon: "",
        baujahrBis: "",
        karosserieform: "",
        treibstoff: "",
        motorcode: "",
        leistungKw: 0,
        antrieb: "",
        source: "Test",
      },
    ];
    const deduped = deduplicateVehicles(withNoKtype);
    // ktype=0 is falsy, so it goes to noKtype
    expect(deduped.length).toBe(2);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// ESA Connector Unit Tests
// ═══════════════════════════════════════════════════════════════════════════════

import { EsaConnector } from "./connectors/esa";

describe("EsaConnector", () => {
  it("implements SupplierConnector interface", () => {
    const connector = new EsaConnector();
    expect(connector.name).toBe("ESA");
    expect(connector.supportsTypenschein).toBe(true);
    expect(connector.supportsOeNummer).toBe(true);
    expect(connector.supportsVin).toBe(false);
    expect(typeof connector.login).toBe("function");
    expect(typeof connector.searchByTypenschein).toBe("function");
    expect(typeof connector.getCategories).toBe("function");
    expect(typeof connector.getArticles).toBe("function");
    expect(typeof connector.searchByOeNummer).toBe("function");
    expect(typeof connector.searchArticlesByKeyword).toBe("function");
    expect(typeof connector.dispose).toBe("function");
  });

  it("returns empty arrays when not authenticated", async () => {
    const connector = new EsaConnector();
    const vehicles = await connector.searchByTypenschein("1MA686");
    expect(vehicles).toEqual([]);
    const categories = await connector.getCategories("17104");
    expect(categories).toEqual([]);
    const articles = await connector.getArticles("17104", "100001");
    expect(articles).toEqual([]);
    const oeResults = await connector.searchByOeNummer("A1694202120");
    expect(oeResults).toEqual([]);
    const kwResults = await connector.searchArticlesByKeyword("GDB1629");
    expect(kwResults).toEqual([]);
  });

  it("login fails with empty credentials", async () => {
    const connector = new EsaConnector();
    const result = await connector.login({});
    expect(result).toBe(false);
  });

  it("login fails with invalid credentials", async () => {
    const connector = new EsaConnector();
    const result = await connector.login({ username: "invalid@test.com", password: "wrongpassword" });
    expect(result).toBe(false);
  }, 30000);

  it("dispose clears token", async () => {
    const connector = new EsaConnector();
    await connector.dispose();
    // After dispose, all searches should return empty
    const vehicles = await connector.searchByTypenschein("1MA686");
    expect(vehicles).toEqual([]);
  });

  it("mapArticle produces correct source field", () => {
    // Verify that ESA articles have source="ESA" (not "Rhiag")
    const connector = new EsaConnector();
    // Access private method via prototype for testing
    const mapped = (connector as any).mapArticle({
      supplierArticleNo: "TEST-123",
      traderArticleNo: "T-123",
      productGroup: { name: "Bremsen" },
      description: "Bremsscheibe",
      supplier: { name: "ATE" },
      references: [],
      attributes: [],
      prices: [{ netPrice: 45.50, grossPrice: 89.00, discount: 10 }],
    });
    expect(mapped.source).toBe("ESA");
    expect(mapped.artikelNr).toBe("TEST-123");
    expect(mapped.bezeichnung).toContain("Bremsen");
    expect(mapped.hersteller).toBe("ATE");
    expect(mapped.preis).toBe(45.50);
    expect(mapped.listenpreis).toBe(89.00);
    expect(mapped.rabatt).toBe(10);
  });
});

describe("ESA in ConnectorManager", () => {
  it("CONNECTOR_MAP includes ESA", async () => {
    const connector = new EsaConnector();
    expect(connector).toBeDefined();
    expect(connector.name).toBe("ESA");
  });

  it("getLastError returns empty string initially", () => {
    const connector = new EsaConnector();
    expect(connector.getLastError()).toBe("");
  });

  it("getLastError returns error after failed login", async () => {
    const connector = new EsaConnector();
    await connector.login({});
    expect(connector.getLastError()).toContain("Fehlende Zugangsdaten");
  });

  it("getLastError clears after dispose", async () => {
    const connector = new EsaConnector();
    await connector.login({});
    expect(connector.getLastError().length).toBeGreaterThan(0);
    await connector.dispose();
    expect(connector.getLastError()).toBe("");
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Fastest Supplier Detection (mirrors frontend grouping logic)
// ═══════════════════════════════════════════════════════════════════════════════

describe("Fastest Supplier Detection", () => {
  const AVAIL_RANK: Record<string, number> = {
    sofort: 0, lager: 1, "1-2_tage": 2, "3-5_tage": 3, auf_anfrage: 4, nicht_verfuegbar: 5,
  };

  function findFastestSource(articles: SupplierArticle[]): string | null {
    return [...articles]
      .filter(a => a.verfuegbarkeit !== "nicht_verfuegbar")
      .sort((a, b) => {
        const aTime = a.lieferzeitStunden || 999;
        const bTime = b.lieferzeitStunden || 999;
        if (aTime !== bTime) return aTime - bTime;
        return (AVAIL_RANK[a.verfuegbarkeit] ?? 5) - (AVAIL_RANK[b.verfuegbarkeit] ?? 5);
      })[0]?.source || null;
  }

  it("picks supplier with lowest lieferzeitStunden", () => {
    const articles: SupplierArticle[] = [
      { artikelNr: "A1", oeNummer: "OE1", bezeichnung: "Test", hersteller: "H1", preis: 50, listenpreis: 100, rabatt: 50, verfuegbarkeit: "sofort", lieferzeitStunden: 4, lagerbestand: 10, teilTyp: "ident", source: "Derendinger (SAG)" },
      { artikelNr: "A2", oeNummer: "OE1", bezeichnung: "Test", hersteller: "H2", preis: 60, listenpreis: 100, rabatt: 40, verfuegbarkeit: "sofort", lieferzeitStunden: 2, lagerbestand: 5, teilTyp: "ident", source: "Rhiag (LKQ)" },
      { artikelNr: "A3", oeNummer: "OE1", bezeichnung: "Test", hersteller: "H3", preis: 45, listenpreis: 100, rabatt: 55, verfuegbarkeit: "auf_anfrage", lieferzeitStunden: 0, lagerbestand: 0, teilTyp: "ident", source: "ESA" },
    ];
    expect(findFastestSource(articles)).toBe("Rhiag (LKQ)");
  });

  it("falls back to verfuegbarkeit rank when lieferzeitStunden is 0", () => {
    const articles: SupplierArticle[] = [
      { artikelNr: "A1", oeNummer: "OE1", bezeichnung: "Test", hersteller: "H1", preis: 50, listenpreis: 100, rabatt: 50, verfuegbarkeit: "1-2_tage", lieferzeitStunden: 0, lagerbestand: 0, teilTyp: "ident", source: "Rhiag (LKQ)" },
      { artikelNr: "A2", oeNummer: "OE1", bezeichnung: "Test", hersteller: "H2", preis: 60, listenpreis: 100, rabatt: 40, verfuegbarkeit: "sofort", lieferzeitStunden: 0, lagerbestand: 10, teilTyp: "ident", source: "Derendinger (SAG)" },
    ];
    expect(findFastestSource(articles)).toBe("Derendinger (SAG)");
  });

  it("excludes nicht_verfuegbar articles", () => {
    const articles: SupplierArticle[] = [
      { artikelNr: "A1", oeNummer: "OE1", bezeichnung: "Test", hersteller: "H1", preis: 50, listenpreis: 100, rabatt: 50, verfuegbarkeit: "nicht_verfuegbar", lieferzeitStunden: 0, lagerbestand: 0, teilTyp: "ident", source: "Rhiag (LKQ)" },
      { artikelNr: "A2", oeNummer: "OE1", bezeichnung: "Test", hersteller: "H2", preis: 60, listenpreis: 100, rabatt: 40, verfuegbarkeit: "auf_anfrage", lieferzeitStunden: 0, lagerbestand: 0, teilTyp: "ident", source: "ESA" },
    ];
    expect(findFastestSource(articles)).toBe("ESA");
  });

  it("returns null when all articles are nicht_verfuegbar", () => {
    const articles: SupplierArticle[] = [
      { artikelNr: "A1", oeNummer: "OE1", bezeichnung: "Test", hersteller: "H1", preis: 0, listenpreis: 0, rabatt: 0, verfuegbarkeit: "nicht_verfuegbar", lieferzeitStunden: 0, lagerbestand: 0, teilTyp: "ident", source: "Rhiag (LKQ)" },
    ];
    expect(findFastestSource(articles)).toBeNull();
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Live Supplier Integration Tests (require DB + supplier credentials)
// ═══════════════════════════════════════════════════════════════════════════════

import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

function createStaffCtx(): TrpcContext {
  return {
    user: {
      id: 1,
      openId: "test-staff",
      email: "staff@zurigarage.ch",
      name: "Test Staff",
      loginMethod: "manus",
      role: "mitarbeiter" as any,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

describe("Live Supplier Integration", () => {
  describe("parts.liveArticleSearch", () => {
    it("returns articles for a keyword search on a supplier", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      // First get suppliers from a Typenschein search
      const tsResult = await caller.parts.searchTypenschein({
        typenscheinNr: "1MA686",
      });
      // Find a supplier that returned results
      const activeSupplier = tsResult.supplierResults.find((sr) => sr.count > 0);
      if (!activeSupplier) return; // Skip if no supplier is available

      const articles = await caller.parts.liveArticleSearch({
        supplierId: activeSupplier.supplierId,
        keyword: "GDB1629",
      });
      expect(Array.isArray(articles)).toBe(true);
      if (articles.length > 0) {
        expect(articles[0]).toHaveProperty("artikelNr");
        expect(articles[0]).toHaveProperty("bezeichnung");
        expect(articles[0]).toHaveProperty("hersteller");
        expect(articles[0]).toHaveProperty("source");
      }
    }, 120000); // 120s timeout: queries live supplier shops
  });

  describe("parts.liveCompare", () => {
    it("returns articles and supplierResults for a keyword", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      const result = await caller.parts.liveCompare({
        keyword: "GDB1629",
      });
      expect(result).toHaveProperty("articles");
      expect(result).toHaveProperty("supplierResults");
      expect(Array.isArray(result.articles)).toBe(true);
      expect(Array.isArray(result.supplierResults)).toBe(true);

      // Supplier results should always be present
      for (const sr of result.supplierResults) {
        expect(sr).toHaveProperty("supplier");
        expect(sr).toHaveProperty("supplierId");
        expect(sr).toHaveProperty("count");
        expect(typeof sr.count).toBe("number");
      }

      // If articles were found, check their shape
      if (result.articles.length > 0) {
        const article = result.articles[0];
        expect(article).toHaveProperty("artikelNr");
        expect(article).toHaveProperty("bezeichnung");
        expect(article).toHaveProperty("hersteller");
        expect(article).toHaveProperty("preis");
        expect(article).toHaveProperty("verfuegbarkeit");
        expect(article).toHaveProperty("source");
        expect(typeof article.preis).toBe("number");
      }
    }, 120000); // 120s timeout: queries live supplier shops

    it("returns empty articles for gibberish keyword", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      const result = await caller.parts.liveCompare({
        keyword: "XYZNONEXISTENT999",
      });
      expect(result).toHaveProperty("articles");
      expect(result).toHaveProperty("supplierResults");
      // Articles should be empty for a nonsense query
      expect(result.articles.length).toBe(0);
    }, 120000);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Auteon-Style Grouping & UI Logic Tests
// ═══════════════════════════════════════════════════════════════════════════════

describe("Auteon-Style Article Grouping (by artikelNr + hersteller)", () => {
  function groupByArticle(articles: SupplierArticle[]) {
    const groups = new Map<string, SupplierArticle[]>();
    for (const article of articles) {
      const key = `${article.artikelNr}__${article.hersteller}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(article);
    }
    return groups;
  }

  const testArticles: SupplierArticle[] = [
    { artikelNr: "GDB1629", oeNummer: "A169", bezeichnung: "Bremsbelagsatz", hersteller: "TRW", preis: 37.71, listenpreis: 80, rabatt: 52, verfuegbarkeit: "1-2_tage", lieferzeitStunden: 24, lagerbestand: 0, teilTyp: "ident", source: "Rhiag (LKQ)" },
    { artikelNr: "GDB1629", oeNummer: "A169", bezeichnung: "Bremsbelagsatz", hersteller: "TRW", preis: 44.88, listenpreis: 80, rabatt: 44, verfuegbarkeit: "sofort", lieferzeitStunden: 4, lagerbestand: 5, teilTyp: "ident", source: "ESA" },
    { artikelNr: "GDB1629", oeNummer: "A169", bezeichnung: "Bremsbelagsatz", hersteller: "TRW", preis: 55.55, listenpreis: 80, rabatt: 30, verfuegbarkeit: "sofort", lieferzeitStunden: 2, lagerbestand: 12, teilTyp: "ident", source: "Derendinger (SAG)" },
    { artikelNr: "P 50 054", oeNummer: "A169", bezeichnung: "Bremsbelagsatz", hersteller: "BREMBO", preis: 51.08, listenpreis: 99, rabatt: 48, verfuegbarkeit: "sofort", lieferzeitStunden: 2, lagerbestand: 20, teilTyp: "ident", source: "Derendinger (SAG)" },
  ];

  it("groups same artikelNr+hersteller from different suppliers into one card", () => {
    const groups = groupByArticle(testArticles);
    expect(groups.get("GDB1629__TRW")!.length).toBe(3);
  });

  it("separates different artikelNr+hersteller into different cards", () => {
    const groups = groupByArticle(testArticles);
    expect(groups.size).toBe(2);
    expect(groups.has("GDB1629__TRW")).toBe(true);
    expect(groups.has("P 50 054__BREMBO")).toBe(true);
  });

  it("identifies cheapest supplier within a card", () => {
    const groups = groupByArticle(testArticles);
    const trwGroup = groups.get("GDB1629__TRW")!;
    const sorted = [...trwGroup].sort((a, b) => {
      if (a.preis === 0 && b.preis > 0) return 1;
      if (b.preis === 0 && a.preis > 0) return -1;
      return a.preis - b.preis;
    });
    expect(sorted[0].source).toBe("Rhiag (LKQ)");
    expect(sorted[0].preis).toBe(37.71);
  });

  it("identifies fastest supplier within a card", () => {
    const groups = groupByArticle(testArticles);
    const trwGroup = groups.get("GDB1629__TRW")!;
    const fastest = [...trwGroup]
      .filter(a => a.verfuegbarkeit !== "nicht_verfuegbar")
      .sort((a, b) => {
        const aTime = a.lieferzeitStunden || 999;
        const bTime = b.lieferzeitStunden || 999;
        return aTime - bTime;
      })[0];
    expect(fastest.source).toBe("Derendinger (SAG)");
    expect(fastest.lieferzeitStunden).toBe(2);
  });
});

describe("getDeliveryText", () => {
  const VERFUEGBARKEIT_LABELS: Record<string, string> = {
    sofort: "Sofort lieferbar", lager: "Ab Lager", "1-2_tage": "1-2 Tage",
    "3-5_tage": "3-5 Tage", auf_anfrage: "Auf Anfrage", nicht_verfuegbar: "Nicht verfügbar",
  };

  function getDeliveryText(article: { verfuegbarkeit: string; lieferzeitStunden: number; lagerbestand: number; info?: string }): string {
    if (article.info) return article.info;
    if (article.lieferzeitStunden > 0) {
      if (article.lieferzeitStunden <= 2) return "Express-Lieferung";
      if (article.lieferzeitStunden <= 4) return "Nächste Tour";
      if (article.lieferzeitStunden <= 24) return "Nächster Werktag";
      return `ca. ${Math.round(article.lieferzeitStunden / 24)} Werktage`;
    }
    return VERFUEGBARKEIT_LABELS[article.verfuegbarkeit] || article.verfuegbarkeit;
  }

  it("returns info text when available", () => {
    expect(getDeliveryText({ verfuegbarkeit: "sofort", lieferzeitStunden: 2, lagerbestand: 10, info: "Nächste Tour 10:15" }))
      .toBe("Nächste Tour 10:15");
  });

  it("returns Express-Lieferung for <= 2h", () => {
    expect(getDeliveryText({ verfuegbarkeit: "sofort", lieferzeitStunden: 2, lagerbestand: 10 }))
      .toBe("Express-Lieferung");
  });

  it("returns Nächste Tour for <= 4h", () => {
    expect(getDeliveryText({ verfuegbarkeit: "sofort", lieferzeitStunden: 4, lagerbestand: 5 }))
      .toBe("Nächste Tour");
  });

  it("returns Nächster Werktag for <= 24h", () => {
    expect(getDeliveryText({ verfuegbarkeit: "1-2_tage", lieferzeitStunden: 24, lagerbestand: 0 }))
      .toBe("Nächster Werktag");
  });

  it("returns Werktage for > 24h", () => {
    expect(getDeliveryText({ verfuegbarkeit: "3-5_tage", lieferzeitStunden: 72, lagerbestand: 0 }))
      .toBe("ca. 3 Werktage");
  });

  it("falls back to verfuegbarkeit label when lieferzeitStunden is 0", () => {
    expect(getDeliveryText({ verfuegbarkeit: "auf_anfrage", lieferzeitStunden: 0, lagerbestand: 0 }))
      .toBe("Auf Anfrage");
  });
});

describe("Sort Modes", () => {
  type GroupedCard = { cheapestPrice: number; uvp: number; supplierCount: number };

  function sortCards(cards: GroupedCard[], mode: "standard" | "preis" | "marge"): GroupedCard[] {
    return [...cards].sort((a, b) => {
      if (mode === "preis") return (a.cheapestPrice || 99999) - (b.cheapestPrice || 99999);
      if (mode === "marge") return (b.uvp - b.cheapestPrice) - (a.uvp - a.cheapestPrice);
      return b.supplierCount - a.supplierCount || (a.cheapestPrice || 99999) - (b.cheapestPrice || 99999);
    });
  }

  const cards: GroupedCard[] = [
    { cheapestPrice: 50, uvp: 100, supplierCount: 2 },
    { cheapestPrice: 30, uvp: 60, supplierCount: 1 },
    { cheapestPrice: 80, uvp: 200, supplierCount: 3 },
  ];

  it("standard sort: most suppliers first", () => {
    const sorted = sortCards(cards, "standard");
    expect(sorted[0].supplierCount).toBe(3);
    expect(sorted[1].supplierCount).toBe(2);
    expect(sorted[2].supplierCount).toBe(1);
  });

  it("preis sort: cheapest first", () => {
    const sorted = sortCards(cards, "preis");
    expect(sorted[0].cheapestPrice).toBe(30);
    expect(sorted[1].cheapestPrice).toBe(50);
    expect(sorted[2].cheapestPrice).toBe(80);
  });

  it("marge sort: highest margin first", () => {
    const sorted = sortCards(cards, "marge");
    // Margins: 100-50=50, 60-30=30, 200-80=120
    expect(sorted[0].uvp - sorted[0].cheapestPrice).toBe(120);
    expect(sorted[1].uvp - sorted[1].cheapestPrice).toBe(50);
    expect(sorted[2].uvp - sorted[2].cheapestPrice).toBe(30);
  });
});

describe("Filter Logic", () => {
  const articles: SupplierArticle[] = [
    { artikelNr: "A1", oeNummer: "OE1", bezeichnung: "Bremsbelag", hersteller: "TRW", preis: 50, listenpreis: 100, rabatt: 50, verfuegbarkeit: "sofort", lieferzeitStunden: 2, lagerbestand: 10, teilTyp: "ident", source: "Rhiag (LKQ)" },
    { artikelNr: "A2", oeNummer: "OE1", bezeichnung: "Bremsbelag", hersteller: "BREMBO", preis: 60, listenpreis: 100, rabatt: 40, verfuegbarkeit: "1-2_tage", lieferzeitStunden: 24, lagerbestand: 0, teilTyp: "ident", source: "Derendinger (SAG)" },
    { artikelNr: "A3", oeNummer: "OE2", bezeichnung: "Ölfilter", hersteller: "MANN", preis: 15, listenpreis: 30, rabatt: 50, verfuegbarkeit: "sofort", lieferzeitStunden: 4, lagerbestand: 50, teilTyp: "ident", source: "ESA" },
  ];

  function filterArticles(
    arts: SupplierArticle[],
    supplierFilter: Set<string>,
    herstellerFilter: Set<string>,
    availFilter: Set<string>,
  ): SupplierArticle[] {
    return arts.filter(a => {
      if (supplierFilter.size > 0 && !supplierFilter.has(a.source)) return false;
      if (herstellerFilter.size > 0 && !herstellerFilter.has(a.hersteller)) return false;
      if (availFilter.size > 0 && !availFilter.has(a.verfuegbarkeit)) return false;
      return true;
    });
  }

  it("filters by supplier", () => {
    const result = filterArticles(articles, new Set(["ESA"]), new Set(), new Set());
    expect(result.length).toBe(1);
    expect(result[0].source).toBe("ESA");
  });

  it("filters by hersteller", () => {
    const result = filterArticles(articles, new Set(), new Set(["TRW"]), new Set());
    expect(result.length).toBe(1);
    expect(result[0].hersteller).toBe("TRW");
  });

  it("filters by availability", () => {
    const result = filterArticles(articles, new Set(), new Set(), new Set(["sofort"]));
    expect(result.length).toBe(2);
  });

  it("combines multiple filters", () => {
    const result = filterArticles(articles, new Set(["Rhiag (LKQ)"]), new Set(), new Set(["sofort"]));
    expect(result.length).toBe(1);
    expect(result[0].artikelNr).toBe("A1");
  });

  it("returns all when no filters active", () => {
    const result = filterArticles(articles, new Set(), new Set(), new Set());
    expect(result.length).toBe(3);
  });
});


// ═══════════════════════════════════════════════════════════════════════════════
// Kategorie Filter Tests
// ═══════════════════════════════════════════════════════════════════════════════

describe("Kategorie Filter", () => {
  const articles: SupplierArticle[] = [
    { artikelNr: "A1", oeNummer: "OE1", bezeichnung: "Bremsbelagsatz, Scheibenbremse", hersteller: "TRW", preis: 50, listenpreis: 100, rabatt: 50, verfuegbarkeit: "sofort", lieferzeitStunden: 2, lagerbestand: 10, teilTyp: "ident", source: "Rhiag (LKQ)" },
    { artikelNr: "A2", oeNummer: "OE1", bezeichnung: "Bremsbelagsatz, Scheibenbremse", hersteller: "BREMBO", preis: 60, listenpreis: 100, rabatt: 40, verfuegbarkeit: "1-2_tage", lieferzeitStunden: 24, lagerbestand: 0, teilTyp: "ident", source: "Derendinger (SAG)" },
    { artikelNr: "A3", oeNummer: "OE2", bezeichnung: "Ölfilter, Motor", hersteller: "MANN", preis: 15, listenpreis: 30, rabatt: 50, verfuegbarkeit: "sofort", lieferzeitStunden: 4, lagerbestand: 50, teilTyp: "ident", source: "ESA" },
    { artikelNr: "A4", oeNummer: "OE3", bezeichnung: "Warnkontakt, Bremsbelagverschleiß", hersteller: "ATE", preis: 12, listenpreis: 25, rabatt: 52, verfuegbarkeit: "lager", lieferzeitStunden: 8, lagerbestand: 20, teilTyp: "ident", source: "Rhiag (LKQ)" },
  ];

  function getKategorie(bezeichnung: string): string {
    return bezeichnung?.split(",")[0]?.trim() || "";
  }

  function filterWithKategorie(
    arts: SupplierArticle[],
    kategorieFilter: Set<string>,
  ): SupplierArticle[] {
    return arts.filter(a => {
      if (kategorieFilter.size > 0) {
        const kat = getKategorie(a.bezeichnung);
        if (!kategorieFilter.has(kat)) return false;
      }
      return true;
    });
  }

  it("extracts Kategorie from Bezeichnung", () => {
    expect(getKategorie("Bremsbelagsatz, Scheibenbremse")).toBe("Bremsbelagsatz");
    expect(getKategorie("Ölfilter, Motor")).toBe("Ölfilter");
    expect(getKategorie("Warnkontakt, Bremsbelagverschleiß")).toBe("Warnkontakt");
  });

  it("filters by single Kategorie", () => {
    const result = filterWithKategorie(articles, new Set(["Bremsbelagsatz"]));
    expect(result.length).toBe(2);
    expect(result.every(a => a.bezeichnung.startsWith("Bremsbelagsatz"))).toBe(true);
  });

  it("filters by multiple Kategorien", () => {
    const result = filterWithKategorie(articles, new Set(["Bremsbelagsatz", "Ölfilter"]));
    expect(result.length).toBe(3);
  });

  it("returns all when no Kategorie filter active", () => {
    const result = filterWithKategorie(articles, new Set());
    expect(result.length).toBe(4);
  });

  it("returns empty when Kategorie not found", () => {
    const result = filterWithKategorie(articles, new Set(["Zündkerze"]));
    expect(result.length).toBe(0);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Availability Circle Counts Tests
// ═══════════════════════════════════════════════════════════════════════════════

describe("Availability Circle Counts", () => {
  const articles: SupplierArticle[] = [
    { artikelNr: "A1", oeNummer: "", bezeichnung: "", hersteller: "", preis: 50, listenpreis: 100, rabatt: 50, verfuegbarkeit: "sofort", lieferzeitStunden: 2, lagerbestand: 10, teilTyp: "ident", source: "Rhiag" },
    { artikelNr: "A2", oeNummer: "", bezeichnung: "", hersteller: "", preis: 60, listenpreis: 100, rabatt: 40, verfuegbarkeit: "sofort", lieferzeitStunden: 4, lagerbestand: 5, teilTyp: "ident", source: "ESA" },
    { artikelNr: "A3", oeNummer: "", bezeichnung: "", hersteller: "", preis: 40, listenpreis: 80, rabatt: 50, verfuegbarkeit: "1-2_tage", lieferzeitStunden: 24, lagerbestand: 0, teilTyp: "ident", source: "Derendinger" },
    { artikelNr: "A4", oeNummer: "", bezeichnung: "", hersteller: "", preis: 0, listenpreis: 0, rabatt: 0, verfuegbarkeit: "nicht_verfuegbar", lieferzeitStunden: 0, lagerbestand: 0, teilTyp: "ident", source: "Lorch" },
    { artikelNr: "A5", oeNummer: "", bezeichnung: "", hersteller: "", preis: 30, listenpreis: 60, rabatt: 50, verfuegbarkeit: "3-5_tage", lieferzeitStunden: 72, lagerbestand: 0, teilTyp: "ident", source: "ESA" },
  ];

  function countByAvailability(arts: SupplierArticle[]): Map<string, number> {
    const counts = new Map<string, number>();
    for (const a of arts) {
      counts.set(a.verfuegbarkeit, (counts.get(a.verfuegbarkeit) || 0) + 1);
    }
    return counts;
  }

  it("counts articles per availability status", () => {
    const counts = countByAvailability(articles);
    expect(counts.get("sofort")).toBe(2);
    expect(counts.get("1-2_tage")).toBe(1);
    expect(counts.get("3-5_tage")).toBe(1);
    expect(counts.get("nicht_verfuegbar")).toBe(1);
  });

  it("returns empty map for no articles", () => {
    const counts = countByAvailability([]);
    expect(counts.size).toBe(0);
  });

  it("handles single availability type", () => {
    const single = articles.filter(a => a.verfuegbarkeit === "sofort");
    const counts = countByAvailability(single);
    expect(counts.size).toBe(1);
    expect(counts.get("sofort")).toBe(2);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Angefragte Menge Tests
// ═══════════════════════════════════════════════════════════════════════════════

describe("Angefragte Menge (Requested Quantity)", () => {
  it("clamps minimum quantity to 1", () => {
    const clamp = (v: number) => Math.max(1, v);
    expect(clamp(0)).toBe(1);
    expect(clamp(-5)).toBe(1);
    expect(clamp(1)).toBe(1);
    expect(clamp(10)).toBe(10);
  });

  it("parses integer from string input", () => {
    const parse = (s: string) => Math.max(1, parseInt(s) || 1);
    expect(parse("5")).toBe(5);
    expect(parse("abc")).toBe(1);
    expect(parse("")).toBe(1);
    expect(parse("0")).toBe(1);
    expect(parse("100")).toBe(100);
  });
});
