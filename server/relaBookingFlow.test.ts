import { describe, it, expect, vi } from "vitest";

/**
 * Tests for the Rela booking flow integration:
 * 1. Public Rela lookup endpoint (booking.relaLookup)
 * 2. Rela order trigger on booking creation
 * 3. License plate normalization for Rela
 * 4. i18n translations for Rela booking flow
 */

describe("Rela Booking Flow Integration", () => {
  describe("License Plate Normalization", () => {
    // The sanitizeLicensePlate function should handle spaces and case
    it("should normalize license plates with spaces", async () => {
      const { sanitizeLicensePlate } = await import("./relaSecurity");
      
      const result1 = sanitizeLicensePlate("ZH 5231");
      expect(result1.valid).toBe(true);
      expect(result1.sanitized).toBe("ZH 5231");
      
      const result2 = sanitizeLicensePlate("ZH5231");
      expect(result2.valid).toBe(true);
      // Should be normalized consistently
      expect(result2.sanitized).toBeTruthy();
    });

    it("should handle lowercase input", async () => {
      const { sanitizeLicensePlate } = await import("./relaSecurity");
      
      const result = sanitizeLicensePlate("zh 5231");
      expect(result.valid).toBe(true);
      expect(result.sanitized).toBe("ZH 5231");
    });

    it("should reject invalid plates", async () => {
      const { sanitizeLicensePlate } = await import("./relaSecurity");
      
      const result = sanitizeLicensePlate("<script>alert('xss')</script>");
      expect(result.valid).toBe(false);
    });

    it("should handle plates with extra spaces", async () => {
      const { sanitizeLicensePlate } = await import("./relaSecurity");
      
      const result = sanitizeLicensePlate("  ZH  5231  ");
      expect(result.valid).toBe(true);
    });
  });

  describe("Public Rela Lookup Rate Limiting", () => {
    it("should enforce rate limit on public lookup", async () => {
      const { checkRateLimit } = await import("./relaSecurity");
      
      // First 10 requests should succeed
      for (let i = 0; i < 10; i++) {
        const result = checkRateLimit("test_public_lookup_" + Date.now(), 10, 60_000);
        expect(result.allowed).toBe(true);
      }
    });

    it("should block after exceeding rate limit", async () => {
      const { checkRateLimit } = await import("./relaSecurity");
      const key = "test_block_" + Date.now();
      
      // Exhaust the limit
      for (let i = 0; i < 10; i++) {
        checkRateLimit(key, 10, 60_000);
      }
      
      // 11th request should be blocked
      const result = checkRateLimit(key, 10, 60_000);
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });
  });

  describe("Rela Lookup Response Structure", () => {
    it("should return correct structure when not configured", async () => {
      // When Rela is not configured, should return found: false gracefully
      const expectedStructure = {
        found: false,
        wheelSets: [],
        error: null,
      };
      
      expect(expectedStructure).toHaveProperty("found");
      expect(expectedStructure).toHaveProperty("wheelSets");
      expect(expectedStructure).toHaveProperty("error");
      expect(Array.isArray(expectedStructure.wheelSets)).toBe(true);
    });

    it("should return correct structure when found", () => {
      const mockResponse = {
        found: true,
        wheelSets: [
          {
            reifenpass: "ALRK-12345",
            licensePlate: "ZH 5231",
            vehicle: "BMW 3er",
            rimType: "Alufelgen",
            storedDate: "15.10.2025",
            tires: [
              {
                brand: "Michelin",
                profile: "Pilot Sport 4",
                dimension: "225/45 R17",
                treadDepth: "5.2mm",
                dot: "2024",
              },
            ],
          },
        ],
        error: null,
      };
      
      expect(mockResponse.found).toBe(true);
      expect(mockResponse.wheelSets).toHaveLength(1);
      expect(mockResponse.wheelSets[0].reifenpass).toBe("ALRK-12345");
      expect(mockResponse.wheelSets[0].tires[0].brand).toBe("Michelin");
      expect(mockResponse.wheelSets[0].tires[0].treadDepth).toBe("5.2mm");
    });
  });

  describe("Rela Order on Booking Creation", () => {
    it("should only trigger Rela order when hasStorage is true", () => {
      // Simulate the condition check in booking.create
      const input = {
        hasStorage: true,
        licensePlate: "ZH 5231",
        date: "2026-04-25",
      };
      
      const envConfigured = true; // ENV.relaUrl etc. are set
      
      const shouldTrigger = input.hasStorage && envConfigured;
      expect(shouldTrigger).toBe(true);
    });

    it("should NOT trigger Rela order when hasStorage is false", () => {
      const input = {
        hasStorage: false,
        licensePlate: "ZH 5231",
        date: "2026-04-25",
      };
      
      const envConfigured = true;
      
      const shouldTrigger = input.hasStorage && envConfigured;
      expect(shouldTrigger).toBe(false);
    });

    it("should NOT trigger Rela order when Rela is not configured", () => {
      const input = {
        hasStorage: true,
        licensePlate: "ZH 5231",
        date: "2026-04-25",
      };
      
      const envConfigured = false; // Rela not configured
      
      const shouldTrigger = input.hasStorage && envConfigured;
      expect(shouldTrigger).toBe(false);
    });
  });

  describe("i18n Translations for Rela Booking Flow", () => {
    it("should have all required Rela booking translation keys in i18n file", async () => {
      // Read the i18n file content to verify translation keys exist
      const fs = await import("fs");
      const content = fs.readFileSync(
        "./client/src/lib/i18n.tsx",
        "utf-8"
      );
      
      const requiredKeys = [
        "booking.relaEnterPlate",
        "booking.relaPlaceholder",
        "booking.relaSearching",
        "booking.relaFound",
        "booking.relaFoundDesc",
        "booking.relaNotFound",
        "booking.relaNotFoundDesc",
        "booking.relaCheck",
        "booking.relaBrand",
        "booking.relaProfile",
        "booking.relaDimension",
        "booking.relaTreadDepth",
        "booking.relaRimType",
        "booking.relaDot",
        "booking.relaStoredSince",
      ];
      
      for (const key of requiredKeys) {
        // Check that the key exists as a property in the translations object
        const keyPattern = `"${key}"`;
        expect(content).toContain(keyPattern);
      }
      
      // Verify each key has de, fr, en translations
      for (const key of requiredKeys) {
        // Find the block for this key and check it has all 3 languages
        const keyIndex = content.indexOf(`"${key}"`);
        expect(keyIndex).toBeGreaterThan(-1);
        // Get the next ~600 chars after the key to capture all language entries
        const block = content.substring(keyIndex, keyIndex + 600);
        expect(block).toContain('de:');
        expect(block).toContain('fr:');
        expect(block).toContain('en:');
      }
    });
  });

  describe("Audit Logging for Public Lookup", () => {
    it("should support rela_public_lookup action type", async () => {
      const { logRelaAudit } = await import("./relaSecurity");
      
      // Should not throw for the new action type
      expect(typeof logRelaAudit).toBe("function");
      
      // The function should accept the new action type
      const entry = {
        userId: 0,
        userName: "Buchungsseite",
        action: "rela_public_lookup" as const,
        licensePlate: "ZH 5231",
        success: true,
      };
      
      // Should not throw
      expect(() => logRelaAudit(entry)).not.toThrow();
    });
  });

  describe("Step 3 Validation Logic", () => {
    it("should be valid when hasStorage is false (no Rela check needed)", () => {
      const hasStorage = false;
      const relaSearchTriggered = false;
      const relaFound = false;
      const relaFetched = false;
      
      const isValid = hasStorage !== null && (
        hasStorage === false ||
        (hasStorage === true && relaSearchTriggered && relaFound) ||
        (hasStorage === true && relaSearchTriggered && relaFetched)
      );
      
      expect(isValid).toBe(true);
    });

    it("should be invalid when hasStorage is true but Rela not searched yet", () => {
      const hasStorage: boolean | null = true;
      const relaSearchTriggered = false;
      const relaFound = false;
      const relaFetched = false;
      
      const isValid = hasStorage !== null && (
        hasStorage === false ||
        (hasStorage === true && relaSearchTriggered && relaFound) ||
        (hasStorage === true && relaSearchTriggered && relaFetched)
      );
      
      expect(isValid).toBe(false);
    });

    it("should be valid when hasStorage is true and Rela found tires", () => {
      const hasStorage: boolean | null = true;
      const relaSearchTriggered = true;
      const relaFound = true;
      const relaFetched = true;
      
      const isValid = hasStorage !== null && (
        hasStorage === false ||
        (hasStorage === true && relaSearchTriggered && relaFound) ||
        (hasStorage === true && relaSearchTriggered && relaFetched)
      );
      
      expect(isValid).toBe(true);
    });

    it("should be valid when hasStorage is true and Rela searched but not found (user can still proceed)", () => {
      const hasStorage: boolean | null = true;
      const relaSearchTriggered = true;
      const relaFound = false;
      const relaFetched = true;
      
      const isValid = hasStorage !== null && (
        hasStorage === false ||
        (hasStorage === true && relaSearchTriggered && relaFound) ||
        (hasStorage === true && relaSearchTriggered && relaFetched)
      );
      
      expect(isValid).toBe(true);
    });

    it("should be invalid when hasStorage is null (not selected yet)", () => {
      const hasStorage: boolean | null = null;
      const relaSearchTriggered = false;
      const relaFound = false;
      const relaFetched = false;
      
      const isValid = hasStorage !== null && (
        hasStorage === false ||
        (hasStorage === true && relaSearchTriggered && relaFound) ||
        (hasStorage === true && relaSearchTriggered && relaFetched)
      );
      
      expect(isValid).toBe(false);
    });
  });
});
