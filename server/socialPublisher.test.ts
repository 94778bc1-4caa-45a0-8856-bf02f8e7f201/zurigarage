import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the db module
vi.mock("./db", () => ({
  getConfigMap: vi.fn(),
}));

import { getConfigMap } from "./db";
import {
  publishToSocialMedia,
  isFacebookConfigured,
  isInstagramConfigured,
  isTikTokConfigured,
} from "./socialPublisher";

const mockGetConfigMap = vi.mocked(getConfigMap);

describe("Social Publisher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset fetch mock
    global.fetch = vi.fn();
  });

  describe("Configuration checks", () => {
    it("isFacebookConfigured returns true when page_id and access_token are set", async () => {
      mockGetConfigMap.mockResolvedValue({
        page_id: "123456",
        access_token: "token123",
        page_name: "Test Page",
      });
      expect(await isFacebookConfigured()).toBe(true);
    });

    it("isFacebookConfigured returns false when access_token is missing", async () => {
      mockGetConfigMap.mockResolvedValue({
        page_id: "123456",
        page_name: "Test Page",
      });
      expect(await isFacebookConfigured()).toBe(false);
    });

    it("isInstagramConfigured returns true with business_account_id and access_token", async () => {
      // First call for facebook config, second for instagram config
      mockGetConfigMap
        .mockResolvedValueOnce({ access_token: "fb_token" }) // facebook
        .mockResolvedValueOnce({ business_account_id: "ig_123", access_token: "" }); // instagram
      expect(await isInstagramConfigured()).toBe(true);
    });

    it("isInstagramConfigured returns false when business_account_id is missing", async () => {
      mockGetConfigMap
        .mockResolvedValueOnce({ access_token: "fb_token" })
        .mockResolvedValueOnce({ access_token: "ig_token" });
      expect(await isInstagramConfigured()).toBe(false);
    });

    it("isTikTokConfigured returns true with access_token and open_id", async () => {
      mockGetConfigMap.mockResolvedValue({
        access_token: "tk_token",
        open_id: "tk_open_id",
      });
      expect(await isTikTokConfigured()).toBe(true);
    });

    it("isTikTokConfigured returns false when open_id is missing", async () => {
      mockGetConfigMap.mockResolvedValue({
        access_token: "tk_token",
      });
      expect(await isTikTokConfigured()).toBe(false);
    });
  });

  describe("publishToSocialMedia", () => {
    it("returns error when Facebook is not configured", async () => {
      mockGetConfigMap.mockResolvedValue({});

      const results = await publishToSocialMedia({
        content: "Test post",
        platforms: "facebook",
      });

      expect(results).toHaveLength(1);
      expect(results[0].platform).toBe("facebook");
      expect(results[0].success).toBe(false);
      expect(results[0].error).toContain("nicht konfiguriert");
    });

    it("returns error when Instagram is not configured", async () => {
      mockGetConfigMap.mockResolvedValue({});

      const results = await publishToSocialMedia({
        content: "Test post",
        platforms: "instagram",
      });

      expect(results).toHaveLength(1);
      expect(results[0].platform).toBe("instagram");
      expect(results[0].success).toBe(false);
      expect(results[0].error).toContain("nicht konfiguriert");
    });

    it("returns error when TikTok is not configured", async () => {
      mockGetConfigMap.mockResolvedValue({});

      const results = await publishToSocialMedia({
        content: "Test post",
        platforms: "tiktok",
      });

      expect(results).toHaveLength(1);
      expect(results[0].platform).toBe("tiktok");
      expect(results[0].success).toBe(false);
      expect(results[0].error).toContain("nicht konfiguriert");
    });

    it("publishes to Facebook successfully with text post", async () => {
      mockGetConfigMap.mockResolvedValue({
        page_id: "123456",
        access_token: "token123",
        page_name: "Test Page",
      });

      (global.fetch as any).mockResolvedValue({
        json: async () => ({ id: "123456_789012" }),
      });

      const results = await publishToSocialMedia({
        content: "Hello World!",
        hashtags: "test, hello",
        platforms: "facebook",
      });

      expect(results).toHaveLength(1);
      expect(results[0].platform).toBe("facebook");
      expect(results[0].success).toBe(true);
      expect(results[0].postId).toBe("123456_789012");
    });

    it("handles Facebook API error", async () => {
      mockGetConfigMap.mockResolvedValue({
        page_id: "123456",
        access_token: "invalid_token",
        page_name: "Test Page",
      });

      (global.fetch as any).mockResolvedValue({
        json: async () => ({
          error: { message: "Invalid OAuth access token." },
        }),
      });

      const results = await publishToSocialMedia({
        content: "Hello World!",
        platforms: "facebook",
      });

      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(false);
      expect(results[0].error).toContain("Invalid OAuth");
    });

    it("publishes to beide (Facebook + Instagram) platforms", async () => {
      // Mock for Facebook
      mockGetConfigMap.mockResolvedValue({
        page_id: "123456",
        access_token: "token123",
        page_name: "Test Page",
        business_account_id: "ig_123",
      });

      // Facebook returns success, Instagram returns error (no image)
      (global.fetch as any).mockResolvedValue({
        json: async () => ({ id: "fb_post_123" }),
      });

      const results = await publishToSocialMedia({
        content: "Hello World!",
        platforms: "beide",
      });

      expect(results).toHaveLength(2);
      expect(results[0].platform).toBe("facebook");
      expect(results[0].success).toBe(true);
      // Instagram requires an image for feed posts
      expect(results[1].platform).toBe("instagram");
    });

    it("publishes to alle (Facebook + Instagram + TikTok) platforms", async () => {
      mockGetConfigMap.mockResolvedValue({});

      const results = await publishToSocialMedia({
        content: "Hello World!",
        platforms: "alle",
      });

      expect(results).toHaveLength(3);
      expect(results.map((r) => r.platform)).toEqual(["facebook", "instagram", "tiktok"]);
    });

    it("returns Instagram error when no image provided", async () => {
      mockGetConfigMap
        .mockResolvedValueOnce({ access_token: "fb_token" }) // facebook config
        .mockResolvedValueOnce({ business_account_id: "ig_123", access_token: "ig_token" }); // instagram config

      const results = await publishToSocialMedia({
        content: "Text only post",
        platforms: "instagram",
      });

      expect(results).toHaveLength(1);
      expect(results[0].platform).toBe("instagram");
      expect(results[0].success).toBe(false);
      expect(results[0].error).toContain("Bild");
    });

    it("builds full text with hashtags correctly", async () => {
      mockGetConfigMap.mockResolvedValue({
        page_id: "123456",
        access_token: "token123",
      });

      let capturedBody: any;
      (global.fetch as any).mockImplementation(async (_url: string, opts: any) => {
        capturedBody = JSON.parse(opts.body);
        return { json: async () => ({ id: "post_123" }) };
      });

      await publishToSocialMedia({
        content: "Test post",
        hashtags: "zürigarage, reifenwechsel",
        platforms: "facebook",
      });

      expect(capturedBody.message).toContain("Test post");
      expect(capturedBody.message).toContain("#zürigarage");
      expect(capturedBody.message).toContain("#reifenwechsel");
    });
  });
});
