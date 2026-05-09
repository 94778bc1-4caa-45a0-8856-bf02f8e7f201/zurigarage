import { describe, expect, it } from "vitest";

/**
 * Tests for the Season Helpers used in the Einlagerungsverwaltung:
 * - Easter date calculation (Gregorian algorithm)
 * - Current season detection (Winter: Oct–Easter, Sommer: Easter–Oct)
 * - Tire type to season mapping
 */

// Replicate the helper functions for testing
function getEasterDate(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

function getTireSeason(tireType: string): "sommer" | "winter" | "ganzjahres" {
  const t = (tireType || "").toLowerCase();
  if (t.includes("winter") || t.includes("schnee")) return "winter";
  if (t.includes("sommer") || t.includes("summer")) return "sommer";
  if (t.includes("ganzjahr") || t.includes("allwetter") || t.includes("all season") || t.includes("4 season")) return "ganzjahres";
  return "ganzjahres";
}

function getSeasonForDate(date: Date): "winter" | "sommer" {
  const year = date.getFullYear();
  const easter = getEasterDate(year);
  const oct1 = new Date(year, 9, 1);
  if (date < easter) return "winter";
  if (date < oct1) return "sommer";
  return "winter";
}

describe("Season Helpers", () => {
  describe("Easter date calculation", () => {
    it("should calculate Easter 2024 correctly (March 31)", () => {
      const easter = getEasterDate(2024);
      expect(easter.getMonth()).toBe(2); // March = 2
      expect(easter.getDate()).toBe(31);
    });

    it("should calculate Easter 2025 correctly (April 20)", () => {
      const easter = getEasterDate(2025);
      expect(easter.getMonth()).toBe(3); // April = 3
      expect(easter.getDate()).toBe(20);
    });

    it("should calculate Easter 2026 correctly (April 5)", () => {
      const easter = getEasterDate(2026);
      expect(easter.getMonth()).toBe(3); // April = 3
      expect(easter.getDate()).toBe(5);
    });

    it("should calculate Easter 2027 correctly (March 28)", () => {
      const easter = getEasterDate(2027);
      expect(easter.getMonth()).toBe(2); // March = 2
      expect(easter.getDate()).toBe(28);
    });

    it("should calculate Easter 2030 correctly (April 21)", () => {
      const easter = getEasterDate(2030);
      expect(easter.getMonth()).toBe(3); // April = 3
      expect(easter.getDate()).toBe(21);
    });
  });

  describe("Season detection based on date", () => {
    it("should return winter for January (before Easter)", () => {
      expect(getSeasonForDate(new Date(2026, 0, 15))).toBe("winter");
    });

    it("should return winter for March (before Easter 2026 = April 5)", () => {
      expect(getSeasonForDate(new Date(2026, 2, 20))).toBe("winter");
    });

    it("should return sommer for April 17 2026 (after Easter April 5)", () => {
      expect(getSeasonForDate(new Date(2026, 3, 17))).toBe("sommer");
    });

    it("should return sommer for July", () => {
      expect(getSeasonForDate(new Date(2026, 6, 15))).toBe("sommer");
    });

    it("should return sommer for September 30 (last day before Oct)", () => {
      expect(getSeasonForDate(new Date(2026, 8, 30))).toBe("sommer");
    });

    it("should return winter for October 1", () => {
      expect(getSeasonForDate(new Date(2026, 9, 1))).toBe("winter");
    });

    it("should return winter for November", () => {
      expect(getSeasonForDate(new Date(2026, 10, 15))).toBe("winter");
    });

    it("should return winter for December", () => {
      expect(getSeasonForDate(new Date(2026, 11, 25))).toBe("winter");
    });
  });

  describe("Tire type to season mapping", () => {
    it("should map 'Winter' to winter", () => {
      expect(getTireSeason("Winter")).toBe("winter");
    });

    it("should map 'Winterreifen' to winter", () => {
      expect(getTireSeason("Winterreifen")).toBe("winter");
    });

    it("should map 'Schneereifen' to winter", () => {
      expect(getTireSeason("Schneereifen")).toBe("winter");
    });

    it("should map 'Sommer' to sommer", () => {
      expect(getTireSeason("Sommer")).toBe("sommer");
    });

    it("should map 'Sommerreifen' to sommer", () => {
      expect(getTireSeason("Sommerreifen")).toBe("sommer");
    });

    it("should map 'Summer' to sommer", () => {
      expect(getTireSeason("Summer")).toBe("sommer");
    });

    it("should map 'Ganzjahresreifen' to ganzjahres", () => {
      expect(getTireSeason("Ganzjahresreifen")).toBe("ganzjahres");
    });

    it("should map 'Allwetter' to ganzjahres", () => {
      expect(getTireSeason("Allwetter")).toBe("ganzjahres");
    });

    it("should map 'All Season' to ganzjahres", () => {
      expect(getTireSeason("All Season")).toBe("ganzjahres");
    });

    it("should map '4 Season' to ganzjahres", () => {
      expect(getTireSeason("4 Season")).toBe("ganzjahres");
    });

    it("should map empty string to ganzjahres (default)", () => {
      expect(getTireSeason("")).toBe("ganzjahres");
    });

    it("should map unknown type to ganzjahres (default)", () => {
      expect(getTireSeason("Spezialreifen")).toBe("ganzjahres");
    });

    it("should be case-insensitive", () => {
      expect(getTireSeason("WINTER")).toBe("winter");
      expect(getTireSeason("sOmMeR")).toBe("sommer");
      expect(getTireSeason("GANZJAHRESREIFEN")).toBe("ganzjahres");
    });
  });

  describe("Season counts calculation", () => {
    it("should count items by season correctly", () => {
      const items = [
        { tireType: "Winter" },
        { tireType: "Winter" },
        { tireType: "Sommer" },
        { tireType: "Ganzjahresreifen" },
        { tireType: "" },
      ];

      const counts = items.reduce((acc: Record<string, number>, item) => {
        const s = getTireSeason(item.tireType);
        acc[s] = (acc[s] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      expect(counts.winter).toBe(2);
      expect(counts.sommer).toBe(1);
      expect(counts.ganzjahres).toBe(2); // Ganzjahres + empty
    });

    it("should handle empty list", () => {
      const items: { tireType: string }[] = [];
      const counts = items.reduce((acc: Record<string, number>, item) => {
        const s = getTireSeason(item.tireType);
        acc[s] = (acc[s] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      expect(counts.winter).toBeUndefined();
      expect(counts.sommer).toBeUndefined();
      expect(counts.ganzjahres).toBeUndefined();
    });
  });
});
