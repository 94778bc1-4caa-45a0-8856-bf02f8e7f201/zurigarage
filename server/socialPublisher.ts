/**
 * Social Media Publishing Service
 * Handles direct posting to Facebook, Instagram, and TikTok via their APIs.
 */

import { getConfigMap } from "./db";

// ─── Types ──────────────────────────────────────────────────────────────────

export interface PublishResult {
  platform: "facebook" | "instagram" | "tiktok";
  success: boolean;
  postId?: string;
  error?: string;
}

export interface PublishInput {
  content: string;
  hashtags?: string;
  imageUrl?: string;
  platforms: string; // "instagram" | "facebook" | "tiktok" | "beide" | "alle"
}

// ─── Config Helpers ─────────────────────────────────────────────────────────

async function getFacebookConfig() {
  const config = await getConfigMap("facebook.");
  return {
    pageId: config.page_id || "",
    accessToken: config.access_token || "",
    pageName: config.page_name || "",
  };
}

async function getInstagramConfig() {
  const fbConfig = await getConfigMap("facebook.");
  const igConfig = await getConfigMap("instagram.");
  return {
    businessAccountId: igConfig.business_account_id || "",
    accessToken: igConfig.access_token || fbConfig.access_token || "",
    accountName: igConfig.account_name || "",
  };
}

async function getTikTokConfig() {
  const config = await getConfigMap("tiktok.");
  return {
    accessToken: config.access_token || "",
    openId: config.open_id || "",
    accountName: config.account_name || "",
  };
}

// ─── Configuration Checks ───────────────────────────────────────────────────

export async function isFacebookConfigured(): Promise<boolean> {
  const config = await getFacebookConfig();
  return !!(config.pageId && config.accessToken);
}

export async function isInstagramConfigured(): Promise<boolean> {
  const config = await getInstagramConfig();
  return !!(config.businessAccountId && config.accessToken);
}

export async function isTikTokConfigured(): Promise<boolean> {
  const config = await getTikTokConfig();
  return !!(config.accessToken && config.openId);
}

// ─── Platform Helpers ───────────────────────────────────────────────────────

function buildFullText(content: string, hashtags?: string): string {
  let text = content;
  if (hashtags) {
    const tags = hashtags
      .split(",")
      .map((h) => h.trim())
      .filter(Boolean)
      .map((h) => (h.startsWith("#") ? h : `#${h}`))
      .join(" ");
    text += "\n\n" + tags;
  }
  return text;
}

function getPlatformList(platforms: string): ("facebook" | "instagram" | "tiktok")[] {
  switch (platforms) {
    case "facebook":
      return ["facebook"];
    case "instagram":
      return ["instagram"];
    case "tiktok":
      return ["tiktok"];
    case "beide":
      return ["facebook", "instagram"];
    case "alle":
      return ["facebook", "instagram", "tiktok"];
    default:
      return ["facebook", "instagram"];
  }
}

// ─── Facebook Publishing ────────────────────────────────────────────────────

async function publishToFacebook(content: string, hashtags?: string, imageUrl?: string): Promise<PublishResult> {
  try {
    const config = await getFacebookConfig();
    if (!config.pageId || !config.accessToken) {
      return { platform: "facebook", success: false, error: "Facebook ist nicht konfiguriert. Bitte Page ID und Access Token in den Einstellungen hinterlegen." };
    }

    const fullText = buildFullText(content, hashtags);
    const baseUrl = `https://graph.facebook.com/v19.0/${config.pageId}`;

    let response: Response;

    if (imageUrl) {
      // Photo post
      response = await fetch(`${baseUrl}/photos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: imageUrl,
          message: fullText,
          access_token: config.accessToken,
        }),
      });
    } else {
      // Text-only post
      response = await fetch(`${baseUrl}/feed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: fullText,
          access_token: config.accessToken,
        }),
      });
    }

    const data = await response.json();

    if (data.error) {
      console.error("[SocialPublisher] Facebook error:", data.error);
      return {
        platform: "facebook",
        success: false,
        error: data.error.message || "Facebook API Fehler",
      };
    }

    console.log("[SocialPublisher] Facebook post created:", data.id || data.post_id);
    return {
      platform: "facebook",
      success: true,
      postId: data.id || data.post_id,
    };
  } catch (err: any) {
    console.error("[SocialPublisher] Facebook exception:", err);
    return {
      platform: "facebook",
      success: false,
      error: err.message || "Unbekannter Fehler bei Facebook",
    };
  }
}

// ─── Instagram Publishing ───────────────────────────────────────────────────

async function publishToInstagram(content: string, hashtags?: string, imageUrl?: string): Promise<PublishResult> {
  try {
    const config = await getInstagramConfig();
    if (!config.businessAccountId || !config.accessToken) {
      return { platform: "instagram", success: false, error: "Instagram ist nicht konfiguriert. Bitte Business Account ID und Access Token in den Einstellungen hinterlegen." };
    }

    const fullText = buildFullText(content, hashtags);
    const baseUrl = `https://graph.facebook.com/v19.0/${config.businessAccountId}`;

    if (!imageUrl) {
      // Instagram requires an image for feed posts
      // Try to create a text-only story or return error
      return {
        platform: "instagram",
        success: false,
        error: "Instagram benötigt ein Bild für Feed-Posts. Bitte ein Bild hinzufügen oder nur Facebook/TikTok wählen.",
      };
    }

    // Step 1: Create media container
    const containerResponse = await fetch(`${baseUrl}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image_url: imageUrl,
        caption: fullText,
        access_token: config.accessToken,
      }),
    });

    const containerData = await containerResponse.json();

    if (containerData.error) {
      console.error("[SocialPublisher] Instagram container error:", containerData.error);
      return {
        platform: "instagram",
        success: false,
        error: containerData.error.message || "Instagram Container-Erstellung fehlgeschlagen",
      };
    }

    const containerId = containerData.id;

    // Step 2: Wait a moment for processing, then publish
    await new Promise((resolve) => setTimeout(resolve, 3000));

    const publishResponse = await fetch(`${baseUrl}/media_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        creation_id: containerId,
        access_token: config.accessToken,
      }),
    });

    const publishData = await publishResponse.json();

    if (publishData.error) {
      console.error("[SocialPublisher] Instagram publish error:", publishData.error);
      return {
        platform: "instagram",
        success: false,
        error: publishData.error.message || "Instagram Veröffentlichung fehlgeschlagen",
      };
    }

    console.log("[SocialPublisher] Instagram media published:", publishData.id);
    return {
      platform: "instagram",
      success: true,
      postId: publishData.id,
    };
  } catch (err: any) {
    console.error("[SocialPublisher] Instagram exception:", err);
    return {
      platform: "instagram",
      success: false,
      error: err.message || "Unbekannter Fehler bei Instagram",
    };
  }
}

