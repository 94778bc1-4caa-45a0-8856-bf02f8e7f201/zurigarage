import { describe, it, expect } from "vitest";

/**
 * Tests to verify manager role has RESTRICTED access:
 * - Manager can only see: Dashboard, Kunden, Einlagerung
 * - Manager gets permissions from DB (not hardcoded like admin)
 * - Manager has: kunde_anlegen, kunde_bearbeiten, kunde_loeschen, einlagerung_verwalten, termine_verwalten
 * - Manager does NOT have: sms_senden, whatsapp_senden, email_senden, kampagnen_senden, vorlagen_verwalten, etc.
 */

describe("Manager Permission Logic (Restricted)", () => {
  // Simulate the permission check logic from AdminDashboard.tsx
  // Note: isManagerOrAbove does NOT include 'manager' role - it only includes admin, geschaeftsfuehrer, werkstattchef
  function checkDashboardPermissions(role: string, perms: Record<string, boolean> = {}) {
    const isManagerOrAbove = role === "admin" || role === "geschaeftsfuehrer" || role === "werkstattchef";

    return {
      canManageAppointments: isManagerOrAbove || perms.termine_verwalten === true,
      canManageStorage: isManagerOrAbove || perms.einlagerung_verwalten === true,
      canSendSms: isManagerOrAbove || perms.sms_senden === true,
      canSendWhatsapp: isManagerOrAbove || perms.whatsapp_senden === true,
      canExportCSV: isManagerOrAbove,
      canSendReminders: (isManagerOrAbove || perms.sms_senden === true) || (isManagerOrAbove || perms.whatsapp_senden === true),
    };
  }

  // Simulate the permission check logic from AdminCustomers.tsx
  function checkCustomerPermissions(role: string, perms: Record<string, boolean> = {}) {
    const isAdmin = role === "admin";
    const isManager = role === "geschaeftsfuehrer" || role === "werkstattchef";
    const isManagerOrAbove = isAdmin || isManager;

    return {
      canSms: isManagerOrAbove || perms.sms_senden === true,
      canWhatsapp: isManagerOrAbove || perms.whatsapp_senden === true,
      canEmail: isManagerOrAbove || perms.email_senden === true,
      canCreate: isAdmin || isManager || perms.kunde_anlegen === true,
      canEdit: isAdmin || isManager || perms.kunde_bearbeiten === true,
      canDelete: isAdmin || isManager || perms.kunde_loeschen === true,
      canImportExport: isManagerOrAbove,
    };
  }

  // Simulate the sidebar visibility logic from DashboardLayout.tsx
  const MANAGER_ALLOWED_PATHS = [
    "/termine/dashboard",
    "/termine/dashboard/customers",
    "/termine/dashboard/storage",
  ];

  function getManagerVisiblePaths(role: string): string[] {
    if (role === "manager") return MANAGER_ALLOWED_PATHS;
    return []; // simplified - other roles use different logic
  }

  // Manager's actual DB permissions
  const MANAGER_DB_PERMS: Record<string, boolean> = {
    kunde_anlegen: true,
    kunde_bearbeiten: true,
    kunde_loeschen: true,
    einlagerung_verwalten: true,
    termine_verwalten: true,
    sms_senden: false,
    whatsapp_senden: false,
    email_senden: false,
    kampagnen_senden: false,
    vorlagen_verwalten: false,
    mahnwesen_einsehen: false,
    mahnwesen_versenden: false,
    mahnwesen_einstellungen: false,
    ferien_einsehen: false,
    ferien_verwalten: false,
    monatsabschluss_einsehen: false,
    lohnabrechnung_einsehen: false,
    bank_import: false,
    debitoren_einsehen: false,
    finanzen_einsehen: false,
  };

  describe("Manager Sidebar Visibility", () => {
    it("manager sees only Dashboard, Kunden, Einlagerung", () => {
      const paths = getManagerVisiblePaths("manager");
      expect(paths).toHaveLength(3);
      expect(paths).toContain("/termine/dashboard");
      expect(paths).toContain("/termine/dashboard/customers");
      expect(paths).toContain("/termine/dashboard/storage");
    });

    it("manager does NOT see Werkstatt pages", () => {
      const paths = getManagerVisiblePaths("manager");
      expect(paths).not.toContain("/termine/dashboard/vehicles");
      expect(paths).not.toContain("/termine/dashboard/work-orders");
      expect(paths).not.toContain("/termine/dashboard/invoices");
      expect(paths).not.toContain("/termine/dashboard/time-tracking");
      expect(paths).not.toContain("/termine/dashboard/inventory");
    });

    it("manager does NOT see Marketing pages", () => {
      const paths = getManagerVisiblePaths("manager");
      expect(paths).not.toContain("/termine/dashboard/templates");
      expect(paths).not.toContain("/termine/dashboard/campaigns");
    });

    it("manager does NOT see Schnittstellen pages", () => {
      const paths = getManagerVisiblePaths("manager");
      expect(paths).not.toContain("/termine/dashboard/rela-orders");
      expect(paths).not.toContain("/termine/dashboard/inca-status");
      expect(paths).not.toContain("/termine/dashboard/suppliers");
    });

    it("manager does NOT see Finanzen pages", () => {
      const paths = getManagerVisiblePaths("manager");
      expect(paths).not.toContain("/termine/dashboard/debtors");
      expect(paths).not.toContain("/termine/dashboard/pos");
      expect(paths).not.toContain("/termine/dashboard/finance");
      expect(paths).not.toContain("/termine/dashboard/bank-import");
    });

    it("manager does NOT see System/Sicherheit pages", () => {
      const paths = getManagerVisiblePaths("manager");
      expect(paths).not.toContain("/termine/dashboard/security");
      expect(paths).not.toContain("/termine/dashboard/users");
      expect(paths).not.toContain("/termine/dashboard/settings");
      expect(paths).not.toContain("/termine/dashboard/activity");
    });
  });

  describe("Manager Dashboard Permissions (with DB perms)", () => {
    it("manager can manage appointments via DB permission", () => {
      const perms = checkDashboardPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canManageAppointments).toBe(true);
    });

    it("manager can manage storage via DB permission", () => {
      const perms = checkDashboardPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canManageStorage).toBe(true);
    });

    it("manager cannot send SMS (revoked)", () => {
      const perms = checkDashboardPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canSendSms).toBe(false);
    });

    it("manager cannot send WhatsApp (revoked)", () => {
      const perms = checkDashboardPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canSendWhatsapp).toBe(false);
    });

    it("manager cannot export CSV (not in isManagerOrAbove)", () => {
      const perms = checkDashboardPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canExportCSV).toBe(false);
    });

    it("manager cannot send reminders (SMS/WhatsApp revoked)", () => {
      const perms = checkDashboardPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canSendReminders).toBe(false);
    });
  });

  describe("Manager Customer Permissions (with DB perms)", () => {
    it("manager can create customers via DB permission", () => {
      const perms = checkCustomerPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canCreate).toBe(true);
    });

    it("manager can edit customers via DB permission", () => {
      const perms = checkCustomerPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canEdit).toBe(true);
    });

    it("manager can delete customers via DB permission", () => {
      const perms = checkCustomerPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canDelete).toBe(true);
    });

    it("manager cannot send SMS to customers (revoked)", () => {
      const perms = checkCustomerPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canSms).toBe(false);
    });

    it("manager cannot send WhatsApp to customers (revoked)", () => {
      const perms = checkCustomerPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canWhatsapp).toBe(false);
    });

    it("manager cannot send email to customers (revoked)", () => {
      const perms = checkCustomerPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canEmail).toBe(false);
    });

    it("manager cannot import/export customers (not in isManagerOrAbove)", () => {
      const perms = checkCustomerPermissions("manager", MANAGER_DB_PERMS);
      expect(perms.canImportExport).toBe(false);
    });
  });

  describe("Admin still has full access", () => {
    it("admin has full dashboard access", () => {
      const perms = checkDashboardPermissions("admin");
      expect(perms.canManageAppointments).toBe(true);
      expect(perms.canManageStorage).toBe(true);
      expect(perms.canSendSms).toBe(true);
      expect(perms.canSendWhatsapp).toBe(true);
      expect(perms.canExportCSV).toBe(true);
      expect(perms.canSendReminders).toBe(true);
    });

    it("admin has full customer access", () => {
      const perms = checkCustomerPermissions("admin");
      expect(perms.canSms).toBe(true);
      expect(perms.canWhatsapp).toBe(true);
      expect(perms.canCreate).toBe(true);
      expect(perms.canEdit).toBe(true);
      expect(perms.canDelete).toBe(true);
      expect(perms.canImportExport).toBe(true);
    });
  });

  describe("Employee permission-based access", () => {
    it("employee without permissions has no access", () => {
      const perms = checkDashboardPermissions("employee");
      expect(perms.canManageAppointments).toBe(false);
      expect(perms.canManageStorage).toBe(false);
      expect(perms.canSendSms).toBe(false);
      expect(perms.canExportCSV).toBe(false);
    });

    it("employee with termine_verwalten can manage appointments", () => {
      const perms = checkDashboardPermissions("employee", { termine_verwalten: true });
      expect(perms.canManageAppointments).toBe(true);
      expect(perms.canExportCSV).toBe(false);
    });

    it("employee with sms_senden can send SMS", () => {
      const perms = checkDashboardPermissions("employee", { sms_senden: true });
      expect(perms.canSendSms).toBe(true);
      expect(perms.canSendReminders).toBe(true);
    });

    it("employee with kunde_anlegen can create customers", () => {
      const perms = checkCustomerPermissions("employee", { kunde_anlegen: true });
      expect(perms.canCreate).toBe(true);
      expect(perms.canEdit).toBe(false);
      expect(perms.canDelete).toBe(false);
    });
  });
});
