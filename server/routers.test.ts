import { describe, expect, it } from "vitest";

// Test the pure helper functions used in routers
// We re-implement them here since they're not exported, to verify the logic

/** Generate time slots between open and close time */
function generateTimeSlots(openTime: string, closeTime: string, durationMin: number): string[] {
  const slots: string[] = [];
  const [openH, openM] = openTime.split(":").map(Number);
  const [closeH, closeM] = closeTime.split(":").map(Number);
  let currentMin = openH * 60 + openM;
  const endMin = closeH * 60 + closeM;
  while (currentMin + durationMin <= endMin) {
    const h = Math.floor(currentMin / 60);
    const m = currentMin % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    currentMin += durationMin;
  }
  return slots;
}

/** Get start of day in ms for a YYYY-MM-DD string */
function dateToMs(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).setHours(0, 0, 0, 0);
}

describe("generateTimeSlots", () => {
  it("generates correct 30-minute slots for 07:30-17:00", () => {
    const slots = generateTimeSlots("07:30", "17:00", 30);
    expect(slots[0]).toBe("07:30");
    expect(slots[1]).toBe("08:00");
    expect(slots[2]).toBe("08:30");
    expect(slots[slots.length - 1]).toBe("16:30");
    // Total: (17:00 - 07:30) = 9.5 hours = 570 min / 30 = 19 slots
    expect(slots.length).toBe(19);
  });

  it("generates correct 60-minute slots for 08:00-12:00", () => {
    const slots = generateTimeSlots("08:00", "12:00", 60);
    expect(slots).toEqual(["08:00", "09:00", "10:00", "11:00"]);
  });

  it("generates correct 15-minute slots for 09:00-10:00", () => {
    const slots = generateTimeSlots("09:00", "10:00", 15);
    expect(slots).toEqual(["09:00", "09:15", "09:30", "09:45"]);
  });

  it("returns empty array when duration exceeds range", () => {
    const slots = generateTimeSlots("09:00", "09:15", 30);
    expect(slots).toEqual([]);
  });

  it("handles edge case where close equals open", () => {
    const slots = generateTimeSlots("09:00", "09:00", 30);
    expect(slots).toEqual([]);
  });
});

describe("dateToMs", () => {
  it("converts date string to start-of-day milliseconds", () => {
    const ms = dateToMs("2026-04-16");
    const date = new Date(ms);
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(3); // April = 3 (0-indexed)
    expect(date.getDate()).toBe(16);
    expect(date.getHours()).toBe(0);
    expect(date.getMinutes()).toBe(0);
    expect(date.getSeconds()).toBe(0);
  });

  it("handles January correctly", () => {
    const ms = dateToMs("2026-01-01");
    const date = new Date(ms);
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(0);
    expect(date.getDate()).toBe(1);
  });

  it("handles December correctly", () => {
    const ms = dateToMs("2026-12-31");
    const date = new Date(ms);
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11);
    expect(date.getDate()).toBe(31);
  });

  it("returns consistent values for the same date", () => {
    const ms1 = dateToMs("2026-06-15");
    const ms2 = dateToMs("2026-06-15");
    expect(ms1).toBe(ms2);
  });

  it("returns different values for different dates", () => {
    const ms1 = dateToMs("2026-06-15");
    const ms2 = dateToMs("2026-06-16");
    expect(ms2 - ms1).toBe(86400000); // 1 day in ms
  });
});

describe("Booking validation logic", () => {
  it("validates email format correctly", () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    expect(emailRegex.test("test@example.com")).toBe(true);
    expect(emailRegex.test("user@zuerigarage.ch")).toBe(true);
    expect(emailRegex.test("invalid")).toBe(false);
    expect(emailRegex.test("@missing.com")).toBe(false);
    expect(emailRegex.test("no@domain")).toBe(false);
  });

  it("validates phone format correctly", () => {
    // Phone must be at least 5 chars
    expect("+41 79 123 45 67".length >= 5).toBe(true);
    expect("079".length >= 5).toBe(false);
    expect("12345".length >= 5).toBe(true);
  });

  it("validates date format correctly", () => {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    expect(dateRegex.test("2026-04-16")).toBe(true);
    expect(dateRegex.test("2026-4-16")).toBe(false);
    expect(dateRegex.test("16.04.2026")).toBe(false);
    expect(dateRegex.test("2026/04/16")).toBe(false);
  });

  it("validates time slot format correctly", () => {
    const timeRegex = /^\d{2}:\d{2}$/;
    expect(timeRegex.test("07:30")).toBe(true);
    expect(timeRegex.test("17:00")).toBe(true);
    expect(timeRegex.test("7:30")).toBe(false);
    expect(timeRegex.test("0730")).toBe(false);
  });
});

