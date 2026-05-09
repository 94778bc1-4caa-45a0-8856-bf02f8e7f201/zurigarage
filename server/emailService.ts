/**
 * E-Mail notification service via Nodemailer/SMTP.
 * Sends booking confirmations, cancellations, reschedules and reminders.
 * Supports multilingual emails (de, fr, en, it).
 */

import nodemailer from "nodemailer";
import { getConfigMap } from "./db";

// ─── Configuration (DB-first, env fallback) ─────────────────────────────────────────

async function getSmtpConfig() {
  const dbConfig = await getConfigMap("smtp.");
  const companyConfig = await getConfigMap("company.");
  return {
    host: dbConfig.host || process.env.SMTP_HOST,
    port: parseInt(dbConfig.port || process.env.SMTP_PORT || "587", 10),
    user: dbConfig.user || process.env.SMTP_USER,
    pass: dbConfig.pass || process.env.SMTP_PASS,
    fromEmail: dbConfig.from_email || process.env.SMTP_FROM || process.env.SMTP_USER || "noreply@zuerigarage.ch",
    fromName: dbConfig.from_name || companyConfig.name || "Züri Garage AG",
  };
}

/** Get company info for email templates */
async function getCompanyForEmail() {
  const c = await getConfigMap("company.");
  return {
    name: c.name || "Züri Garage AG",
    street: c.street || "Huttenstrasse 63",
    zip: c.zip || "8006",
    city: c.city || "Zürich",
    website: c.website || "www.zuerigarage.ch",
  };
}

async function getTransporter() {
  const config = await getSmtpConfig();
  if (!config.host || !config.user || !config.pass) return null;

  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    auth: { user: config.user, pass: config.pass },
  });
}

export function isEmailConfigured(): boolean {
  return !!(
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS
  );
}

/** Async check including DB config */
export async function isEmailConfiguredAsync(): Promise<boolean> {
  const config = await getSmtpConfig();
  return !!(config.host && config.user && config.pass);
}

async function getFromAddress(): Promise<string> {
  const config = await getSmtpConfig();
  return config.fromEmail;
}

// ─── i18n Helpers ──────────────────────────────────────────────────────────

type Lang = "de" | "fr" | "en" | "it";

export interface EmailBookingDetails {
  customerName: string;
  customerEmail: string;
  licensePlate: string;
  serviceType: string;
  hasStorage: boolean;
  date: string;
  timeSlot: string;
  vehicleType?: string;
  tireSize?: string;
  customerRemarks?: string;
  cancellationToken?: string;
  language?: string;
}

function getLang(details: { language?: string }): Lang {
  const l = details.language as Lang;
  return (l && ["de", "fr", "en", "it"].includes(l)) ? l : "de";
}

const SERVICE_LABELS: Record<Lang, Record<string, string>> = {
  de: { reifenmontage: "Reifenmontage", raedermontage: "Rädermontage" },
  fr: { reifenmontage: "Montage de pneus", raedermontage: "Montage de roues" },
  en: { reifenmontage: "Tire mounting", raedermontage: "Wheel mounting" },
  it: { reifenmontage: "Montaggio pneumatici", raedermontage: "Montaggio ruote" },
};

const DATE_LOCALES: Record<Lang, string> = {
  de: "de-CH", fr: "fr-CH", en: "en-GB", it: "it-CH",
};

const HTML_LANG: Record<Lang, string> = {
  de: "de", fr: "fr", en: "en", it: "it",
};

function formatServiceType(type: string, lang: Lang = "de"): string {
  return SERVICE_LABELS[lang][type] || type;
}

