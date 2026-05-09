/**
 * Notification service for SMS and WhatsApp via Twilio.
 * Handles booking confirmations and 24h reminders.
 * Reads credentials from system_config DB table, with fallback to env vars.
 * Supports multilingual messages (de, fr, en, it).
 */

import twilio from "twilio";
import { getDb, getConfigMap } from "./db";
import { appointments } from "../drizzle/schema";
import { eq, and, between, sql, or } from "drizzle-orm";
import { sendReminderEmail } from "./emailService";

// ─── Configuration (DB-first, env fallback) ─────────────────────────────────

async function getTwilioCredentials() {
  // Try DB config first
  const dbConfig = await getConfigMap("twilio.");
  const accountSid = dbConfig.account_sid || process.env.TWILIO_ACCOUNT_SID;
  const authToken = dbConfig.auth_token || process.env.TWILIO_AUTH_TOKEN;
  const phoneNumber = dbConfig.phone_number || process.env.TWILIO_PHONE_NUMBER;
  const whatsappNumber = dbConfig.whatsapp_number || process.env.TWILIO_WHATSAPP_NUMBER;

  return { accountSid, authToken, phoneNumber, whatsappNumber };
}

async function getTwilioClient() {
  const { accountSid, authToken } = await getTwilioCredentials();
  if (!accountSid || !authToken) return null;
  return twilio(accountSid, authToken);
}

/** Check if Twilio SMS is configured (DB or env) */
export async function isTwilioConfigured(): Promise<boolean> {
  const { accountSid, authToken, phoneNumber } = await getTwilioCredentials();
  return !!(accountSid && authToken && phoneNumber);
}

/** Check if WhatsApp is configured (DB or env) */
export async function isWhatsAppConfigured(): Promise<boolean> {
  const { accountSid, authToken, whatsappNumber } = await getTwilioCredentials();
  return !!(accountSid && authToken && whatsappNumber);
}

// ─── i18n Message Templates ────────────────────────────────────────────────

type Lang = "de" | "fr" | "en" | "it";

interface BookingDetails {
  customerName: string;
  customerPhone: string;
  licensePlate: string;
  serviceType: string;
  hasStorage: boolean;
  date: string;
  timeSlot: string;
  cancellationToken?: string;
  language?: string;
}

const SERVICE_LABELS: Record<Lang, Record<string, string>> = {
  de: { reifenmontage: "Reifenmontage", raedermontage: "Rädermontage" },
  fr: { reifenmontage: "Montage de pneus", raedermontage: "Montage de roues" },
  en: { reifenmontage: "Tire mounting", raedermontage: "Wheel mounting" },
  it: { reifenmontage: "Montaggio pneumatici", raedermontage: "Montaggio ruote" },
};

const DATE_LOCALES: Record<Lang, string> = {
  de: "de-CH",
  fr: "fr-CH",
  en: "en-GB",
  it: "it-CH",
};

function getLang(details: BookingDetails): Lang {
  const l = details.language as Lang;
  return (l && ["de", "fr", "en", "it"].includes(l)) ? l : "de";
}

function formatServiceType(type: string, lang: Lang): string {
  return SERVICE_LABELS[lang][type] || type;
}