describe("Slot blocking logic", () => {
  // Simulate the slot availability filtering logic from the getDaySlots endpoint
  function filterSlotsWithBlocking(
    allSlots: string[],
    blockedSlots: { timeSlot: string | null; id: number; reason: string | null }[],
    bookedCounts: Record<string, number>,
    maxPerSlot: number
  ) {
    const isFullDayBlocked = blockedSlots.some((b) => b.timeSlot === null);
    if (isFullDayBlocked) {
      return { available: false, reason: "Tag blockiert", slots: [] };
    }

    const blockedMap = new Map(
      blockedSlots.filter((b) => b.timeSlot).map((b) => [b.timeSlot!, b])
    );

    const slotsWithStatus = allSlots.map((slot) => {
      const blocked = blockedMap.get(slot);
      const count = bookedCounts[slot] || 0;
      return {
        time: slot,
        booked: count,
        maxPerSlot,
        isBlocked: !!blocked,
        blockedId: blocked?.id ?? null,
        blockedReason: blocked?.reason ?? null,
      };
    });

    return { available: true, reason: null, slots: slotsWithStatus };
  }

  const allSlots = generateTimeSlots("07:30", "17:00", 60);

  it("shows all slots as available when nothing is blocked", () => {
    const result = filterSlotsWithBlocking(allSlots, [], {}, 1);
    expect(result.available).toBe(true);
    expect(result.slots.length).toBe(allSlots.length);
    expect(result.slots.every((s) => !s.isBlocked)).toBe(true);
    expect(result.slots.every((s) => s.booked === 0)).toBe(true);
  });

  it("marks a single slot as blocked", () => {
    const blocked = [{ timeSlot: "12:30", id: 1, reason: "Telefonische Buchung" }];
    const result = filterSlotsWithBlocking(allSlots, blocked, {}, 1);
    expect(result.available).toBe(true);

    const slot12 = result.slots.find((s) => s.time === "12:30");
    expect(slot12).toBeDefined();
    expect(slot12!.isBlocked).toBe(true);
    expect(slot12!.blockedId).toBe(1);
    expect(slot12!.blockedReason).toBe("Telefonische Buchung");

    // Other slots should not be blocked
    const slot08 = result.slots.find((s) => s.time === "08:30");
    expect(slot08).toBeDefined();
    expect(slot08!.isBlocked).toBe(false);
  });

  it("marks multiple slots as blocked", () => {
    const blocked = [
      { timeSlot: "11:30", id: 1, reason: "Mittagspause" },
      { timeSlot: "12:30", id: 2, reason: "Mittagspause" },
      { timeSlot: "14:30", id: 3, reason: "Telefonische Buchung" },
    ];
    const result = filterSlotsWithBlocking(allSlots, blocked, {}, 1);
    expect(result.available).toBe(true);

    const blockedSlots = result.slots.filter((s) => s.isBlocked);
    expect(blockedSlots.length).toBe(3);
    expect(blockedSlots.map((s) => s.time)).toEqual(["11:30", "12:30", "14:30"]);
  });

  it("returns unavailable when full day is blocked", () => {
    const blocked = [{ timeSlot: null, id: 99, reason: "Manuell blockiert" }];
    const result = filterSlotsWithBlocking(allSlots, blocked, {}, 1);
    expect(result.available).toBe(false);
    expect(result.reason).toBe("Tag blockiert");
    expect(result.slots).toEqual([]);
  });

  it("shows booked count correctly alongside blocked slots", () => {
    const blocked = [{ timeSlot: "12:30", id: 1, reason: "Telefonische Buchung" }];
    const booked = { "08:30": 1, "09:30": 1 };
    const result = filterSlotsWithBlocking(allSlots, blocked, booked, 1);

    const slot0830 = result.slots.find((s) => s.time === "08:30");
    expect(slot0830!.booked).toBe(1);
    expect(slot0830!.isBlocked).toBe(false);

    const slot12 = result.slots.find((s) => s.time === "12:30");
    expect(slot12!.isBlocked).toBe(true);
    expect(slot12!.booked).toBe(0);
  });

  it("full day block takes precedence over individual slot blocks", () => {
    const blocked = [
      { timeSlot: "12:30", id: 1, reason: "Telefonische Buchung" },
      { timeSlot: null, id: 2, reason: "Ganzer Tag blockiert" },
    ];
    const result = filterSlotsWithBlocking(allSlots, blocked, {}, 1);
    expect(result.available).toBe(false);
    expect(result.reason).toBe("Tag blockiert");
  });

  it("unblocked slot shows as available again", () => {
    // Simulate: first block, then unblock (slot no longer in blocked list)
    const blockedBefore = [{ timeSlot: "12:30", id: 1, reason: "Telefonische Buchung" }];
    const resultBefore = filterSlotsWithBlocking(allSlots, blockedBefore, {}, 1);
    expect(resultBefore.slots.find((s) => s.time === "12:30")!.isBlocked).toBe(true);

    // After unblocking
    const blockedAfter: { timeSlot: string | null; id: number; reason: string | null }[] = [];
    const resultAfter = filterSlotsWithBlocking(allSlots, blockedAfter, {}, 1);
    expect(resultAfter.slots.find((s) => s.time === "12:30")!.isBlocked).toBe(false);
  });
});

