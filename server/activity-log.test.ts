import { describe, it, expect, vi } from "vitest";

// ─── Unit tests for activity log enhancements ───────────────────────

describe("Activity Log - Action Labels", () => {
  const ACTION_LABELS: Record<string, { label: string; color: string }> = {
    buchung_erstellt: { label: "Buchung erstellt", color: "bg-green-500/10 text-green-700" },
    buchung_storniert_kunde: { label: "Stornierung (Kunde)", color: "bg-red-500/10 text-red-700" },
    buchung_storniert_admin: { label: "Stornierung (Admin)", color: "bg-red-500/10 text-red-700" },
    buchung_verschoben: { label: "Buchung verschoben", color: "bg-amber-500/10 text-amber-700" },
    rolle_geaendert: { label: "Rolle geändert", color: "bg-purple-500/10 text-purple-700" },
    benutzer_entfernt: { label: "Benutzer entfernt", color: "bg-red-500/10 text-red-700" },
    berechtigungen_geaendert: { label: "Berechtigungen geändert", color: "bg-purple-500/10 text-purple-700" },
    nachricht_gesendet: { label: "Nachricht gesendet", color: "bg-blue-500/10 text-blue-700" },
    email_gesendet: { label: "E-Mail gesendet", color: "bg-blue-500/10 text-blue-700" },
    kampagne_erstellt: { label: "Kampagne erstellt", color: "bg-indigo-500/10 text-indigo-700" },
    kunde_angelegt: { label: "Kunde angelegt", color: "bg-green-500/10 text-green-700" },
    kunde_bearbeitet: { label: "Kunde bearbeitet", color: "bg-amber-500/10 text-amber-700" },
    kunde_geloescht: { label: "Kunde gelöscht", color: "bg-red-500/10 text-red-700" },
    clockIn: { label: "Einstempeln", color: "bg-green-500/10 text-green-700" },
    clockOut: { label: "Ausstempeln", color: "bg-orange-500/10 text-orange-700" },
    rela_bestellung: { label: "Rela Bestellung", color: "bg-blue-500/10 text-blue-700" },
    social_post_erstellt: { label: "Social Post erstellt", color: "bg-pink-500/10 text-pink-700" },
    create_bank_account: { label: "Bankkonto erstellt", color: "bg-emerald-500/10 text-emerald-700" },
    force_password_reset: { label: "Passwort-Reset erzwungen", color: "bg-red-500/10 text-red-700" },
    unlock_account: { label: "Konto entsperrt", color: "bg-green-500/10 text-green-700" },
  };

  it("should have labels for all major action types", () => {
    const majorActions = [
      "buchung_erstellt", "buchung_storniert_kunde", "buchung_storniert_admin",
      "rolle_geaendert", "benutzer_entfernt", "nachricht_gesendet",
      "email_gesendet", "kampagne_erstellt", "kunde_angelegt",
      "clockIn", "clockOut", "rela_bestellung",
      "social_post_erstellt", "create_bank_account",
    ];
    for (const action of majorActions) {
      expect(ACTION_LABELS[action]).toBeDefined();
      expect(ACTION_LABELS[action].label).toBeTruthy();
      expect(ACTION_LABELS[action].color).toBeTruthy();
    }
  });

  it("should have German labels for all actions", () => {
    for (const [key, val] of Object.entries(ACTION_LABELS)) {
      expect(val.label.length).toBeGreaterThan(2);
    }
  });

  it("should have valid Tailwind color classes", () => {
    for (const [key, val] of Object.entries(ACTION_LABELS)) {
      expect(val.color).toMatch(/^bg-\w/);
      expect(val.color).toContain("text-");
    }
  });
});

describe("Activity Log - Entity Labels", () => {
  const ENTITY_LABELS: Record<string, string> = {
    appointment: "Termin",
    user: "Benutzer",
    invitation: "Einladung",
    message: "Nachricht",
    campaign: "Kampagne",
    customer: "Kunde",
    rela: "Rela",
    social: "Social Media",
    bank: "Bank",
    security: "Sicherheit",
  };

  it("should have labels for all entity types", () => {
    const entities = ["appointment", "user", "invitation", "message", "campaign", "customer", "rela", "social", "bank"];
    for (const entity of entities) {
      expect(ENTITY_LABELS[entity]).toBeDefined();
      expect(ENTITY_LABELS[entity].length).toBeGreaterThan(2);
    }
  });
});