function formatDateDisplay(dateStr: string, lang: Lang): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(DATE_LOCALES[lang], {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/** Build the cancellation link URL */
function buildCancelLink(token?: string): string {
  if (!token) return "";
  const baseUrl = process.env.VITE_APP_URL || "https://www.zurigarage.info";
  return `${baseUrl}/termine/stornieren/${token}`;
}

// ─── Confirmation ──────────────────────────────────────────────────────────

const CONFIRMATION_TEMPLATES: Record<Lang, {
  header: string;
  greeting: (name: string) => string;
  booked: string;
  storageYes: string;
  storageNo: string;
  cancelLabel: string;
  footer: string;
}> = {
  de: {
    header: "Züri Garage – Terminbestätigung",
    greeting: (n) => `Guten Tag ${n},`,
    booked: "Ihr Termin wurde erfolgreich gebucht:",
    storageYes: "Ihre Räder/Reifen sind bei uns eingelagert.",
    storageNo: "Bitte bringen Sie Ihre Räder/Reifen mit.",
    cancelLabel: "Termin stornieren:",
    footer: "Bei Fragen erreichen Sie uns jederzeit.\nZüri Garage – www.zurigarage.info",
  },
  fr: {
    header: "Züri Garage – Confirmation de rendez-vous",
    greeting: (n) => `Bonjour ${n},`,
    booked: "Votre rendez-vous a été réservé avec succès :",
    storageYes: "Vos roues/pneus sont entreposés chez nous.",
    storageNo: "Veuillez apporter vos roues/pneus.",
    cancelLabel: "Annuler le rendez-vous :",
    footer: "N'hésitez pas à nous contacter pour toute question.\nZüri Garage – www.zurigarage.info",
  },
  en: {
    header: "Züri Garage – Appointment Confirmation",
    greeting: (n) => `Dear ${n},`,
    booked: "Your appointment has been successfully booked:",
    storageYes: "Your wheels/tires are stored with us.",
    storageNo: "Please bring your wheels/tires.",
    cancelLabel: "Cancel appointment:",
    footer: "Feel free to contact us with any questions.\nZüri Garage – www.zurigarage.info",
  },
  it: {
    header: "Züri Garage – Conferma appuntamento",
    greeting: (n) => `Buongiorno ${n},`,
    booked: "Il vostro appuntamento è stato prenotato con successo:",
    storageYes: "Le vostre ruote/pneumatici sono depositati presso di noi.",
    storageNo: "Vi preghiamo di portare le vostre ruote/pneumatici.",
    cancelLabel: "Annullare l'appuntamento:",
    footer: "Per qualsiasi domanda non esitate a contattarci.\nZüri Garage – www.zurigarage.info",
  },
};

function buildConfirmationMessage(details: BookingDetails): string {
  const lang = getLang(details);
  const t = CONFIRMATION_TEMPLATES[lang];
  const storageText = details.hasStorage ? t.storageYes : t.storageNo;

  const cancelLink = buildCancelLink(details.cancellationToken);
  const cancelText = cancelLink ? `\n\n${t.cancelLabel}\n${cancelLink}` : "";

  return (
    `${t.header}\n\n` +
    `${t.greeting(details.customerName)}\n\n` +
    `${t.booked}\n\n` +
    `📅 ${formatDateDisplay(details.date, lang)}\n` +
    `🕐 ${details.timeSlot} ${lang === "en" ? "" : "Uhr"}\n` +
    `🔧 ${formatServiceType(details.serviceType, lang)}\n` +
    `🚗 ${lang === "de" ? "Kontrollschild" : lang === "fr" ? "Plaque" : lang === "en" ? "License plate" : "Targa"}: ${details.licensePlate}\n\n` +
    `${storageText}${cancelText}\n\n` +
    `${t.footer}`
  );
}

// ─── Cancellation ──────────────────────────────────────────────────────────

const CANCELLATION_TEMPLATES: Record<Lang, {
  header: string;
  greeting: (name: string) => string;
  cancelled: string;
  rebook: string;
  footer: string;
}> = {
  de: {
    header: "Züri Garage – Terminstornierung",
    greeting: (n) => `Guten Tag ${n},`,
    cancelled: "Ihr folgender Termin wurde leider storniert:",
    rebook: "Bitte buchen Sie bei Bedarf einen neuen Termin über unsere Website.",
    footer: "Bei Fragen erreichen Sie uns jederzeit.\nZüri Garage – www.zurigarage.info",
  },
  fr: {
    header: "Züri Garage – Annulation du rendez-vous",
    greeting: (n) => `Bonjour ${n},`,
    cancelled: "Votre rendez-vous suivant a malheureusement été annulé :",
    rebook: "Veuillez réserver un nouveau rendez-vous via notre site web si nécessaire.",
    footer: "N'hésitez pas à nous contacter pour toute question.\nZüri Garage – www.zurigarage.info",
  },
  en: {
    header: "Züri Garage – Appointment Cancellation",
    greeting: (n) => `Dear ${n},`,
    cancelled: "Your following appointment has unfortunately been cancelled:",
    rebook: "Please book a new appointment via our website if needed.",
    footer: "Feel free to contact us with any questions.\nZüri Garage – www.zurigarage.info",
  },
  it: {
    header: "Züri Garage – Cancellazione appuntamento",
    greeting: (n) => `Buongiorno ${n},`,
    cancelled: "Il seguente appuntamento è stato purtroppo cancellato:",
    rebook: "Vi preghiamo di prenotare un nuovo appuntamento tramite il nostro sito web se necessario.",
    footer: "Per qualsiasi domanda non esitate a contattarci.\nZüri Garage – www.zurigarage.info",
  },
};

function buildCancellationMessage(details: BookingDetails): string {
  const lang = getLang(details);
  const t = CANCELLATION_TEMPLATES[lang];

  return (
    `${t.header}\n\n` +
    `${t.greeting(details.customerName)}\n\n` +
    `${t.cancelled}\n\n` +
    `📅 ${formatDateDisplay(details.date, lang)}\n` +
    `🕐 ${details.timeSlot} ${lang === "en" ? "" : "Uhr"}\n` +
    `🔧 ${formatServiceType(details.serviceType, lang)}\n` +
    `🚗 ${lang === "de" ? "Kontrollschild" : lang === "fr" ? "Plaque" : lang === "en" ? "License plate" : "Targa"}: ${details.licensePlate}\n\n` +
    `${t.rebook}\n\n` +
    `${t.footer}`
  );
}

// ─── Reschedule ────────────────────────────────────────────────────────────

const RESCHEDULE_TEMPLATES: Record<Lang, {
  header: string;
  greeting: (name: string) => string;
  moved: string;
  oldLabel: string;
  newLabel: string;
  footer: string;
}> = {
  de: {
    header: "Züri Garage – Terminverschiebung",
    greeting: (n) => `Guten Tag ${n},`,
    moved: "Ihr Termin wurde verschoben:",
    oldLabel: "Alter Termin",
    newLabel: "Neuer Termin",
    footer: "Bei Fragen erreichen Sie uns jederzeit.\nZüri Garage – www.zurigarage.info",
  },
  fr: {
    header: "Züri Garage – Report du rendez-vous",
    greeting: (n) => `Bonjour ${n},`,
    moved: "Votre rendez-vous a été reporté :",
    oldLabel: "Ancien rendez-vous",
    newLabel: "Nouveau rendez-vous",
    footer: "N'hésitez pas à nous contacter pour toute question.\nZüri Garage – www.zurigarage.info",
  },
  en: {
    header: "Züri Garage – Appointment Rescheduled",
    greeting: (n) => `Dear ${n},`,
    moved: "Your appointment has been rescheduled:",
    oldLabel: "Previous appointment",
    newLabel: "New appointment",
    footer: "Feel free to contact us with any questions.\nZüri Garage – www.zurigarage.info",
  },
  it: {
    header: "Züri Garage – Spostamento appuntamento",
    greeting: (n) => `Buongiorno ${n},`,
    moved: "Il vostro appuntamento è stato spostato:",
    oldLabel: "Vecchio appuntamento",
    newLabel: "Nuovo appuntamento",
    footer: "Per qualsiasi domanda non esitate a contattarci.\nZüri Garage – www.zurigarage.info",
  },
};

function buildRescheduleMessage(details: BookingDetails, newDate: string, newTimeSlot: string): string {
  const lang = getLang(details);
  const t = RESCHEDULE_TEMPLATES[lang];
  const uhr = lang === "en" ? "" : "Uhr";

  return (
    `${t.header}\n\n` +
    `${t.greeting(details.customerName)}\n\n` +
    `${t.moved}\n\n` +
    `❌ ${t.oldLabel}: ${formatDateDisplay(details.date, lang)}, ${details.timeSlot} ${uhr}\n` +
    `✅ ${t.newLabel}: ${formatDateDisplay(newDate, lang)}, ${newTimeSlot} ${uhr}\n\n` +
    `🔧 ${formatServiceType(details.serviceType, lang)}\n` +
    `🚗 ${lang === "de" ? "Kontrollschild" : lang === "fr" ? "Plaque" : lang === "en" ? "License plate" : "Targa"}: ${details.licensePlate}\n\n` +
    `${t.footer}`
  );
}

// ─── Reminder ──────────────────────────────────────────────────────────────

const REMINDER_TEMPLATES: Record<Lang, {
  header: string;
  greeting: (name: string) => string;
  reminder: string;
  storageYes: string;
  storageNo: string;
  cancelLabel: string;
  closing: string;
  footer: string;
}> = {
  de: {
    header: "Züri Garage – Terminerinnerung",
    greeting: (n) => `Guten Tag ${n},`,
    reminder: "Wir erinnern Sie an Ihren morgigen Termin:",
    storageYes: "Ihre Räder/Reifen liegen bei uns bereit.",
    storageNo: "Bitte denken Sie daran, Ihre Räder/Reifen mitzubringen.",
    cancelLabel: "Termin stornieren:",
    closing: "Wir freuen uns auf Sie!",
    footer: "Züri Garage – www.zurigarage.info",
  },
  fr: {
    header: "Züri Garage – Rappel de rendez-vous",
    greeting: (n) => `Bonjour ${n},`,
    reminder: "Nous vous rappelons votre rendez-vous de demain :",
    storageYes: "Vos roues/pneus sont prêts chez nous.",
    storageNo: "N'oubliez pas d'apporter vos roues/pneus.",
    cancelLabel: "Annuler le rendez-vous :",
    closing: "Nous nous réjouissons de vous accueillir !",
    footer: "Züri Garage – www.zurigarage.info",
  },
  en: {
    header: "Züri Garage – Appointment Reminder",
    greeting: (n) => `Dear ${n},`,
    reminder: "This is a reminder about your appointment tomorrow:",
    storageYes: "Your wheels/tires are ready for you at our facility.",
    storageNo: "Please remember to bring your wheels/tires.",
    cancelLabel: "Cancel appointment:",
    closing: "We look forward to seeing you!",
    footer: "Züri Garage – www.zurigarage.info",
  },
  it: {
    header: "Züri Garage – Promemoria appuntamento",
    greeting: (n) => `Buongiorno ${n},`,
    reminder: "Vi ricordiamo il vostro appuntamento di domani:",
    storageYes: "Le vostre ruote/pneumatici sono pronti presso di noi.",
    storageNo: "Vi preghiamo di ricordare di portare le vostre ruote/pneumatici.",
    cancelLabel: "Annullare l'appuntamento:",
    closing: "Non vediamo l'ora di accogliervi!",
    footer: "Züri Garage – www.zurigarage.info",
  },
};

function buildReminderMessage(details: BookingDetails): string {
  const lang = getLang(details);
  const t = REMINDER_TEMPLATES[lang];
  const storageText = details.hasStorage ? t.storageYes : t.storageNo;

  const cancelLink = buildCancelLink(details.cancellationToken);
  const cancelText = cancelLink ? `\n\n${t.cancelLabel}\n${cancelLink}` : "";

  return (
    `${t.header}\n\n` +
    `${t.greeting(details.customerName)}\n\n` +
    `${t.reminder}\n\n` +
    `📅 ${formatDateDisplay(details.date, lang)}\n` +
    `🕐 ${details.timeSlot} ${lang === "en" ? "" : "Uhr"}\n` +
    `🔧 ${formatServiceType(details.serviceType, lang)}\n` +
    `🚗 ${lang === "de" ? "Kontrollschild" : lang === "fr" ? "Plaque" : lang === "en" ? "License plate" : "Targa"}: ${details.licensePlate}\n\n` +
    `${storageText}${cancelText}\n\n` +
    `${t.closing}\n` +
    `${t.footer}`
  );
}

// ─── Send Functions ─────────────────────────────────────────────────────────

/** Format phone number to E.164 format for Switzerland */
function formatPhoneE164(phone: string): string {
  let cleaned = phone.replace(/[\s\-\(\)]/g, "");
  if (cleaned.startsWith("0") && !cleaned.startsWith("00")) {
    cleaned = "+41" + cleaned.substring(1);
  }
  if (cleaned.startsWith("41") && !cleaned.startsWith("+")) {
    cleaned = "+" + cleaned;
  }
  if (cleaned.startsWith("00")) {
    cleaned = "+" + cleaned.substring(2);
  }
  if (!cleaned.startsWith("+")) {
    cleaned = "+41" + cleaned;
  }
  return cleaned;
}

/** Send SMS via Twilio */
export async function sendSMS(to: string, message: string): Promise<boolean> {
  const client = await getTwilioClient();
  const { phoneNumber } = await getTwilioCredentials();
  if (!client || !phoneNumber) {
    console.warn("[SMS] Twilio not configured, skipping SMS");
    return false;
  }

  try {
    const formattedTo = formatPhoneE164(to);
    await client.messages.create({
      body: message,
      from: phoneNumber,
      to: formattedTo,
    });
    console.log(`[SMS] Sent to ${formattedTo}`);
    return true;
  } catch (error) {
    console.error("[SMS] Failed to send:", error);
    return false;
  }
}

/** Send WhatsApp message via Twilio */
export async function sendWhatsApp(to: string, message: string): Promise<boolean> {
  const client = await getTwilioClient();
  const { whatsappNumber } = await getTwilioCredentials();
  if (!client || !whatsappNumber) {
    console.warn("[WhatsApp] Twilio WhatsApp not configured, skipping");
    return false;
  }

  try {
    const formattedTo = formatPhoneE164(to);
    await client.messages.create({
      body: message,
      from: `whatsapp:${whatsappNumber}`,
      to: `whatsapp:${formattedTo}`,
    });
    console.log(`[WhatsApp] Sent to ${formattedTo}`);
    return true;
  } catch (error) {
    console.error("[WhatsApp] Failed to send:", error);
    return false;
  }
}

// ─── High-Level Functions ───────────────────────────────────────────────────

/** Send booking confirmation via SMS and WhatsApp */
export async function sendBookingConfirmation(
  appointmentId: number,
  details: BookingDetails
): Promise<{ sms: boolean; whatsapp: boolean }> {
  const message = buildConfirmationMessage(details);
  const db = await getDb();

  const smsResult = await sendSMS(details.customerPhone, message);
  const whatsappResult = await sendWhatsApp(details.customerPhone, message);

  if (db) {
    try {
      await db
        .update(appointments)
        .set({
          smsConfirmationSent: smsResult,
          whatsappConfirmationSent: whatsappResult,
        })
        .where(eq(appointments.id, appointmentId));
    } catch (error) {
      console.error("[Notifications] Failed to update status:", error);
    }
  }

  return { sms: smsResult, whatsapp: whatsappResult };
}

/** Send 24h reminder via SMS, WhatsApp, and Email */
export async function sendReminder(
  appointmentId: number,
  details: BookingDetails & { customerEmail?: string }
): Promise<{ sms: boolean; whatsapp: boolean; email: boolean }> {
  const message = buildReminderMessage(details);
  const db = await getDb();

  const smsResult = await sendSMS(details.customerPhone, message);
  const whatsappResult = await sendWhatsApp(details.customerPhone, message);

  // Send email reminder if customer has an email address
  let emailResult = false;
  if (details.customerEmail) {
    try {
      emailResult = await sendReminderEmail({
        customerName: details.customerName,
        customerEmail: details.customerEmail,
        licensePlate: details.licensePlate,
        serviceType: details.serviceType,
        hasStorage: details.hasStorage,
        date: details.date,
        timeSlot: details.timeSlot,
        cancellationToken: details.cancellationToken,
        language: details.language,
      });
      if (emailResult) {
        console.log(`[Reminder] Email sent to ${details.customerEmail}`);
      }
    } catch (error) {
      console.error("[Reminder] Failed to send email:", error);
    }
  }

  if (db) {
    try {
      await db
        .update(appointments)
        .set({ reminderSent: true, emailReminderSent: emailResult })
        .where(eq(appointments.id, appointmentId));
    } catch (error) {
      console.error("[Reminder] Failed to update status:", error);
    }
  }

  return { sms: smsResult, whatsapp: whatsappResult, email: emailResult };
}

/** Send cancellation notification via SMS and WhatsApp */
export async function sendCancellationNotification(
  details: BookingDetails
): Promise<{ sms: boolean; whatsapp: boolean }> {
  const message = buildCancellationMessage(details);
  const smsResult = await sendSMS(details.customerPhone, message);
  const whatsappResult = await sendWhatsApp(details.customerPhone, message);
  return { sms: smsResult, whatsapp: whatsappResult };
}

/** Send reschedule notification via SMS and WhatsApp */
export async function sendRescheduleNotification(
  details: BookingDetails,
  newDate: string,
  newTimeSlot: string
): Promise<{ sms: boolean; whatsapp: boolean }> {
  const message = buildRescheduleMessage(details, newDate, newTimeSlot);
  const smsResult = await sendSMS(details.customerPhone, message);
  const whatsappResult = await sendWhatsApp(details.customerPhone, message);
  return { sms: smsResult, whatsapp: whatsappResult };
}

// ─── 24h Reminder Cron Job ──────────────────────────────────────────────────

/** Find appointments that need a 24h reminder and send them */
export async function processReminders(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;

  const now = new Date();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const tomorrowStr = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, "0")}-${String(tomorrow.getDate()).padStart(2, "0")}`;
  const [y, m, d] = tomorrowStr.split("-").map(Number);
  const tomorrowMs = new Date(y, m - 1, d).setHours(0, 0, 0, 0);
  const tomorrowEndMs = tomorrowMs + 86400000 - 1;

  try {
    // Find appointments where either SMS/WhatsApp or Email reminder hasn't been sent yet
    const pendingReminders = await db
      .select()
      .from(appointments)
      .where(
        and(
          between(appointments.appointmentDate, tomorrowMs, tomorrowEndMs),
          eq(appointments.status, "confirmed"),
          or(
            eq(appointments.reminderSent, false),
            eq(appointments.emailReminderSent, false)
          )
        )
      );

    let sentCount = 0;
    for (const apt of pendingReminders) {
      const dateObj = new Date(apt.appointmentDate);
      const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}`;

      await sendReminder(apt.id, {
        customerName: apt.customerName,
        customerPhone: apt.customerPhone,
        customerEmail: apt.customerEmail || undefined,
        licensePlate: apt.licensePlate,
        serviceType: apt.serviceType,
        hasStorage: apt.hasStorage,
        date: dateStr,
        timeSlot: apt.timeSlot,
        cancellationToken: apt.cancellationToken || undefined,
        language: apt.language || "de",
      });
      sentCount++;
    }

    if (sentCount > 0) {
      console.log(`[Reminders] Sent ${sentCount} reminder(s)`);
    }
    return sentCount;
  } catch (error) {
    console.error("[Reminders] Failed to process:", error);
    return 0;
  }
}


