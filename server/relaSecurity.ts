/**
 * Rela Security Module
 * 
 * Provides rate limiting, input sanitization, audit logging,
 * and error notification for the Rela partner system integration.
 */

import { getDb } from "./db";
import { activityLog } from "../drizzle/schema";
import { notifyOwner } from "./_core/notification";

// ---- Rate Limiting ----

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

/**
 * Rate limiter for Rela API calls.
 * Prevents excessive requests to the partner system.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number = 30,
  windowMs: number = 60_000
): { allowed: boolean; remaining: number; resetIn: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(key);

  if (!entry || entry.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, resetIn: windowMs };
  }

  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetIn: entry.resetAt - now,
    };
  }

  entry.count++;
  return {
    allowed: true,
    remaining: maxRequests - entry.count,
    resetIn: entry.resetAt - now,
  };
}

// Cleanup old entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  const keys = Array.from(rateLimitStore.keys());
  for (const key of keys) {
    const entry = rateLimitStore.get(key);
    if (entry && entry.resetAt <= now) {
      rateLimitStore.delete(key);
    }
  }
}, 5 * 60_000);

// ---- Input Sanitization ----

/**
 * Validate and sanitize Swiss license plate format.
 * Accepts: ZH 1234, AG 12345, BE 1, etc.
 * Rejects anything that doesn't match the pattern.
 */
export function sanitizeLicensePlate(input: string): {
  valid: boolean;
  sanitized: string;
  error?: string;
} {
  // Remove extra whitespace
  const trimmed = input.trim().toUpperCase();

  // Swiss license plate: 2 letters + space + 1-6 digits
  const swissPlateRegex = /^[A-Z]{2}\s*\d{1,6}$/;

  if (!swissPlateRegex.test(trimmed)) {
    return {
      valid: false,
      sanitized: "",
      error: "Ungültiges Kontrollschild-Format. Erwartet: XX 12345 (z.B. ZH 5231)",
    };
  }

  // Normalize format: "ZH1234" → "ZH 1234"
  const normalized = trimmed.replace(/^([A-Z]{2})\s*(\d+)$/, "$1 $2");

  return { valid: true, sanitized: normalized };
}

/**
 * Sanitize the detailCm parameter to prevent injection.
 * Must be a numeric string only.
 */
export function sanitizeDetailCm(input: string): {
  valid: boolean;
  sanitized: string;
  error?: string;
} {
  const trimmed = input.trim();

  // Accept both formats:
  // - Legacy: pure numeric cm parameter (e.g. "639120527944843453")
  // - New: OpenScreen ID (e.g. "Autohaus.300.Radsatzuebersicht.Form|11818")
  const isLegacyCm = /^\d+$/.test(trimmed);
  const isOpenScreenId = /^[A-Za-z0-9]+\.[A-Za-z0-9.]+\|\d+$/.test(trimmed);

  if (!isLegacyCm && !isOpenScreenId) {
    return {
      valid: false,
      sanitized: "",
      error: "Ungültiger Detail-Parameter",
    };
  }

  return { valid: true, sanitized: trimmed };
}

/**
 * Sanitize delivery note text to prevent XSS/injection.
 */
export function sanitizeDeliveryNote(input: string): string {
  return input
    .replace(/[<>]/g, "") // Remove HTML tags
    .replace(/javascript:/gi, "") // Remove JS protocol
    .replace(/on\w+=/gi, "") // Remove event handlers
    .trim()
    .substring(0, 500); // Max 500 chars
}

// ---- Audit Logging ----

export interface RelaAuditEntry {
  userId: number;
  userName: string;
  action: "rela_search" | "rela_details" | "rela_order" | "rela_test" | "rela_auto_order" | "rela_trigger" | "rela_public_lookup" | "rela_password_change";
  licensePlate?: string;
  reifenpass?: string;
  detailCm?: string;
  success: boolean;
  errorMessage?: string;
  ipAddress?: string;
}

/**
 * Log a Rela action to the activity log for audit trail.
 */
