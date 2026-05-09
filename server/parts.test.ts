import { describe, it, expect, vi } from "vitest";

// ═══════════════════════════════════════════════════════════════════════════════
// Parts Comparison Platform Tests
// ═══════════════════════════════════════════════════════════════════════════════

describe("Parts Comparison Platform", () => {
  // ─── Price Formatting ─────────────────────────────────────────────────────
  describe("Price formatting (Rappen → CHF)", () => {
    function formatCHF(rappen: number) {
      return `CHF ${(rappen / 100).toFixed(2)}`;
    }

    it("formats zero correctly", () => {
      expect(formatCHF(0)).toBe("CHF 0.00");
    });

    it("formats small amounts", () => {
      expect(formatCHF(50)).toBe("CHF 0.50");
      expect(formatCHF(99)).toBe("CHF 0.99");
    });

    it("formats typical part prices", () => {
      expect(formatCHF(2500)).toBe("CHF 25.00");
      expect(formatCHF(15990)).toBe("CHF 159.90");
      expect(formatCHF(125050)).toBe("CHF 1250.50");
    });

    it("formats large amounts", () => {
      expect(formatCHF(999999)).toBe("CHF 9999.99");
    });
  });

  // ─── Search Type Validation ───────────────────────────────────────────────
  describe("Search type validation", () => {
    const validTypes = ["artikelnr", "oe_nummer", "bezeichnung"];

    it("accepts valid search types", () => {
      validTypes.forEach((type) => {
        expect(validTypes.includes(type)).toBe(true);
      });
    });

    it("rejects invalid search types", () => {
      expect(validTypes.includes("invalid")).toBe(false);
      expect(validTypes.includes("")).toBe(false);
    });
  });

  // ─── Availability Status ──────────────────────────────────────────────────
  describe("Availability status mapping", () => {
    const VERFUEGBARKEIT_LABELS: Record<string, string> = {
      sofort: "Sofort",
      lager: "Ab Lager",
      "1-2_tage": "1-2 Tage",
      "3-5_tage": "3-5 Tage",
      auf_anfrage: "Auf Anfrage",
      nicht_verfuegbar: "Nicht verfügbar",
    };

    it("maps all availability statuses", () => {
      expect(Object.keys(VERFUEGBARKEIT_LABELS)).toHaveLength(6);
    });

    it("returns correct labels", () => {
      expect(VERFUEGBARKEIT_LABELS["sofort"]).toBe("Sofort");
      expect(VERFUEGBARKEIT_LABELS["nicht_verfuegbar"]).toBe("Nicht verfügbar");
    });
  });

  // ─── Part Type Validation ─────────────────────────────────────────────────
  describe("Part type validation", () => {
    const validTypes = ["original", "ident", "universal"];

    it("accepts valid part types", () => {
      validTypes.forEach((type) => {
        expect(validTypes.includes(type)).toBe(true);
      });
    });

    it("maps part types to display labels", () => {
      const labels: Record<string, string> = {
        original: "OE",
        ident: "Ident",
        universal: "Uni",
      };
      expect(labels["original"]).toBe("OE");
      expect(labels["ident"]).toBe("Ident");
      expect(labels["universal"]).toBe("Uni");
    });
  });

  // ─── Cart Logic ───────────────────────────────────────────────────────────
  describe("Cart calculations", () => {
    interface CartItem {
      cartId: number;
      partId: number;
      supplierId: number;
      supplierName: string;
      artikelNr: string;
      bezeichnung: string;
      menge: number;
      preis: number; // in Rappen
      referenzNr: string;
    }

    function groupBySupplier(items: CartItem[]) {
      const groups: Record<number, { supplierId: number; supplierName: string; items: CartItem[]; total: number }> = {};
      for (const item of items) {
        if (!groups[item.supplierId]) {
          groups[item.supplierId] = {
            supplierId: item.supplierId,
            supplierName: item.supplierName,
            items: [],
            total: 0,
          };
        }
        groups[item.supplierId].items.push(item);
        groups[item.supplierId].total += item.preis * item.menge;
      }
      return Object.values(groups);
    }

    function calcTotal(items: CartItem[]) {
      return items.reduce((sum, item) => sum + item.preis * item.menge, 0);
    }

    const sampleCart: CartItem[] = [
      { cartId: 1, partId: 10, supplierId: 1, supplierName: "ESA", artikelNr: "BRK-001", bezeichnung: "Bremsbelag vorne", menge: 2, preis: 4500, referenzNr: "AUF-001" },
      { cartId: 2, partId: 11, supplierId: 1, supplierName: "ESA", artikelNr: "OEL-005", bezeichnung: "Motoröl 5W-30", menge: 4, preis: 1200, referenzNr: "AUF-001" },
      { cartId: 3, partId: 12, supplierId: 2, supplierName: "Derendingen", artikelNr: "FIL-010", bezeichnung: "Ölfilter", menge: 1, preis: 1890, referenzNr: "AUF-002" },
    ];

    it("calculates total correctly", () => {
      // 2*4500 + 4*1200 + 1*1890 = 9000 + 4800 + 1890 = 15690
      expect(calcTotal(sampleCart)).toBe(15690);
    });

    it("groups items by supplier", () => {
      const groups = groupBySupplier(sampleCart);
      expect(groups).toHaveLength(2);

      const esaGroup = groups.find((g) => g.supplierName === "ESA");
      expect(esaGroup).toBeDefined();
      expect(esaGroup!.items).toHaveLength(2);
      expect(esaGroup!.total).toBe(13800); // 9000 + 4800

      const derGroup = groups.find((g) => g.supplierName === "Derendingen");
      expect(derGroup).toBeDefined();
      expect(derGroup!.items).toHaveLength(1);
      expect(derGroup!.total).toBe(1890);
    });

    it("handles empty cart", () => {
      expect(calcTotal([])).toBe(0);
      expect(groupBySupplier([])).toHaveLength(0);
    });

    it("handles single item", () => {
      const single = [sampleCart[0]];
      expect(calcTotal(single)).toBe(9000);
      expect(groupBySupplier(single)).toHaveLength(1);
    });
  });

  // ─── Price Comparison Sorting ─────────────────────────────────────────────
  describe("Price comparison sorting", () => {
    interface SupplierPrice {
      supplierId: number;
      supplierName: string;
      preis: number;
      lieferzeitStunden: number;
      verfuegbarkeit: string;
    }

    const prices: SupplierPrice[] = [
      { supplierId: 1, supplierName: "ESA", preis: 4500, lieferzeitStunden: 24, verfuegbarkeit: "1-2_tage" },
      { supplierId: 2, supplierName: "Derendingen", preis: 3900, lieferzeitStunden: 4, verfuegbarkeit: "sofort" },
      { supplierId: 3, supplierName: "Krautli", preis: 4200, lieferzeitStunden: 48, verfuegbarkeit: "3-5_tage" },
    ];

    it("sorts by price ascending", () => {
      const sorted = [...prices].sort((a, b) => a.preis - b.preis);
      expect(sorted[0].supplierName).toBe("Derendingen");
      expect(sorted[1].supplierName).toBe("Krautli");
      expect(sorted[2].supplierName).toBe("ESA");
    });

    it("sorts by delivery time ascending", () => {
      const sorted = [...prices].sort((a, b) => a.lieferzeitStunden - b.lieferzeitStunden);
      expect(sorted[0].supplierName).toBe("Derendingen");
      expect(sorted[1].supplierName).toBe("ESA");
      expect(sorted[2].supplierName).toBe("Krautli");
    });

    it("identifies cheapest supplier", () => {
      const cheapest = prices.reduce((min, p) => p.preis < min.preis ? p : min, prices[0]);
      expect(cheapest.supplierName).toBe("Derendingen");
    });

    it("identifies fastest supplier", () => {
      const fastest = prices.reduce((min, p) => p.lieferzeitStunden < min.lieferzeitStunden ? p : min, prices[0]);
      expect(fastest.supplierName).toBe("Derendingen");
    });

    it("calculates average price", () => {
      const avg = prices.reduce((sum, p) => sum + p.preis, 0) / prices.length;
      expect(avg).toBe(4200);
    });

    it("calculates savings percentage", () => {
      const cheapest = 3900;
      const expensive = 4500;
      const savings = Math.round(((expensive - cheapest) / expensive) * 100);
      expect(savings).toBe(13); // 13% savings
    });
  });

  // ─── Order Number Generation ──────────────────────────────────────────────
  describe("Order number generation", () => {
    function generateOrderNumber(supplierId: number): string {
      const now = new Date();
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, "0");
      const d = String(now.getDate()).padStart(2, "0");
      const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
      return `ORD-${y}${m}${d}-${supplierId}-${rand}`;
    }

    it("generates order number with correct prefix", () => {
      const orderNr = generateOrderNumber(1);
      expect(orderNr).toMatch(/^ORD-\d{8}-1-[A-Z0-9]{4}$/);
    });

    it("generates unique order numbers", () => {
      const orders = new Set<string>();
      for (let i = 0; i < 100; i++) {
        orders.add(generateOrderNumber(1));
      }
      // With 4 alphanumeric chars, collisions are very unlikely
      expect(orders.size).toBeGreaterThan(90);
    });

    it("includes supplier ID", () => {
      const orderNr = generateOrderNumber(42);
      expect(orderNr).toContain("-42-");
    });
  });

  // ─── Discount Calculation ─────────────────────────────────────────────────
  describe("Discount calculation", () => {
    function calcDiscount(listenpreis: number, preis: number): number {
      if (listenpreis <= 0) return 0;
      return Math.round(((listenpreis - preis) / listenpreis) * 100);
    }

    it("calculates correct discount percentage", () => {
      expect(calcDiscount(10000, 8000)).toBe(20);
      expect(calcDiscount(5000, 4500)).toBe(10);
      expect(calcDiscount(10000, 10000)).toBe(0);
    });

    it("handles zero list price", () => {
      expect(calcDiscount(0, 5000)).toBe(0);
    });

    it("handles higher price than list price", () => {
      expect(calcDiscount(5000, 6000)).toBe(-20);
    });
  });

  // ─── Search Query Normalization ───────────────────────────────────────────
  describe("Search query normalization", () => {
    function normalizeQuery(q: string): string {
      return q.trim().replace(/\s+/g, " ").toUpperCase();
    }

    it("trims whitespace", () => {
      expect(normalizeQuery("  BRK-001  ")).toBe("BRK-001");
    });

    it("normalizes multiple spaces", () => {
      expect(normalizeQuery("Brems  belag   vorne")).toBe("BREMS BELAG VORNE");
    });

    it("uppercases for consistent matching", () => {
      expect(normalizeQuery("brk-001")).toBe("BRK-001");
    });
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// Integration Tests (tRPC caller)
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

function createManagerCtx(): TrpcContext {
  return {
    user: {
      id: 2,
      openId: "test-manager",
      email: "manager@zurigarage.ch",
      name: "Test Manager",
      loginMethod: "manus",
      role: "manager" as any,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    },
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

describe("Parts Router Integration", () => {
  describe("parts.categories", () => {
    it("returns a list of categories", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      const categories = await caller.parts.categories();
      expect(Array.isArray(categories)).toBe(true);
      if (categories.length > 0) {
        expect(categories[0]).toHaveProperty("kategorie");
        expect(categories[0]).toHaveProperty("count");
      }
    });
  });

  describe("parts.listParts", () => {
    it("returns paginated parts list", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      const result = await caller.parts.listParts({ limit: 10 });
      expect(result).toHaveProperty("parts");
      expect(result).toHaveProperty("total");
      expect(Array.isArray(result.parts)).toBe(true);
      expect(result.parts.length).toBeLessThanOrEqual(10);
    });
  });

  describe("parts.search", () => {
    it("searches by article number", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      const results = await caller.parts.search({
        query: "BOS",
        searchType: "artikelnr",
      });
      expect(Array.isArray(results)).toBe(true);
    });

    it("searches by OE number", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      const results = await caller.parts.search({
        query: "34116",
        searchType: "oe_nummer",
      });
      expect(Array.isArray(results)).toBe(true);
    });
  });

  describe("parts.searchTypenschein", () => {
    it("returns vehicles and supplierResults for a valid Typenschein number", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      const results = await caller.parts.searchTypenschein({
        typenscheinNr: "1VD",
      });
      expect(results).toHaveProperty("vehicles");
      expect(results).toHaveProperty("supplierResults");
      expect(Array.isArray(results.vehicles)).toBe(true);
      expect(Array.isArray(results.supplierResults)).toBe(true);
      // Supplier results should always be present (even if login fails)
      for (const sr of results.supplierResults) {
        expect(sr).toHaveProperty("supplier");
        expect(sr).toHaveProperty("supplierId");
        expect(sr).toHaveProperty("count");
      }
      if (results.vehicles.length > 0) {
        expect(results.vehicles[0]).toHaveProperty("vehicleId");
        expect(results.vehicles[0]).toHaveProperty("marke");
        expect(results.vehicles[0]).toHaveProperty("modell");
        expect(results.vehicles[0]).toHaveProperty("source");
      }
    }, 30000); // 30s timeout: queries live supplier shops

    it("returns empty vehicles for non-existent Typenschein", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      const results = await caller.parts.searchTypenschein({
        typenscheinNr: "ZZZZZZZ",
      });
      expect(results).toHaveProperty("vehicles");
      expect(results).toHaveProperty("supplierResults");
      expect(results.vehicles).toEqual([]);
    }, 30000); // 30s timeout: queries live supplier shops
  });

  describe("parts.getPartsForVehicle", () => {
    it("returns parts matching a vehicle make and model", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      const results = await caller.parts.getPartsForVehicle({
        marke: "BMW",
        modell: "3er",
        limit: 50,
      });
      expect(Array.isArray(results)).toBe(true);
    });
  });

  describe("parts.comparePreise", () => {
    it("returns price comparison for a part", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      const parts = await caller.parts.listParts({ limit: 1 });
      if (parts.parts.length === 0) return;

      const result = await caller.parts.comparePreise({
        partId: parts.parts[0].id,
      });
      expect(result).toHaveProperty("part");
      expect(result).toHaveProperty("prices");
      expect(result).toHaveProperty("summary");
      expect(Array.isArray(result.prices)).toBe(true);
    });

    it("throws for non-existent part", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      await expect(
        caller.parts.comparePreise({ partId: 999999 })
      ).rejects.toThrow();
    });
  });

  describe("parts.cart (Sammelbestellung)", () => {
    it("getCart returns cart structure with bySupplier grouping", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      const cart = await caller.parts.getCart();
      expect(cart).toHaveProperty("items");
      expect(cart).toHaveProperty("totalItems");
      expect(cart).toHaveProperty("totalAmount");
      expect(cart).toHaveProperty("bySupplier");
      expect(Array.isArray(cart.bySupplier)).toBe(true);
    });

    it("addToCart adds article from live comparison", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      // Clear cart first
      await caller.parts.clearCart();
      
      const result = await caller.parts.addToCart({
        artikelNr: "GDB1629",
        bezeichnung: "Bremsbelagsatz vorne",
        hersteller: "TRW",
        source: "rhiag",
        preis: "37.71",
        listenpreis: "55.50",
        rabatt: "32.05",
        menge: 2,
        verfuegbarkeit: "sofort",
        lieferzeitStunden: 4,
        lagerbestand: 10,
        oeNummer: "34116780711",
      });
      expect(result).toHaveProperty("id");
      expect(result.updated).toBe(false);

      // Verify it's in the cart
      const cart = await caller.parts.getCart();
      expect(cart.totalItems).toBeGreaterThanOrEqual(1);
      const rhiagGroup = cart.bySupplier.find(g => g.source === "rhiag");
      expect(rhiagGroup).toBeDefined();
      expect(rhiagGroup!.items.some(i => i.artikelNr === "GDB1629")).toBe(true);
    });

    it("addToCart increments quantity for duplicate article+source", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      await caller.parts.clearCart();
      
      // Add first time
      await caller.parts.addToCart({
        artikelNr: "TEST-DUP",
        bezeichnung: "Test Duplicate",
        hersteller: "TestBrand",
        source: "derendinger",
        preis: "10.00",
        menge: 1,
      });

      // Add same article again
      const result = await caller.parts.addToCart({
        artikelNr: "TEST-DUP",
        bezeichnung: "Test Duplicate",
        hersteller: "TestBrand",
        source: "derendinger",
        preis: "10.00",
        menge: 3,
      });
      expect(result.updated).toBe(true);

      // Verify quantity is 4 (1+3)
      const cart = await caller.parts.getCart();
      const item = cart.items.find(i => i.artikelNr === "TEST-DUP");
      expect(item?.menge).toBe(4);
    });

    it("updateCartItem changes quantity", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      await caller.parts.clearCart();
      
      const { id } = await caller.parts.addToCart({
        artikelNr: "UPD-TEST",
        bezeichnung: "Update Test",
        hersteller: "TestBrand",
        source: "esa",
        preis: "25.00",
        menge: 1,
      });

      await caller.parts.updateCartItem({ cartId: id, menge: 5 });

      const cart = await caller.parts.getCart();
      const item = cart.items.find(i => i.artikelNr === "UPD-TEST");
      expect(item?.menge).toBe(5);
    });

    it("removeFromCart removes a specific item", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      await caller.parts.clearCart();
      
      const { id } = await caller.parts.addToCart({
        artikelNr: "REM-TEST",
        bezeichnung: "Remove Test",
        hersteller: "TestBrand",
        source: "rhiag",
        preis: "15.00",
        menge: 1,
      });

      await caller.parts.removeFromCart({ cartId: id });

      const cart = await caller.parts.getCart();
      expect(cart.items.find(i => i.artikelNr === "REM-TEST")).toBeUndefined();
    });

    it("clearCart empties the entire cart", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      
      // Add some items first
      await caller.parts.addToCart({
        artikelNr: "CLR-1",
        bezeichnung: "Clear Test 1",
        hersteller: "Brand1",
        source: "rhiag",
        preis: "10.00",
        menge: 1,
      });
      await caller.parts.addToCart({
        artikelNr: "CLR-2",
        bezeichnung: "Clear Test 2",
        hersteller: "Brand2",
        source: "derendinger",
        preis: "20.00",
        menge: 1,
      });

      const result = await caller.parts.clearCart();
      expect(result.success).toBe(true);

      const cart = await caller.parts.getCart();
      expect(cart.totalItems).toBe(0);
    });

    it("getCart groups items by supplier source", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      await caller.parts.clearCart();
      
      // Add items from different suppliers
      await caller.parts.addToCart({
        artikelNr: "GRP-R1",
        bezeichnung: "Rhiag Item",
        hersteller: "TRW",
        source: "rhiag",
        preis: "30.00",
        menge: 1,
      });
      await caller.parts.addToCart({
        artikelNr: "GRP-D1",
        bezeichnung: "Derendinger Item",
        hersteller: "Bosch",
        source: "derendinger",
        preis: "40.00",
        menge: 2,
      });

      const cart = await caller.parts.getCart();
      expect(cart.bySupplier.length).toBe(2);
      expect(cart.bySupplier.some(g => g.source === "rhiag")).toBe(true);
      expect(cart.bySupplier.some(g => g.source === "derendinger")).toBe(true);
      expect(cart.totalAmount).toBeCloseTo(30 + 80, 1); // 30 + 40*2
    });

    it("placeOrders creates Sammelbestellungen grouped by supplier", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      await caller.parts.clearCart();
      
      // Add items from 2 suppliers
      await caller.parts.addToCart({
        artikelNr: "ORD-R1",
        bezeichnung: "Order Rhiag",
        hersteller: "TRW",
        source: "rhiag",
        preis: "50.00",
        menge: 1,
      });
      await caller.parts.addToCart({
        artikelNr: "ORD-D1",
        bezeichnung: "Order Derendinger",
        hersteller: "Bosch",
        source: "derendinger",
        preis: "60.00",
        menge: 1,
      });

      const result = await caller.parts.placeOrders({ notizen: "Testbestellung" });
      expect(result.orderCount).toBe(2);
      expect(result.orderIds.length).toBe(2);
      expect(result.message).toContain("2 Sammelbestellung");

      // Cart should be empty after ordering
      const cart = await caller.parts.getCart();
      expect(cart.totalItems).toBe(0);
    });

    it("placeOrders with sources filter only orders selected suppliers", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      await caller.parts.clearCart();
      
      await caller.parts.addToCart({
        artikelNr: "SEL-R1",
        bezeichnung: "Selective Rhiag",
        hersteller: "TRW",
        source: "rhiag",
        preis: "30.00",
        menge: 1,
      });
      await caller.parts.addToCart({
        artikelNr: "SEL-E1",
        bezeichnung: "Selective ESA",
        hersteller: "Bosch",
        source: "esa",
        preis: "40.00",
        menge: 1,
      });

      // Only order from rhiag
      const result = await caller.parts.placeOrders({ sources: ["rhiag"] });
      expect(result.orderCount).toBe(1);

      // ESA item should still be in cart
      const cart = await caller.parts.getCart();
      expect(cart.totalItems).toBe(1);
      expect(cart.items[0].source).toBe("esa");
    });

    it("getCartCount returns correct count", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      await caller.parts.clearCart();
      
      await caller.parts.addToCart({
        artikelNr: "CNT-1",
        bezeichnung: "Count Test",
        hersteller: "Brand",
        source: "rhiag",
        preis: "10.00",
        menge: 1,
      });

      const { count } = await caller.parts.getCartCount();
      expect(count).toBeGreaterThanOrEqual(1);
    });
  });

  describe("parts.recentSearches", () => {
    it("returns recent search history", async () => {
      const caller = appRouter.createCaller(createStaffCtx());
      const results = await caller.parts.recentSearches();
      expect(Array.isArray(results)).toBe(true);
    });
  });
});
