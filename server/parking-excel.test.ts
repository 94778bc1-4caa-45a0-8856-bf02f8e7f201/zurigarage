import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx";

// ─── Unit tests for parking Excel import/export logic ───────────────

describe("Parking Excel Export Format", () => {
  it("XLSX library can create a workbook with Parkplätze sheet", () => {
    const rows = [
      { "Nr.": "P01", "Typ": "mietparkplatz", "Status": "frei", "Standort": "UG1", "Grundkosten (CHF)": 50 },
      { "Nr.": "P02", "Typ": "depot", "Status": "vermietet", "Standort": "UG2", "Grundkosten (CHF)": 80 },
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Parkplätze");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    expect(buffer).toBeTruthy();
    expect(buffer.length).toBeGreaterThan(100);
  });

  it("exported Excel can be read back with correct data", () => {
    const rows = [
      { "Nr.": "P01", "Typ": "mietparkplatz", "Status": "frei", "Standort": "UG1", "Grundkosten (CHF)": 50, "Mieter": "", "Miete (CHF)": "" },
      { "Nr.": "P02", "Typ": "depot", "Status": "vermietet", "Standort": "UG2", "Grundkosten (CHF)": 80, "Mieter": "Max Muster", "Miete (CHF)": 150 },
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Parkplätze");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    // Read it back
    const wb2 = XLSX.read(buffer, { type: "buffer" });
    expect(wb2.SheetNames).toContain("Parkplätze");
    const ws2 = wb2.Sheets["Parkplätze"];
    const data: any[] = XLSX.utils.sheet_to_json(ws2);
    expect(data).toHaveLength(2);
    expect(data[0]["Nr."]).toBe("P01");
    expect(data[1]["Mieter"]).toBe("Max Muster");
  });
});

describe("Parking Excel Import Validation", () => {
  const VALID_TYPES = ["mietparkplatz", "depot", "kundenparkplatz"];
  const VALID_STATUSES = ["frei", "vermietet", "reserviert", "gesperrt"];

  function validateRow(row: any) {
    const nr = String(row["Nr."] || row["Nr"] || row["Nummer"] || "").trim();
    const rawType = String(row["Typ"] || row["type"] || "mietparkplatz").trim().toLowerCase();
    const rawStatus = String(row["Status"] || row["status"] || "frei").trim().toLowerCase();
    const errors: string[] = [];
    if (!nr) errors.push("Nr. fehlt");
    if (!VALID_TYPES.includes(rawType)) errors.push(`Ungültiger Typ: ${rawType}`);
    if (!VALID_STATUSES.includes(rawStatus)) errors.push(`Ungültiger Status: ${rawStatus}`);
    return { nr, type: rawType, status: rawStatus, errors };
  }

  it("validates valid rows without errors", () => {
    const result = validateRow({ "Nr.": "P01", "Typ": "mietparkplatz", "Status": "frei" });
    expect(result.errors).toHaveLength(0);
    expect(result.nr).toBe("P01");
  });

  it("detects missing Nr.", () => {
    const result = validateRow({ "Typ": "mietparkplatz", "Status": "frei" });
    expect(result.errors).toContain("Nr. fehlt");
  });

  it("detects invalid type", () => {
    const result = validateRow({ "Nr.": "P01", "Typ": "ungueltig", "Status": "frei" });
    expect(result.errors.some(e => e.includes("Ungültiger Typ"))).toBe(true);
  });

  it("detects invalid status", () => {
    const result = validateRow({ "Nr.": "P01", "Typ": "depot", "Status": "kaputt" });
    expect(result.errors.some(e => e.includes("Ungültiger Status"))).toBe(true);
  });

  it("accepts alternative column names (Nr, Nummer, number)", () => {
    expect(validateRow({ "Nr": "A1", "Typ": "depot" }).errors).toHaveLength(0);
    expect(validateRow({ "Nummer": "B2", "Typ": "depot" }).errors).toHaveLength(0);
  });

  it("handles case-insensitive type and status", () => {
    const result = validateRow({ "Nr.": "P01", "Typ": "Mietparkplatz", "Status": "Vermietet" });
    expect(result.errors).toHaveLength(0);
    expect(result.type).toBe("mietparkplatz");
    expect(result.status).toBe("vermietet");
  });
});

describe("Parking Excel CHF Conversion", () => {
  it("converts CHF to Rappen correctly", () => {
    expect(Math.round(150.50 * 100)).toBe(15050);
    expect(Math.round(0 * 100)).toBe(0);
    expect(Math.round(1234.56 * 100)).toBe(123456);
  });

  it("converts Rappen back to CHF for export", () => {
    expect((15050 / 100).toFixed(2)).toBe("150.50");
    expect((0 / 100).toFixed(2)).toBe("0.00");
    expect((123456 / 100).toFixed(2)).toBe("1234.56");
  });
});

describe("Parking Excel Import Preview vs Import Mode", () => {
  it("creates a valid xlsx buffer from test data", () => {
    const rows = [
      { "Nr.": "P01", "Typ": "mietparkplatz", "Status": "frei", "Standort": "UG1" },
      { "Nr.": "P02", "Typ": "depot", "Status": "vermietet", "Standort": "UG2", "Mieter": "Hans", "Miete (CHF)": 200 },
      { "Nr.": "", "Typ": "invalid", "Status": "broken" }, // error row
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Test");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    // Read back and validate
    const wb2 = XLSX.read(buffer, { type: "buffer" });
    const ws2 = wb2.Sheets[wb2.SheetNames[0]];
    const data: any[] = XLSX.utils.sheet_to_json(ws2);
    expect(data).toHaveLength(3);
    expect(data[0]["Nr."]).toBe("P01");
    // Empty string becomes empty string in xlsx round-trip
    expect(data[2]["Nr."] === undefined || data[2]["Nr."] === "").toBe(true);
  });

  it("base64 round-trip preserves xlsx data", () => {
    const rows = [{ "Nr.": "P01", "Typ": "mietparkplatz", "Status": "frei" }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Test");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    // Convert to base64 and back
    const base64 = Buffer.from(buffer).toString("base64");
    const restored = Buffer.from(base64, "base64");
    const wb2 = XLSX.read(restored, { type: "buffer" });
    const data: any[] = XLSX.utils.sheet_to_json(wb2.Sheets[wb2.SheetNames[0]]);
    expect(data).toHaveLength(1);
    expect(data[0]["Nr."]).toBe("P01");
  });
});

describe("Parking Router Registration", () => {
  it("parkingRouter exports importExcel and exportExcel", async () => {
    const { parkingRouter } = await import("./routers/parkingRouter");
    expect(parkingRouter).toBeDefined();
    // Check that the procedures exist
    const procedures = Object.keys((parkingRouter as any)._def.procedures || {});
    expect(procedures).toContain("importExcel");
    expect(procedures).toContain("exportExcel");
  });
});
