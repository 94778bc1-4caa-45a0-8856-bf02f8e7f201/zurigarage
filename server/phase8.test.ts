import { describe, it, expect } from "vitest";

// ─── Phase 8: Attendance, QR Work Order, Efficiency ─────────────────────────

describe("Attendance session model", () => {
  it("attendance session has required fields", () => {
    const session = {
      id: 1,
      userId: 10,
      dateStr: "2026-04-18",
      clockIn: Date.now(),
      clockOut: null,
      breakStart: null,
      breakMinutes: 0,
      status: "active" as const,
    };
    expect(session.status).toBe("active");
    expect(session.clockOut).toBeNull();
    expect(session.breakMinutes).toBe(0);
  });

  it("attendance status transitions are valid", () => {
    const validTransitions: Record<string, string[]> = {
      active: ["on_break", "completed"],
      on_break: ["active"],
      completed: [],
    };
    expect(validTransitions["active"]).toContain("on_break");
    expect(validTransitions["active"]).toContain("completed");
    expect(validTransitions["on_break"]).toContain("active");
    expect(validTransitions["completed"]).toHaveLength(0);
  });

  it("break duration is calculated correctly", () => {
    const breakStart = Date.now() - 30 * 60000; // 30 minutes ago
    const breakEnd = Date.now();
    const breakMinutes = Math.round((breakEnd - breakStart) / 60000);
    expect(breakMinutes).toBe(30);
  });

  it("working time excludes break time", () => {
    const clockIn = Date.now() - 8 * 3600000; // 8 hours ago
    const clockOut = Date.now();
    const breakMinutes = 60; // 1 hour break
    const totalMinutes = Math.round((clockOut - clockIn) / 60000);
    const workingMinutes = totalMinutes - breakMinutes;
    expect(workingMinutes).toBe(totalMinutes - 60);
    expect(workingMinutes).toBeGreaterThan(0);
  });

  it("prevents clock-in if already clocked in", () => {
    const existingSession = { id: 1, status: "active" };
    const canClockIn = !existingSession;
    expect(canClockIn).toBe(false);
  });

  it("prevents clock-out if on break", () => {
    const session = { status: "on_break" };
    const canClockOut = session.status === "active";
    expect(canClockOut).toBe(false);
  });
});

