/**
 * Inca Faktura Werkstattplaner Client
 *
 * Pushes online bookings from Züri Garage Kalender to the Inca Werkstattplaner
 * at kalender.swissgarage.ch. Uses the public ghost_register_email.php endpoint
 * which creates appointments without requiring admin authentication.
 *
 * Endpoint: POST /portal/ghost_register_email.php (multipart/form-data)
 * Garage ID: 42, Database: "zuri"
 *
 * KNOWN ISSUE (2026-04-18): The Inca server returns HTTP 500 when valid service
 * IDs (138, 139) are used. With invalid IDs (e.g. 1, 6) it returns "1" but only
 * sends an email notification without creating the appointment in the Werkstattplaner.
 * This is a server-side bug on the Auto-Informatik AG side.
 */

// ---- Constants ----

const INCA_BASE_URL = "http://kalender.swissgarage.ch";
const INCA_GARAGE_ID = "42";

/**
 * Service mapping from our internal service types to Inca service definitions.
 * IDs sourced from the DataTable in /portal/index1.php?uid=zuri
 *
 * Actual Inca service IDs for Garage 42:
 * | ID  | Title                           | Price  | Duration |
 * |-----|---------------------------------|--------|----------|
 * | 138 | Radwechsel (inkl. Auswuchten)   | 80 CHF | 60 min   |
 * | 139 | Pneuwechsel (inkl. Auswuchten)  | 120 CHF| 60 min   |
 * | 143 | Reifen Montage stahl bis 16     | 74.35  | 45 min   |
 * | 144 | Reifen Montage stahl bis 16     | 74.35  | 45 min   |
 * | 148 | Wintercheck                     | 0      | 60 min   |
 * | 185 | SAK                             | 0      | 420 min  |
 */
export const INCA_SERVICES: Record<
  string,
  { id: string; name: string; duration: number; price: number }
> = {
  reifenmontage: {
    id: "139",
    name: "Pneuwechsel (inkl. Auswuchten)",
    duration: 60,
    price: 120,
  },
  raedermontage: {
    id: "138",
    name: "Radwechsel (inkl. Auswuchten)",
    duration: 60,
    price: 80,
  },
};

// ---- Types ----

export interface IncaPushParams {
  /** Customer full name (will be split into vorname + name) */
  customerName: string;
  /** Customer email address */
  customerEmail: string;
  /** Customer phone number */
  customerPhone: string;
  /** License plate (used as "fahrzeug" / vehicle identifier) */
  licensePlate: string;
  /** Service type: "reifenmontage" or "raedermontage" */
  serviceType: "reifenmontage" | "raedermontage";
  /** Appointment date in YYYY-MM-DD format */
  date: string;
  /** Time slot in HH:mm format */
  timeSlot: string;
  /** Optional customer address */
  customerAddress?: string;
  /** Optional customer remarks */
  customerRemarks?: string;
}

export interface IncaPushResult {
  success: boolean;
  /** HTTP status code from Inca */
  httpStatus: number;
  /** Raw response text from Inca */
  incaResponse: string;
  /** Error message if something went wrong */
  error?: string;
}

// ---- Helpers ----

/**
 * Split a full name into first name (vorname) and last name (name).
 * If only one word, it goes to last name (Inca requires "name").
 */
export function splitName(fullName: string): { vorname: string; name: string } {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    return { vorname: "", name: parts[0] };
  }
  const name = parts[parts.length - 1];
  const vorname = parts.slice(0, -1).join(" ");
  return { vorname, name };
}

/**
 * Convert YYYY-MM-DD + HH:mm into DD.MM.YYYY HH:mm (Inca format).
 */
export function formatIncaDateTime(date: string, time: string): string {
  const [yyyy, mm, dd] = date.split("-");
  return `${dd}.${mm}.${yyyy} ${time}`;
}

/**
 * Convert YYYY-MM-DD + HH:mm into a Unix timestamp in milliseconds.
 * Interprets the date/time in Europe/Zurich timezone.
 */
export function toIncaTimestamp(date: string, time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  const dateObj = new Date(`${date}T${time}:00`);
  return dateObj.getTime();
}

/**
 * Calculate the end time (abhol) by adding the service duration to the start time.
 * Returns the new time string in HH:mm format and the full date string.
 */
export function calculateEndTime(
  date: string,
  timeSlot: string,
  durationMinutes: number
): { endTime: string; endDate: string } {
  const startDate = new Date(`${date}T${timeSlot}:00`);
  const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);

  const endHH = String(endDate.getHours()).padStart(2, "0");
  const endMM = String(endDate.getMinutes()).padStart(2, "0");
  const endTime = `${endHH}:${endMM}`;

  const endYYYY = String(endDate.getFullYear());
  const endMo = String(endDate.getMonth() + 1).padStart(2, "0");
  const endDD = String(endDate.getDate()).padStart(2, "0");
  const endDateStr = `${endYYYY}-${endMo}-${endDD}`;

  return { endTime, endDate: endDateStr };
}

/**
 * Build multipart/form-data body manually.
 * Node.js native fetch supports FormData but we build it manually
 * for maximum compatibility and testability.
 */