function formatDateDisplay(dateStr: string, lang: Lang = "de"): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(DATE_LOCALES[lang], {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

// ─── HTML Template ──────────────────────────────────────────────────────────

async function buildEmailLayout(title: string, content: string, lang: Lang = "de"): Promise<string> {
  const co = await getCompanyForEmail();
  return `<!DOCTYPE html>
<html lang="${HTML_LANG[lang]}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;font-family:'Helvetica Neue',Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f4f5;">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="background-color:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);">
          <!-- Header -->
          <tr>
            <td style="background-color:#1c1c1e;padding:24px 32px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <h1 style="margin:0;color:#ffffff;font-size:20px;font-weight:700;letter-spacing:-0.3px;">
                      ${co.name}
                    </h1>
                    <p style="margin:4px 0 0;color:#a1a1aa;font-size:12px;text-transform:uppercase;letter-spacing:1px;">
                      ${title}
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding:32px;">
              ${content}
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="padding:20px 32px;background-color:#fafafa;border-top:1px solid #f4f4f5;">
              <p style="margin:0;color:#a1a1aa;font-size:11px;text-align:center;">
                ${co.name} · ${co.street} · ${co.zip} ${co.city}
              </p>
              <p style="margin:4px 0 0;color:#a1a1aa;font-size:11px;text-align:center;">
                <a href="https://${co.website}" style="color:#71717a;text-decoration:underline;">${co.website}</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildCancelLinkEmail(token?: string): string {
  if (!token) return "";
  const baseUrl = process.env.VITE_APP_URL || "https://www.zuerigarage.ch";
  return `${baseUrl}/termine/stornieren/${token}`;
}

// ─── i18n Labels for Detail Table ──────────────────────────────────────────

const TABLE_LABELS: Record<Lang, {
  date: string; time: string; service: string; plate: string;
  vehicleType: string; tireSize: string; storage: string;
  storageYes: string; storageNo: string;
}> = {
  de: {
    date: "Datum", time: "Uhrzeit", service: "Service", plate: "Kontrollschild",
    vehicleType: "Fahrzeugtyp", tireSize: "Reifengrösse", storage: "Einlagerung",
    storageYes: "Ja – Räder/Reifen bei uns eingelagert", storageNo: "Nein – bitte mitbringen",
  },
  fr: {
    date: "Date", time: "Heure", service: "Service", plate: "Plaque",
    vehicleType: "Type de véhicule", tireSize: "Taille des pneus", storage: "Entreposage",
    storageYes: "Oui – roues/pneus entreposés chez nous", storageNo: "Non – veuillez les apporter",
  },
  en: {
    date: "Date", time: "Time", service: "Service", plate: "License plate",
    vehicleType: "Vehicle type", tireSize: "Tire size", storage: "Storage",
    storageYes: "Yes – wheels/tires stored with us", storageNo: "No – please bring them",
  },
  it: {
    date: "Data", time: "Ora", service: "Servizio", plate: "Targa",
    vehicleType: "Tipo di veicolo", tireSize: "Misura pneumatici", storage: "Deposito",
    storageYes: "Sì – ruote/pneumatici depositati presso di noi", storageNo: "No – vi preghiamo di portarli",
  },
};

function buildDetailTable(details: EmailBookingDetails, options?: { showVehicle?: boolean }): string {
  const lang = getLang(details);
  const l = TABLE_LABELS[lang];
  const uhr = lang === "de" ? " Uhr" : lang === "fr" ? " h" : "";

  const rows: { label: string; value: string; icon: string }[] = [
    { label: l.date, value: formatDateDisplay(details.date, lang), icon: "&#x1F4C5;" },
    { label: l.time, value: `${details.timeSlot}${uhr}`, icon: "&#x1F550;" },
    { label: l.service, value: formatServiceType(details.serviceType, lang), icon: "&#x1F527;" },
    { label: l.plate, value: details.licensePlate, icon: "&#x1F697;" },
  ];

  if (options?.showVehicle !== false) {
    if (details.vehicleType) {
      rows.push({ label: l.vehicleType, value: details.vehicleType, icon: "&#x1F698;" });
    }
    if (details.tireSize) {
      rows.push({ label: l.tireSize, value: details.tireSize, icon: "&#x1F4CF;" });
    }
  }

  rows.push({
    label: l.storage,
    value: details.hasStorage ? l.storageYes : l.storageNo,
    icon: details.hasStorage ? "&#x2705;" : "&#x1F4E6;",
  });

  const rowsHtml = rows
    .map(
      (r) => `
    <tr>
      <td style="padding:10px 12px;border-bottom:1px solid #f4f4f5;color:#71717a;font-size:13px;white-space:nowrap;">
        ${r.icon} ${r.label}
      </td>
      <td style="padding:10px 12px;border-bottom:1px solid #f4f4f5;color:#1c1c1e;font-size:14px;font-weight:500;">
        ${r.value}
      </td>
    </tr>`
    )
    .join("");

  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;margin:16px 0;">
    ${rowsHtml}
  </table>`;
}

// ─── E-Mail Builders (i18n) ────────────────────────────────────────────────

const EMAIL_TEXTS: Record<Lang, {
  // Confirmation
  confGreeting: (name: string) => string;
  confBooked: string;
  confStorageYes: string;
  confStorageNo: string;
  confRemarks: string;
  confFooter: string;
  confCancelBtn: string;
  confCancelHint: string;
  confSubject: (service: string, date: string) => string;
  confTitle: string;
  // Cancellation
  cancelGreeting: (name: string) => string;
  cancelText: string;
  cancelNotice: string;
  cancelRebook: string;
  cancelFooter: string;
  cancelSubject: (date: string) => string;
  cancelTitle: string;
  // Reschedule
  rescGreeting: (name: string) => string;
  rescText: string;
  rescOld: string;
  rescNew: string;
  rescFooter: string;
  rescSubject: (date: string) => string;
  rescTitle: string;
  // Reminder
  remGreeting: (name: string) => string;
  remText: string;
  remStorageYes: string;
  remStorageNo: string;
  remClosing: string;
  remCancelLink: string;
  remSubject: (time: string, service: string) => string;
  remTitle: string;
}> = {
  de: {
    confGreeting: (n) => `Guten Tag <strong>${n}</strong>,`,
    confBooked: "Ihr Termin wurde erfolgreich gebucht. Hier sind die Details:",
    confStorageYes: "&#x2705; Ihre Räder/Reifen sind bei uns eingelagert und werden bereitgestellt.",
    confStorageNo: "&#x1F4E6; Bitte bringen Sie Ihre Räder/Reifen zum Termin mit.",
    confRemarks: "Ihre Bemerkung:",
    confFooter: "Bei Fragen erreichen Sie uns jederzeit. Wir freuen uns auf Ihren Besuch!",
    confCancelBtn: "Termin stornieren",
    confCancelHint: "Falls Sie den Termin nicht wahrnehmen können, nutzen Sie bitte diesen Link.",
    confSubject: (s, d) => `Terminbestätigung – ${s} am ${d}`,
    confTitle: "Terminbestätigung",
    cancelGreeting: (n) => `Guten Tag <strong>${n}</strong>,`,
    cancelText: "Wir müssen Ihnen leider mitteilen, dass Ihr folgender Termin storniert wurde:",
    cancelNotice: "&#x274C; Dieser Termin wurde storniert. Bitte buchen Sie bei Bedarf einen neuen Termin über unsere Website.",
    cancelRebook: "Neuen Termin buchen",
    cancelFooter: "Bei Fragen erreichen Sie uns jederzeit.",
    cancelSubject: (d) => `Terminstornierung – ${d}`,
    cancelTitle: "Terminstornierung",
    rescGreeting: (n) => `Guten Tag <strong>${n}</strong>,`,
    rescText: "Ihr Termin wurde verschoben. Bitte beachten Sie die neuen Details:",
    rescOld: "Alter Termin",
    rescNew: "Neuer Termin",
    rescFooter: "Bei Fragen erreichen Sie uns jederzeit.",
    rescSubject: (d) => `Terminverschiebung – Neuer Termin: ${d}`,
    rescTitle: "Terminverschiebung",
    remGreeting: (n) => `Guten Tag <strong>${n}</strong>,`,
    remText: "Wir erinnern Sie an Ihren <strong>morgigen Termin</strong> bei der Züri Garage:",
    remStorageYes: "&#x2705; Ihre Räder/Reifen liegen bei uns bereit.",
    remStorageNo: "&#x1F4E6; Bitte denken Sie daran, Ihre Räder/Reifen mitzubringen.",
    remClosing: "Wir freuen uns auf Ihren Besuch!",
    remCancelLink: "Termin stornieren",
    remSubject: (t, s) => `Terminerinnerung – Morgen ${t} Uhr: ${s}`,
    remTitle: "Terminerinnerung",
  },
  fr: {
    confGreeting: (n) => `Bonjour <strong>${n}</strong>,`,
    confBooked: "Votre rendez-vous a été réservé avec succès. Voici les détails :",
    confStorageYes: "&#x2705; Vos roues/pneus sont entreposés chez nous et seront préparés.",
    confStorageNo: "&#x1F4E6; Veuillez apporter vos roues/pneus au rendez-vous.",
    confRemarks: "Votre remarque :",
    confFooter: "N'hésitez pas à nous contacter pour toute question. Au plaisir de vous accueillir !",
    confCancelBtn: "Annuler le rendez-vous",
    confCancelHint: "Si vous ne pouvez pas vous présenter, veuillez utiliser ce lien.",
    confSubject: (s, d) => `Confirmation de rendez-vous – ${s} le ${d}`,
    confTitle: "Confirmation de rendez-vous",
    cancelGreeting: (n) => `Bonjour <strong>${n}</strong>,`,
    cancelText: "Nous avons le regret de vous informer que votre rendez-vous suivant a été annulé :",
    cancelNotice: "&#x274C; Ce rendez-vous a été annulé. Veuillez réserver un nouveau rendez-vous via notre site web si nécessaire.",
    cancelRebook: "Réserver un nouveau rendez-vous",
    cancelFooter: "N'hésitez pas à nous contacter pour toute question.",
    cancelSubject: (d) => `Annulation du rendez-vous – ${d}`,
    cancelTitle: "Annulation du rendez-vous",
    rescGreeting: (n) => `Bonjour <strong>${n}</strong>,`,
    rescText: "Votre rendez-vous a été reporté. Veuillez noter les nouveaux détails :",
    rescOld: "Ancien rendez-vous",
    rescNew: "Nouveau rendez-vous",
    rescFooter: "N'hésitez pas à nous contacter pour toute question.",
    rescSubject: (d) => `Report du rendez-vous – Nouveau rendez-vous : ${d}`,
    rescTitle: "Report du rendez-vous",
    remGreeting: (n) => `Bonjour <strong>${n}</strong>,`,
    remText: "Nous vous rappelons votre <strong>rendez-vous de demain</strong> chez Züri Garage :",
    remStorageYes: "&#x2705; Vos roues/pneus sont prêts chez nous.",
    remStorageNo: "&#x1F4E6; N'oubliez pas d'apporter vos roues/pneus.",
    remClosing: "Nous nous réjouissons de vous accueillir !",
    remCancelLink: "Annuler le rendez-vous",
    remSubject: (t, s) => `Rappel de rendez-vous – Demain ${t} h : ${s}`,
    remTitle: "Rappel de rendez-vous",
  },
  en: {
    confGreeting: (n) => `Dear <strong>${n}</strong>,`,
    confBooked: "Your appointment has been successfully booked. Here are the details:",
    confStorageYes: "&#x2705; Your wheels/tires are stored with us and will be prepared.",
    confStorageNo: "&#x1F4E6; Please bring your wheels/tires to the appointment.",
    confRemarks: "Your remarks:",
    confFooter: "Feel free to contact us with any questions. We look forward to seeing you!",
    confCancelBtn: "Cancel appointment",
    confCancelHint: "If you cannot attend, please use this link.",
    confSubject: (s, d) => `Appointment Confirmation – ${s} on ${d}`,
    confTitle: "Appointment Confirmation",
    cancelGreeting: (n) => `Dear <strong>${n}</strong>,`,
    cancelText: "We regret to inform you that your following appointment has been cancelled:",
    cancelNotice: "&#x274C; This appointment has been cancelled. Please book a new appointment via our website if needed.",
    cancelRebook: "Book new appointment",
    cancelFooter: "Feel free to contact us with any questions.",
    cancelSubject: (d) => `Appointment Cancellation – ${d}`,
    cancelTitle: "Appointment Cancellation",
    rescGreeting: (n) => `Dear <strong>${n}</strong>,`,
    rescText: "Your appointment has been rescheduled. Please note the new details:",
    rescOld: "Previous appointment",
    rescNew: "New appointment",
    rescFooter: "Feel free to contact us with any questions.",
    rescSubject: (d) => `Appointment Rescheduled – New date: ${d}`,
    rescTitle: "Appointment Rescheduled",
    remGreeting: (n) => `Dear <strong>${n}</strong>,`,
    remText: "This is a reminder about your <strong>appointment tomorrow</strong> at Züri Garage:",
    remStorageYes: "&#x2705; Your wheels/tires are ready for you at our facility.",
    remStorageNo: "&#x1F4E6; Please remember to bring your wheels/tires.",
    remClosing: "We look forward to seeing you!",
    remCancelLink: "Cancel appointment",
    remSubject: (t, s) => `Appointment Reminder – Tomorrow at ${t}: ${s}`,
    remTitle: "Appointment Reminder",
  },
  it: {
    confGreeting: (n) => `Buongiorno <strong>${n}</strong>,`,
    confBooked: "Il vostro appuntamento è stato prenotato con successo. Ecco i dettagli:",
    confStorageYes: "&#x2705; Le vostre ruote/pneumatici sono depositati presso di noi e saranno preparati.",
    confStorageNo: "&#x1F4E6; Vi preghiamo di portare le vostre ruote/pneumatici all'appuntamento.",
    confRemarks: "Le vostre osservazioni:",
    confFooter: "Per qualsiasi domanda non esitate a contattarci. Non vediamo l'ora di accogliervi!",
    confCancelBtn: "Annullare l'appuntamento",
    confCancelHint: "Se non potete presentarvi, vi preghiamo di utilizzare questo link.",
    confSubject: (s, d) => `Conferma appuntamento – ${s} il ${d}`,
    confTitle: "Conferma appuntamento",
    cancelGreeting: (n) => `Buongiorno <strong>${n}</strong>,`,
    cancelText: "Siamo spiacenti di informarvi che il seguente appuntamento è stato cancellato:",
    cancelNotice: "&#x274C; Questo appuntamento è stato cancellato. Vi preghiamo di prenotare un nuovo appuntamento tramite il nostro sito web se necessario.",
    cancelRebook: "Prenotare nuovo appuntamento",
    cancelFooter: "Per qualsiasi domanda non esitate a contattarci.",
    cancelSubject: (d) => `Cancellazione appuntamento – ${d}`,
    cancelTitle: "Cancellazione appuntamento",
    rescGreeting: (n) => `Buongiorno <strong>${n}</strong>,`,
    rescText: "Il vostro appuntamento è stato spostato. Vi preghiamo di prendere nota dei nuovi dettagli:",
    rescOld: "Vecchio appuntamento",
    rescNew: "Nuovo appuntamento",
    rescFooter: "Per qualsiasi domanda non esitate a contattarci.",
    rescSubject: (d) => `Spostamento appuntamento – Nuovo appuntamento: ${d}`,
    rescTitle: "Spostamento appuntamento",
    remGreeting: (n) => `Buongiorno <strong>${n}</strong>,`,
    remText: "Vi ricordiamo il vostro <strong>appuntamento di domani</strong> presso Züri Garage:",
    remStorageYes: "&#x2705; Le vostre ruote/pneumatici sono pronti presso di noi.",
    remStorageNo: "&#x1F4E6; Vi preghiamo di ricordare di portare le vostre ruote/pneumatici.",
    remClosing: "Non vediamo l'ora di accogliervi!",
    remCancelLink: "Annullare l'appuntamento",
    remSubject: (t, s) => `Promemoria appuntamento – Domani alle ${t}: ${s}`,
    remTitle: "Promemoria appuntamento",
  },
};

// ─── E-Mail Builders ────────────────────────────────────────────────────────

export async function buildConfirmationEmail(details: EmailBookingDetails): Promise<{ subject: string; html: string }> {
  const lang = getLang(details);
  const t = EMAIL_TEXTS[lang];

  const storageHint = details.hasStorage
    ? `<p style="margin:16px 0 0;padding:12px 16px;background-color:#ecfdf5;border-radius:8px;color:#065f46;font-size:13px;">
        ${t.confStorageYes}
      </p>`
    : `<p style="margin:16px 0 0;padding:12px 16px;background-color:#fef3c7;border-radius:8px;color:#92400e;font-size:13px;">
        ${t.confStorageNo}
      </p>`;

  const remarksHtml = details.customerRemarks
    ? `<p style="margin:12px 0 0;padding:12px 16px;background-color:#f4f4f5;border-radius:8px;color:#52525b;font-size:13px;">
        <strong>${t.confRemarks}</strong> ${details.customerRemarks}
      </p>`
    : "";

  const content = `
    <p style="margin:0;color:#1c1c1e;font-size:15px;">
      ${t.confGreeting(details.customerName)}
    </p>
    <p style="margin:12px 0 0;color:#52525b;font-size:14px;">
      ${t.confBooked}
    </p>
    ${buildDetailTable(details)}
    ${storageHint}
    ${remarksHtml}
    <p style="margin:20px 0 0;color:#52525b;font-size:13px;">
      ${t.confFooter}
    </p>
    ${details.cancellationToken ? `
    <p style="margin:20px 0 0;text-align:center;">
      <a href="${buildCancelLinkEmail(details.cancellationToken)}" style="display:inline-block;padding:10px 24px;background-color:#ef4444;color:#ffffff;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600;">
        ${t.confCancelBtn}
      </a>
    </p>
    <p style="margin:8px 0 0;text-align:center;color:#a1a1aa;font-size:11px;">
      ${t.confCancelHint}
    </p>` : ""}`;

  return {
    subject: t.confSubject(formatServiceType(details.serviceType, lang), formatDateDisplay(details.date, lang)),
    html: await buildEmailLayout(t.confTitle, content, lang),
  };
}

export async function buildCancellationEmail(details: EmailBookingDetails): Promise<{ subject: string; html: string }> {
  const lang = getLang(details);
  const t = EMAIL_TEXTS[lang];

  const content = `
    <p style="margin:0;color:#1c1c1e;font-size:15px;">
      ${t.cancelGreeting(details.customerName)}
    </p>
    <p style="margin:12px 0 0;color:#52525b;font-size:14px;">
      ${t.cancelText}
    </p>
    ${buildDetailTable(details, { showVehicle: false })}
    <p style="margin:16px 0 0;padding:12px 16px;background-color:#fef2f2;border-radius:8px;color:#991b1b;font-size:13px;">
      ${t.cancelNotice}
    </p>
    <p style="margin:20px 0 0;text-align:center;">
      <a href="https://www.zuerigarage.ch" style="display:inline-block;padding:12px 28px;background-color:#1c1c1e;color:#ffffff;text-decoration:none;border-radius:8px;font-size:14px;font-weight:600;">
        ${t.cancelRebook}
      </a>
    </p>
    <p style="margin:20px 0 0;color:#52525b;font-size:13px;">
      ${t.cancelFooter}
    </p>`;

  return {
    subject: t.cancelSubject(formatDateDisplay(details.date, lang)),
    html: await buildEmailLayout(t.cancelTitle, content, lang),
  };
}

export async function buildRescheduleEmail(
  details: EmailBookingDetails,
  newDate: string,
  newTimeSlot: string
): Promise<{ subject: string; html: string }> {
  const lang = getLang(details);
  const t = EMAIL_TEXTS[lang];
  const uhr = lang === "de" ? " Uhr" : lang === "fr" ? " h" : "";

  const content = `
    <p style="margin:0;color:#1c1c1e;font-size:15px;">
      ${t.rescGreeting(details.customerName)}
    </p>
    <p style="margin:12px 0 0;color:#52525b;font-size:14px;">
      ${t.rescText}
    </p>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;">
      <tr>
        <td width="48%" style="padding:12px 16px;background-color:#fef2f2;border-radius:8px;vertical-align:top;">
          <p style="margin:0;color:#991b1b;font-size:12px;font-weight:600;text-transform:uppercase;">${t.rescOld}</p>
          <p style="margin:6px 0 0;color:#1c1c1e;font-size:14px;font-weight:500;">
            &#x1F4C5; ${formatDateDisplay(details.date, lang)}<br>
            &#x1F550; ${details.timeSlot}${uhr}
          </p>
        </td>
        <td width="4%" style="text-align:center;vertical-align:middle;font-size:20px;color:#a1a1aa;">
          &#x27A1;
        </td>
        <td width="48%" style="padding:12px 16px;background-color:#ecfdf5;border-radius:8px;vertical-align:top;">
          <p style="margin:0;color:#065f46;font-size:12px;font-weight:600;text-transform:uppercase;">${t.rescNew}</p>
          <p style="margin:6px 0 0;color:#1c1c1e;font-size:14px;font-weight:500;">
            &#x1F4C5; ${formatDateDisplay(newDate, lang)}<br>
            &#x1F550; ${newTimeSlot}${uhr}
          </p>
        </td>
      </tr>
    </table>
    ${buildDetailTable(details, { showVehicle: false })}
    <p style="margin:20px 0 0;color:#52525b;font-size:13px;">
      ${t.rescFooter}
    </p>`;

  return {
    subject: t.rescSubject(formatDateDisplay(newDate, lang)),
    html: await buildEmailLayout(t.rescTitle, content, lang),
  };
}

export async function buildReminderEmail(details: EmailBookingDetails): Promise<{ subject: string; html: string }> {
  const lang = getLang(details);
  const t = EMAIL_TEXTS[lang];

  const storageHint = details.hasStorage
    ? `<p style="margin:16px 0 0;padding:12px 16px;background-color:#ecfdf5;border-radius:8px;color:#065f46;font-size:13px;">
        ${t.remStorageYes}
      </p>`
    : `<p style="margin:16px 0 0;padding:12px 16px;background-color:#fef3c7;border-radius:8px;color:#92400e;font-size:13px;">
        ${t.remStorageNo}
      </p>`;

  const content = `
    <p style="margin:0;color:#1c1c1e;font-size:15px;">
      ${t.remGreeting(details.customerName)}
    </p>
    <p style="margin:12px 0 0;color:#52525b;font-size:14px;">
      ${t.remText}
    </p>
    ${buildDetailTable(details)}
    ${storageHint}
    <p style="margin:20px 0 0;color:#52525b;font-size:13px;">
      ${t.remClosing}
    </p>
    ${details.cancellationToken ? `
    <p style="margin:16px 0 0;text-align:center;">
      <a href="${buildCancelLinkEmail(details.cancellationToken)}" style="color:#ef4444;font-size:12px;text-decoration:underline;">
        ${t.remCancelLink}
      </a>
    </p>` : ""}`;

  return {
    subject: t.remSubject(details.timeSlot, formatServiceType(details.serviceType, lang)),
    html: await buildEmailLayout(t.remTitle, content, lang),
  };
}

// ─── Send Functions ─────────────────────────────────────────────────────────

export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  attachments?: Array<{ filename: string; content: string; encoding?: string; contentType: string }>
): Promise<boolean> {
  const transporter = await getTransporter();
  if (!transporter) {
    console.warn("[Email] SMTP not configured, skipping email");
    return false;
  }

  try {
    const config = await getSmtpConfig();
    const fromAddr = config.fromEmail;
    await transporter.sendMail({
      from: `"${config.fromName}" <${fromAddr}>`,
      to,
      subject,
      html,
      ...(attachments?.length ? { attachments } : {}),
    });
    console.log(`[Email] Sent to ${to}: ${subject}`);
    return true;
  } catch (error) {
    console.error("[Email] Failed to send:", error);
    return false;
  }
}

/**
 * Send email with optional attachments (for ICS calendar files etc.)
 */
export async function sendEmailWithAttachment(
  to: string,
  subject: string,
  html: string,
  attachments?: Array<{ filename: string; content: string; contentType: string }>
): Promise<boolean> {
  const transporter = await getTransporter();
  if (!transporter) {
    console.warn("[Email] SMTP not configured, skipping email");
    return false;
  }

  try {
    const config = await getSmtpConfig();
    const fromAddr = config.fromEmail;
    await transporter.sendMail({
      from: `"${config.fromName}" <${fromAddr}>`,
      to,
      subject,
      html,
      attachments: attachments?.map(a => ({
        filename: a.filename,
        content: a.content,
        contentType: a.contentType,
      })),
    });
    console.log(`[Email] Sent to ${to}: ${subject}`);
    return true;
  } catch (error) {
    console.error("[Email] Failed to send:", error);
    return false;
  }
}

// ─── Invitation Email ───────────────────────────────────────────────────────────

interface InvitationEmailDetails {
  recipientName: string;
  inviterName: string;
  roleLabel: string;
  inviteUrl: string;
  expiryDate: string;
}

export async function buildInvitationEmail(details: InvitationEmailDetails): Promise<{ subject: string; html: string }> {
  const content = `
    <p style="margin:0;color:#1c1c1e;font-size:15px;">
      Guten Tag <strong>${details.recipientName}</strong>,
    </p>
    <p style="margin:12px 0 0;color:#52525b;font-size:14px;">
      <strong>${details.inviterName}</strong> hat Sie als <strong>${details.roleLabel}</strong> zum Team der Züri Garage eingeladen.
    </p>
    <p style="margin:16px 0 0;padding:12px 16px;background-color:#eff6ff;border-radius:8px;color:#1e40af;font-size:13px;">
      &#x1F511; <strong>Ihre Rolle:</strong> ${details.roleLabel}
    </p>
    <p style="margin:20px 0 0;text-align:center;">
      <a href="${details.inviteUrl}" style="display:inline-block;padding:14px 32px;background-color:#1c1c1e;color:#ffffff;text-decoration:none;border-radius:8px;font-size:15px;font-weight:600;">
        Einladung annehmen
      </a>
    </p>
    <p style="margin:16px 0 0;text-align:center;color:#a1a1aa;font-size:12px;">
      Klicken Sie auf den Button, um sich anzumelden und Ihren Zugang zu aktivieren.
    </p>
    <p style="margin:20px 0 0;padding:12px 16px;background-color:#fef3c7;border-radius:8px;color:#92400e;font-size:12px;">
      &#x23F3; Diese Einladung ist gültig bis <strong>${details.expiryDate}</strong>.
    </p>
    <p style="margin:16px 0 0;color:#a1a1aa;font-size:11px;">
      Falls der Button nicht funktioniert, kopieren Sie diesen Link in Ihren Browser:<br>
      <a href="${details.inviteUrl}" style="color:#1c1c1e;word-break:break-all;">${details.inviteUrl}</a>
    </p>`;

  return {
    subject: `Einladung zum Züri Garage Team – ${details.roleLabel}`,
    html: await buildEmailLayout("Team-Einladung", content),
  };
}

// ─── High-Level Functions ───────────────────────────────────────────────────────

export async function sendBookingConfirmationEmail(details: EmailBookingDetails): Promise<boolean> {
  const { subject, html } = await buildConfirmationEmail(details);
  return sendEmail(details.customerEmail, subject, html);
}

export async function sendCancellationEmail(details: EmailBookingDetails): Promise<boolean> {
  const { subject, html } = await buildCancellationEmail(details);
  return sendEmail(details.customerEmail, subject, html);
}

export async function sendRescheduleEmail(
  details: EmailBookingDetails,
  newDate: string,
  newTimeSlot: string
): Promise<boolean> {
  const { subject, html } = await buildRescheduleEmail(details, newDate, newTimeSlot);
  return sendEmail(details.customerEmail, subject, html);
}

export async function sendReminderEmail(details: EmailBookingDetails): Promise<boolean> {
  const { subject, html } = await buildReminderEmail(details);
  return sendEmail(details.customerEmail, subject, html);
}

/**
 * Send a custom email to a customer (freetext or template-based).
 * Used from the customer detail page in the dashboard.
 */
export async function sendCustomerEmail(
  to: string,
  subject: string,
  body: string,
  attachments?: Array<{ filename: string; content: string; contentType: string }>
): Promise<boolean> {
  // Wrap the body in the standard email layout
  const content = `
    <div style="color:#1c1c1e;font-size:14px;line-height:1.6;white-space:pre-wrap;">
      ${body.replace(/\n/g, "<br>")}
    </div>
    ${attachments?.length ? `<p style="margin:16px 0 0;color:#71717a;font-size:12px;">&#x1F4CE; ${attachments.length} Anhang${attachments.length > 1 ? "\u00e4nge" : ""} beigef\u00fcgt</p>` : ""}
    <p style="margin:24px 0 0;color:#a1a1aa;font-size:11px;text-align:center;">
      Diese E-Mail wurde von Z\u00fcri Garage AG gesendet.
    </p>`;
  const html = await buildEmailLayout(subject, content);
  // Pass attachments with encoding set to base64
  const emailAttachments = attachments?.map(a => ({
    filename: a.filename,
    content: a.content,
    encoding: "base64" as const,
    contentType: a.contentType,
  }));
  return sendEmail(to, subject, html, emailAttachments);
}
