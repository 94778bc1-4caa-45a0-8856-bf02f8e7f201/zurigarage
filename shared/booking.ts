/** Service types available for booking */
export const SERVICE_TYPES = {
  reifenmontage: "Reifenmontage",
  raedermontage: "Rädermontage",
} as const;

export type ServiceType = keyof typeof SERVICE_TYPES;

/** Appointment status */
export const APPOINTMENT_STATUS = {
  confirmed: "Bestätigt",
  cancelled: "Storniert",
  completed: "Abgeschlossen",
} as const;

export type AppointmentStatus = keyof typeof APPOINTMENT_STATUS;

/** Vehicle types available for selection */
export const VEHICLE_TYPES = {
  limousine: "Limousine",
  suv: "SUV / Geländewagen",
  kombi: "Kombi",
  kleinwagen: "Kleinwagen",
  van: "Van / Minibus",
  sportwagen: "Sportwagen",
  lieferwagen: "Lieferwagen",
  andere: "Andere",
} as const;

export type VehicleType = keyof typeof VEHICLE_TYPES;

/** Felgentyp */
export const RIM_TYPES = {
  stahlfelgen: "Stahlfelgen",
  alufelgen: "Alufelgen",
} as const;

export type RimType = keyof typeof RIM_TYPES;

/** Reifenherkunft - ob eingelagert oder extern */
export const TIRE_SOURCE = {
  eingelagert: "Bei uns eingelagert / zu uns gebracht",
  extern: "Extern mitgebracht / von extern bestellt",
} as const;

export type TireSource = keyof typeof TIRE_SOURCE;

/**
 * Preise von zurigarage.info/unsere-preise/ (Stand 01.04.2026)
 * Alle Preise inkl. 8.1% MwSt.
 */

// KOMPLETTRADWECHSEL (Rädermontage) - pro Rad inkl. Auswuchten der Vorderräder
export const PRICES_RAEDERMONTAGE = {
  stahlfelgen: { price: 23.00, label: "Stahlfelgen alle Dimensionen", unit: "pro Rad" },
  alufelgen: { price: 25.00, label: "Alufelgen alle Dimensionen", unit: "pro Rad" },
} as const;

// REIFENWECHSEL (Reifenmontage) - pro Reifen inkl. Auswuchten und Gummiventil
// Eingelagerte / zu uns gebrachte / von uns bestellte Reifen
export const PRICES_REIFENMONTAGE_EINGELAGERT = {
  stahlfelgen_alle: { price: 25.00, label: "Stahlfelgen alle Dimensionen", runflat: 35.00, unit: "pro Reifen" },
  alufelgen_bis_17: { price: 29.00, label: "Alufelgen bis 17 Zoll", runflat: 31.00, unit: "pro Reifen" },
  alufelgen_ab_18: { price: 45.00, label: "Alufelgen ab 18 Zoll", runflat: 15.00, unit: "pro Reifen" },
} as const;

// Extern mitgebrachte / von extern bestellte Neureifen
export const PRICES_REIFENMONTAGE_EXTERN = {
  stahlfelgen_alle: { price: 45.00, label: "Stahlfelgen alle Dimensionen", runflat: 30.00, unit: "pro Reifen" },
  alufelgen_alle: { price: 55.00, label: "Alufelgen alle Dimensionen", runflat: 20.00, unit: "pro Reifen" },
} as const;

// Zusatzleistungen
export const PRICES_EXTRAS = {
  rdc_kalibrierung: { price: 10.00, label: "RDC-Kalibrierung pro Reifendrucksensor" },
  radwaesche: { price: 15.00, label: "Radwäsche (pro Komplettrad)" },
  einlagerung: { price: 25.00, label: "Einlagerung (pro Rad/Reifen, 6 Monate)" },
  entsorgung: { price: 16.50, label: "Entsorgung exkl. Felge (pro Stück)" },
} as const;

/** Grössenoptionen für Reifenmontage */
export type ReifenmontageOption = "stahlfelgen_alle" | "alufelgen_bis_17" | "alufelgen_ab_18";
export type ReifenmontageExternOption = "stahlfelgen_alle" | "alufelgen_alle";

/**
 * Berechne den Preis für eine Buchung
 */
