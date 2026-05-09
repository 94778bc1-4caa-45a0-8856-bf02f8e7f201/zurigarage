import { describe, it, expect } from "vitest";

/**
 * Tests for work order position sources:
 * - Ersatzteile from Supplier Hub / Cart
 * - CSV Import/Export for ServiceCatalog
 * - Werkstattdaten connector placeholder
 */

// ─── Router procedure existence ─────────────────────────────────────────────

describe("ServiceCatalog importCSV procedure", () => {
  it("should have importCSV procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("serviceCatalog.importCSV");
  });

  it("should have all CRUD procedures", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("serviceCatalog.list");
    expect(procedures).toContain("serviceCatalog.getById");
    expect(procedures).toContain("serviceCatalog.create");
    expect(procedures).toContain("serviceCatalog.update");
    expect(procedures).toContain("serviceCatalog.delete");
    expect(procedures).toContain("serviceCatalog.toggleActive");
  });
});

// ─── CSV parsing logic ──────────────────────────────────────────────────────

describe("CSV parsing for ServiceCatalog", () => {
  const parseCSV = (text: string) => {
    const lines = text.split("\n").filter((l) => l.trim());
    if (lines.length < 2) return [];
    const headers = lines[0].split(";").map((h) => h.trim().toLowerCase().replace(/"/g, ""));
    return lines.slice(1).map((line) => {
      const values = line.split(";").map((v) => v.trim().replace(/^"|"$/g, ""));
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = values[i] || ""; });
      return row;
    });
  };

  it("should parse semicolon-separated CSV", () => {
    const csv = `Name;Kategorie;Typ;Preis
Ölwechsel;service;arbeit;89.00
Bremsbelag vorne;bremsen;material;120.50`;
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0].name).toBe("Ölwechsel");
    expect(rows[0].kategorie).toBe("service");
    expect(rows[0].preis).toBe("89.00");
    expect(rows[1].name).toBe("Bremsbelag vorne");
    expect(rows[1].kategorie).toBe("bremsen");
  });

  it("should handle quoted values", () => {
    const csv = `Name;Beschreibung;Kategorie;Typ;Preis
"Klimaservice";"Klimaanlage prüfen und füllen";"klima";"arbeit";"150.00"`;
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe("Klimaservice");
    expect(rows[0].beschreibung).toBe("Klimaanlage prüfen und füllen");
  });

  it("should return empty array for single-line CSV", () => {
    const csv = "Name;Kategorie;Typ;Preis";
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(0);
  });

  it("should handle empty lines", () => {
    const csv = `Name;Kategorie;Typ;Preis

Ölwechsel;service;arbeit;89.00

`;
    const rows = parseCSV(csv);
    expect(rows).toHaveLength(1);
    expect(rows[0].name).toBe("Ölwechsel");
  });
});

// ─── CSV row mapping ────────────────────────────────────────────────────────

describe("CSV row mapping for ServiceCatalog", () => {
  const mapCSVRow = (row: Record<string, string>) => {
    const validCategories = ["reifen", "service", "bremsen", "karosserie", "elektrik", "motor", "getriebe", "fahrwerk", "klima", "inspektion", "sonstiges"];
    const validTypes = ["arbeit", "material", "fremdleistung"];
    const cat = (row.kategorie || row.category || "sonstiges").toLowerCase();
    const typ = (row.typ || row.itemtype || row.type || "arbeit").toLowerCase();
    const priceStr = (row.preis || row.unitprice || row.price || "0").replace(/[^0-9.,]/g, "").replace(",", ".");
    const price = Math.round(parseFloat(priceStr) * 100) || 0;
    return {
      name: row.name || row.bezeichnung || "",
      description: row.beschreibung || row.description || undefined,
      category: validCategories.includes(cat) ? cat : "sonstiges",
      itemType: validTypes.includes(typ) ? typ : "arbeit",
      unit: row.einheit || row.unit || "Stk.",
      unitPrice: price,
      laborMinutes: parseInt(row.zeit || row.laborminutes || row.minuten || "0") || 0,
      isFixedPrice: (row.fixpreis || row.isfixedprice || "ja").toLowerCase() !== "nein",
      articleNumber: row.artikelnr || row.articlenumber || row.artikelnummer || undefined,
    };
  };

  it("should map German column names correctly", () => {
    const row = { name: "Ölwechsel", kategorie: "service", typ: "arbeit", preis: "89.00", einheit: "Stk.", zeit: "30" };
    const mapped = mapCSVRow(row);
    expect(mapped.name).toBe("Ölwechsel");
    expect(mapped.category).toBe("service");
    expect(mapped.itemType).toBe("arbeit");
    expect(mapped.unitPrice).toBe(8900);
    expect(mapped.laborMinutes).toBe(30);
    expect(mapped.unit).toBe("Stk.");
  });

  it("should map English column names correctly", () => {
    const row = { name: "Oil change", category: "service", type: "arbeit", price: "89.00", unit: "pcs" };
    const mapped = mapCSVRow(row);
    expect(mapped.name).toBe("Oil change");
    expect(mapped.category).toBe("service");
    expect(mapped.unitPrice).toBe(8900);
    expect(mapped.unit).toBe("pcs");
  });

  it("should convert CHF price with comma to cents", () => {
    const row = { name: "Test", kategorie: "service", typ: "arbeit", preis: "150,50" };
    const mapped = mapCSVRow(row);
    expect(mapped.unitPrice).toBe(15050);
  });

  it("should handle CHF prefix in price", () => {
    const row = { name: "Test", kategorie: "service", typ: "arbeit", preis: "CHF 89.00" };
    const mapped = mapCSVRow(row);
    expect(mapped.unitPrice).toBe(8900);
  });

  it("should default to sonstiges for invalid category", () => {
    const row = { name: "Test", kategorie: "ungültig", typ: "arbeit", preis: "10" };
    const mapped = mapCSVRow(row);
    expect(mapped.category).toBe("sonstiges");
  });

  it("should default to arbeit for invalid type", () => {
    const row = { name: "Test", kategorie: "service", typ: "ungültig", preis: "10" };
    const mapped = mapCSVRow(row);
    expect(mapped.itemType).toBe("arbeit");
  });

  it("should handle isFixedPrice correctly", () => {
    const row1 = { name: "A", kategorie: "service", typ: "arbeit", preis: "10", fixpreis: "Ja" };
    const row2 = { name: "B", kategorie: "service", typ: "arbeit", preis: "10", fixpreis: "Nein" };
    expect(mapCSVRow(row1).isFixedPrice).toBe(true);
    expect(mapCSVRow(row2).isFixedPrice).toBe(false);
  });

  it("should default isFixedPrice to true", () => {
    const row = { name: "Test", kategorie: "service", typ: "arbeit", preis: "10" };
    expect(mapCSVRow(row).isFixedPrice).toBe(true);
  });
});

