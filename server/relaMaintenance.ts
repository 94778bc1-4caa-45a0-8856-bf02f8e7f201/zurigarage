/**
 * Rela Maintenance Scheduler
 * 
 * 1. Password Rotation Reminder: Checks daily if Rela password is older than 90 days.
 *    Sends admin notification + stores warning flag for UI display.
 * 
 * 2. Delivery Status Tracking: Checks every 4 hours if ordered tires have been delivered.
 *    Updates rela_orders status from "bestellt" to "geliefert" when delivery date has passed
 *    and Rela confirms the wheel set no longer has a pending delivery.
 */

import { getDb, getConfigValue, setConfigValue } from "./db";
import { relaOrders, customers } from "../drizzle/schema";
import { eq, and, like, or, sql } from "drizzle-orm";
import { searchByLicensePlate, getWheelSetDetails, getAllStoredWheelSets } from "./relaClient";
import { ENV } from "./_core/env";
import { notifyOwner } from "./_core/notification";
import { sendEmail } from "./emailService";
import { logRelaAudit } from "./relaSecurity";

// ---- Password Rotation Reminder ----

const PASSWORD_MAX_AGE_DAYS = 90;
const CONFIG_KEY_PASSWORD_CHANGED = "rela.password_changed_at";

/**
 * Get the date when the Rela password was last changed.
 * Returns null if never recorded.
 */