export async function logRelaAudit(entry: RelaAuditEntry): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;

    const description = buildAuditDescription(entry);

    await db.insert(activityLog).values({
      userId: entry.userId,
      userName: entry.userName,
      action: entry.action,
      description,
      entityType: "rela",
      metadata: JSON.stringify({
        licensePlate: entry.licensePlate,
        reifenpass: entry.reifenpass,
        detailCm: entry.detailCm,
        success: entry.success,
        errorMessage: entry.errorMessage,
        ipAddress: entry.ipAddress,
      }),
    });
  } catch (error) {
    console.error("[RelaSecurity] Failed to log audit entry:", error);
  }
}

function buildAuditDescription(entry: RelaAuditEntry): string {
  const status = entry.success ? "✓" : "✗";
  switch (entry.action) {
    case "rela_search":
      return `${status} Rela-Suche: ${entry.licensePlate || "unbekannt"} von ${entry.userName}`;
    case "rela_details":
      return `${status} Rela-Details: ${entry.reifenpass || entry.detailCm || "unbekannt"} von ${entry.userName}`;
    case "rela_order":
      return `${status} Rela-Bestellung: ${entry.reifenpass || "unbekannt"} für ${entry.licensePlate || "unbekannt"} von ${entry.userName}`;
    case "rela_test":
      return `${status} Rela-Verbindungstest von ${entry.userName}`;
    case "rela_auto_order":
      return `${status} Automatische Rela-Bestellung: ${entry.reifenpass || "unbekannt"} für ${entry.licensePlate || "unbekannt"}`;
    case "rela_trigger":
      return `${status} Manuelle Auto-Bestellung ausgelöst von ${entry.userName}`;
    case "rela_public_lookup":
      return `${status} Buchungsseite Rela-Prüfung: ${entry.licensePlate || "unbekannt"}`;
    default:
      return `${status} Rela-Aktion von ${entry.userName}`;
  }
}

// ---- Error Notification ----

/**
 * Notify the admin when a Rela auto-order fails.
 * Sends a notification via the built-in notification system.
 */
export async function notifyRelaError(params: {
  licensePlate: string;
  reifenpass?: string;
  appointmentDate?: string;
  errorMessage: string;
  isAutomatic: boolean;
}): Promise<void> {
  try {
    const title = params.isAutomatic
      ? "⚠️ Automatische Rela-Bestellung fehlgeschlagen"
      : "⚠️ Manuelle Rela-Bestellung fehlgeschlagen";

    const content = [
      `**Kontrollschild:** ${params.licensePlate}`,
      params.reifenpass ? `**Reifenpass:** ${params.reifenpass}` : "",
      params.appointmentDate ? `**Termin:** ${params.appointmentDate}` : "",
      `**Fehler:** ${params.errorMessage}`,
      "",
      "Bitte prüfen Sie die Rela-Verbindung und versuchen Sie es manuell.",
    ]
      .filter(Boolean)
      .join("\n");

    await notifyOwner({ title, content });
  } catch (error) {
    console.error("[RelaSecurity] Failed to send error notification:", error);
  }
}

// ---- Security Summary ----

/**
 * Get a security summary for the Rela integration.
 * Used in the admin settings to show security status.
 */
export function getSecuritySummary(): {
  credentialsSecure: boolean;
  rateLimitActive: boolean;
  auditLoggingActive: boolean;
  sessionTimeout: number;
  recommendations: string[];
} {
  const recommendations: string[] = [];

  // Check if credentials are set
  const hasCredentials = !!(
    process.env.RELA_URL &&
    process.env.RELA_USERNAME &&
    process.env.RELA_PASSWORD
  );

  if (!hasCredentials) {
    recommendations.push("Rela-Zugangsdaten sind nicht konfiguriert");
  }

  // Always recommend these best practices
  recommendations.push(
    "Empfehlung: Bitten Sie Ihren Rela-Partner, den Zugang auf Ihre IP-Adresse zu beschränken"
  );
  recommendations.push(
    "Empfehlung: Ändern Sie das Rela-Passwort regelmässig (mindestens alle 90 Tage)"
  );

  return {
    credentialsSecure: hasCredentials,
    rateLimitActive: true,
    auditLoggingActive: true,
    sessionTimeout: 15, // minutes
    recommendations,
  };
}