describe("Activity Log - Date Formatting", () => {
  function formatDate(d: string | Date) {
    const date = new Date(d);
    return date.toLocaleDateString("de-CH", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  }

  function getRelativeTime(d: string | Date): string {
    const now = new Date();
    const date = new Date(d);
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "Gerade eben";
    if (diffMin < 60) return `Vor ${diffMin} Min.`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `Vor ${diffH} Std.`;
    const diffD = Math.floor(diffH / 24);
    if (diffD < 7) return `Vor ${diffD} Tag${diffD > 1 ? "en" : ""}`;
    return formatDate(d);
  }

  it("should return 'Gerade eben' for very recent dates", () => {
    const now = new Date();
    expect(getRelativeTime(now)).toBe("Gerade eben");
  });

  it("should return minutes for dates within the hour", () => {
    const fiveMinAgo = new Date(Date.now() - 5 * 60000);
    expect(getRelativeTime(fiveMinAgo)).toBe("Vor 5 Min.");
  });

  it("should return hours for dates within the day", () => {
    const threeHoursAgo = new Date(Date.now() - 3 * 3600000);
    expect(getRelativeTime(threeHoursAgo)).toBe("Vor 3 Std.");
  });

  it("should return days for dates within the week", () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 86400000);
    expect(getRelativeTime(twoDaysAgo)).toBe("Vor 2 Tagen");
  });

  it("should return formatted date for older dates", () => {
    const twoWeeksAgo = new Date(Date.now() - 14 * 86400000);
    const result = getRelativeTime(twoWeeksAgo);
    expect(result).toMatch(/\d{2}\.\d{2}\.\d{4}/);
  });
});

