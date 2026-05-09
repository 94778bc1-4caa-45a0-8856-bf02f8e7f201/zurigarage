import { describe, expect, it } from "vitest";
import { VEHICLE_TYPES, COMMON_TIRE_SIZES } from "@shared/booking";

// ─── CSV Export logic (mirrors server/routers.ts exportCSV) ─────────────────

function escapeCSV(val: string): string {
  if (val.includes('"') || val.includes(',') || val.includes('\n')) {
    return '"' + val.replace(/"/g, '""') + '"';
  }
  return val;
}

const CSV_HEADERS = [
  "Datum", "Zeit", "Name", "Telefon", "E-Mail", "Kontrollschild",
  "Fahrzeugtyp", "Reifengrösse", "Service", "Eingelagert", "Status", "Bemerkungen", "Admin-Notizen"
];

interface MockAppointment {
  appointmentDate: number;
  timeSlot: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  licensePlate: string;
  vehicleType: string;
  tireSize: string;
  serviceType: string;
  hasStorage: boolean;
  status: string;
  customerRemarks: string | null;
  notes: string | null;
}

function buildCSV(appointments: MockAppointment[]): string {
  const rows = appointments.map((apt) => {
    const d = new Date(apt.appointmentDate);
    const dateStr = `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
    const serviceLabel = apt.serviceType === "reifenmontage" ? "Reifenmontage" : "Rädermontage";
    const statusLabel = apt.status === "confirmed" ? "Bestätigt" : apt.status === "cancelled" ? "Storniert" : "Abgeschlossen";
    return [
      dateStr,
      apt.timeSlot,
      apt.customerName,
      apt.customerPhone,
      apt.customerEmail,
      apt.licensePlate,
      apt.vehicleType || "",
      apt.tireSize || "",
      serviceLabel,
      apt.hasStorage ? "Ja" : "Nein",
      statusLabel,
      apt.customerRemarks || "",
      apt.notes || "",
    ].map(escapeCSV).join(",");
  });
  return [CSV_HEADERS.join(","), ...rows].join("\n");
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe("CSV escapeCSV", () => {
  it("returns plain text unchanged", () => {
    expect(escapeCSV("hello")).toBe("hello");
  });

  it("wraps text with commas in quotes", () => {
    expect(escapeCSV("hello, world")).toBe('"hello, world"');
  });

  it("wraps text with quotes and doubles them", () => {
    expect(escapeCSV('say "hi"')).toBe('"say ""hi"""');
  });

  it("wraps text with newlines in quotes", () => {
    expect(escapeCSV("line1\nline2")).toBe('"line1\nline2"');
  });

  it("handles combined special characters", () => {
    expect(escapeCSV('a "b", c\nd')).toBe('"a ""b"", c\nd"');
  });
});

describe("CSV Header", () => {
  it("has 13 columns", () => {
    expect(CSV_HEADERS).toHaveLength(13);
  });

  it("includes Fahrzeugtyp and Reifengrösse columns", () => {
    expect(CSV_HEADERS).toContain("Fahrzeugtyp");
    expect(CSV_HEADERS).toContain("Reifengrösse");
  });

  it("includes Bemerkungen column", () => {
    expect(CSV_HEADERS).toContain("Bemerkungen");
  });

  it("includes Admin-Notizen column", () => {
    expect(CSV_HEADERS).toContain("Admin-Notizen");
  });
});

describe("buildCSV", () => {
  const mockAppointment: MockAppointment = {
    appointmentDate: new Date(2026, 3, 20).getTime(), // April 20, 2026
    timeSlot: "09:00",
    customerName: "Max Muster",
    customerPhone: "+41791234567",
    customerEmail: "max@example.ch",
    licensePlate: "ZH 123456",
    vehicleType: "suv",
    tireSize: "225/45 R17",
    serviceType: "reifenmontage",
    hasStorage: true,
    status: "confirmed",
    customerRemarks: "RDKS-Sensoren vorhanden",
    notes: null,
  };

  it("generates CSV with header and one data row", () => {
    const csv = buildCSV([mockAppointment]);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(CSV_HEADERS.join(","));
  });

  it("includes vehicle type in CSV", () => {
    const csv = buildCSV([mockAppointment]);
    expect(csv).toContain("suv");
  });

  it("includes tire size in CSV", () => {
    const csv = buildCSV([mockAppointment]);
    expect(csv).toContain("225/45 R17");
  });

  it("includes customer remarks in CSV", () => {
    const csv = buildCSV([mockAppointment]);
    expect(csv).toContain("RDKS-Sensoren vorhanden");
  });

  it("formats date as DD.M.YYYY", () => {
    const csv = buildCSV([mockAppointment]);
    expect(csv).toContain("20.4.2026");
  });

  it("shows Reifenmontage for reifenmontage", () => {
    const csv = buildCSV([mockAppointment]);
    expect(csv).toContain("Reifenmontage");
  });

  it("shows Rädermontage for raedermontage", () => {
    const csv = buildCSV([{ ...mockAppointment, serviceType: "raedermontage" }]);
    expect(csv).toContain("Rädermontage");
  });

  it("shows Ja for hasStorage true", () => {
    const csv = buildCSV([mockAppointment]);
    expect(csv).toContain(",Ja,");
  });

  it("shows Nein for hasStorage false", () => {
    const csv = buildCSV([{ ...mockAppointment, hasStorage: false }]);
    expect(csv).toContain(",Nein,");
  });

  it("shows Bestätigt for confirmed status", () => {
    const csv = buildCSV([mockAppointment]);
    expect(csv).toContain("Bestätigt");
  });

  it("shows Storniert for cancelled status", () => {
    const csv = buildCSV([{ ...mockAppointment, status: "cancelled" }]);
    expect(csv).toContain("Storniert");
  });

  it("shows Abgeschlossen for completed status", () => {
    const csv = buildCSV([{ ...mockAppointment, status: "completed" }]);
    expect(csv).toContain("Abgeschlossen");
  });

  it("handles empty vehicle fields gracefully", () => {
    const csv = buildCSV([{ ...mockAppointment, vehicleType: "", tireSize: "", customerRemarks: null }]);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(2);
    // Should not throw
  });

  it("handles multiple appointments", () => {
    const csv = buildCSV([
      mockAppointment,
      { ...mockAppointment, customerName: "Anna Beispiel", licensePlate: "ZH 654321" },
    ]);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(3);
    expect(csv).toContain("Max Muster");
    expect(csv).toContain("Anna Beispiel");
  });

  it("escapes customer remarks with commas", () => {
    const csv = buildCSV([{ ...mockAppointment, customerRemarks: "Reifen vorne links, beschädigt" }]);
    expect(csv).toContain('"Reifen vorne links, beschädigt"');
  });

  it("returns only header for empty list", () => {
    const csv = buildCSV([]);
    expect(csv).toBe(CSV_HEADERS.join(","));
  });
});

describe("VEHICLE_TYPES constants", () => {
  it("has at least 5 vehicle types", () => {
    expect(Object.keys(VEHICLE_TYPES).length).toBeGreaterThanOrEqual(5);
  });

  it("includes common types", () => {
    expect(VEHICLE_TYPES).toHaveProperty("limousine");
    expect(VEHICLE_TYPES).toHaveProperty("suv");
    expect(VEHICLE_TYPES).toHaveProperty("kombi");
    expect(VEHICLE_TYPES).toHaveProperty("kleinwagen");
  });

  it("has German labels", () => {
    expect(VEHICLE_TYPES.limousine).toBe("Limousine");
    expect(VEHICLE_TYPES.kombi).toBe("Kombi");
  });
});

describe("COMMON_TIRE_SIZES constants", () => {
  it("has at least 10 tire sizes", () => {
    expect(COMMON_TIRE_SIZES.length).toBeGreaterThanOrEqual(10);
  });

  it("includes common sizes", () => {
    expect(COMMON_TIRE_SIZES).toContain("205/55 R16");
    expect(COMMON_TIRE_SIZES).toContain("225/45 R17");
  });

  it("all sizes match tire format pattern", () => {
    const pattern = /^\d{3}\/\d{2} R\d{2}$/;
    for (const size of COMMON_TIRE_SIZES) {
      expect(size).toMatch(pattern);
    }
  });
});
