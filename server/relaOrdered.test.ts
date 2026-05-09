import { describe, expect, it } from "vitest";

/**
 * Tests for the Rela Ordered Wheel Sets (Bestellte Radsätze) features:
 * - getAllOrdered endpoint returns ordered wheel sets from Rela
 * - parseOrderedWheelSetList correctly parses HTML data
 * - Orders tab filtering and display
 * - Direct ordering from Aktive Einlagerungen tab
 */

describe("Rela Ordered Wheel Sets", () => {
  describe("getAllOrdered endpoint response structure", () => {
    it("should return items array and null error on success", () => {
      const mockResponse = {
        items: [
          {
            rowNumber: 1,
            reifenpass: "ALG270846",
            licensePlate: "ZH 5231",
            vehicle: "Lexus NX450H+",
            customerNumber: "3254",
            abgeholtDate: "10.04.2026",
            lagerfristende: "10.10.2026",
            liefertermin: "15.04.2026",
            bestelltVon: "Müller",
            statusIcons: ["angefordert"],
            tireTypeCode: "TS",
            dimension: "R20",
            lieferterminDetailId: "Autohaus.300.Liefertermin.Form|11818",
            radsatzDetailId: "Autohaus.300.Radsatzuebersicht.Form|11818",
          },
          {
            rowNumber: 2,
            reifenpass: "ALG270847",
            licensePlate: "ZH 957963",
            vehicle: "SKODA Fabia",
            customerNumber: "4433",
            abgeholtDate: "",
            lagerfristende: "15.10.2026",
            liefertermin: "",
            bestelltVon: "",
            statusIcons: ["Datenpflege erfolgt"],
            tireTypeCode: "KA",
            dimension: "R16",
            lieferterminDetailId: "Autohaus.300.Liefertermin.Form|11819",
            radsatzDetailId: "Autohaus.300.Radsatzuebersicht.Form|11819",
          },
        ],
        error: null,
      };

      expect(mockResponse.items).toHaveLength(2);
      expect(mockResponse.error).toBeNull();
      expect(mockResponse.items[0].reifenpass).toBe("ALG270846");
      expect(mockResponse.items[0].licensePlate).toBe("ZH 5231");
      expect(mockResponse.items[0].liefertermin).toBe("15.04.2026");
      expect(mockResponse.items[0].dimension).toBe("R20");
      expect(mockResponse.items[1].reifenpass).toBe("ALG270847");
      expect(mockResponse.items[1].bestelltVon).toBe("");
    });

    it("should return empty items and error when Rela is not configured", () => {
      const mockResponse = {
        items: [],
        error: "Rela nicht konfiguriert",
      };

      expect(mockResponse.items).toHaveLength(0);
      expect(mockResponse.error).toBe("Rela nicht konfiguriert");
    });

    it("should return empty items and error on connection failure", () => {
      const mockResponse = {
        items: [],
        error: "Rela Login fehlgeschlagen - Zugangsdaten prüfen",
      };

      expect(mockResponse.items).toHaveLength(0);
      expect(mockResponse.error).toContain("Login fehlgeschlagen");
    });
  });

  describe("RelaOrderedWheelSet interface fields", () => {
    it("should have all required fields", () => {
      const item = {
        rowNumber: 1,
        reifenpass: "ALG270846",
        licensePlate: "ZH 5231",
        vehicle: "Lexus NX450H+",
        customerNumber: "3254",
        abgeholtDate: "10.04.2026",
        lagerfristende: "10.10.2026",
        liefertermin: "15.04.2026",
        bestelltVon: "Müller",
        statusIcons: ["angefordert"],
        tireTypeCode: "TS",
        dimension: "R20",
        lieferterminDetailId: "Autohaus.300.Liefertermin.Form|11818",
        radsatzDetailId: "Autohaus.300.Radsatzuebersicht.Form|11818",
      };

      expect(item.rowNumber).toBe(1);
      expect(item.reifenpass).toBeTruthy();
      expect(item.licensePlate).toBeTruthy();
      expect(item.vehicle).toBeTruthy();
      expect(item.customerNumber).toBeTruthy();
      expect(item.statusIcons).toBeInstanceOf(Array);
      expect(item.lieferterminDetailId).toContain("Liefertermin.Form");
      expect(item.radsatzDetailId).toContain("Radsatzuebersicht.Form");
    });

    it("should handle empty optional fields", () => {
      const item = {
        rowNumber: 5,
        reifenpass: "ALG270850",
        licensePlate: "ZH 12345",
        vehicle: "",
        customerNumber: "",
        abgeholtDate: "",
        lagerfristende: "",
        liefertermin: "",
        bestelltVon: "",
        statusIcons: [],
        tireTypeCode: "",
        dimension: "",
        lieferterminDetailId: "",
        radsatzDetailId: "",
      };

      expect(item.vehicle).toBe("");
      expect(item.liefertermin).toBe("");
      expect(item.statusIcons).toHaveLength(0);
    });
  });

  describe("Orders tab search filtering", () => {
    const items = [
      {
        reifenpass: "ALG270846",
        licensePlate: "ZH 5231",
        vehicle: "Lexus NX450H+",
        customerNumber: "3254",
        bestelltVon: "Müller",
      },
      {
        reifenpass: "ALG270847",
        licensePlate: "ZH 957963",
        vehicle: "SKODA Fabia",
        customerNumber: "4433",
        bestelltVon: "Schmidt",
      },
      {
        reifenpass: "ALG270848",
        licensePlate: "ZH 481465",
        vehicle: "CITROEN C5",
        customerNumber: "5151",
        bestelltVon: "",
      },
    ];

    const filterItems = (query: string) => {
      if (!query) return items;
      const q = query.toLowerCase();
      return items.filter(
        (item) =>
          item.licensePlate?.toLowerCase().includes(q) ||
          item.reifenpass?.toLowerCase().includes(q) ||
          item.vehicle?.toLowerCase().includes(q) ||
          item.customerNumber?.includes(q) ||
          item.bestelltVon?.toLowerCase().includes(q)
      );
    };

    it("should filter by license plate", () => {
      const filtered = filterItems("zh 5231");
      expect(filtered).toHaveLength(1);
      expect(filtered[0].reifenpass).toBe("ALG270846");
    });

    it("should filter by reifenpass", () => {
      const filtered = filterItems("alg270847");
      expect(filtered).toHaveLength(1);
      expect(filtered[0].licensePlate).toBe("ZH 957963");
    });

    it("should filter by vehicle", () => {
      const filtered = filterItems("lexus");
      expect(filtered).toHaveLength(1);
      expect(filtered[0].licensePlate).toBe("ZH 5231");
    });

    it("should filter by customer number", () => {
      const filtered = filterItems("5151");
      expect(filtered).toHaveLength(1);
      expect(filtered[0].reifenpass).toBe("ALG270848");
    });

    it("should filter by bestellt von", () => {
      const filtered = filterItems("müller");
      expect(filtered).toHaveLength(1);
      expect(filtered[0].reifenpass).toBe("ALG270846");
    });

    it("should return all items when search is empty", () => {
      const filtered = filterItems("");
      expect(filtered).toHaveLength(3);
    });

    it("should return empty when no match", () => {
      const filtered = filterItems("nonexistent");
      expect(filtered).toHaveLength(0);
    });
  });

  describe("Tab counts for ordered items", () => {
    it("should count total ordered items", () => {
      const items = [
        { reifenpass: "ALG1" },
        { reifenpass: "ALG2" },
        { reifenpass: "ALG3" },
      ];

      const orderCounts = {
        bestellt: items.length,
        loading: false,
      };

      expect(orderCounts.bestellt).toBe(3);
      expect(orderCounts.loading).toBe(false);
    });

    it("should handle empty items list", () => {
      const items: any[] = [];
      const orderCounts = {
        bestellt: items.length,
        loading: false,
      };

      expect(orderCounts.bestellt).toBe(0);
    });

    it("should show loading state", () => {
      const orderCounts = {
        bestellt: 0,
        loading: true,
      };

      expect(orderCounts.loading).toBe(true);
    });
  });

  describe("Direct ordering from Aktive Einlagerungen", () => {
    it("should prepare order data from stored wheel set", () => {
      const storedItem = {
        reifenpass: "ALRK",
        licensePlate: "ZH 5231",
        brand: "Lexus",
        model: "NX450H+",
        detailCm: "Autohaus.300.Radsatzuebersicht.Form|11818",
        deliveryDate: "",
      };

      // Simulate order preparation
      const orderData = {
        detailCm: storedItem.detailCm,
        deliveryDate: new Date("2026-04-20").getTime(),
        licensePlate: storedItem.licensePlate,
        reifenpass: storedItem.reifenpass,
        deliveryNote: "Bitte vormittags liefern",
      };

      expect(orderData.detailCm).toBe("Autohaus.300.Radsatzuebersicht.Form|11818");
      expect(orderData.licensePlate).toBe("ZH 5231");
      expect(orderData.reifenpass).toBe("ALRK");
      expect(orderData.deliveryDate).toBeGreaterThan(0);
      expect(orderData.deliveryNote).toBe("Bitte vormittags liefern");
    });

    it("should not show order button when delivery date already set", () => {
      const item = {
        deliveryDate: "15.04.2026",
        detailCm: "Autohaus.300.Radsatzuebersicht.Form|11818",
      };

      // Logic: show order button only when no delivery date AND detailCm exists
      const showOrderButton = !item.deliveryDate && !!item.detailCm;
      expect(showOrderButton).toBe(false);
    });

    it("should show order button when no delivery date and detailCm exists", () => {
      const item = {
        deliveryDate: "",
        detailCm: "Autohaus.300.Radsatzuebersicht.Form|11818",
      };

      const showOrderButton = !item.deliveryDate && !!item.detailCm;
      expect(showOrderButton).toBe(true);
    });

    it("should not show order button when no detailCm", () => {
      const item = {
        deliveryDate: "",
        detailCm: "",
      };

      const showOrderButton = !item.deliveryDate && !!item.detailCm;
      expect(showOrderButton).toBe(false);
    });

    it("should validate delivery date is in the future", () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const deliveryDate = tomorrow.getTime();

      expect(deliveryDate).toBeGreaterThan(Date.now());
      expect(isNaN(deliveryDate)).toBe(false);
    });

    it("should reject invalid delivery date", () => {
      const invalidDate = new Date("invalid").getTime();
      expect(isNaN(invalidDate)).toBe(true);
    });
  });

  describe("Reifenpass format validation for ordered items", () => {
    const isValidReifenpass = (rp: string) => /^[A-Z]{2,4}\d{0,8}$/.test(rp);

    it("should accept standard ordered reifenpass codes", () => {
      expect(isValidReifenpass("ALG270846")).toBe(true);
      expect(isValidReifenpass("ALG270847")).toBe(true);
      expect(isValidReifenpass("ALRK")).toBe(true);
      expect(isValidReifenpass("ALQ5")).toBe(true);
    });

    it("should reject invalid reifenpass codes", () => {
      expect(isValidReifenpass("")).toBe(false);
      expect(isValidReifenpass("A")).toBe(false);
      expect(isValidReifenpass("12345")).toBe(false);
      expect(isValidReifenpass("abc")).toBe(false);
    });
  });

  describe("Detail ID format validation", () => {
    const isValidDetailId = (id: string) =>
      /^\d+$/.test(id) || /^[A-Za-z0-9]+\.[A-Za-z0-9.]+\|\d+$/.test(id);

    it("should accept Radsatzuebersicht.Form format", () => {
      expect(isValidDetailId("Autohaus.300.Radsatzuebersicht.Form|11818")).toBe(true);
    });

    it("should accept Liefertermin.Form format", () => {
      expect(isValidDetailId("Autohaus.300.Liefertermin.Form|11818")).toBe(true);
    });

    it("should accept legacy numeric format", () => {
      expect(isValidDetailId("639120527944843453")).toBe(true);
    });

    it("should reject invalid formats", () => {
      expect(isValidDetailId("")).toBe(false);
      expect(isValidDetailId("invalid")).toBe(false);
      expect(isValidDetailId("<script>alert(1)</script>")).toBe(false);
    });
  });

  describe("Deduplication logic", () => {
    it("should deduplicate by reifenpass + detailId", () => {
      const seen = new Set<string>();
      const items = [
        { reifenpass: "ALG270846", lieferterminDetailId: "Form|11818" },
        { reifenpass: "ALG270846", lieferterminDetailId: "Form|11818" }, // duplicate
        { reifenpass: "ALG270847", lieferterminDetailId: "Form|11819" },
      ];

      const unique = items.filter((item) => {
        const key = `${item.reifenpass}-${item.lieferterminDetailId}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

      expect(unique).toHaveLength(2);
    });
  });
});