export async function getPasswordChangedAt(): Promise<Date | null> {
  const value = await getConfigValue(CONFIG_KEY_PASSWORD_CHANGED);
  if (!value) return null;
  const d = new Date(value);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Record that the Rela password was changed (call this when admin updates credentials).
 */
export async function recordPasswordChange(): Promise<void> {
  await setConfigValue(
    CONFIG_KEY_PASSWORD_CHANGED,
    new Date().toISOString(),
    false,
    "Datum der letzten Rela-Passwort-Änderung"
  );
}

/**
 * Get the number of days since the last password change.
 * Returns null if never recorded.
 */
export async function getPasswordAgeDays(): Promise<number | null> {
  const changedAt = await getPasswordChangedAt();
  if (!changedAt) return null;
  const now = new Date();
  const diffMs = now.getTime() - changedAt.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Check if password rotation is overdue (> 90 days).
 */
export async function isPasswordRotationOverdue(): Promise<{
  overdue: boolean;
  daysOld: number | null;
  changedAt: Date | null;
  neverRecorded: boolean;
}> {
  const changedAt = await getPasswordChangedAt();
  if (!changedAt) {
    return { overdue: false, daysOld: null, changedAt: null, neverRecorded: true };
  }
  const daysOld = await getPasswordAgeDays();
  return {
    overdue: daysOld !== null && daysOld >= PASSWORD_MAX_AGE_DAYS,
    daysOld,
    changedAt,
    neverRecorded: false,
  };
}

/**
 * Process password rotation check.
 * Sends notification if password is overdue.
 * Only sends one notification per day (tracked via config key).
 */
export async function processPasswordRotationCheck(): Promise<void> {
  // Only check if Rela is configured
  if (!ENV.relaUrl || !ENV.relaUsername || !ENV.relaPassword) return;

  const status = await isPasswordRotationOverdue();
  if (!status.overdue) return;

  // Check if we already sent a notification today
  const lastNotified = await getConfigValue("rela.password_rotation_notified_at");
  if (lastNotified) {
    const lastDate = new Date(lastNotified);
    const now = new Date();
    if (
      lastDate.getFullYear() === now.getFullYear() &&
      lastDate.getMonth() === now.getMonth() &&
      lastDate.getDate() === now.getDate()
    ) {
      return; // Already notified today
    }
  }

  // Send notification
  const daysOld = status.daysOld || PASSWORD_MAX_AGE_DAYS;
  const title = `⚠️ Rela-Passwort ist ${daysOld} Tage alt`;
  const content = [
    `Das Rela-Passwort wurde zuletzt am ${status.changedAt?.toLocaleDateString("de-CH")} geändert.`,
    `Es ist jetzt **${daysOld} Tage** alt und überschreitet die empfohlene Rotationsfrist von ${PASSWORD_MAX_AGE_DAYS} Tagen.`,
    "",
    "Bitte ändern Sie das Passwort im Rela-System und aktualisieren Sie die Zugangsdaten in den Einstellungen.",
  ].join("\n");

  await notifyOwner({ title, content });

  // Also send email to admins
  const { getManagersAndAdmins } = await import("./db");
  const admins = await getManagersAndAdmins();
  for (const admin of admins) {
    if (admin.email && admin.role === "admin") {
      await sendEmail(
        admin.email,
        `⚠️ Rela-Passwort Rotation fällig (${daysOld} Tage)`,
        `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <div style="background: #f59e0b; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
            <h2 style="margin: 0;">⚠️ Passwort-Rotation fällig</h2>
          </div>
          <div style="border: 1px solid #e4e4e7; border-top: none; padding: 20px; border-radius: 0 0 8px 8px;">
            <p>Das Rela-Passwort wurde zuletzt am <strong>${status.changedAt?.toLocaleDateString("de-CH")}</strong> geändert.</p>
            <p>Es ist jetzt <strong>${daysOld} Tage</strong> alt und überschreitet die empfohlene Rotationsfrist von ${PASSWORD_MAX_AGE_DAYS} Tagen.</p>
            <p style="margin-top: 16px; padding: 12px; background: #fef3c7; border-radius: 8px;">
              <strong>Empfohlene Massnahme:</strong> Ändern Sie das Passwort im Rela-System und aktualisieren Sie die Zugangsdaten in den Einstellungen Ihrer Züri Garage App.
            </p>
          </div>
          <p style="color: #a1a1aa; font-size: 12px; margin-top: 16px; text-align: center;">Automatische Sicherheitsbenachrichtigung von Züri Garage</p>
        </div>`
      );
    }
  }

  // Record that we notified today
  await setConfigValue(
    "rela.password_rotation_notified_at",
    new Date().toISOString(),
    false,
    "Letzte Passwort-Rotations-Benachrichtigung"
  );

  console.log(`[RelaMaintenance] Password rotation warning sent (${daysOld} days old)`);
}

// ---- Delivery Status Tracking ----

/**
 * Check all "bestellt" orders and update their status if the delivery date has passed.
 * Queries Rela to verify if the wheel set has been delivered (no more pending delivery date).
 */
export async function processDeliveryStatusCheck(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;

  // Only check if Rela is configured
  if (!ENV.relaUrl || !ENV.relaUsername || !ENV.relaPassword) return 0;

  try {
    // Find all orders with status "bestellt"
    const pendingOrders = await db
      .select()
      .from(relaOrders)
      .where(eq(relaOrders.status, "bestellt"));

    if (pendingOrders.length === 0) return 0;

    let updatedCount = 0;
    const now = Date.now();

    for (const order of pendingOrders) {
      try {
        // Check 1: If delivery date has passed, check Rela for actual status
        const deliveryDatePassed = order.deliveryDate <= now;

        if (!deliveryDatePassed) continue; // Not yet due

        // Try to look up the current state in Rela
        const wheelSets = await searchByLicensePlate(order.licensePlate);

        if (!wheelSets || wheelSets.length === 0) {
          // Wheel set not found in Rela anymore - likely delivered and removed
          await db
            .update(relaOrders)
            .set({ status: "geliefert" })
            .where(eq(relaOrders.id, order.id));
          updatedCount++;

          await logRelaAudit({
            userId: 0,
            userName: "System (Lieferstatus)",
            action: "rela_auto_order",
            licensePlate: order.licensePlate,
            reifenpass: order.reifenpass,
            success: true,
          });

          console.log(`[RelaMaintenance] Order ${order.id} (${order.licensePlate}) marked as delivered (not found in Rela)`);
          continue;
        }

        // Find the matching wheel set by reifenpass
        const matchingWs = wheelSets.find(
          (ws) => ws.reifenpass === order.reifenpass
        );

        if (!matchingWs) {
          // Specific wheel set not found - likely delivered
          await db
            .update(relaOrders)
            .set({ status: "geliefert" })
            .where(eq(relaOrders.id, order.id));
          updatedCount++;

          console.log(`[RelaMaintenance] Order ${order.id} (${order.reifenpass}) marked as delivered (reifenpass not found)`);
          continue;
        }

        // Get details to check delivery status
        if (matchingWs.detailCm) {
          const details = await getWheelSetDetails(matchingWs.detailCm);
          if (details) {
            // If the status shows "ausgelagert" or delivery date is set and passed
            if (
              details.status === "ausgelagert" ||
              (details.deliveryDate && isDeliveryDatePassed(details.deliveryDate))
            ) {
              await db
                .update(relaOrders)
                .set({ status: "geliefert" })
                .where(eq(relaOrders.id, order.id));
              updatedCount++;

              console.log(`[RelaMaintenance] Order ${order.id} (${order.reifenpass}) marked as delivered (Rela status: ${details.status})`);
            }
          }
        }
      } catch (error: any) {
        console.error(`[RelaMaintenance] Error checking order ${order.id}:`, error.message);
        // Don't fail the whole batch for one order
      }
    }

    if (updatedCount > 0) {
      console.log(`[RelaMaintenance] Updated ${updatedCount} order(s) to "geliefert"`);
    }

    return updatedCount;
  } catch (error) {
    console.error("[RelaMaintenance] Delivery status check failed:", error);
    return 0;
  }
}

/**
 * Parse a German date string (DD.MM.YYYY) and check if it's in the past.
 */
function isDeliveryDatePassed(dateStr: string): boolean {
  const match = dateStr.match(/(\d{2})\.(\d{2})\.(\d{4})/);
  if (!match) return false;
  const [, dd, mm, yyyy] = match;
  const deliveryDate = new Date(parseInt(yyyy), parseInt(mm) - 1, parseInt(dd));
  deliveryDate.setHours(23, 59, 59, 999); // End of delivery day
  return Date.now() > deliveryDate.getTime();
}

// ---- Rela ↔ Local Customer Sync ----

/**
 * Sync Rela stored wheel sets with local customer database.
 * For each Rela entry, try to find a matching customer by license plate.
 * Returns sync stats for the UI.
 */
export async function processCustomerSync(): Promise<{
  total: number;
  matched: number;
  unmatched: number;
  errors: number;
  details: Array<{
    licensePlate: string;
    reifenpass: string;
    brand: string;
    model: string;
    matched: boolean;
    customerName?: string;
    customerId?: number;
  }>;
}> {
  const db = await getDb();
  if (!db) return { total: 0, matched: 0, unmatched: 0, errors: 0, details: [] };

  if (!ENV.relaUrl || !ENV.relaUsername || !ENV.relaPassword) {
    return { total: 0, matched: 0, unmatched: 0, errors: 0, details: [] };
  }

  try {
    const wheelSets = await getAllStoredWheelSets();
    if (!wheelSets.length) return { total: 0, matched: 0, unmatched: 0, errors: 0, details: [] };

    let matched = 0;
    let unmatched = 0;
    let errors = 0;
    const details: Array<{
      licensePlate: string;
      reifenpass: string;
      brand: string;
      model: string;
      matched: boolean;
      customerName?: string;
      customerId?: number;
    }> = [];

    for (const ws of wheelSets) {
      if (!ws.licensePlate) {
        errors++;
        continue;
      }

      try {
        // Try to find customer by license plate
        const plate = ws.licensePlate.trim();
        const matchedCustomers = await db
          .select()
          .from(customers)
          .where(
            and(
              eq(customers.isActive, true),
              or(
                eq(customers.licensePlate, plate),
                like(customers.licensePlate, `%${plate}%`),
                like(customers.vehicleInfo, `%${plate}%`)
              )
            )
          )
          .limit(1);

        if (matchedCustomers.length > 0) {
          const c = matchedCustomers[0];
          matched++;
          details.push({
            licensePlate: plate,
            reifenpass: ws.reifenpass,
            brand: ws.brand || "",
            model: ws.model || "",
            matched: true,
            customerName: `${c.firstName} ${c.lastName}`.trim(),
            customerId: c.id,
          });
        } else {
          unmatched++;
          details.push({
            licensePlate: plate,
            reifenpass: ws.reifenpass,
            brand: ws.brand || "",
            model: ws.model || "",
            matched: false,
          });
        }
      } catch (err: any) {
        errors++;
        console.error(`[RelaMaintenance] Sync error for ${ws.licensePlate}:`, err.message);
      }
    }

    // Save sync result timestamp
    await setConfigValue(
      "rela.last_sync_at",
      new Date().toISOString(),
      false,
      "Letzter Rela-Kunden-Abgleich"
    );
    await setConfigValue(
      "rela.last_sync_result",
      JSON.stringify({ total: wheelSets.length, matched, unmatched, errors }),
      false,
      "Ergebnis des letzten Rela-Kunden-Abgleichs"
    );

    console.log(`[RelaMaintenance] Customer sync: ${matched} matched, ${unmatched} unmatched, ${errors} errors out of ${wheelSets.length}`);

    return { total: wheelSets.length, matched, unmatched, errors, details };
  } catch (error: any) {
    console.error("[RelaMaintenance] Customer sync failed:", error.message);
    return { total: 0, matched: 0, unmatched: 0, errors: 0, details: [] };
  }
}

/**
 * Get the last sync result from config.
 */
export async function getLastSyncResult(): Promise<{
  syncedAt: string | null;
  total: number;
  matched: number;
  unmatched: number;
  errors: number;
} | null> {
  const syncedAt = await getConfigValue("rela.last_sync_at");
  const resultStr = await getConfigValue("rela.last_sync_result");
  if (!syncedAt || !resultStr) return null;
  try {
    const result = JSON.parse(resultStr);
    return { syncedAt, ...result };
  } catch {
    return null;
  }
}

// ---- Scheduler ----

/**
 * Start the Rela maintenance scheduler.
 * - Password rotation check: every 24 hours (daily)
 * - Delivery status check: every 4 hours
 * - Customer sync: every 12 hours
 */
export function startRelaMaintenanceScheduler() {
  // Only start if Rela is configured
  if (!ENV.relaUrl || !ENV.relaUsername || !ENV.relaPassword) {
    console.log("[RelaMaintenance] Not configured, skipping");
    return;
  }

  // Run password rotation check after a short delay (don't block startup)
  setTimeout(() => {
    processPasswordRotationCheck().catch((err) =>
      console.error("[RelaMaintenance] Initial password check failed:", err)
    );
  }, 10_000); // 10 seconds after startup

  // Run delivery status check after a short delay
  setTimeout(() => {
    processDeliveryStatusCheck().catch((err) =>
      console.error("[RelaMaintenance] Initial delivery check failed:", err)
    );
  }, 30_000); // 30 seconds after startup

  // Password rotation check: every 24 hours
  setInterval(
    () => {
      processPasswordRotationCheck().catch((err) =>
        console.error("[RelaMaintenance] Password check failed:", err)
      );
    },
    24 * 60 * 60 * 1000 // 24 hours
  );

  // Delivery status check: every 4 hours
  setInterval(
    () => {
      processDeliveryStatusCheck().catch((err) =>
        console.error("[RelaMaintenance] Delivery check failed:", err)
      );
    },
    4 * 60 * 60 * 1000 // 4 hours
  );

  // Run customer sync after a longer delay (heavy operation)
  setTimeout(() => {
    processCustomerSync().catch((err) =>
      console.error("[RelaMaintenance] Initial customer sync failed:", err)
    );
  }, 60_000); // 60 seconds after startup

  // Customer sync: every 12 hours
  setInterval(
    () => {
      processCustomerSync().catch((err) =>
        console.error("[RelaMaintenance] Customer sync failed:", err)
      );
    },
    12 * 60 * 60 * 1000 // 12 hours
  );

  console.log("[RelaMaintenance] Started (password: daily, delivery: every 4h, sync: every 12h)");
}