// ─── TikTok Publishing ─────────────────────────────────────────────────────

async function publishToTikTok(content: string, hashtags?: string, _imageUrl?: string): Promise<PublishResult> {
  try {
    const config = await getTikTokConfig();
    if (!config.accessToken || !config.openId) {
      return { platform: "tiktok", success: false, error: "TikTok ist nicht konfiguriert. Bitte Access Token und Open ID in den Einstellungen hinterlegen." };
    }

    const fullText = buildFullText(content, hashtags);

    // TikTok Content Posting API - create a text post (photo mode or direct post)
    // Note: TikTok's API primarily supports video content. Text/image posts require
    // the Content Posting API with photo_images or video upload.
    // For now, we use the Direct Post approach which opens TikTok's share intent.

    // TikTok API v2 - Share Intent (most reliable for text+image)
    const response = await fetch(`https://open.tiktokapis.com/v2/post/publish/content/init/`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${config.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        post_info: {
          title: fullText.substring(0, 150),
          description: fullText,
          disable_duet: false,
          disable_comment: false,
          disable_stitch: false,
          privacy_level: "PUBLIC_TO_EVERYONE",
        },
        source_info: {
          source: "PULL_FROM_URL",
          photo_cover_index: 0,
        },
      }),
    });

    const data = await response.json();

    if (data.error && data.error.code !== "ok") {
      console.error("[SocialPublisher] TikTok error:", data.error);
      return {
        platform: "tiktok",
        success: false,
        error: data.error.message || `TikTok API Fehler: ${data.error.code}`,
      };
    }

    console.log("[SocialPublisher] TikTok post initiated:", data.data?.publish_id);
    return {
      platform: "tiktok",
      success: true,
      postId: data.data?.publish_id,
    };
  } catch (err: any) {
    console.error("[SocialPublisher] TikTok exception:", err);
    return {
      platform: "tiktok",
      success: false,
      error: err.message || "Unbekannter Fehler bei TikTok",
    };
  }
}

// ─── Main Publish Function ──────────────────────────────────────────────────

export async function publishToSocialMedia(input: PublishInput): Promise<PublishResult[]> {
  const platformList = getPlatformList(input.platforms);
  const results: PublishResult[] = [];

  for (const platform of platformList) {
    let result: PublishResult;

    switch (platform) {
      case "facebook":
        result = await publishToFacebook(input.content, input.hashtags, input.imageUrl);
        break;
      case "instagram":
        result = await publishToInstagram(input.content, input.hashtags, input.imageUrl);
        break;
      case "tiktok":
        result = await publishToTikTok(input.content, input.hashtags, input.imageUrl);
        break;
      default:
        result = { platform, success: false, error: "Unbekannte Plattform" };
    }

    results.push(result);
  }

  return results;
}

// ─── Test Connection Helpers ────────────────────────────────────────────────

export async function testFacebookConnection(): Promise<{ success: boolean; pageName?: string; error?: string }> {
  try {
    const config = await getFacebookConfig();
    if (!config.pageId || !config.accessToken) {
      return { success: false, error: "Facebook ist nicht konfiguriert" };
    }

    const response = await fetch(
      `https://graph.facebook.com/v19.0/${config.pageId}?fields=name,id&access_token=${config.accessToken}`
    );
    const data = await response.json();

    if (data.error) {
      return { success: false, error: data.error.message };
    }

    return { success: true, pageName: data.name };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function testInstagramConnection(): Promise<{ success: boolean; username?: string; error?: string }> {
  try {
    const config = await getInstagramConfig();
    if (!config.businessAccountId || !config.accessToken) {
      return { success: false, error: "Instagram ist nicht konfiguriert" };
    }

    const response = await fetch(
      `https://graph.facebook.com/v19.0/${config.businessAccountId}?fields=username,id&access_token=${config.accessToken}`
    );
    const data = await response.json();

    if (data.error) {
      return { success: false, error: data.error.message };
    }

    return { success: true, username: data.username };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

export async function testTikTokConnection(): Promise<{ success: boolean; username?: string; error?: string }> {
  try {
    const config = await getTikTokConfig();
    if (!config.accessToken || !config.openId) {
      return { success: false, error: "TikTok ist nicht konfiguriert" };
    }

    const response = await fetch(
      `https://open.tiktokapis.com/v2/user/info/?fields=display_name,avatar_url`,
      {
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
        },
      }
    );
    const data = await response.json();

    if (data.error && data.error.code !== "ok") {
      return { success: false, error: data.error.message || "TikTok Verbindungsfehler" };
    }

    return { success: true, username: data.data?.user?.display_name };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