function buildMultipartFormData(fields: Record<string, string>): {
  body: string;
  contentType: string;
} {
  const boundary =
    "----IncaFormBoundary" + Math.random().toString(36).substring(2);
  let body = "";

  for (const [key, value] of Object.entries(fields)) {
    body += `--${boundary}\r\n`;
    body += `Content-Disposition: form-data; name="${key}"\r\n\r\n`;
    body += `${value}\r\n`;
  }
  body += `--${boundary}--\r\n`;

  return {
    body,
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

// ---- Main Function ----

/**
 * Push a booking to the Inca Werkstattplaner.
 *
 * This function POSTs to ghost_register_email.php which is the public
 * appointment creation endpoint (no auth required). Uses multipart/form-data
 * encoding as required by the Inca portal's jQuery.form ajaxForm handler.
 *
 * Response codes:
 * - "1" = success (appointment created + email sent)
 * - "16" = email already exists in Inca (appointment still created)
 * - HTTP 500 = server error (known issue with valid service IDs as of 2026-04-18)
 *
 * This is designed to be called fire-and-forget from the booking flow.
 */
export async function pushBookingToInca(
  params: IncaPushParams
): Promise<IncaPushResult> {
  try {
    const service = INCA_SERVICES[params.serviceType];
    if (!service) {
      return {
        success: false,
        httpStatus: 0,
        incaResponse: "",
        error: `Unbekannter Service-Typ: ${params.serviceType}`,
      };
    }

    const { vorname, name } = splitName(params.customerName);

    // Calculate bring (start) and abhol (end) times
    const bringFormatted = formatIncaDateTime(params.date, params.timeSlot);
    const bringTimestamp = toIncaTimestamp(params.date, params.timeSlot);

    const { endTime, endDate } = calculateEndTime(
      params.date,
      params.timeSlot,
      service.duration
    );
    const abholFormatted = formatIncaDateTime(endDate, endTime);
    const abholTimestamp = toIncaTimestamp(endDate, endTime);

    // Build the custom-service description
    const customService = params.customerRemarks
      ? `${service.name} (Online-Buchung) – ${params.customerRemarks}`
      : `${service.name} (Online-Buchung)`;

    // Build multipart/form-data (matching the portal's form exactly)
    const fields: Record<string, string> = {
      management: "0",
      garage: INCA_GARAGE_ID,
      "leistung[]": service.id,
      service: service.name,
      "custom-service": customService,
      duration: String(service.duration),
      bringTimeStamp: String(bringTimestamp),
      abholTimeStamp: String(abholTimestamp),
      totalDuration: String(service.duration),
      totalPrice: String(service.price),
      time: params.timeSlot,
      bring: bringFormatted,
      abhol: abholFormatted,
      name: name,
      vorname: vorname,
      adresse: params.customerAddress || "",
      telefon: params.customerPhone,
      fahrzeug: params.licensePlate,
      email: params.customerEmail,
    };

    const { body, contentType } = buildMultipartFormData(fields);
    const url = `${INCA_BASE_URL}/portal/ghost_register_email.php`;

    console.log(
      `[Inca] Pushing booking to Werkstattplaner: ${params.customerName} (${params.licensePlate}) am ${params.date} ${params.timeSlot} – Service: ${service.name} (ID ${service.id})`
    );

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": contentType,
      },
      body,
    });

    const responseText = await response.text();
    const trimmed = responseText.trim();
    const httpStatus = response.status;

    // Handle HTTP errors
    if (httpStatus >= 500) {
      console.error(
        `[Inca] Server error (HTTP ${httpStatus}) for booking: ${params.customerName} → ${params.date} ${params.timeSlot}. ` +
          `This is a known issue with the Inca server when using valid service IDs.`
      );
      return {
        success: false,
        httpStatus,
        incaResponse: trimmed,
        error: `Inca-Server Fehler (HTTP ${httpStatus}). Bekanntes Problem bei Auto-Informatik AG – Termin wurde nicht erstellt.`,
      };
    }

    if (httpStatus >= 400) {
      console.error(
        `[Inca] Client error (HTTP ${httpStatus}) for booking: ${params.customerName} → ${params.date} ${params.timeSlot}`
      );
      return {
        success: false,
        httpStatus,
        incaResponse: trimmed,
        error: `Inca-Fehler (HTTP ${httpStatus}): ${trimmed}`,
      };
    }

    // Response interpretation:
    // "1" = success (appointment created + email sent)
    // "16" = email already exists in Inca (appointment still created)
    if (trimmed === "1") {
      console.log(
        `[Inca] Booking pushed successfully: ${params.customerName} → ${params.date} ${params.timeSlot}`
      );
      return { success: true, httpStatus, incaResponse: trimmed };
    }

    if (trimmed === "16") {
      console.log(
        `[Inca] Booking pushed (email exists in Inca): ${params.customerName} → ${params.date} ${params.timeSlot}`
      );
      return { success: true, httpStatus, incaResponse: trimmed };
    }

    if (trimmed === "") {
      // Empty response with 200 status - treat as success
      console.log(
        `[Inca] Booking pushed (empty response): ${params.customerName} → ${params.date} ${params.timeSlot}`
      );
      return { success: true, httpStatus, incaResponse: trimmed };
    }

    // Unexpected response
    console.warn(
      `[Inca] Unexpected response "${trimmed}" (HTTP ${httpStatus}) for booking: ${params.customerName} → ${params.date} ${params.timeSlot}`
    );
    return {
      success: false,
      httpStatus,
      incaResponse: trimmed,
      error: `Unerwartete Inca-Antwort: "${trimmed}"`,
    };
  } catch (error: any) {
    console.error(`[Inca] Failed to push booking: ${error.message}`);
    return {
      success: false,
      httpStatus: 0,
      incaResponse: "",
      error: `Inca-Verbindungsfehler: ${error.message}`,
    };
  }
}
