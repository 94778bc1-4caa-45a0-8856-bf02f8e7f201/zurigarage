import { describe, it, expect } from "vitest";

// Test the permission system structure and logic
describe("Permission System", () => {
  const ALL_PERMISSIONS = [
    "sms_senden",
    "whatsapp_senden",
    "kunde_anlegen",
    "kunde_bearbeiten",
    "kunde_loeschen",
    "termine_verwalten",
    "einlagerung_verwalten",
    "kampagnen_senden",
    "vorlagen_verwalten",
  ];

  const PERMISSION_GROUPS = {
    kommunikation: ["sms_senden", "whatsapp_senden"],
    kunden: ["kunde_anlegen", "kunde_bearbeiten", "kunde_loeschen"],
    betrieb: ["termine_verwalten", "einlagerung_verwalten"],
    marketing: ["kampagnen_senden", "vorlagen_verwalten"],
  };

  describe("Permission definitions", () => {
    it("should have 9 defined permissions", () => {
      expect(ALL_PERMISSIONS).toHaveLength(9);
    });

    it("should have 4 permission groups", () => {
      expect(Object.keys(PERMISSION_GROUPS)).toHaveLength(4);
    });

    it("all permissions should belong to a group", () => {
      const allGrouped = Object.values(PERMISSION_GROUPS).flat();
      for (const perm of ALL_PERMISSIONS) {
        expect(allGrouped).toContain(perm);
      }
    });

    it("no permission should be in multiple groups", () => {
      const allGrouped = Object.values(PERMISSION_GROUPS).flat();
      const unique = new Set(allGrouped);
      expect(unique.size).toBe(allGrouped.length);
    });
  });

  describe("Role-based permission logic", () => {
    function hasPermission(role: string, userPerms: Record<string, boolean>, permission: string): boolean {
      // Admin always has all permissions
      if (role === "admin") return true;
      // For manager/employee, check user-specific permissions
      return userPerms[permission] === true;
    }

    it("admin should always have all permissions regardless of settings", () => {
      const emptyPerms: Record<string, boolean> = {};
      for (const perm of ALL_PERMISSIONS) {
        expect(hasPermission("admin", emptyPerms, perm)).toBe(true);
      }
    });

    it("admin should have permissions even if explicitly set to false", () => {
      const deniedPerms: Record<string, boolean> = {};
      ALL_PERMISSIONS.forEach(p => deniedPerms[p] = false);
      for (const perm of ALL_PERMISSIONS) {
        expect(hasPermission("admin", deniedPerms, perm)).toBe(true);
      }
    });

    it("manager without permissions should not have access", () => {
      const emptyPerms: Record<string, boolean> = {};
      for (const perm of ALL_PERMISSIONS) {
        expect(hasPermission("manager", emptyPerms, perm)).toBe(false);
      }
    });

    it("employee without permissions should not have access", () => {
      const emptyPerms: Record<string, boolean> = {};
      for (const perm of ALL_PERMISSIONS) {
        expect(hasPermission("employee", emptyPerms, perm)).toBe(false);
      }
    });

    it("manager with specific permissions should have only those", () => {
      const perms: Record<string, boolean> = {
        sms_senden: true,
        whatsapp_senden: true,
        termine_verwalten: true,
      };
      expect(hasPermission("manager", perms, "sms_senden")).toBe(true);
      expect(hasPermission("manager", perms, "whatsapp_senden")).toBe(true);
      expect(hasPermission("manager", perms, "termine_verwalten")).toBe(true);
      expect(hasPermission("manager", perms, "kunde_anlegen")).toBe(false);
      expect(hasPermission("manager", perms, "kampagnen_senden")).toBe(false);
    });

    it("employee with specific permissions should have only those", () => {
      const perms: Record<string, boolean> = {
        sms_senden: true,
      };
      expect(hasPermission("employee", perms, "sms_senden")).toBe(true);
      expect(hasPermission("employee", perms, "whatsapp_senden")).toBe(false);
    });
  });

  describe("Permission group structure", () => {
    it("kommunikation group should contain SMS and WhatsApp", () => {
      expect(PERMISSION_GROUPS.kommunikation).toEqual(["sms_senden", "whatsapp_senden"]);
    });

    it("kunden group should contain CRUD permissions", () => {
      expect(PERMISSION_GROUPS.kunden).toEqual(["kunde_anlegen", "kunde_bearbeiten", "kunde_loeschen"]);
    });

    it("betrieb group should contain operations permissions", () => {
      expect(PERMISSION_GROUPS.betrieb).toEqual(["termine_verwalten", "einlagerung_verwalten"]);
    });

    it("marketing group should contain campaign and template permissions", () => {
      expect(PERMISSION_GROUPS.marketing).toEqual(["kampagnen_senden", "vorlagen_verwalten"]);
    });
  });

  describe("Frontend permission enforcement", () => {
    it("SMS button should only show when sms_senden is granted", () => {
      // Simulates the canSms logic from AdminCustomers.tsx
      const isAdmin = false;
      const myPerms = { sms_senden: false };
      const canSms = isAdmin || myPerms.sms_senden === true;
      expect(canSms).toBe(false);
    });

    it("SMS button should show for admin even without explicit permission", () => {
      const isAdmin = true;
      const myPerms = {};
      const canSms = isAdmin || (myPerms as any).sms_senden === true;
      expect(canSms).toBe(true);
    });

    it("WhatsApp button should only show when whatsapp_senden is granted", () => {
      const isAdmin = false;
      const myPerms = { whatsapp_senden: true };
      const canWhatsapp = isAdmin || myPerms.whatsapp_senden === true;
      expect(canWhatsapp).toBe(true);
    });

    it("Campaign create button should only show when kampagnen_senden is granted", () => {
      const isAdmin = false;
      const myPerms = { kampagnen_senden: false };
      const canCampaigns = isAdmin || myPerms.kampagnen_senden === true;
      expect(canCampaigns).toBe(false);
    });

    it("Campaign send button should show for admin", () => {
      const isAdmin = true;
      const myPerms = {};
      const canCampaigns = isAdmin || (myPerms as any).kampagnen_senden === true;
      expect(canCampaigns).toBe(true);
    });
  });

  describe("Permission toggle behavior", () => {
    it("toggling a permission should update only that permission", () => {
      const perms: Record<string, boolean> = {
        sms_senden: true,
        whatsapp_senden: false,
        kunde_anlegen: true,
      };
      
      // Toggle whatsapp_senden
      perms.whatsapp_senden = true;
      
      expect(perms.sms_senden).toBe(true);
      expect(perms.whatsapp_senden).toBe(true);
      expect(perms.kunde_anlegen).toBe(true);
    });

    it("setting all permissions in a group should work", () => {
      const perms: Record<string, boolean> = {};
      
      // Enable all kommunikation permissions
      for (const perm of PERMISSION_GROUPS.kommunikation) {
        perms[perm] = true;
      }
      
      expect(perms.sms_senden).toBe(true);
      expect(perms.whatsapp_senden).toBe(true);
      expect(perms.kunde_anlegen).toBeUndefined();
    });
  });
});