// ─── Reminder Scheduler ─────────────────────────────────────────────────────

/** Start the reminder scheduler (runs every 30 minutes) */
export function startReminderScheduler() {
  // Run immediately on startup
  processReminders().catch((err) =>
    console.error("[ReminderScheduler] Initial run failed:", err)
  );

  // Then run every 30 minutes
  setInterval(
    () => {
      processReminders().catch((err) =>
        console.error("[ReminderScheduler] Scheduled run failed:", err)
      );
    },
    30 * 60 * 1000
  );

  console.log("[ReminderScheduler] Started (every 30 minutes)");

  // Campaign scheduler - check for scheduled campaigns every 15 minutes
  setInterval(
    async () => {
      try {
        const { getScheduledCampaigns, updateCampaign, getCampaignRecipients } = await import("./db");
        const due = await getScheduledCampaigns();
        for (const campaign of due) {
          console.log(`[CampaignScheduler] Sending campaign: ${campaign.name}`);
          await updateCampaign(campaign.id, { status: "wird_gesendet" });
          const recipients = await getCampaignRecipients(campaign.targetAudience);
          let successCount = 0;
          let failCount = 0;
          for (const r of recipients) {
            const msg = campaign.messageContent
              .replace(/\{kundenname\}/gi, r.customerName)
              .replace(/\{kontrollschild\}/gi, r.licensePlate || "");
            try {
              if (campaign.channel === "sms") {
                await sendSMS(r.customerPhone, msg);
              } else if (campaign.channel === "whatsapp") {
                await sendWhatsApp(r.customerPhone, msg);
              }
              successCount++;
            } catch {
              failCount++;
            }
          }
          await updateCampaign(campaign.id, {
            status: "abgeschlossen",
            successCount: successCount,
            failCount: failCount,
            sentAt: new Date(),
          });
          console.log(`[CampaignScheduler] Campaign "${campaign.name}" done: ${successCount} sent, ${failCount} failed`);
        }
      } catch (error) {
        console.error("[CampaignScheduler] Failed:", error);
      }
    },
    15 * 60 * 1000
  );
}
