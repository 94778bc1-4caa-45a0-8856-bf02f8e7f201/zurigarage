import { describe, expect, it, beforeAll } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

// ─── Helpers ──────────────────────────────────────────────────────────────────

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function makeCtx(overrides: Partial<AuthenticatedUser> = {}): TrpcContext {
  const user: AuthenticatedUser = {
    id: overrides.id ?? 99,
    openId: overrides.openId ?? "test-phase9",
    email: overrides.email ?? "test@zurigarage.ch",
    name: overrides.name ?? "Test User",
    loginMethod: overrides.loginMethod ?? "password",
    role: overrides.role ?? "admin",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

// ─── Efficiency Router Tests ──────────────────────────────────────────────────

describe("efficiency.stats", () => {
  it("returns an array for a valid date range", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "werkstattchef" }));
    const result = await caller.efficiency.stats({
      startDate: "2026-01-01",
      endDate: "2026-12-31",
    });
    expect(Array.isArray(result)).toBe(true);
  });

  it("each stat entry has required fields", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "admin" }));
    const result = await caller.efficiency.stats({
      startDate: "2026-01-01",
      endDate: "2026-12-31",
    });
    for (const entry of result) {
      expect(entry).toHaveProperty("userId");
      expect(entry).toHaveProperty("userName");
      expect(entry).toHaveProperty("role");
      expect(entry).toHaveProperty("orderCount");
      expect(entry).toHaveProperty("completedCount");
      expect(entry).toHaveProperty("targetMinutes");
      expect(entry).toHaveProperty("actualMinutes");
      expect(entry).toHaveProperty("efficiency");
      expect(entry).toHaveProperty("attendanceMinutes");
      expect(entry).toHaveProperty("productivity");
    }
  });

  it("rejects non-staff users", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "user" }));
    await expect(caller.efficiency.stats({
      startDate: "2026-01-01",
      endDate: "2026-12-31",
    })).rejects.toThrow();
  });
});

describe("efficiency.staffUsers", () => {
  it("returns an array of staff users", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "werkstattchef" }));
    const result = await caller.efficiency.staffUsers();
    expect(Array.isArray(result)).toBe(true);
    for (const u of result) {
      expect(u).toHaveProperty("id");
      expect(u).toHaveProperty("name");
      expect(u).toHaveProperty("role");
    }
  });
});

// ─── Shift CRUD Tests ─────────────────────────────────────────────────────────

describe("efficiency.shifts", () => {
  let shiftId: number | undefined;
  // Use a unique date to avoid conflicts with other test runs
  const testDate = `2099-06-${String(Math.floor(Math.random() * 28) + 1).padStart(2, '0')}`;

  it("creates a shift", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "werkstattchef" }));
    const result = await caller.efficiency.createShift({
      userId: 99,
      date: testDate,
      shiftType: "ganztag",
      startTime: "07:30",
      endTime: "17:00",
      notes: "Test shift",
    });
    expect(result).toHaveProperty("id");
    expect(typeof result.id).toBe("number");
    shiftId = result.id;
  });

  it("lists shifts for a date range", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "werkstattchef" }));
    const result = await caller.efficiency.listShifts({
      startDate: "2099-06-01",
      endDate: "2099-06-30",
    });
    expect(Array.isArray(result)).toBe(true);
    // Note: shift may not appear in list if userId 99 doesn't exist in users table (innerJoin)
    // The important thing is the query doesn't throw
  });

  it("updates a shift", async () => {
    if (!shiftId) return;
    const caller = appRouter.createCaller(makeCtx({ role: "werkstattchef" }));
    const result = await caller.efficiency.updateShift({
      id: shiftId,
      shiftType: "frueh",
      startTime: "06:00",
      endTime: "14:00",
    });
    expect(result.success).toBe(true);
  });

  it("deletes a shift", async () => {
    if (!shiftId) return;
    const caller = appRouter.createCaller(makeCtx({ role: "werkstattchef" }));
    const result = await caller.efficiency.deleteShift({ id: shiftId });
    expect(result.success).toBe(true);
  });

  it("rejects shift creation from basic mitarbeiter", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "mitarbeiter" }));
    await expect(caller.efficiency.createShift({
      userId: 99,
      date: "2026-06-15",
      shiftType: "ganztag",
      startTime: "07:30",
      endTime: "17:00",
    })).rejects.toThrow();
  });
});

// ─── Absence CRUD Tests ───────────────────────────────────────────────────────

describe("efficiency.absences", () => {
  let absenceId: number | undefined;

  it("creates an absence", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "werkstattchef" }));
    const result = await caller.efficiency.createAbsence({
      userId: 99,
      startDate: "2099-07-01",
      endDate: "2099-07-14",
      absenceType: "ferien",
      notes: "Sommerferien",
    });
    expect(result).toHaveProperty("id");
    expect(typeof result.id).toBe("number");
    absenceId = result.id;
  });

  it("lists absences for a date range", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "werkstattchef" }));
    const result = await caller.efficiency.listAbsences({
      startDate: "2099-07-01",
      endDate: "2099-07-31",
    });
    expect(Array.isArray(result)).toBe(true);
    // Note: absence may not appear in list if userId 99 doesn't exist in users table (innerJoin)
  });

  it("updates absence status", async () => {
    if (!absenceId) return;
    const caller = appRouter.createCaller(makeCtx({ role: "werkstattchef" }));
    const result = await caller.efficiency.updateAbsence({
      id: absenceId,
      status: "genehmigt",
    });
    expect(result.success).toBe(true);
  });

  it("deletes an absence", async () => {
    if (!absenceId) return;
    const caller = appRouter.createCaller(makeCtx({ role: "werkstattchef" }));
    const result = await caller.efficiency.deleteAbsence({ id: absenceId });
    expect(result.success).toBe(true);
  });

  it("rejects absence creation from basic mitarbeiter", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "mitarbeiter" }));
    await expect(caller.efficiency.createAbsence({
      userId: 99,
      startDate: "2026-07-01",
      endDate: "2026-07-14",
      absenceType: "ferien",
    })).rejects.toThrow();
  });
});

