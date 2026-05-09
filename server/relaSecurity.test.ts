import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  checkRateLimit,
  sanitizeLicensePlate,
  sanitizeDetailCm,
  sanitizeDeliveryNote,
  getSecuritySummary,
} from "./relaSecurity";

describe("Rela Security Module", () => {
  // ---- Rate Limiting ----
  describe("checkRateLimit", () => {
    it("should allow requests within the limit", () => {
      const key = `test_rate_${Date.now()}`;
      const result = checkRateLimit(key, 5, 60_000);
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(4);
    });

    it("should track request count correctly", () => {
      const key = `test_count_${Date.now()}`;
      checkRateLimit(key, 3, 60_000); // 1st
      checkRateLimit(key, 3, 60_000); // 2nd
      const result = checkRateLimit(key, 3, 60_000); // 3rd
      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(0);
    });

    it("should block requests exceeding the limit", () => {
      const key = `test_block_${Date.now()}`;
      checkRateLimit(key, 2, 60_000); // 1st
      checkRateLimit(key, 2, 60_000); // 2nd
      const result = checkRateLimit(key, 2, 60_000); // 3rd - should be blocked
      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
      expect(result.resetIn).toBeGreaterThan(0);
    });

    it("should use different counters for different keys", () => {
      const key1 = `test_key1_${Date.now()}`;
      const key2 = `test_key2_${Date.now()}`;
      checkRateLimit(key1, 1, 60_000); // use up key1
      checkRateLimit(key1, 1, 60_000); // blocked
      const result1 = checkRateLimit(key1, 1, 60_000);
      const result2 = checkRateLimit(key2, 1, 60_000);
      expect(result1.allowed).toBe(false);
      expect(result2.allowed).toBe(true);
    });

    it("should reset after the time window", () => {
      const key = `test_reset_${Date.now()}`;
      // Use a very short window (1ms)
      checkRateLimit(key, 1, 1);
      // Wait a tiny bit
      const start = Date.now();
      while (Date.now() - start < 5) {} // busy wait 5ms
      const result = checkRateLimit(key, 1, 1);
      expect(result.allowed).toBe(true);
    });
  });

  // ---- Input Sanitization: License Plate ----
  describe("sanitizeLicensePlate", () => {
    it("should accept valid Swiss license plates", () => {
      expect(sanitizeLicensePlate("ZH 5231")).toEqual({
        valid: true,
        sanitized: "ZH 5231",
      });
    });

    it("should accept plates without space", () => {
      expect(sanitizeLicensePlate("ZH5231")).toEqual({
        valid: true,
        sanitized: "ZH 5231",
      });
    });

    it("should normalize to uppercase", () => {
      expect(sanitizeLicensePlate("zh 5231")).toEqual({
        valid: true,
        sanitized: "ZH 5231",
      });
    });

    it("should accept plates with 1-6 digits", () => {
      expect(sanitizeLicensePlate("AG 1")).toEqual({
        valid: true,
        sanitized: "AG 1",
      });
      expect(sanitizeLicensePlate("BE 123456")).toEqual({
        valid: true,
        sanitized: "BE 123456",
      });
    });

    it("should reject plates with invalid format", () => {
      expect(sanitizeLicensePlate("ABC 123").valid).toBe(false);
      expect(sanitizeLicensePlate("Z 123").valid).toBe(false);
      expect(sanitizeLicensePlate("12 345").valid).toBe(false);
      expect(sanitizeLicensePlate("ZH").valid).toBe(false);
      expect(sanitizeLicensePlate("").valid).toBe(false);
    });

    it("should reject SQL injection attempts", () => {
      expect(sanitizeLicensePlate("ZH'; DROP TABLE--").valid).toBe(false);
      expect(sanitizeLicensePlate("' OR 1=1 --").valid).toBe(false);
    });

    it("should reject XSS attempts", () => {
      expect(sanitizeLicensePlate("<script>alert(1)</script>").valid).toBe(false);
      expect(sanitizeLicensePlate("ZH<img onerror=alert(1)>").valid).toBe(false);
    });

    it("should trim whitespace", () => {
      expect(sanitizeLicensePlate("  ZH 5231  ")).toEqual({
        valid: true,
        sanitized: "ZH 5231",
      });
    });
  });

  // ---- Input Sanitization: Detail CM ----
  describe("sanitizeDetailCm", () => {
    it("should accept valid numeric strings", () => {
      expect(sanitizeDetailCm("639120527944843453")).toEqual({
        valid: true,
        sanitized: "639120527944843453",
      });
    });

    it("should reject non-numeric strings", () => {
      expect(sanitizeDetailCm("abc").valid).toBe(false);
      expect(sanitizeDetailCm("123abc").valid).toBe(false);
      expect(sanitizeDetailCm("12.34").valid).toBe(false);
      expect(sanitizeDetailCm("-1").valid).toBe(false);
    });

    it("should reject injection attempts", () => {
      expect(sanitizeDetailCm("1; DROP TABLE").valid).toBe(false);
      expect(sanitizeDetailCm("1' OR '1'='1").valid).toBe(false);
    });

    it("should trim whitespace", () => {
      expect(sanitizeDetailCm("  12345  ")).toEqual({
        valid: true,
        sanitized: "12345",
      });
    });
  });

  // ---- Input Sanitization: Delivery Note ----
  describe("sanitizeDeliveryNote", () => {
    it("should pass through normal text", () => {
      expect(sanitizeDeliveryNote("Bitte bis 10 Uhr liefern")).toBe(
        "Bitte bis 10 Uhr liefern"
      );
    });

    it("should remove HTML tags", () => {
      expect(sanitizeDeliveryNote("<script>alert(1)</script>")).toBe(
        "scriptalert(1)/script"
      );
    });

    it("should remove javascript: protocol", () => {
      expect(sanitizeDeliveryNote("javascript:alert(1)")).toBe("alert(1)");
    });

    it("should remove event handlers", () => {
      expect(sanitizeDeliveryNote("onerror=alert(1)")).toBe("alert(1)");
    });

    it("should truncate to 500 characters", () => {
      const longText = "A".repeat(600);
      expect(sanitizeDeliveryNote(longText).length).toBe(500);
    });

    it("should trim whitespace", () => {
      expect(sanitizeDeliveryNote("  test  ")).toBe("test");
    });
  });

  // ---- Security Summary ----
  describe("getSecuritySummary", () => {
    it("should return security status", () => {
      const summary = getSecuritySummary();
      expect(summary).toHaveProperty("credentialsSecure");
      expect(summary).toHaveProperty("rateLimitActive");
      expect(summary).toHaveProperty("auditLoggingActive");
      expect(summary).toHaveProperty("sessionTimeout");
      expect(summary).toHaveProperty("recommendations");
      expect(summary.rateLimitActive).toBe(true);
      expect(summary.auditLoggingActive).toBe(true);
      expect(summary.sessionTimeout).toBe(15);
    });

    it("should include security recommendations", () => {
      const summary = getSecuritySummary();
      expect(summary.recommendations.length).toBeGreaterThan(0);
      expect(summary.recommendations.some((r) => r.includes("IP"))).toBe(true);
      expect(summary.recommendations.some((r) => r.includes("Passwort"))).toBe(true);
    });
  });
});