export function calculatePrice(params: {
  serviceType: ServiceType;
  rimType?: RimType;
  tireSource?: TireSource;
  sizeCategory?: string; // "bis_17" | "ab_18" for Reifenmontage Alu
  isRunflat?: boolean;
  wheelCount?: number; // default 4
}): { pricePerUnit: number; totalPrice: number; label: string; runflatExtra: number } {
  const count = params.wheelCount ?? 4;

  if (params.serviceType === "raedermontage") {
    // Komplettradwechsel
    const rimKey = params.rimType ?? "stahlfelgen";
    const priceInfo = PRICES_RAEDERMONTAGE[rimKey];
    return {
      pricePerUnit: priceInfo.price,
      totalPrice: priceInfo.price * count,
      label: `${priceInfo.label} (${priceInfo.unit})`,
      runflatExtra: 0,
    };
  }

  // Reifenmontage
  const source = params.tireSource ?? "eingelagert";

  if (source === "eingelagert") {
    let key: ReifenmontageOption = "stahlfelgen_alle";
    if (params.rimType === "alufelgen") {
      key = params.sizeCategory === "ab_18" ? "alufelgen_ab_18" : "alufelgen_bis_17";
    }
    const priceInfo = PRICES_REIFENMONTAGE_EINGELAGERT[key];
    const runflatExtra = params.isRunflat ? priceInfo.runflat : 0;
    return {
      pricePerUnit: priceInfo.price,
      totalPrice: (priceInfo.price + runflatExtra) * count,
      label: `${priceInfo.label} (${priceInfo.unit})`,
      runflatExtra: runflatExtra * count,
    };
  } else {
    // Extern
    let key: ReifenmontageExternOption = "stahlfelgen_alle";
    if (params.rimType === "alufelgen") {
      key = "alufelgen_alle";
    }
    const priceInfo = PRICES_REIFENMONTAGE_EXTERN[key];
    const runflatExtra = params.isRunflat ? priceInfo.runflat : 0;
    return {
      pricePerUnit: priceInfo.price,
      totalPrice: (priceInfo.price + runflatExtra) * count,
      label: `${priceInfo.label} (${priceInfo.unit})`,
      runflatExtra: runflatExtra * count,
    };
  }
}

/** Common tire sizes for quick selection */
export const COMMON_TIRE_SIZES = [
  "155/65 R14",
  "175/65 R14",
  "185/65 R15",
  "195/65 R15",
  "205/55 R16",
  "205/60 R16",
  "215/55 R17",
  "225/45 R17",
  "225/50 R17",
  "225/45 R18",
  "235/45 R18",
  "245/40 R18",
  "245/45 R19",
  "255/35 R19",
  "255/40 R20",
  "275/35 R20",
] as const;

/** Default business hours for Monday-Friday */
export const DEFAULT_BUSINESS_HOURS = {
  openTime: "07:30",
  closeTime: "17:00",
  slotDuration: 60, // 60 minutes = 1 hour per slot
  maxPerSlot: 1, // Only 1 booking per slot
} as const;

/**
 * Zürich canton public holidays - computed for any year.
 * Fixed holidays + Easter-based movable holidays.
 */
export function getZurichHolidays(year: number): { date: string; name: string }[] {
  // Easter calculation using Anonymous Gregorian algorithm
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=March, 4=April
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  const easterDate = new Date(year, month - 1, day);

  function addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }

  function formatDate(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  // Sechseläuten: third Monday in April (Stadt Zürich local holiday)
  const aprilFirst = new Date(year, 3, 1);
  const aprilFirstDay = aprilFirst.getDay();
  const firstMondayApril = aprilFirstDay <= 1 ? 1 + (1 - aprilFirstDay) : 1 + (8 - aprilFirstDay);
  const thirdMondayApril = firstMondayApril + 14;

  // Knabenschiessen: second Monday in September (Stadt Zürich local holiday)
  const septFirst = new Date(year, 8, 1);
  const septFirstDay = septFirst.getDay();
  const firstMondaySept = septFirstDay <= 1 ? 1 + (1 - septFirstDay) : 1 + (8 - septFirstDay);
  const secondMondaySept = firstMondaySept + 7;

  const karfreitag = addDays(easterDate, -2);
  const ostermontag = addDays(easterDate, 1);
  const auffahrt = addDays(easterDate, 39);
  const pfingstmontag = addDays(easterDate, 49);

  return [
    { date: `${year}-01-01`, name: "Neujahr" },
    { date: `${year}-01-02`, name: "Berchtoldstag" },
    { date: formatDate(karfreitag), name: "Karfreitag" },
    { date: formatDate(ostermontag), name: "Ostermontag" },
    { date: `${year}-05-01`, name: "Tag der Arbeit" },
    { date: formatDate(auffahrt), name: "Auffahrt" },
    { date: formatDate(pfingstmontag), name: "Pfingstmontag" },
    { date: `${year}-08-01`, name: "Bundesfeier" },
    { date: `${year}-12-25`, name: "Weihnachtstag" },
    { date: `${year}-12-26`, name: "Stephanstag" },
    // Local Zürich holidays
    { date: `${year}-04-${String(thirdMondayApril).padStart(2, "0")}`, name: "Sechseläuten" },
    { date: `${year}-09-${String(secondMondaySept).padStart(2, "0")}`, name: "Knabenschiessen" },
  ];
}

