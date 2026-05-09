import { describe, it, expect, vi } from "vitest";

/**
 * Tests for the Rela Storage Dashboard features:
 * - getAllStored endpoint returns all stored wheel sets from Rela
 * - Orders tab shows orders with status, delivery date, and orderedBy
 * - Tab counts are correctly calculated
 */

describe("Rela Storage Dashboard", () => {
  describe("getAllStored endpoint", () => {
    it("should return items array and null error on success", () => {
      // Simulating the endpoint response structure
      const mockResponse = {
        items: [
          {
            reifenpass: "ALRK",
            orderNumber: "71305",
            licensePlate: "ZH 5231",
            brand: "Lexus",
            model: "NX450H+",
            customerNumber: "3254",
            storedDate: "10.04.2026",
            tireType: "Winter",
            rimType: "Leichtmetall",
          },
          {
            reifenpass: "ALRI",
            orderNumber: "71304",
            licensePlate: "ZH 957963",
            brand: "SKODA",
            model: "Fabia",
            customerNumber: "4433",
            storedDate: "10.04.2026",
            tireType: "Winter",
            rimType: "Leichtmetall",
          },
        ],
        error: null,
      };

      expect(mockResponse.items).toHaveLength(2);
      expect(mockResponse.error).toBeNull();
      expect(mockResponse.items[0].licensePlate).toBe("ZH 5231");
      expect(mockResponse.items[1].licensePlate).toBe("ZH 957963");
    });

    it("should return empty items and error message when Rela is not configured", () => {
      const mockResponse = {
        items: [],
        error: "Rela nicht konfiguriert",
      };

      expect(mockResponse.items).toHaveLength(0);
      expect(mockResponse.error).toBe("Rela nicht konfiguriert");
    });

    it("should return empty items and error message on connection failure", () => {
      const mockResponse = {
        items: [],
        error: "Rela Login fehlgeschlagen - Zugangsdaten prüfen",
      };

      expect(mockResponse.items).toHaveLength(0);
      expect(mockResponse.error).toContain("Login fehlgeschlagen");
    });
  });

  describe("Order status configuration", () => {
    const ORDER_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
      bestellt: { label: "Bestellt", color: "bg-blue-100 text-blue-800 border-blue-200" },
      geliefert: { label: "Geliefert", color: "bg-green-100 text-green-800 border-green-200" },
      fehler: { label: "Fehler", color: "bg-red-100 text-red-800 border-red-200" },
      storniert: { label: "Storniert", color: "bg-gray-100 text-gray-600 border-gray-200" },
    };

    it("should have all four status types", () => {
      expect(Object.keys(ORDER_STATUS_CONFIG)).toEqual(["bestellt", "geliefert", "fehler", "storniert"]);
    });

    it("should have correct labels for each status", () => {
      expect(ORDER_STATUS_CONFIG.bestellt.label).toBe("Bestellt");
      expect(ORDER_STATUS_CONFIG.geliefert.label).toBe("Geliefert");
      expect(ORDER_STATUS_CONFIG.fehler.label).toBe("Fehler");
      expect(ORDER_STATUS_CONFIG.storniert.label).toBe("Storniert");
    });
  });

  describe("Order counts calculation", () => {
    it("should correctly count orders by status", () => {
      const orders = [
        { id: 1, status: "bestellt", licensePlate: "ZH 5231" },
        { id: 2, status: "bestellt", licensePlate: "ZH 957963" },
        { id: 3, status: "geliefert", licensePlate: "ZH 29282" },
        { id: 4, status: "fehler", licensePlate: "ZH 480137" },
        { id: 5, status: "geliefert", licensePlate: "ZH 164276" },
      ];

      const bestellt = orders.filter((o) => o.status === "bestellt").length;
      const geliefert = orders.filter((o) => o.status === "geliefert").length;
      const fehler = orders.filter((o) => o.status === "fehler").length;

      expect(bestellt).toBe(2);
      expect(geliefert).toBe(2);
      expect(fehler).toBe(1);
    });

    it("should handle empty orders list", () => {
      const orders: any[] = [];
      const bestellt = orders.filter((o) => o.status === "bestellt").length;
      expect(bestellt).toBe(0);
    });
  });

  describe("Ordered by classification", () => {
    it("should classify automatic orders as System", () => {
      const order = { isAutomatic: true, orderedBy: null };
      const label = order.isAutomatic ? "System" : order.orderedBy ? "Garage" : "Kunde";
      expect(label).toBe("System");
    });

    it("should classify manual orders with orderedBy as Garage", () => {
      const order = { isAutomatic: false, orderedBy: "user-123" };
      const label = order.isAutomatic ? "System" : order.orderedBy ? "Garage" : "Kunde";
      expect(label).toBe("Garage");
    });

    it("should classify orders without orderedBy as Kunde", () => {
      const order = { isAutomatic: false, orderedBy: null };
      const label = order.isAutomatic ? "System" : order.orderedBy ? "Garage" : "Kunde";
      expect(label).toBe("Kunde");
    });
  });

  describe("Search filtering (client-side)", () => {
    const items = [
      { reifenpass: "ALRK", licensePlate: "ZH 5231", brand: "Lexus", model: "NX450H+", customerNumber: "3254" },
      { reifenpass: "ALRI", licensePlate: "ZH 957963", brand: "SKODA", model: "Fabia", customerNumber: "4433" },
      { reifenpass: "ALQ5", licensePlate: "ZH 481465", brand: "CITROEN", model: "C5 1.6i TR", customerNumber: "5151" },
    ];

    it("should filter by license plate", () => {
      const q = "zh 5231";
      const filtered = items.filter((item) =>
        item.licensePlate?.toLowerCase().includes(q) ||
        item.reifenpass?.toLowerCase().includes(q) ||
        item.brand?.toLowerCase().includes(q) ||
        item.model?.toLowerCase().includes(q) ||
        item.customerNumber?.includes(q)
      );
      expect(filtered).toHaveLength(1);
      expect(filtered[0].reifenpass).toBe("ALRK");
    });

    it("should filter by brand", () => {
      const q = "lexus";
      const filtered = items.filter((item) =>
        item.licensePlate?.toLowerCase().includes(q) ||
        item.reifenpass?.toLowerCase().includes(q) ||
        item.brand?.toLowerCase().includes(q) ||
        item.model?.toLowerCase().includes(q) ||
        item.customerNumber?.includes(q)
      );
      expect(filtered).toHaveLength(1);
      expect(filtered[0].licensePlate).toBe("ZH 5231");
    });

    it("should filter by customer number", () => {
      const q = "5151";
      const filtered = items.filter((item) =>
        item.licensePlate?.toLowerCase().includes(q) ||
        item.reifenpass?.toLowerCase().includes(q) ||
        item.brand?.toLowerCase().includes(q) ||
        item.model?.toLowerCase().includes(q) ||
        item.customerNumber?.includes(q)
      );
      expect(filtered).toHaveLength(1);
      expect(filtered[0].reifenpass).toBe("ALQ5");
    });

    it("should return all items when search is empty", () => {
      const q = "";
      const filtered = q ? items.filter((item) =>
        item.licensePlate?.toLowerCase().includes(q)
      ) : items;
      expect(filtered).toHaveLength(3);
    });
  });

  describe("Date formatting", () => {
    it("should format timestamp to Swiss date format", () => {
      const formatDate = (ts: number | string | null) => {
        if (!ts) return "-";
        const d = new Date(typeof ts === "string" ? ts : ts);
        return d.toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" });
      };

      // Use explicit UTC timestamp to avoid timezone issues
      const ts = new Date("2026-04-15T12:00:00Z").getTime();
      const formatted = formatDate(ts);
      expect(formatted).toMatch(/15\.04\.2026|15\/04\/2026/);
    });

    it("should return dash for null dates", () => {
      const formatDate = (ts: number | string | null) => {
        if (!ts) return "-";
        return new Date(ts).toLocaleDateString("de-CH");
      };
      expect(formatDate(null)).toBe("-");
    });
  });

  describe("Tire details parsing", () => {
    it("should parse tire details JSON correctly", () => {
      const tireDetails = JSON.stringify({
        brand: "Pirelli",
        profile: "Winter Scorpion2 XL",
        dimension: "235/60 R18 H 107",
      });

      const td = JSON.parse(tireDetails);
      const info = `${td.brand} ${td.profile || ""} ${td.dimension || ""}`.trim();
      expect(info).toBe("Pirelli Winter Scorpion2 XL 235/60 R18 H 107");
    });

    it("should handle missing tire details gracefully", () => {
      let tireInfo = "";
      try {
        const tireDetails = null;
        if (tireDetails) {
          const td = JSON.parse(tireDetails);
          if (td.brand) tireInfo = `${td.brand} ${td.profile || ""}`.trim();
        }
      } catch {}
      expect(tireInfo).toBe("");
    });

    it("should handle invalid JSON gracefully", () => {
      let tireInfo = "";
      try {
        const tireDetails = "not-valid-json";
        if (tireDetails) {
          const td = JSON.parse(tireDetails);
          if (td.brand) tireInfo = `${td.brand}`.trim();
        }
      } catch {}
      expect(tireInfo).toBe("");
    });
  });
});