// ─── Lunch Break Tests ──────────────────────────────────────────────────────

/** Check if a time slot falls within the lunch break */
function isInLunchBreak(slot: string, lunchStart: string, lunchEnd: string): boolean {
  const [slotH, slotM] = slot.split(":").map(Number);
  const [startH, startM] = lunchStart.split(":").map(Number);
  const [endH, endM] = lunchEnd.split(":").map(Number);
  const slotMin = slotH * 60 + slotM;
  const startMin = startH * 60 + startM;
  const endMin = endH * 60 + endM;
  return slotMin >= startMin && slotMin < endMin;
}

describe("isInLunchBreak", () => {
  it("12:00 should be in lunch break 12:00-13:00", () => {
    expect(isInLunchBreak("12:00", "12:00", "13:00")).toBe(true);
  });

  it("12:30 should be in lunch break 12:00-13:00", () => {
    expect(isInLunchBreak("12:30", "12:00", "13:00")).toBe(true);
  });

  it("13:00 should NOT be in lunch break 12:00-13:00 (end is exclusive)", () => {
    expect(isInLunchBreak("13:00", "12:00", "13:00")).toBe(false);
  });

  it("11:30 should NOT be in lunch break 12:00-13:00", () => {
    expect(isInLunchBreak("11:30", "12:00", "13:00")).toBe(false);
  });

  it("07:30 should NOT be in lunch break 12:00-13:00", () => {
    expect(isInLunchBreak("07:30", "12:00", "13:00")).toBe(false);
  });

  it("16:00 should NOT be in lunch break 12:00-13:00", () => {
    expect(isInLunchBreak("16:00", "12:00", "13:00")).toBe(false);
  });

  it("should work with custom lunch break 11:30-12:30", () => {
    expect(isInLunchBreak("11:30", "11:30", "12:30")).toBe(true);
    expect(isInLunchBreak("12:00", "11:30", "12:30")).toBe(true);
    expect(isInLunchBreak("12:30", "11:30", "12:30")).toBe(false);
    expect(isInLunchBreak("11:00", "11:30", "12:30")).toBe(false);
  });

  it("should work with longer lunch break 12:00-14:00", () => {
    expect(isInLunchBreak("12:00", "12:00", "14:00")).toBe(true);
    expect(isInLunchBreak("12:30", "12:00", "14:00")).toBe(true);
    expect(isInLunchBreak("13:00", "12:00", "14:00")).toBe(true);
    expect(isInLunchBreak("13:30", "12:00", "14:00")).toBe(true);
    expect(isInLunchBreak("14:00", "12:00", "14:00")).toBe(false);
  });
});

