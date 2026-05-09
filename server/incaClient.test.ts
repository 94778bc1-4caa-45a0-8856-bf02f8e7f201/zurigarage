import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  splitName,
  formatIncaDateTime,
  toIncaTimestamp,
  calculateEndTime,
  pushBookingToInca,
  INCA_SERVICES,
  type IncaPushParams,
} from "./incaClient";

// ─── Helper Tests ────────────────────────────────────────────────────────────

describe("incaClient helpers", () => {
  describe("splitName", () => {
    it("splits 'Max Mustermann' into vorname='Max', name='Mustermann'", () => {
      expect(splitName("Max Mustermann")).toEqual({
        vorname: "Max",
        name: "Mustermann",
      });
    });

    it("splits 'Hans Peter Meier' into vorname='Hans Peter', name='Meier'", () => {
      expect(splitName("Hans Peter Meier")).toEqual({
        vorname: "Hans Peter",
        name: "Meier",
      });
    });

    it("handles single name as last name only", () => {
      expect(splitName("Müller")).toEqual({
        vorname: "",
        name: "Müller",
      });
    });

    it("trims whitespace", () => {
      expect(splitName("  Anna  Schmidt  ")).toEqual({
        vorname: "Anna",
        name: "Schmidt",
      });
    });

    it("handles double-barreled first names", () => {
      expect(splitName("Jean-Pierre Dubois")).toEqual({
        vorname: "Jean-Pierre",
        name: "Dubois",
      });
    });
  });

  describe("formatIncaDateTime", () => {
    it("converts YYYY-MM-DD + HH:mm to DD.MM.YYYY HH:mm", () => {
      expect(formatIncaDateTime("2026-04-20", "09:00")).toBe(
        "20.04.2026 09:00"
      );
    });

    it("handles single-digit months and days correctly", () => {
      expect(formatIncaDateTime("2026-01-05", "14:30")).toBe(
        "05.01.2026 14:30"
      );
    });

    it("handles end of year", () => {
      expect(formatIncaDateTime("2026-12-31", "17:00")).toBe(
        "31.12.2026 17:00"
      );
    });
  });

  describe("toIncaTimestamp", () => {
    it("returns a number (milliseconds)", () => {
      const ts = toIncaTimestamp("2026-04-20", "09:00");
      expect(typeof ts).toBe("number");
      expect(ts).toBeGreaterThan(0);
    });

    it("returns consistent timestamp for same input", () => {
      const ts1 = toIncaTimestamp("2026-04-20", "09:00");
      const ts2 = toIncaTimestamp("2026-04-20", "09:00");
      expect(ts1).toBe(ts2);
    });

    it("later time has higher timestamp", () => {
      const ts1 = toIncaTimestamp("2026-04-20", "09:00");
      const ts2 = toIncaTimestamp("2026-04-20", "10:00");
      expect(ts2).toBeGreaterThan(ts1);
    });

    it("later date has higher timestamp", () => {
      const ts1 = toIncaTimestamp("2026-04-20", "09:00");
      const ts2 = toIncaTimestamp("2026-04-21", "09:00");
      expect(ts2).toBeGreaterThan(ts1);
    });
  });

  describe("calculateEndTime", () => {
    it("adds 60 minutes to 09:00 → 10:00", () => {
      const result = calculateEndTime("2026-04-20", "09:00", 60);
      expect(result.endTime).toBe("10:00");
      expect(result.endDate).toBe("2026-04-20");
    });

    it("adds 60 minutes to 17:30 → 18:30", () => {
      const result = calculateEndTime("2026-04-20", "17:30", 60);
      expect(result.endTime).toBe("18:30");
      expect(result.endDate).toBe("2026-04-20");
    });

    it("adds 90 minutes to 11:30 → 13:00", () => {
      const result = calculateEndTime("2026-04-20", "11:30", 90);
      expect(result.endTime).toBe("13:00");
      expect(result.endDate).toBe("2026-04-20");
    });

    it("handles midnight rollover", () => {
      const result = calculateEndTime("2026-04-20", "23:30", 60);
      expect(result.endTime).toBe("00:30");
      expect(result.endDate).toBe("2026-04-21");
    });
  });
});