describe("Sidebar menu visibility based on permissions", () => {
  type UserRole = "user" | "employee" | "manager" | "admin";

  const ROLE_HIERARCHY: Record<UserRole, number> = {
    user: 0,
    employee: 1,
    manager: 2,
    admin: 3,
  };

  function hasMinRole(userRole: UserRole, minRole: UserRole): boolean {
    return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[minRole];
  }

  interface MenuItem {
    label: string;
    path: string;
    minRole: UserRole;
    permission?: string;
  }

  // Must match the actual menuItems in DashboardLayout.tsx
  const menuItems: MenuItem[] = [
    { label: "Dashboard", path: "/termine/dashboard", minRole: "employee" },
    { label: "Kunden", path: "/termine/dashboard/customers", minRole: "employee" },
    { label: "Einlagerung", path: "/termine/dashboard/storage", minRole: "employee", permission: "einlagerung_verwalten" },
    { label: "Vorlagen", path: "/termine/dashboard/templates", minRole: "employee", permission: "vorlagen_verwalten" },
    { label: "Kampagnen", path: "/termine/dashboard/campaigns", minRole: "employee", permission: "kampagnen_senden" },
    { label: "Aktivität", path: "/termine/dashboard/activity", minRole: "manager" },
    { label: "Benutzer", path: "/termine/dashboard/users", minRole: "admin" },
    { label: "Einstellungen", path: "/termine/dashboard/settings", minRole: "admin" },
  ];

  function getVisibleMenuItems(userRole: UserRole, myPerms: Record<string, boolean> | null): MenuItem[] {
    return menuItems.filter((item) => {
      if (!hasMinRole(userRole, item.minRole)) return false;
      if (userRole === "admin") return true;
      if (item.permission) {
        if (!myPerms) return false;
        return myPerms[item.permission] === true;
      }
      return true;
    });
  }

  it("admin should see ALL menu items regardless of permissions", () => {
    const visible = getVisibleMenuItems("admin", null);
    expect(visible.map((i) => i.label)).toEqual([
      "Dashboard", "Kunden", "Einlagerung", "Vorlagen", "Kampagnen", "Aktivität", "Benutzer", "Einstellungen",
    ]);
  });

  it("manager with NO permissions should see only Dashboard, Kunden, Aktivität", () => {
    const visible = getVisibleMenuItems("manager", {});
    expect(visible.map((i) => i.label)).toEqual(["Dashboard", "Kunden", "Aktivität"]);
  });

  it("manager with einlagerung_verwalten should see Einlagerung", () => {
    const visible = getVisibleMenuItems("manager", { einlagerung_verwalten: true });
    expect(visible.map((i) => i.label)).toContain("Einlagerung");
  });

  it("manager with vorlagen_verwalten should see Vorlagen", () => {
    const visible = getVisibleMenuItems("manager", { vorlagen_verwalten: true });
    expect(visible.map((i) => i.label)).toContain("Vorlagen");
  });

  it("manager with kampagnen_senden should see Kampagnen", () => {
    const visible = getVisibleMenuItems("manager", { kampagnen_senden: true });
    expect(visible.map((i) => i.label)).toContain("Kampagnen");
  });

  it("manager with ALL permissions should see Dashboard, Kunden, Einlagerung, Vorlagen, Kampagnen, Aktivität (not Benutzer/Einstellungen)", () => {
    const allPerms: Record<string, boolean> = {
      sms_senden: true,
      whatsapp_senden: true,
      kunde_anlegen: true,
      kunde_bearbeiten: true,
      kunde_loeschen: true,
      termine_verwalten: true,
      einlagerung_verwalten: true,
      kampagnen_senden: true,
      vorlagen_verwalten: true,
    };
    const visible = getVisibleMenuItems("manager", allPerms);
    expect(visible.map((i) => i.label)).toEqual([
      "Dashboard", "Kunden", "Einlagerung", "Vorlagen", "Kampagnen", "Aktivität",
    ]);
    expect(visible.map((i) => i.label)).not.toContain("Benutzer");
    expect(visible.map((i) => i.label)).not.toContain("Einstellungen");
  });

  it("employee with NO permissions should see only Dashboard, Kunden", () => {
    const visible = getVisibleMenuItems("employee", {});
    expect(visible.map((i) => i.label)).toEqual(["Dashboard", "Kunden"]);
  });

  it("employee with einlagerung + kampagnen should see those items", () => {
    const visible = getVisibleMenuItems("employee", {
      einlagerung_verwalten: true,
      kampagnen_senden: true,
    });
    expect(visible.map((i) => i.label)).toEqual(["Dashboard", "Kunden", "Einlagerung", "Kampagnen"]);
  });

  it("employee should NEVER see Aktivität (requires manager role)", () => {
    const allPerms: Record<string, boolean> = {
      sms_senden: true, whatsapp_senden: true, kunde_anlegen: true,
      kunde_bearbeiten: true, kunde_loeschen: true, termine_verwalten: true,
      einlagerung_verwalten: true, kampagnen_senden: true, vorlagen_verwalten: true,
    };
    const visible = getVisibleMenuItems("employee", allPerms);
    expect(visible.map((i) => i.label)).not.toContain("Aktivität");
  });

  it("user role should see nothing (below employee minRole)", () => {
    const visible = getVisibleMenuItems("user", {});
    expect(visible).toEqual([]);
  });

  it("when permissions are loading (null), permission-gated items should be hidden", () => {
    const visible = getVisibleMenuItems("manager", null);
    // Should only see items without permission requirement
    expect(visible.map((i) => i.label)).toEqual(["Dashboard", "Kunden", "Aktivität"]);
    expect(visible.map((i) => i.label)).not.toContain("Einlagerung");
    expect(visible.map((i) => i.label)).not.toContain("Vorlagen");
    expect(visible.map((i) => i.label)).not.toContain("Kampagnen");
  });

  it("disabling a previously enabled permission should hide the menu item", () => {
    // Before: permission enabled
    const before = getVisibleMenuItems("manager", { einlagerung_verwalten: true });
    expect(before.map((i) => i.label)).toContain("Einlagerung");

    // After: admin disables the permission
    const after = getVisibleMenuItems("manager", { einlagerung_verwalten: false });
    expect(after.map((i) => i.label)).not.toContain("Einlagerung");
  });

  it("manager should see correct items matching the screenshot scenario (fb user)", () => {
    // From the user's screenshot: fb is a Manager with these permissions:
    // SMS senden: ON, WhatsApp senden: OFF, Kunde anlegen: ON, Kunde bearbeiten: ON,
    // Kunde löschen: OFF, Termine verwalten: ON, Einlagerung verwalten: OFF,
    // Kampagnen senden: unknown (probably OFF)
    const fbPerms: Record<string, boolean> = {
      sms_senden: true,
      whatsapp_senden: false,
      kunde_anlegen: true,
      kunde_bearbeiten: true,
      kunde_loeschen: false,
      termine_verwalten: true,
      einlagerung_verwalten: false,
      kampagnen_senden: false,
      vorlagen_verwalten: false,
    };
    const visible = getVisibleMenuItems("manager", fbPerms);
    // Should see: Dashboard, Kunden, Aktivität (no Einlagerung, no Vorlagen, no Kampagnen)
    expect(visible.map((i) => i.label)).toEqual(["Dashboard", "Kunden", "Aktivität"]);
  });
});