/** Check if a date string (YYYY-MM-DD) is a Zürich holiday */
export function isZurichHoliday(dateStr: string): { isHoliday: boolean; name?: string } {
  const year = parseInt(dateStr.substring(0, 4));
  const holidays = getZurichHolidays(year);
  const found = holidays.find(h => h.date === dateStr);
  return found ? { isHoliday: true, name: found.name } : { isHoliday: false };
}

/** Check if a date is a weekend (Saturday=6, Sunday=0) */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

/**
 * Get current date and time in Swiss timezone (Europe/Zurich).
 * This ensures consistent behavior regardless of server/client timezone.
 */
export function getSwissNow(): Date {
  const now = new Date();
  // Create a date string in Swiss timezone
  const swissStr = now.toLocaleString('en-US', { timeZone: 'Europe/Zurich' });
  return new Date(swissStr);
}

/** Get today's date string in Swiss timezone (YYYY-MM-DD) */
export function getSwissToday(): string {
  const swiss = getSwissNow();
  return `${swiss.getFullYear()}-${String(swiss.getMonth() + 1).padStart(2, '0')}-${String(swiss.getDate()).padStart(2, '0')}`;
}

/** Get current time in Swiss timezone as HH:MM */
export function getSwissTime(): string {
  const swiss = getSwissNow();
  return `${String(swiss.getHours()).padStart(2, '0')}:${String(swiss.getMinutes()).padStart(2, '0')}`;
}

/** Check if a date string (YYYY-MM-DD) is in the past (Swiss time) */
export function isDateInPast(dateStr: string): boolean {
  const today = getSwissToday();
  return dateStr < today;
}

/** Check if a time slot on today's date has already passed (Swiss time) */
export function isTimeSlotPassed(timeSlot: string): boolean {
  const currentTime = getSwissTime();
  return timeSlot <= currentTime;
}

/**
 * Calculate the earliest allowed booking date for stored tires.
 * Stored tires are kept externally, so we need 72 business hours (= 3 full working days)
 * to retrieve them. If the request is made on a Friday evening, Saturday, Sunday,
 * or a Zürich holiday, the countdown starts on the next business day.
 *
 * @param fromDate - The date from which to calculate (typically today in Swiss time)
 * @returns The earliest allowed booking date as YYYY-MM-DD string
 */
export function getEarliestStorageBookingDate(fromDate?: Date): string {
  // Use Swiss time if no date provided
  const now = fromDate || getSwissNow();
  const hours = now.getHours();
  
  // Start counting from today or next business day
  let current = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  // If it's after 12:00 (noon), the current day doesn't count as a full working day
  // So we start from the next day
  if (hours >= 12) {
    current.setDate(current.getDate() + 1);
  }
  
  // We need 3 full business days for retrieval (72h Werktage)
  let businessDaysNeeded = 3;
  
  while (businessDaysNeeded > 0) {
    // Skip to next day
    current.setDate(current.getDate() + 1);
    
    // Check if it's a business day (not weekend, not holiday)
    const dateStr = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
    const dayOfWeek = current.getDay();
    const isWeekendDay = dayOfWeek === 0 || dayOfWeek === 6;
    const { isHoliday } = isZurichHoliday(dateStr);
    
    if (!isWeekendDay && !isHoliday) {
      businessDaysNeeded--;
    }
  }
  
  // Now 'current' is the day after 2 business days of retrieval
  // But the booking can be ON this day (the 2nd business day is the retrieval completion)
  // Actually, we need the tires to be available, so the earliest booking is the day AFTER
  // 2 business days. Let's find the next business day.
  
  // The current date is already a business day (we stopped counting on one)
  // So the earliest booking date is this day
  const result = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, "0")}-${String(current.getDate()).padStart(2, "0")}`;
  return result;
}

/**
 * Check if a given date is before the earliest allowed storage booking date.
 * Used for validation in both frontend and backend.
 */
export function isDateBeforeStorageMinimum(dateStr: string, fromDate?: Date): boolean {
  const earliest = getEarliestStorageBookingDate(fromDate);
  return dateStr < earliest;
}

/** Einlagerung Vorteile für Upselling */
export const EINLAGERUNG_VORTEILE = [
  "Professionelle Lagerung in klimatisiertem Raum",
  "Schutz vor Feuchtigkeit, Sonne und Beschädigung",
  "Regelmässige Kontrolle des Reifenzustands",
  "Kein Platzbedarf bei Ihnen zu Hause oder in der Garage",
  "Schnellerer Reifenwechsel – Ihre Reifen sind bereits vor Ort",
  "Günstiger Montagepreis bei eingelagerten Reifen",
] as const;