// ─── Service Mapping Tests ───────────────────────────────────────────────────

describe("INCA_SERVICES", () => {
  it("has correct service ID 138 for raedermontage", () => {
    expect(INCA_SERVICES.raedermontage.id).toBe("138");
    expect(INCA_SERVICES.raedermontage.name).toBe("Radwechsel (inkl. Auswuchten)");
    expect(INCA_SERVICES.raedermontage.price).toBe(80);
    expect(INCA_SERVICES.raedermontage.duration).toBe(60);
  });

  it("has correct service ID 139 for reifenmontage", () => {
    expect(INCA_SERVICES.reifenmontage.id).toBe("139");
    expect(INCA_SERVICES.reifenmontage.name).toBe("Pneuwechsel (inkl. Auswuchten)");
    expect(INCA_SERVICES.reifenmontage.price).toBe(120);
    expect(INCA_SERVICES.reifenmontage.duration).toBe(60);
  });
});

// ─── pushBookingToInca Tests ─────────────────────────────────────────────────

describe("pushBookingToInca", () => {
  const defaultParams: IncaPushParams = {
    customerName: "Max Mustermann",
    customerEmail: "max@example.com",
    customerPhone: "+41791234567",
    licensePlate: "ZH 12345",
    serviceType: "raedermontage",
    date: "2026-04-20",
    timeSlot: "09:00",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sends POST to ghost_register_email.php", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    await pushBookingToInca(defaultParams);

    expect(global.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = (global.fetch as any).mock.calls[0];
    expect(url).toBe(
      "http://kalender.swissgarage.ch/portal/ghost_register_email.php"
    );
    expect(options.method).toBe("POST");
  });

  it("uses multipart/form-data content type", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    await pushBookingToInca(defaultParams);

    const [, options] = (global.fetch as any).mock.calls[0];
    expect(options.headers["Content-Type"]).toContain("multipart/form-data");
    expect(options.headers["Content-Type"]).toContain("boundary=");
  });

  it("includes correct service ID (138) for raedermontage in body", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    const result = await pushBookingToInca(defaultParams);

    expect(result.success).toBe(true);
    const body = (global.fetch as any).mock.calls[0][1].body as string;
    expect(body).toContain("138");
    expect(body).toContain("Radwechsel (inkl. Auswuchten)");
  });

  it("includes correct service ID (139) for reifenmontage in body", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    await pushBookingToInca({ ...defaultParams, serviceType: "reifenmontage" });

    const body = (global.fetch as any).mock.calls[0][1].body as string;
    expect(body).toContain("139");
    expect(body).toContain("Pneuwechsel (inkl. Auswuchten)");
  });

  it("includes customer data in the multipart body", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    await pushBookingToInca(defaultParams);

    const body = (global.fetch as any).mock.calls[0][1].body as string;
    expect(body).toContain("Mustermann"); // name
    expect(body).toContain("Max"); // vorname
    expect(body).toContain("max@example.com"); // email
    expect(body).toContain("+41791234567"); // telefon
    expect(body).toContain("ZH 12345"); // fahrzeug
  });

  it("includes formatted date/time in the body", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    await pushBookingToInca(defaultParams);

    const body = (global.fetch as any).mock.calls[0][1].body as string;
    expect(body).toContain("20.04.2026 09:00"); // bring
    expect(body).toContain("20.04.2026 10:00"); // abhol (09:00 + 60min)
    expect(body).toContain("09:00"); // time
  });

  it("includes garage=42 and management=0", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    await pushBookingToInca(defaultParams);

    const body = (global.fetch as any).mock.calls[0][1].body as string;
    expect(body).toContain('"garage"');
    expect(body).toContain("42");
    expect(body).toContain('"management"');
    expect(body).toContain("0");
  });

  it("returns success with httpStatus=200 when Inca responds '1'", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    const result = await pushBookingToInca(defaultParams);
    expect(result.success).toBe(true);
    expect(result.httpStatus).toBe(200);
    expect(result.incaResponse).toBe("1");
  });

  it("returns success when Inca responds '16' (email exists)", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "16",
    });

    const result = await pushBookingToInca(defaultParams);
    expect(result.success).toBe(true);
    expect(result.incaResponse).toBe("16");
  });

  it("returns success when Inca responds with empty string", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "",
    });

    const result = await pushBookingToInca(defaultParams);
    expect(result.success).toBe(true);
    expect(result.incaResponse).toBe("");
  });

  it("returns failure on HTTP 500 (known Inca server bug)", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 500,
      text: async () => "Internal Server Error",
    });

    const result = await pushBookingToInca(defaultParams);
    expect(result.success).toBe(false);
    expect(result.httpStatus).toBe(500);
    expect(result.error).toContain("HTTP 500");
  });

  it("returns failure on HTTP 404", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 404,
      text: async () => "Not Found",
    });

    const result = await pushBookingToInca(defaultParams);
    expect(result.success).toBe(false);
    expect(result.httpStatus).toBe(404);
  });

  it("returns failure on unexpected response text", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "99",
    });

    const result = await pushBookingToInca(defaultParams);
    expect(result.success).toBe(false);
    expect(result.incaResponse).toBe("99");
    expect(result.error).toContain("Unerwartete Inca-Antwort");
  });

  it("handles network error gracefully", async () => {
    (global.fetch as any).mockRejectedValue(new Error("ECONNREFUSED"));

    const result = await pushBookingToInca(defaultParams);
    expect(result.success).toBe(false);
    expect(result.httpStatus).toBe(0);
    expect(result.error).toContain("Inca-Verbindungsfehler");
    expect(result.error).toContain("ECONNREFUSED");
  });

  it("handles fetch timeout gracefully", async () => {
    (global.fetch as any).mockRejectedValue(
      new Error("AbortError: The operation was aborted")
    );

    const result = await pushBookingToInca(defaultParams);
    expect(result.success).toBe(false);
    expect(result.error).toContain("Inca-Verbindungsfehler");
  });

  it("returns failure for unknown service type", async () => {
    const result = await pushBookingToInca({
      ...defaultParams,
      serviceType: "unknown" as any,
    });
    expect(result.success).toBe(false);
    expect(result.httpStatus).toBe(0);
    expect(result.error).toContain("Unbekannter Service-Typ");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("includes customer remarks in custom-service field", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    await pushBookingToInca({
      ...defaultParams,
      customerRemarks: "Bitte Reifendruck prüfen",
    });

    const body = (global.fetch as any).mock.calls[0][1].body as string;
    expect(body).toContain("Bitte Reifendruck prüfen");
    expect(body).toContain("Online-Buchung");
  });

  it("custom-service without remarks contains Online-Buchung", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    await pushBookingToInca(defaultParams);

    const body = (global.fetch as any).mock.calls[0][1].body as string;
    expect(body).toContain("Radwechsel (inkl. Auswuchten) (Online-Buchung)");
  });

  it("handles single-word customer name", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    await pushBookingToInca({
      ...defaultParams,
      customerName: "Müller",
    });

    const body = (global.fetch as any).mock.calls[0][1].body as string;
    expect(body).toContain('"name"');
    expect(body).toContain("Müller");
  });

  it("includes timestamps as milliseconds", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    await pushBookingToInca(defaultParams);

    const body = (global.fetch as any).mock.calls[0][1].body as string;
    // bringTimeStamp and abholTimeStamp should be present
    expect(body).toContain("bringTimeStamp");
    expect(body).toContain("abholTimeStamp");
  });

  it("includes customerAddress when provided", async () => {
    (global.fetch as any).mockResolvedValue({
      status: 200,
      text: async () => "1",
    });

    await pushBookingToInca({
      ...defaultParams,
      customerAddress: "Bahnhofstrasse 1, 8001 Zürich",
    });

    const body = (global.fetch as any).mock.calls[0][1].body as string;
    expect(body).toContain("Bahnhofstrasse 1, 8001 Zürich");
  });
});