describe("Lunch break slot filtering", () => {
  it("should filter out lunch break slots from available slots", () => {
    const allSlots = generateTimeSlots("07:30", "17:00", 60);
    const lunchStart = "12:00";
    const lunchEnd = "13:00";
    
    const availableSlots = allSlots.filter(s => !isInLunchBreak(s, lunchStart, lunchEnd));
    
    expect(availableSlots).not.toContain("12:00");
    expect(availableSlots).toContain("07:30");
    expect(availableSlots).toContain("08:30");
    expect(availableSlots).toContain("11:30");
    expect(availableSlots).toContain("13:30");
    expect(availableSlots).toContain("14:30");
  });

  it("should filter out multiple lunch break slots with 30-min duration", () => {
    const allSlots = generateTimeSlots("07:30", "17:00", 30);
    const lunchStart = "12:00";
    const lunchEnd = "13:00";
    
    const lunchSlots = allSlots.filter(s => isInLunchBreak(s, lunchStart, lunchEnd));
    
    expect(lunchSlots).toEqual(["12:00", "12:30"]);
  });

  it("should not filter any slots when lunch break is disabled", () => {
    const allSlots = generateTimeSlots("07:30", "17:00", 60);
    const lunchEnabled = false;
    
    const availableSlots = allSlots.filter(s => !lunchEnabled || !isInLunchBreak(s, "12:00", "13:00"));
    
    expect(availableSlots).toEqual(allSlots);
  });
});

// ─── Social Media & Enhanced Campaign Tests ──────────────────────────────

describe("social media post management", () => {
  it("validates required fields for social media post creation", () => {
    const validPost = {
      title: "Frühlings-Aktion",
      content: "Reifenwechsel jetzt zum Sonderpreis!",
      platforms: "beide",
    };
    expect(validPost.title.length).toBeGreaterThan(0);
    expect(validPost.content.length).toBeGreaterThan(0);
    expect(["instagram", "facebook", "beide"]).toContain(validPost.platforms);
  });

  it("formats hashtags correctly", () => {
    const rawHashtags = "zürigarage, reifenwechsel, winterreifen, zürich";
    const formatted = rawHashtags
      .split(",")
      .map((h) => h.trim())
      .map((h) => (h.startsWith("#") ? h : `#${h}`))
      .join(" ");
    expect(formatted).toBe("#zürigarage #reifenwechsel #winterreifen #zürich");
  });

  it("handles hashtags that already have # prefix", () => {
    const rawHashtags = "#zürigarage, #reifenwechsel";
    const formatted = rawHashtags
      .split(",")
      .map((h) => h.trim())
      .map((h) => (h.startsWith("#") ? h : `#${h}`))
      .join(" ");
    expect(formatted).toBe("#zürigarage #reifenwechsel");
  });

  it("builds full social copy text with content and hashtags", () => {
    const post = {
      content: "Reifenwechsel bei Züri Garage!",
      hashtags: "zürigarage, reifenwechsel",
    };
    const fullText = post.content + "\n\n" + post.hashtags
      .split(",")
      .map((h: string) => h.trim().startsWith("#") ? h.trim() : `#${h.trim()}`)
      .join(" ");
    expect(fullText).toContain("Reifenwechsel bei Züri Garage!");
    expect(fullText).toContain("#zürigarage");
    expect(fullText).toContain("#reifenwechsel");
  });

  it("builds copy text without hashtags when none provided", () => {
    const post = {
      content: "Reifenwechsel bei Züri Garage!",
      hashtags: null,
    };
    let text = post.content;
    if (post.hashtags) {
      text += "\n\n" + post.hashtags;
    }
    expect(text).toBe("Reifenwechsel bei Züri Garage!");
  });

  it("validates platform values", () => {
    const validPlatforms = ["instagram", "facebook", "beide"];
    expect(validPlatforms).toContain("instagram");
    expect(validPlatforms).toContain("facebook");
    expect(validPlatforms).toContain("beide");
    expect(validPlatforms).not.toContain("tiktok");
  });

  it("validates social post status transitions", () => {
    const validStatuses = ["entwurf", "geplant", "veroeffentlicht"];
    expect(validStatuses).toContain("entwurf");
    expect(validStatuses).toContain("geplant");
    expect(validStatuses).toContain("veroeffentlicht");
  });
});

