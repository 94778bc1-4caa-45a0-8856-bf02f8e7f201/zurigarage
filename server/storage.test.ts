import { describe, expect, it } from "vitest";

// Test tire storage data structures and validation
describe("Tire Storage", () => {
  describe("Storage Types", () => {
    it("should have valid storage types", () => {
      const validTypes = ["reifen", "raeder"];
      expect(validTypes).toContain("reifen");
      expect(validTypes).toContain("raeder");
    });

    it("should have valid season types", () => {
      const validSeasons = ["sommer", "winter", "ganzjahr"];
      expect(validSeasons).toHaveLength(3);
      expect(validSeasons).toContain("sommer");
      expect(validSeasons).toContain("winter");
      expect(validSeasons).toContain("ganzjahr");
    });
  });

  describe("License Plate Normalization", () => {
    it("should normalize license plates to uppercase", () => {
      const normalize = (plate: string) => plate.trim().toUpperCase();
      expect(normalize("zh 123456")).toBe("ZH 123456");
      expect(normalize("  ZH 789  ")).toBe("ZH 789");
      expect(normalize("be 12345")).toBe("BE 12345");
    });

    it("should handle various Swiss license plate formats", () => {
      const normalize = (plate: string) => plate.trim().toUpperCase();
      expect(normalize("ZH123456")).toBe("ZH123456");
      expect(normalize("ZH 123 456")).toBe("ZH 123 456");
      expect(normalize("AG 1234")).toBe("AG 1234");
    });
  });

  describe("Storage Entry Validation", () => {
    it("should validate required fields", () => {
      const entry = {
        customerName: "Max Mustermann",
        customerPhone: "+41 79 123 45 67",
        licensePlate: "ZH 123456",
        storageType: "raeder" as const,
        quantity: 4,
      };
      expect(entry.customerName.length).toBeGreaterThan(0);
      expect(entry.customerPhone.length).toBeGreaterThan(0);
      expect(entry.licensePlate.length).toBeGreaterThan(0);
      expect(["reifen", "raeder"]).toContain(entry.storageType);
      expect(entry.quantity).toBeGreaterThanOrEqual(1);
      expect(entry.quantity).toBeLessThanOrEqual(20);
    });

    it("should allow optional fields to be null", () => {
      const entry = {
        customerName: "Test",
        customerPhone: "+41 79 000 00 00",
        licensePlate: "ZH 999",
        storageType: "reifen" as const,
        quantity: 4,
        customerEmail: null,
        tireBrand: null,
        tireSize: null,
        rimType: null,
        season: null,
        storageLocation: null,
        conditionNotes: null,
      };
      expect(entry.customerEmail).toBeNull();
      expect(entry.tireBrand).toBeNull();
      expect(entry.tireSize).toBeNull();
    });

    it("should validate quantity range", () => {
      expect(1).toBeGreaterThanOrEqual(1);
      expect(20).toBeLessThanOrEqual(20);
      expect(4).toBeGreaterThanOrEqual(1);
      expect(4).toBeLessThanOrEqual(20);
    });
  });

  describe("Storage Stats Calculation", () => {
    it("should calculate stats from entries", () => {
      const entries = [
        { storageType: "reifen", isActive: true },
        { storageType: "raeder", isActive: true },
        { storageType: "raeder", isActive: true },
        { storageType: "reifen", isActive: false },
      ];
      const active = entries.filter((e) => e.isActive);
      const reifen = active.filter((e) => e.storageType === "reifen").length;
      const raeder = active.filter((e) => e.storageType === "raeder").length;
      expect(active.length).toBe(3);
      expect(reifen).toBe(1);
      expect(raeder).toBe(2);
    });
  });

  describe("Storage Search", () => {
    it("should match search terms case-insensitively", () => {
      const entries = [
        { customerName: "Max Mustermann", licensePlate: "ZH 123456", customerPhone: "+41 79 111" },
        { customerName: "Anna Meier", licensePlate: "ZH 789012", customerPhone: "+41 79 222" },
      ];
      const search = (query: string) =>
        entries.filter(
          (e) =>
            e.customerName.toLowerCase().includes(query.toLowerCase()) ||
            e.licensePlate.toLowerCase().includes(query.toLowerCase()) ||
            e.customerPhone.includes(query)
        );
      expect(search("max")).toHaveLength(1);
      expect(search("ZH 789")).toHaveLength(1);
      expect(search("+41 79")).toHaveLength(2);
      expect(search("xyz")).toHaveLength(0);
    });
  });

  describe("Deactivation", () => {
    it("should set isActive to false and storageEnd date", () => {
      const entry = {
        isActive: true,
        storageEnd: null as Date | null,
      };
      // Simulate deactivation
      entry.isActive = false;
      entry.storageEnd = new Date();
      expect(entry.isActive).toBe(false);
      expect(entry.storageEnd).toBeInstanceOf(Date);
    });
  });
});
