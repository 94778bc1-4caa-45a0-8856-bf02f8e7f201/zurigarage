/**
 * Rela Auto-Order Scheduler
 * Automatically orders tires/wheels from the Rela partner system
 * 1 day before a scheduled appointment that involves stored tires.
 * 
 * Runs every 30 minutes and checks for appointments happening tomorrow
 * that have hasStorage=true and haven't been ordered yet.
 */

import { getDb } from "./db";
import { appointments, relaOrders } from "../drizzle/schema";
import { eq, and, between, inArray } from "drizzle-orm";
import { searchByLicensePlate, getWheelSetDetails, setDeliveryDate } from "./relaClient";
import { ENV } from "./_core/env";
import { notifyRelaError, logRelaAudit } from "./relaSecurity";

/**
 * Process upcoming appointments and auto-order tires from Rela
 */
export async function processRelaAutoOrders(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;

  // Check if Rela is configured
  if (!ENV.relaUrl || !ENV.relaUsername || !ENV.relaPassword) {
    return 0;
  }

  // Find appointments for tomorrow that have stored tires
  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
  const [y, m, d] = tomorrowStr.split("-").map(Number);
  const tomorrowMs = new Date(y, m - 1, d).setHours(0, 0, 0, 0);
  const tomorrowEndMs = tomorrowMs + 86400000 - 1;

  try {
    // Find confirmed appointments for tomorrow with stored tires
    const upcomingAppointments = await db
      .select()
      .from(appointments)
      .where(
        and(
          between(appointments.appointmentDate, tomorrowMs, tomorrowEndMs),
          eq(appointments.status, "confirmed"),
          eq(appointments.hasStorage, true)
        )
      );

    if (upcomingAppointments.length === 0) return 0;

    // Check which appointments already have Rela orders
    const appointmentIds = upcomingAppointments.map((a) => a.id);
    const existingOrders = await db
      .select()
      .from(relaOrders)
      .where(
        and(
          inArray(relaOrders.appointmentId, appointmentIds),
          inArray(relaOrders.status, ["bestellt", "geliefert"])
        )
      );

    const orderedAppointmentIds = new Set(existingOrders.map((o) => o.appointmentId));

    let orderCount = 0;

    for (const apt of upcomingAppointments) {
      // Skip if already ordered
      if (orderedAppointmentIds.has(apt.id)) continue;

      // Skip if no license plate
      if (!apt.licensePlate) {
        console.log(`[RelaScheduler] Skipping appointment ${apt.id}: no license plate`);
        continue;
      }

      try {
        console.log(`[RelaScheduler] Searching Rela for license plate: ${apt.licensePlate}`);

        // Search for stored wheel sets by license plate
        const wheelSets = await searchByLicensePlate(apt.licensePlate);

        if (wheelSets.length === 0) {
          console.log(`[RelaScheduler] No wheel sets found for ${apt.licensePlate}`);
          const errMsg = "Keine eingelagerten Radsätze bei Rela gefunden";
          await db.insert(relaOrders).values({
            licensePlate: apt.licensePlate,
            reifenpass: "",
            appointmentId: apt.id,
            deliveryDate: tomorrowMs,
            status: "fehler",
            isAutomatic: true,
            errorMessage: errMsg,
          });
          // Notify admin
          await notifyRelaError({
            licensePlate: apt.licensePlate,
            appointmentDate: `${tomorrowStr} ${apt.timeSlot}`,
            errorMessage: errMsg,
            isAutomatic: true,
          });
          await logRelaAudit({
            userId: 0,
            userName: "System (Auto-Order)",
            action: "rela_auto_order",
            licensePlate: apt.licensePlate,
            success: false,
            errorMessage: errMsg,
          });
          continue;
        }

        // Get details for the first wheel set
        const wheelSet = wheelSets[0];
        let details = null;
        if (wheelSet.detailCm) {
          details = await getWheelSetDetails(wheelSet.detailCm);
        }

        // Check if delivery date is already set
        if (details?.deliveryDate) {
          console.log(`[RelaScheduler] Wheel set ${wheelSet.reifenpass} already has delivery date: ${details.deliveryDate}`);
          await db.insert(relaOrders).values({
            licensePlate: apt.licensePlate,
            reifenpass: wheelSet.reifenpass,
            orderNumber: wheelSet.orderNumber || details?.orderNumber || "",
            appointmentId: apt.id,
            deliveryDate: tomorrowMs,
            status: "bestellt",
            isAutomatic: true,
            tireDetails: details ? JSON.stringify({
              brand: details.tires[0]?.brand,
              profile: details.tires[0]?.profile,
              dimension: details.tires[0]?.dimension,
              tireType: details.tireType,
              rimType: details.rimType,
              tireCount: details.tireCount,
            }) : null,
          });
          orderCount++;
          continue;
        }

        // Set delivery date to tomorrow (1 day before appointment)
        const deliveryDate = new Date(tomorrowMs);
        const result = await setDeliveryDate(
          wheelSet.detailCm,
          deliveryDate,
          `Automatische Bestellung für Termin ${apt.customerName} am ${tomorrowStr} ${apt.timeSlot}`
        );

        if (result.success) {
          console.log(`[RelaScheduler] Successfully ordered ${wheelSet.reifenpass} for ${apt.licensePlate}`);
          await db.insert(relaOrders).values({
            licensePlate: apt.licensePlate,
            reifenpass: wheelSet.reifenpass,
            orderNumber: wheelSet.orderNumber || details?.orderNumber || "",
            appointmentId: apt.id,
            deliveryDate: tomorrowMs,
            status: "bestellt",
            isAutomatic: true,
            tireDetails: details ? JSON.stringify({
              brand: details.tires[0]?.brand,
              profile: details.tires[0]?.profile,
              dimension: details.tires[0]?.dimension,
              tireType: details.tireType,
              rimType: details.rimType,
              tireCount: details.tireCount,
            }) : null,
          });
          await logRelaAudit({
            userId: 0,
            userName: "System (Auto-Order)",
            action: "rela_auto_order",
            licensePlate: apt.licensePlate,
            reifenpass: wheelSet.reifenpass,
            success: true,
          });
          orderCount++;
        } else {
          console.error(`[RelaScheduler] Failed to order ${wheelSet.reifenpass}: ${result.error}`);
          const errMsg = result.error || "Unbekannter Fehler";
          await db.insert(relaOrders).values({
            licensePlate: apt.licensePlate,
            reifenpass: wheelSet.reifenpass,
            appointmentId: apt.id,
            deliveryDate: tomorrowMs,
            status: "fehler",
            isAutomatic: true,
            errorMessage: errMsg,
          });
          // Notify admin of failure
          await notifyRelaError({
            licensePlate: apt.licensePlate,
            reifenpass: wheelSet.reifenpass,
            appointmentDate: `${tomorrowStr} ${apt.timeSlot}`,
            errorMessage: errMsg,
            isAutomatic: true,
          });
          await logRelaAudit({
            userId: 0,
            userName: "System (Auto-Order)",
            action: "rela_auto_order",
            licensePlate: apt.licensePlate,
            reifenpass: wheelSet.reifenpass,
            success: false,
            errorMessage: errMsg,
          });
        }
      } catch (error: any) {
        console.error(`[RelaScheduler] Error processing appointment ${apt.id}:`, error.message);
        await db.insert(relaOrders).values({
          licensePlate: apt.licensePlate,
          reifenpass: "",
          appointmentId: apt.id,
          deliveryDate: tomorrowMs,
          status: "fehler",
          isAutomatic: true,
          errorMessage: error.message,
        });
        // Notify admin of critical failure
        await notifyRelaError({
          licensePlate: apt.licensePlate,
          appointmentDate: `${tomorrowStr} ${apt.timeSlot}`,
          errorMessage: error.message,
          isAutomatic: true,
        });
        await logRelaAudit({
          userId: 0,
          userName: "System (Auto-Order)",
          action: "rela_auto_order",
          licensePlate: apt.licensePlate,
          success: false,
          errorMessage: error.message,
        });
      }
    }

    if (orderCount > 0) {
      console.log(`[RelaScheduler] Ordered ${orderCount} wheel set(s)`);
    }
    return orderCount;
  } catch (error) {
    console.error("[RelaScheduler] Failed to process:", error);
    return 0;
  }
}

/**
 * Start the Rela auto-order scheduler (runs every 30 minutes)
 */
export function startRelaScheduler() {
  // Only start if Rela is configured
  if (!ENV.relaUrl || !ENV.relaUsername || !ENV.relaPassword) {
    console.log("[RelaScheduler] Not configured, skipping");
    return;
  }

  // Run immediately on startup
  processRelaAutoOrders().catch((err) =>
    console.error("[RelaScheduler] Initial run failed:", err)
  );

  // Then run every 30 minutes
  setInterval(
    () => {
      processRelaAutoOrders().catch((err) =>
        console.error("[RelaScheduler] Scheduled run failed:", err)
      );
    },
    30 * 60 * 1000
  );

  console.log("[RelaScheduler] Started (every 30 minutes)");
}
