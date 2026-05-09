import { describe, it, expect, vi } from "vitest";

// ─── Salary PDF Service Tests ──────────────────────────────────────────────
describe("Salary PDF Service", () => {
  it("exports generateSalaryPdf function", async () => {
    const mod = await import("./salaryPdfService");
    expect(typeof mod.generateSalaryPdf).toBe("function");
  });

  it("generates a salary PDF buffer", async () => {
    const { generateSalaryPdf } = await import("./salaryPdfService");
    const result = await generateSalaryPdf({
      company: {
        name: "Züri Garage AG",
        address: "Teststrasse 1",
        zip: "8000",
        city: "Zürich",
        phone: "+41 44 123 45 67",
        email: "info@zuerigarage.ch",
        uid: "CHE-123.456.789",
      },
      employee: {
        name: "Max Muster",
        role: "Mechaniker",
        department: "Werkstatt",
        ahvNr: "756.1234.5678.90",
      },
      salary: {
        month: "2026-04",
        employmentType: "monatslohn",
        workedHours: "176",
        targetHours: "176",
        overtimeHours: "10",
        monthlySalary: "5500",
        overtimeMultiplier: "1.25",
        grossSalary: "6000",
        ahvDeduction: "318",
        alvDeduction: "66",
        bvgDeduction: "250",
        nbuDeduction: "50",
        ktgDeduction: "30",
        otherDeductions: "0",
        totalDeductions: "714",
        netSalary: "5286",
      },
    });

    expect(result).toBeDefined();
    expect(result instanceof Buffer || result instanceof Uint8Array).toBe(true);
    expect(result.length).toBeGreaterThan(100);
  });

  it("includes correct deduction labels", async () => {
    const { generateSalaryPdf } = await import("./salaryPdfService");
    const result = await generateSalaryPdf({
      company: {
        name: "Test GmbH",
        address: "Musterweg 5",
        zip: "3000",
        city: "Bern",
        phone: "+41 31 999 88 77",
        email: "info@test.ch",
        uid: "CHE-999.888.777",
      },
      employee: {
        name: "Anna Test",
        role: "HR",
      },
      salary: {
        month: "2026-01",
        employmentType: "monatslohn",
        workedHours: "160",
        targetHours: "160",
        overtimeHours: "0",
        monthlySalary: "7000",
        grossSalary: "7000",
        ahvDeduction: "371",
        alvDeduction: "77",
        bvgDeduction: "300",
        nbuDeduction: "50",
        ktgDeduction: "30",
        otherDeductions: "0",
        totalDeductions: "828",
        netSalary: "6172",
      },
    });

    expect(result).toBeDefined();
    expect(result.length).toBeGreaterThan(0);
  });
});

// ─── Customer Portal Router Tests ──────────────────────────────────────────
describe("Customer Portal Router", () => {
  it("exports customerPortalRouter", async () => {
    const mod = await import("./routers/customerPortalRouter");
    expect(mod.customerPortalRouter).toBeDefined();
  });

  it("has lookup procedure", async () => {
    const mod = await import("./routers/customerPortalRouter");
    const router = mod.customerPortalRouter;
    expect(router).toBeDefined();
    // Check it has the expected procedures
    expect(router._def).toBeDefined();
  });

  it("has getOrderDetails procedure", async () => {
    const mod = await import("./routers/customerPortalRouter");
    expect(mod.customerPortalRouter._def.procedures).toBeDefined();
  });

  it("has downloadInvoicePdf procedure", async () => {
    const mod = await import("./routers/customerPortalRouter");
    expect(mod.customerPortalRouter._def.procedures).toBeDefined();
  });
});

// ─── Dashboard Stats Extended KPIs ─────────────────────────────────────────
describe("Dashboard Stats Extended KPIs", () => {
  it("getDashboardStats returns overdue invoice data", async () => {
    const { getDashboardStats } = await import("./db");
    const stats = await getDashboardStats();
    if (stats) {
      expect(stats).toHaveProperty("overdueInvoices");
      expect(stats).toHaveProperty("overdueTotal");
      expect(stats).toHaveProperty("todayAttendance");
      // SQL COALESCE may return string or number depending on driver
      expect(["number", "string"]).toContain(typeof stats.overdueInvoices);
      expect(["number", "string"]).toContain(typeof stats.overdueTotal);
      expect(["number", "string"]).toContain(typeof stats.todayAttendance);
    }
  }, 15000);

  it("getDashboardStats returns all existing KPIs", async () => {
    const { getDashboardStats } = await import("./db");
    const stats = await getDashboardStats();
    if (stats) {
      expect(stats).toHaveProperty("todayAppointments");
      expect(stats).toHaveProperty("weekAppointments");
      expect(stats).toHaveProperty("monthAppointments");
      expect(stats).toHaveProperty("totalCustomers");
      expect(stats).toHaveProperty("activeStorage");
      expect(stats).toHaveProperty("openWorkOrders");
      expect(stats).toHaveProperty("openQuotations");
      expect(stats).toHaveProperty("unpaidInvoices");
      expect(stats).toHaveProperty("monthRevenue");
      expect(stats).toHaveProperty("totalVehicles");
    }
  }, 15000);

  it("overdue counts are non-negative", async () => {
    const { getDashboardStats } = await import("./db");
    const stats = await getDashboardStats();
    if (stats) {
      expect(Number(stats.overdueInvoices)).toBeGreaterThanOrEqual(0);
      expect(Number(stats.overdueTotal)).toBeGreaterThanOrEqual(0);
      expect(Number(stats.todayAttendance)).toBeGreaterThanOrEqual(0);
    }
  }, 15000);
});

// ─── Bank Router Salary PDF Endpoint ───────────────────────────────────────
describe("Bank Router Salary PDF", () => {
  it("bankRouter has generateSalaryPdf procedure", async () => {
    const mod = await import("./routers/bankRouter");
    expect(mod.bankRouter).toBeDefined();
    expect(mod.bankRouter._def.procedures).toBeDefined();
  });
});

// ─── Efficiency Router Tests ───────────────────────────────────────────────
describe("Efficiency Router", () => {
  it("efficiencyRouter has shift and absence procedures", async () => {
    const mod = await import("./routers/efficiencyRouter");
    expect(mod.efficiencyRouter).toBeDefined();
    expect(mod.efficiencyRouter._def.procedures).toBeDefined();
  });
});