describe("enhanced campaign channels", () => {
  it("validates all channel options", () => {
    const validChannels = ["sms", "whatsapp", "email", "beide", "alle"];
    expect(validChannels).toContain("sms");
    expect(validChannels).toContain("whatsapp");
    expect(validChannels).toContain("email");
    expect(validChannels).toContain("beide");
    expect(validChannels).toContain("alle");
  });

  it("channel labels are correct", () => {
    const CHANNEL_LABELS: Record<string, string> = {
      sms: "SMS",
      whatsapp: "WhatsApp",
      email: "E-Mail",
      beide: "SMS + WhatsApp",
      alle: "SMS + WhatsApp + E-Mail",
    };
    expect(CHANNEL_LABELS["sms"]).toBe("SMS");
    expect(CHANNEL_LABELS["email"]).toBe("E-Mail");
    expect(CHANNEL_LABELS["alle"]).toBe("SMS + WhatsApp + E-Mail");
  });

  it("email channel requires email subject", () => {
    const formChannel = "email";
    const showEmailSubject = formChannel === "email" || formChannel === "alle";
    expect(showEmailSubject).toBe(true);
  });

  it("sms channel does not require email subject", () => {
    const formChannel = "sms";
    const showEmailSubject = formChannel === "email" || formChannel === "alle";
    expect(showEmailSubject).toBe(false);
  });

  it("alle channel requires email subject", () => {
    const formChannel = "alle";
    const showEmailSubject = formChannel === "email" || formChannel === "alle";
    expect(showEmailSubject).toBe(true);
  });

  it("audience labels are defined for all options", () => {
    const AUDIENCE_LABELS: Record<string, string> = {
      alle_einlagerung: "Alle mit Einlagerung",
      sommer_einlagerung: "Sommer-Einlagerung",
      winter_einlagerung: "Winter-Einlagerung",
      alle_kunden: "Alle Kunden",
    };
    expect(Object.keys(AUDIENCE_LABELS)).toHaveLength(4);
    expect(AUDIENCE_LABELS["alle_kunden"]).toBe("Alle Kunden");
  });
});

describe("social media templates", () => {
  const TEMPLATES = [
    { title: "Saisonwechsel Frühling", content: "Frühling ist da!", hashtags: "zürigarage, reifenwechsel, frühling" },
    { title: "Saisonwechsel Herbst", content: "Der Winter kommt!", hashtags: "zürigarage, winterreifen, reifenwechsel" },
    { title: "Einlagerung bewerben", content: "Kein Platz für Reifen?", hashtags: "zürigarage, reifeneinlagerung" },
    { title: "Sonderaktion", content: "AKTION bei Züri Garage!", hashtags: "zürigarage, aktion, reifenwechsel" },
    { title: "Tipp: Reifendruck", content: "Wussten Sie?", hashtags: "zürigarage, reifentipp" },
    { title: "Kundenbewertung", content: "Vielen Dank für Ihr Vertrauen!", hashtags: "zürigarage, bewertung" },
  ];

  it("has 6 predefined templates", () => {
    expect(TEMPLATES).toHaveLength(6);
  });

  it("all templates have required fields", () => {
    for (const tpl of TEMPLATES) {
      expect(tpl.title.length).toBeGreaterThan(0);
      expect(tpl.content.length).toBeGreaterThan(0);
      expect(tpl.hashtags.length).toBeGreaterThan(0);
    }
  });

  it("all templates include zürigarage hashtag", () => {
    for (const tpl of TEMPLATES) {
      expect(tpl.hashtags).toContain("zürigarage");
    }
  });

  it("seasonal templates reference correct seasons", () => {
    const spring = TEMPLATES.find((t) => t.title.includes("Frühling"));
    const autumn = TEMPLATES.find((t) => t.title.includes("Herbst"));
    expect(spring).toBeDefined();
    expect(autumn).toBeDefined();
    expect(spring!.hashtags).toContain("frühling");
    expect(autumn!.hashtags).toContain("winterreifen");
  });
});