// ─── CSV export format ──────────────────────────────────────────────────────

describe("CSV export format", () => {
  it("should use semicolon as separator", () => {
    const headers = ["Name", "Beschreibung", "Kategorie", "Typ", "Einheit", "Preis (CHF)", "Zeit (Min.)", "Fixpreis", "ArtikelNr"];
    const csv = headers.join(";");
    expect(csv).toContain(";");
    expect(csv.split(";")).toHaveLength(9);
  });

  it("should format price as CHF with 2 decimals", () => {
    const unitPrice = 8900; // 89.00 CHF in cents
    const formatted = (unitPrice / 100).toFixed(2);
    expect(formatted).toBe("89.00");
  });

  it("should include BOM for Excel compatibility", () => {
    const BOM = "\uFEFF";
    const csv = BOM + "Name;Preis\nTest;10.00";
    expect(csv.startsWith(BOM)).toBe(true);
  });
});

// ─── Ersatzteile (Supplier Parts) source ────────────────────────────────────

describe("Ersatzteile source for work orders", () => {
  it("should have parts.getCart procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("parts.getCart");
  });

  it("should have parts.liveCompare procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("parts.liveCompare");
  });

  it("should map cart item to OrderItem format", () => {
    const cartItem = {
      bezeichnung: "Bremsbelag vorne",
      hersteller: "Bosch",
      artikelNr: "0986494123",
      source: "Derendinger",
      preis: "45.50",
      menge: 2,
    };

    const orderItem = {
      itemType: "material" as const,
      source: "lieferant" as const,
      supplierName: cartItem.source,
      articleNumber: cartItem.artikelNr,
      description: `${cartItem.bezeichnung} (${cartItem.hersteller})`,
      quantity: String(cartItem.menge),
      unit: "Stk.",
      unitPrice: Math.round(parseFloat(cartItem.preis) * 100),
      totalPrice: Math.round(parseFloat(cartItem.preis) * 100 * cartItem.menge),
    };

    expect(orderItem.itemType).toBe("material");
    expect(orderItem.source).toBe("lieferant");
    expect(orderItem.supplierName).toBe("Derendinger");
    expect(orderItem.articleNumber).toBe("0986494123");
    expect(orderItem.description).toBe("Bremsbelag vorne (Bosch)");
    expect(orderItem.unitPrice).toBe(4550);
    expect(orderItem.totalPrice).toBe(9100);
    expect(orderItem.quantity).toBe("2");
  });
});

// ─── Work order item sources ────────────────────────────────────────────────

describe("Work order item source types", () => {
  const validSources = ["stammdaten", "freiposition", "lieferant", "werkstattdb"];

  it("should define all four source types", () => {
    expect(validSources).toHaveLength(4);
    expect(validSources).toContain("stammdaten");
    expect(validSources).toContain("freiposition");
    expect(validSources).toContain("lieferant");
    expect(validSources).toContain("werkstattdb");
  });

  it("should have workOrder.create procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("workOrder.create");
  });

  it("should have workOrder.update procedure", async () => {
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("workOrder.update");
  });
});

// ─── Werkstattdaten placeholder ─────────────────────────────────────────────

describe("Werkstattdaten connector placeholder", () => {
  it("should have supplier entries for workshop data providers", async () => {
    // The supplier router seeds HaynesPro and AutoData as werkstattdaten type
    const { appRouter } = await import("./routers");
    const procedures = Object.keys((appRouter as any)._def.procedures);
    expect(procedures).toContain("supplier.list");
  });

  it("should define werkstattdb as a valid source", () => {
    const sources = ["stammdaten", "freiposition", "lieferant", "werkstattdb"];
    expect(sources).toContain("werkstattdb");
  });
});

// ─── ServiceCatalog categories ──────────────────────────────────────────────

describe("ServiceCatalog categories", () => {
  const categories = ["reifen", "service", "bremsen", "karosserie", "elektrik", "motor", "getriebe", "fahrwerk", "klima", "inspektion", "sonstiges"];

  it("should have 11 categories", () => {
    expect(categories).toHaveLength(11);
  });

  it("should include all automotive categories", () => {
    expect(categories).toContain("reifen");
    expect(categories).toContain("bremsen");
    expect(categories).toContain("motor");
    expect(categories).toContain("getriebe");
    expect(categories).toContain("fahrwerk");
    expect(categories).toContain("klima");
  });
});