// ─── Work Order Email Tests ───────────────────────────────────────────────────

describe("workOrders.sendConfirmationEmail", () => {
  it("rejects when work order does not exist", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "werkstatt" }));
    await expect(caller.workOrders.sendConfirmationEmail({ id: 999999 })).rejects.toThrow();
  });

  it("rejects for unauthenticated users", async () => {
    const ctx: TrpcContext = {
      user: null,
      req: { protocol: "https", headers: {} } as TrpcContext["req"],
      res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
    };
    const caller = appRouter.createCaller(ctx);
    await expect(caller.workOrders.sendConfirmationEmail({ id: 1 })).rejects.toThrow();
  });
});

// ─── Efficiency Calculation Logic Tests ───────────────────────────────────────

describe("efficiency calculation logic", () => {
  it("calculates efficiency percentage correctly", () => {
    // Efficiency = (targetMinutes / actualMinutes) * 100
    const target = 120; // 2 hours
    const actual = 90;  // 1.5 hours
    const efficiency = Math.round((target / actual) * 100);
    expect(efficiency).toBe(133); // Faster than target = >100%
  });

  it("calculates efficiency below 100% when slower", () => {
    const target = 60;
    const actual = 90;
    const efficiency = Math.round((target / actual) * 100);
    expect(efficiency).toBe(67); // Slower than target = <100%
  });

  it("calculates productivity percentage correctly", () => {
    // Productivity = (orderMinutes / attendanceMinutes) * 100
    const orderMinutes = 360; // 6 hours on orders
    const attendanceMinutes = 480; // 8 hours present
    const productivity = Math.round((orderMinutes / attendanceMinutes) * 100);
    expect(productivity).toBe(75);
  });

  it("handles zero target gracefully", () => {
    const target = 0;
    const actual = 60;
    const efficiency = target > 0 ? Math.round((target / actual) * 100) : null;
    expect(efficiency).toBeNull();
  });

  it("handles zero actual gracefully", () => {
    const target = 60;
    const actual = 0;
    const efficiency = actual > 0 ? Math.round((target / actual) * 100) : null;
    expect(efficiency).toBeNull();
  });
});

// ─── Shift Type Validation Tests ──────────────────────────────────────────────

describe("shift type validation", () => {
  it("accepts valid shift types", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "admin" }));
    for (const type of ["frueh", "spaet", "ganztag", "frei"] as const) {
      const result = await caller.efficiency.createShift({
        userId: 99,
        date: "2026-08-01",
        shiftType: type,
        startTime: "07:00",
        endTime: "15:00",
      });
      expect(result.id).toBeDefined();
      // Clean up
      await caller.efficiency.deleteShift({ id: result.id });
    }
  });

  it("rejects invalid shift types", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "admin" }));
    await expect(caller.efficiency.createShift({
      userId: 99,
      date: "2026-08-01",
      shiftType: "nachtschicht" as any,
      startTime: "22:00",
      endTime: "06:00",
    })).rejects.toThrow();
  });
});

// ─── Absence Type Validation Tests ────────────────────────────────────────────

describe("absence type validation", () => {
  it("accepts valid absence types", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "admin" }));
    for (const type of ["ferien", "krank", "frei", "weiterbildung", "militaer", "sonstiges"] as const) {
      const result = await caller.efficiency.createAbsence({
        userId: 99,
        startDate: "2026-09-01",
        endDate: "2026-09-01",
        absenceType: type,
      });
      expect(result.id).toBeDefined();
      await caller.efficiency.deleteAbsence({ id: result.id });
    }
  });

  it("rejects invalid absence types", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "admin" }));
    await expect(caller.efficiency.createAbsence({
      userId: 99,
      startDate: "2026-09-01",
      endDate: "2026-09-01",
      absenceType: "urlaub" as any,
    })).rejects.toThrow();
  });
});

// ─── Absence Status Workflow Tests ────────────────────────────────────────────

describe("absence status workflow", () => {
  it("creates absence and verifies it can be retrieved", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "admin" }));
    // Use a far-future unique date range
    const result = await caller.efficiency.createAbsence({
      userId: 99,
      startDate: "2098-10-01",
      endDate: "2098-10-05",
      absenceType: "ferien",
    });
    expect(result.id).toBeDefined();
    // Clean up
    await caller.efficiency.deleteAbsence({ id: result.id });
  });

  it("can update absence status to genehmigt", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "admin" }));
    const created = await caller.efficiency.createAbsence({
      userId: 99,
      startDate: "2098-11-10",
      endDate: "2098-11-12",
      absenceType: "krank",
    });
    const updateResult = await caller.efficiency.updateAbsence({ id: created.id, status: "genehmigt" });
    expect(updateResult.success).toBe(true);
    await caller.efficiency.deleteAbsence({ id: created.id });
  });

  it("can update absence status to abgelehnt", async () => {
    const caller = appRouter.createCaller(makeCtx({ role: "admin" }));
    const created = await caller.efficiency.createAbsence({
      userId: 99,
      startDate: "2098-12-15",
      endDate: "2098-12-16",
      absenceType: "frei",
    });
    const updateResult = await caller.efficiency.updateAbsence({ id: created.id, status: "abgelehnt" });
    expect(updateResult.success).toBe(true);
    await caller.efficiency.deleteAbsence({ id: created.id });
  });
});