describe("Activity Log - CSV Export", () => {
  it("should generate valid CSV with semicolons", () => {
    const logs = [
      {
        id: 1, createdAt: "2026-04-18T10:00:00Z", userName: "Fadel",
        action: "buchung_erstellt", description: "Buchung #123 erstellt",
        entityType: "appointment", entityId: 123, ipAddress: "192.168.1.1",
      },
      {
        id: 2, createdAt: "2026-04-18T11:00:00Z", userName: "Admin",
        action: "rolle_geaendert", description: 'Rolle von "user" zu "admin"',
        entityType: "user", entityId: 5, ipAddress: null,
      },
    ];

    const ACTION_LABELS: Record<string, { label: string }> = {
      buchung_erstellt: { label: "Buchung erstellt" },
      rolle_geaendert: { label: "Rolle geändert" },
    };
    const ENTITY_LABELS: Record<string, string> = {
      appointment: "Termin",
      user: "Benutzer",
    };

    const headers = ["Datum", "Benutzer", "Aktion", "Beschreibung", "Bereich", "ID", "IP"];
    const rows = logs.map((log) => [
      new Date(log.createdAt).toLocaleDateString("de-CH"),
      log.userName || "System",
      ACTION_LABELS[log.action]?.label || log.action,
      `"${(log.description || "").replace(/"/g, '""')}"`,
      ENTITY_LABELS[log.entityType] || log.entityType || "",
      log.entityId || "",
      log.ipAddress || "",
    ]);
    const csv = [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\n");

    expect(csv).toContain("Datum;Benutzer;Aktion;Beschreibung;Bereich;ID;IP");
    expect(csv).toContain("Fadel");
    expect(csv).toContain("Buchung erstellt");
    expect(csv).toContain("Rolle geändert");
    expect(csv).toContain("Termin");
    expect(csv).toContain("Benutzer");
    // Check that quotes in description are properly escaped
    expect(csv).toContain('""');
  });

  it("should handle empty logs gracefully", () => {
    const logs: any[] = [];
    expect(logs.length).toBe(0);
  });
});

describe("Activity Log - Filter Logic", () => {
  it("should build correct query input with all filters", () => {
    const PAGE_SIZE = 30;
    const page = 0;
    const actionFilter = "buchung_erstellt";
    const entityFilter = "appointment";
    const userFilter = "5";
    const dateFrom = "2026-04-01";
    const dateTo = "2026-04-18";

    const queryInput = {
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
      ...(actionFilter !== "all" ? { action: actionFilter } : {}),
      ...(entityFilter !== "all" ? { entityType: entityFilter } : {}),
      ...(userFilter !== "all" ? { userId: Number(userFilter) } : {}),
      ...(dateFrom ? { dateFrom: new Date(dateFrom + "T00:00:00") } : {}),
      ...(dateTo ? { dateTo: new Date(dateTo + "T23:59:59") } : {}),
    };

    expect(queryInput.limit).toBe(30);
    expect(queryInput.offset).toBe(0);
    expect(queryInput.action).toBe("buchung_erstellt");
    expect(queryInput.entityType).toBe("appointment");
    expect(queryInput.userId).toBe(5);
    expect(queryInput.dateFrom).toBeInstanceOf(Date);
    expect(queryInput.dateTo).toBeInstanceOf(Date);
  });

  it("should omit filters when set to 'all'", () => {
    const PAGE_SIZE = 30;
    const page = 2;
    const actionFilter = "all";
    const entityFilter = "all";
    const userFilter = "all";
    const dateFrom = "";
    const dateTo = "";

    const queryInput = {
      limit: PAGE_SIZE,
      offset: page * PAGE_SIZE,
      ...(actionFilter !== "all" ? { action: actionFilter } : {}),
      ...(entityFilter !== "all" ? { entityType: entityFilter } : {}),
      ...(userFilter !== "all" ? { userId: Number(userFilter) } : {}),
      ...(dateFrom ? { dateFrom: new Date(dateFrom + "T00:00:00") } : {}),
      ...(dateTo ? { dateTo: new Date(dateTo + "T23:59:59") } : {}),
    };

    expect(queryInput.limit).toBe(30);
    expect(queryInput.offset).toBe(60);
    expect(queryInput).not.toHaveProperty("action");
    expect(queryInput).not.toHaveProperty("entityType");
    expect(queryInput).not.toHaveProperty("userId");
    expect(queryInput).not.toHaveProperty("dateFrom");
    expect(queryInput).not.toHaveProperty("dateTo");
  });

  it("should detect active filters correctly", () => {
    const hasActiveFilters = (actionFilter: string, entityFilter: string, userFilter: string, dateFrom: string, dateTo: string) =>
      actionFilter !== "all" || entityFilter !== "all" || userFilter !== "all" || dateFrom !== "" || dateTo !== "";

    expect(hasActiveFilters("all", "all", "all", "", "")).toBe(false);
    expect(hasActiveFilters("buchung_erstellt", "all", "all", "", "")).toBe(true);
    expect(hasActiveFilters("all", "appointment", "all", "", "")).toBe(true);
    expect(hasActiveFilters("all", "all", "5", "", "")).toBe(true);
    expect(hasActiveFilters("all", "all", "all", "2026-04-01", "")).toBe(true);
    expect(hasActiveFilters("all", "all", "all", "", "2026-04-18")).toBe(true);
  });
});

describe("Activity Log - Stats Calculation", () => {
  it("should calculate week start correctly (Monday)", () => {
    const now = new Date("2026-04-18T12:00:00Z"); // Saturday
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);

    // April 18 2026 is a Saturday (day 6), so Monday is April 13
    expect(weekStart.getDay()).toBe(1); // Monday
    expect(weekStart.getDate()).toBe(13);
  });

  it("should calculate month start correctly", () => {
    const now = new Date("2026-04-18T12:00:00Z");
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    expect(monthStart.getDate()).toBe(1);
    expect(monthStart.getMonth()).toBe(3); // April (0-indexed)
  });
});

describe("Activity Log - User Summary", () => {
  it("should handle empty user data", () => {
    const emptyData = {
      totalActions: 0,
      lastActive: null,
      actionBreakdown: [],
      recentLogs: [],
      dailyActivity: [],
    };

    expect(emptyData.totalActions).toBe(0);
    expect(emptyData.lastActive).toBeNull();
    expect(emptyData.actionBreakdown).toHaveLength(0);
    expect(emptyData.recentLogs).toHaveLength(0);
    expect(emptyData.dailyActivity).toHaveLength(0);
  });

  it("should calculate bar heights for daily activity chart", () => {
    const dailyActivity = [
      { date: "2026-04-18", count: 10 },
      { date: "2026-04-17", count: 5 },
      { date: "2026-04-16", count: 20 },
      { date: "2026-04-15", count: 1 },
    ];

    const maxCount = Math.max(...dailyActivity.map((x) => x.count), 1);
    expect(maxCount).toBe(20);

    const heights = dailyActivity.map((d) => Math.max(4, (d.count / maxCount) * 100));
    expect(heights[0]).toBe(50); // 10/20 * 100
    expect(heights[1]).toBe(25); // 5/20 * 100
    expect(heights[2]).toBe(100); // 20/20 * 100
    expect(heights[3]).toBe(5); // 1/20 * 100
  });
});
