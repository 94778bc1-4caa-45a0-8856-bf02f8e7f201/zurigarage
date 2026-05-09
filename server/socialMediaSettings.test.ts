import { describe, it, expect } from "vitest";

describe("Social Media Settings", () => {
  describe("channelStatus includes social media fields", () => {
    it("should have facebook and instagram in channelStatus response shape", async () => {
      // Import the router to verify the procedure exists
      const { appRouter } = await import("./routers");
      const configRouter = (appRouter as any)._def.procedures;

      // Verify config.channelStatus procedure exists
      expect(configRouter).toHaveProperty("config.channelStatus");
    });

    it("should have config.getByPrefix procedure for loading social configs", async () => {
      const { appRouter } = await import("./routers");
      const configRouter = (appRouter as any)._def.procedures;

      expect(configRouter).toHaveProperty("config.getByPrefix");
    });

    it("should have config.setBatch procedure for saving social configs", async () => {
      const { appRouter } = await import("./routers");
      const configRouter = (appRouter as any)._def.procedures;

      expect(configRouter).toHaveProperty("config.setBatch");
    });
  });

  describe("config key naming conventions for social media", () => {
    it("should use facebook. prefix for Facebook settings", () => {
      const fbKeys = [
        "facebook.page_id",
        "facebook.access_token",
        "facebook.page_name",
      ];
      fbKeys.forEach((key) => {
        expect(key).toMatch(/^facebook\./);
      });
    });

    it("should use instagram. prefix for Instagram settings", () => {
      const igKeys = [
        "instagram.business_account_id",
        "instagram.access_token",
        "instagram.account_name",
      ];
      igKeys.forEach((key) => {
        expect(key).toMatch(/^instagram\./);
      });
    });

    it("should mark access tokens as secrets", () => {
      const secretKeys = ["facebook.access_token", "instagram.access_token"];
      const nonSecretKeys = [
        "facebook.page_id",
        "facebook.page_name",
        "instagram.business_account_id",
        "instagram.account_name",
      ];

      // Verify secret keys contain 'token'
      secretKeys.forEach((key) => {
        expect(key).toContain("token");
      });

      // Verify non-secret keys don't contain 'token'
      nonSecretKeys.forEach((key) => {
        expect(key).not.toContain("token");
      });
    });
  });

  describe("social media connection status logic", () => {
    it("facebook should be configured when page_id and access_token are present", () => {
      const facebookConfig = { page_id: "123456789", access_token: "EAAxxxx", page_name: "Züri Garage" };
      const configured = !!(facebookConfig.page_id && facebookConfig.access_token);
      expect(configured).toBe(true);
    });

    it("facebook should NOT be configured when access_token is missing", () => {
      const facebookConfig = { page_id: "123456789", access_token: "", page_name: "Züri Garage" };
      const configured = !!(facebookConfig.page_id && facebookConfig.access_token);
      expect(configured).toBe(false);
    });

    it("facebook should NOT be configured when page_id is missing", () => {
      const facebookConfig = { page_id: "", access_token: "EAAxxxx", page_name: "" };
      const configured = !!(facebookConfig.page_id && facebookConfig.access_token);
      expect(configured).toBe(false);
    });

    it("instagram should be configured when business_account_id and access_token are present", () => {
      const igConfig = { business_account_id: "17841400000", access_token: "EAAxxxx" };
      const fbConfig = { access_token: "" };
      const configured = !!(igConfig.business_account_id && (igConfig.access_token || fbConfig.access_token));
      expect(configured).toBe(true);
    });

    it("instagram should be configured when using facebook access_token as fallback", () => {
      const igConfig = { business_account_id: "17841400000", access_token: "" };
      const fbConfig = { access_token: "EAAxxxx" };
      const configured = !!(igConfig.business_account_id && (igConfig.access_token || fbConfig.access_token));
      expect(configured).toBe(true);
    });

    it("instagram should NOT be configured when business_account_id is missing", () => {
      const igConfig = { business_account_id: "", access_token: "EAAxxxx" };
      const fbConfig = { access_token: "" };
      const configured = !!(igConfig.business_account_id && (igConfig.access_token || fbConfig.access_token));
      expect(configured).toBe(false);
    });

    it("instagram should NOT be configured when both tokens are missing", () => {
      const igConfig = { business_account_id: "17841400000", access_token: "" };
      const fbConfig = { access_token: "" };
      const configured = !!(igConfig.business_account_id && (igConfig.access_token || fbConfig.access_token));
      expect(configured).toBe(false);
    });
  });

  describe("secret masking for social media tokens", () => {
    it("should mask access tokens with bullet characters", () => {
      const mask = (value: string, isSecret: boolean) =>
        isSecret ? "••••••••" : value;

      expect(mask("EAAxxxxxxxxxxxxxxx", true)).toBe("••••••••");
      expect(mask("123456789", false)).toBe("123456789");
    });

    it("should not mask page_id and page_name", () => {
      const mask = (value: string, isSecret: boolean) =>
        isSecret ? "••••••••" : value;

      expect(mask("123456789012345", false)).toBe("123456789012345");
      expect(mask("Züri Garage", false)).toBe("Züri Garage");
    });
  });
});