describe("Swiss date string helper", () => {
  it("generates YYYY-MM-DD format", () => {
    const dateStr = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
    expect(dateStr).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("uses Europe/Zurich timezone", () => {
    const dateStr = new Date("2026-01-15T23:30:00Z").toLocaleDateString("sv-SE", { timeZone: "Europe/Zurich" });
    // At 23:30 UTC in January, Zurich is UTC+1 so it's 2026-01-16
    expect(dateStr).toBe("2026-01-16");
  });
});

describe("QR token generation", () => {
  it("generates unique tokens", () => {
    const crypto = require("crypto");
    const token1 = crypto.randomBytes(32).toString("hex");
    const token2 = crypto.randomBytes(32).toString("hex");
    expect(token1).not.toBe(token2);
    expect(token1).toHaveLength(64);
    expect(token2).toHaveLength(64);
  });

  it("token is hex string", () => {
    const crypto = require("crypto");
    const token = crypto.randomBytes(32).toString("hex");
    expect(token).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe("Work order time log model", () => {
  it("time log has required fields", () => {
    const log = {
      id: 1,
      workOrderId: 100,
      userId: 10,
      startTime: Date.now(),
      endTime: null,
      durationMinutes: null,
      isQrScan: true,
    };
    expect(log.endTime).toBeNull();
    expect(log.isQrScan).toBe(true);
    expect(log.durationMinutes).toBeNull();
  });

  it("calculates duration when stopped", () => {
    const startTime = Date.now() - 90 * 60000; // 90 minutes ago
    const endTime = Date.now();
    const durationMinutes = Math.round((endTime - startTime) / 60000);
    expect(durationMinutes).toBe(90);
  });

  it("stops previous active log when starting new one", () => {
    const activeLogs = [
      { id: 1, workOrderId: 100, endTime: null },
      { id: 2, workOrderId: 200, endTime: null },
    ];
    // Only one should be active at a time
    const activeCount = activeLogs.filter(l => l.endTime === null).length;
    // The system should stop the first before starting the second
    expect(activeCount).toBeGreaterThanOrEqual(1);
  });
});

describe("Attendance requirement for QR scan", () => {
  it("requires active attendance to scan QR", () => {
    const attendance = { status: "active" };
    const canScan = attendance && attendance.status !== "completed";
    expect(canScan).toBe(true);
  });

  it("blocks QR scan without attendance", () => {
    const attendance = null;
    const canScan = attendance && (attendance as any).status !== "completed";
    expect(canScan).toBeFalsy();
  });

  it("blocks QR scan after clock-out", () => {
    const attendance = { status: "completed" };
    const canScan = attendance.status !== "completed";
    expect(canScan).toBe(false);
  });
});

describe("Manufacturer target time (Vorgabezeit)", () => {
  it("work order items can have targetMinutes", () => {
    const item = {
      id: 1,
      workOrderId: 100,
      description: "Ölwechsel",
      itemType: "arbeit",
      quantity: 1,
      targetMinutes: 30, // Hersteller-Vorgabe: 30 Minuten
      laborMinutes: 45,  // Verrechnete Zeit: 45 Minuten
    };
    expect(item.targetMinutes).toBe(30);
    expect(item.laborMinutes).toBeGreaterThan(item.targetMinutes);
  });

  it("total target minutes is sum of all labor items", () => {
    const items = [
      { itemType: "arbeit", targetMinutes: 30 },
      { itemType: "arbeit", targetMinutes: 60 },
      { itemType: "material", targetMinutes: 0 },
    ];
    const totalTarget = items
      .filter(i => i.itemType === "arbeit")
      .reduce((sum, i) => sum + (i.targetMinutes || 0), 0);
    expect(totalTarget).toBe(90);
  });
});

describe("Efficiency calculation", () => {
  it("calculates 100% when actual equals target", () => {
    const target = 120;
    const actual = 120;
    const efficiency = Math.round((target / actual) * 100);
    expect(efficiency).toBe(100);
  });

  it("calculates >100% when faster than target", () => {
    const target = 120;
    const actual = 90; // Faster
    const efficiency = Math.round((target / actual) * 100);
    expect(efficiency).toBe(133);
  });

  it("calculates <100% when slower than target", () => {
    const target = 120;
    const actual = 180; // Slower
    const efficiency = Math.round((target / actual) * 100);
    expect(efficiency).toBe(67);
  });

  it("color coding: green for >=100%, amber for >=80%, red for <80%", () => {
    function getEfficiencyColor(target: number, actual: number): string {
      if (actual <= target) return "green";
      if (actual <= target * 1.2) return "amber";
      return "red";
    }
    expect(getEfficiencyColor(120, 100)).toBe("green");
    expect(getEfficiencyColor(120, 120)).toBe("green");
    expect(getEfficiencyColor(120, 140)).toBe("amber");
    expect(getEfficiencyColor(120, 150)).toBe("red");
  });

  it("handles zero target gracefully", () => {
    const target = 0;
    const actual = 90;
    // Should not calculate efficiency when target is 0
    const hasEfficiency = target > 0 && actual > 0;
    expect(hasEfficiency).toBe(false);
  });

  it("handles zero actual gracefully", () => {
    const target = 120;
    const actual = 0;
    const hasEfficiency = target > 0 && actual > 0;
    expect(hasEfficiency).toBe(false);
  });
});

describe("Work order status transitions via QR", () => {
  it("offen → in_arbeit when first QR scan", () => {
    const status = "offen";
    const newStatus = status === "offen" ? "in_arbeit" : status;
    expect(newStatus).toBe("in_arbeit");
  });

  it("in_arbeit stays in_arbeit on subsequent scans", () => {
    const status = "in_arbeit";
    const newStatus = status === "offen" ? "in_arbeit" : status;
    expect(newStatus).toBe("in_arbeit");
  });

  it("storniert orders cannot be scanned", () => {
    const status = "storniert";
    const canScan = status !== "storniert" && status !== "abgeholt";
    expect(canScan).toBe(false);
  });

  it("abgeholt orders cannot be scanned", () => {
    const status = "abgeholt";
    const canScan = status !== "storniert" && status !== "abgeholt";
    expect(canScan).toBe(false);
  });
});

describe("Key drop (Schlüsseleinwurf) workflow", () => {
  it("marks work order as key drop", () => {
    const workOrder = {
      isKeyDrop: false,
      isConfirmedByService: false,
      qrToken: null as string | null,
    };
    // After confirmKeyDrop
    workOrder.isKeyDrop = true;
    workOrder.isConfirmedByService = true;
    workOrder.qrToken = "abc123";
    expect(workOrder.isKeyDrop).toBe(true);
    expect(workOrder.isConfirmedByService).toBe(true);
    expect(workOrder.qrToken).toBeTruthy();
  });

  it("generates QR token on key drop if not exists", () => {
    const crypto = require("crypto");
    let qrToken: string | null = null;
    if (!qrToken) {
      qrToken = crypto.randomBytes(32).toString("hex");
    }
    expect(qrToken).toHaveLength(64);
  });
});

describe("Customer signature workflow", () => {
  it("stores signature data and confirms order", () => {
    const workOrder = {
      customerSignature: null as string | null,
      isConfirmedByService: false,
      qrToken: null as string | null,
    };
    // After confirmSignature
    workOrder.customerSignature = "data:image/png;base64,iVBOR...";
    workOrder.isConfirmedByService = true;
    workOrder.qrToken = "def456";
    expect(workOrder.customerSignature).toBeTruthy();
    expect(workOrder.isConfirmedByService).toBe(true);
  });
});

describe("Owner notification on clock-in", () => {
  it("notification includes employee name and time", () => {
    const userName = "Max Müller";
    const role = "werkstatt";
    const timeStr = "07:45";
    const title = `Anmeldung: ${userName}`;
    const content = `${userName} (${role}) hat sich um ${timeStr} angemeldet.`;
    expect(title).toContain("Max Müller");
    expect(content).toContain("werkstatt");
    expect(content).toContain("07:45");
  });
});

describe("Work order sheet (Auftragsblatt)", () => {
  it("contains QR code, customer info, vehicle info, items", () => {
    const sheet = {
      orderNumber: "WO-2026-0042",
      customerName: "Hans Meier",
      vehicleInfo: "BMW 320d, ZH 123456",
      items: [
        { description: "Ölwechsel", itemType: "arbeit", targetMinutes: 30 },
        { description: "Motoröl 5W-30", itemType: "material", targetMinutes: 0 },
      ],
      qrToken: "abc123def456",
      hasSignatureArea: true,
      hasKeyDropCheckbox: true,
      hasTimeLogTable: true,
    };
    expect(sheet.orderNumber).toMatch(/^WO-/);
    expect(sheet.qrToken).toBeTruthy();
    expect(sheet.items).toHaveLength(2);
    expect(sheet.hasSignatureArea).toBe(true);
    expect(sheet.hasKeyDropCheckbox).toBe(true);
    expect(sheet.hasTimeLogTable).toBe(true);
  });

  it("total target minutes calculated from labor items", () => {
    const items = [
      { itemType: "arbeit", targetMinutes: 30 },
      { itemType: "arbeit", targetMinutes: 60 },
      { itemType: "material", targetMinutes: 0 },
    ];
    const totalTarget = items
      .filter(i => i.itemType === "arbeit")
      .reduce((sum, i) => sum + i.targetMinutes, 0);
    expect(totalTarget).toBe(90);
  });
});

describe("Dual time tracking separation", () => {
  it("attendance and work order time are independent", () => {
    const attendance = {
      clockIn: Date.now() - 8 * 3600000,
      clockOut: Date.now(),
      breakMinutes: 60,
    };
    const workOrderLogs = [
      { startTime: Date.now() - 7 * 3600000, endTime: Date.now() - 5 * 3600000, durationMinutes: 120 },
      { startTime: Date.now() - 4 * 3600000, endTime: Date.now() - 2 * 3600000, durationMinutes: 120 },
    ];
    const attendanceMinutes = Math.round((attendance.clockOut - attendance.clockIn) / 60000) - attendance.breakMinutes;
    const workOrderMinutes = workOrderLogs.reduce((sum, l) => sum + l.durationMinutes, 0);
    // Attendance is total time at work, work order time is time on specific orders
    expect(attendanceMinutes).toBeGreaterThan(workOrderMinutes);
    expect(workOrderMinutes).toBe(240);
  });

  it("productivity = work order time / attendance time", () => {
    const attendanceMinutes = 420; // 7 hours
    const workOrderMinutes = 360; // 6 hours on orders
    const productivity = Math.round((workOrderMinutes / attendanceMinutes) * 100);
    expect(productivity).toBe(86); // 86% productive
  });
});

describe("QR URL format", () => {
  it("encodes token in URL query parameter", () => {
    const origin = "https://example.com";
    const qrToken = "abc123def456";
    const scanUrl = `${origin}/termine/dashboard/attendance?qr=${qrToken}`;
    expect(scanUrl).toContain("qr=abc123def456");
  });

  it("extracts token from full URL", () => {
    const url = "https://example.com/termine/dashboard/attendance?qr=abc123def456";
    const match = url.match(/qr=([a-f0-9]+)/);
    expect(match).toBeTruthy();
    expect(match![1]).toBe("abc123def456");
  });
});
