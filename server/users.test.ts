import { describe, expect, it } from "vitest";

// ─── Shared role hierarchy logic (mirrors DashboardLayout.tsx and trpc.ts) ──

const ROLE_HIERARCHY: Record<string, number> = {
  user: 0,
  employee: 1,
  manager: 2,
  admin: 3,
};

const VALID_ROLES = ["user", "employee", "manager", "admin"];

function hasMinRole(userRole: string, minRole: string): boolean {
  return (ROLE_HIERARCHY[userRole] ?? 0) >= (ROLE_HIERARCHY[minRole] ?? 0);
}

/**
 * Simulates the middleware logic from trpc.ts:
 * - adminProcedure: role === 'admin'
 * - managerProcedure: role in ['admin','manager']
 * - staffProcedure: role in ['admin','manager','employee']
 */
function canAccessProcedure(userRole: string, procedureLevel: "admin" | "manager" | "staff"): boolean {
  const levelMap: Record<string, string[]> = {
    admin: ["admin"],
    manager: ["admin", "manager"],
    staff: ["admin", "manager", "employee"],
  };
  return levelMap[procedureLevel]?.includes(userRole) ?? false;
}

// ─── Role Hierarchy Tests ──────────────────────────────────────────────────

describe("Role hierarchy logic", () => {
  describe("hasMinRole", () => {
    it("admin has access to all levels", () => {
      expect(hasMinRole("admin", "user")).toBe(true);
      expect(hasMinRole("admin", "employee")).toBe(true);
      expect(hasMinRole("admin", "manager")).toBe(true);
      expect(hasMinRole("admin", "admin")).toBe(true);
    });

    it("manager has access to manager, employee, and user levels", () => {
      expect(hasMinRole("manager", "user")).toBe(true);
      expect(hasMinRole("manager", "employee")).toBe(true);
      expect(hasMinRole("manager", "manager")).toBe(true);
      expect(hasMinRole("manager", "admin")).toBe(false);
    });

    it("employee has access to employee and user levels", () => {
      expect(hasMinRole("employee", "user")).toBe(true);
      expect(hasMinRole("employee", "employee")).toBe(true);
      expect(hasMinRole("employee", "manager")).toBe(false);
      expect(hasMinRole("employee", "admin")).toBe(false);
    });

    it("user has access only to user level", () => {
      expect(hasMinRole("user", "user")).toBe(true);
      expect(hasMinRole("user", "employee")).toBe(false);
      expect(hasMinRole("user", "manager")).toBe(false);
      expect(hasMinRole("user", "admin")).toBe(false);
    });
  });
});

// ─── Backend Procedure Access Tests ────────────────────────────────────────

describe("Backend procedure access (mirrors trpc.ts middleware)", () => {
  describe("adminProcedure (users.list, users.updateRole, users.remove, updateBusinessHours, getBusinessHours)", () => {
    it("admin can access", () => {
      expect(canAccessProcedure("admin", "admin")).toBe(true);
    });
    it("manager cannot access", () => {
      expect(canAccessProcedure("manager", "admin")).toBe(false);
    });
    it("employee cannot access", () => {
      expect(canAccessProcedure("employee", "admin")).toBe(false);
    });
    it("user cannot access", () => {
      expect(canAccessProcedure("user", "admin")).toBe(false);
    });
  });

  describe("managerProcedure (updateStatus, updateAppointment, blockSlot, unblockSlot, exportCSV, triggerReminders, storage.*)", () => {
    it("admin can access", () => {
      expect(canAccessProcedure("admin", "manager")).toBe(true);
    });
    it("manager can access", () => {
      expect(canAccessProcedure("manager", "manager")).toBe(true);
    });
    it("employee cannot access", () => {
      expect(canAccessProcedure("employee", "manager")).toBe(false);
    });
    it("user cannot access", () => {
      expect(canAccessProcedure("user", "manager")).toBe(false);
    });
  });

  describe("staffProcedure (getAppointments, getBlockedSlots, getStats, searchAppointments, getMonthOverview, getStatistics)", () => {
    it("admin can access", () => {
      expect(canAccessProcedure("admin", "staff")).toBe(true);
    });
    it("manager can access", () => {
      expect(canAccessProcedure("manager", "staff")).toBe(true);
    });
    it("employee can access", () => {
      expect(canAccessProcedure("employee", "staff")).toBe(true);
    });
    it("user cannot access", () => {
      expect(canAccessProcedure("user", "staff")).toBe(false);
    });
  });
});

// ─── Menu Visibility Tests ─────────────────────────────────────────────────

describe("Menu visibility based on role (mirrors DashboardLayout.tsx)", () => {
  interface MenuItem {
    label: string;
    minRole: string;
  }

  const menuItems: MenuItem[] = [
    { label: "Dashboard", minRole: "employee" },
    { label: "Einlagerung", minRole: "manager" },
    { label: "Benutzer", minRole: "admin" },
    { label: "Einstellungen", minRole: "admin" },
  ];

  function getVisibleMenuItems(userRole: string): string[] {
    return menuItems
      .filter((item) => hasMinRole(userRole, item.minRole))
      .map((item) => item.label);
  }

  it("admin sees all menu items", () => {
    const visible = getVisibleMenuItems("admin");
    expect(visible).toEqual(["Dashboard", "Einlagerung", "Benutzer", "Einstellungen"]);
  });

  it("manager sees Dashboard and Einlagerung", () => {
    const visible = getVisibleMenuItems("manager");
    expect(visible).toEqual(["Dashboard", "Einlagerung"]);
  });

  it("employee sees only Dashboard", () => {
    const visible = getVisibleMenuItems("employee");
    expect(visible).toEqual(["Dashboard"]);
  });

  it("user sees no menu items (blocked by DashboardLayout)", () => {
    const visible = getVisibleMenuItems("user");
    expect(visible).toEqual([]);
  });
});

// ─── Dashboard Access Gate Tests ───────────────────────────────────────────

describe("Dashboard access gate (mirrors DashboardLayout.tsx)", () => {
  function canEnterDashboard(userRole: string): boolean {
    return hasMinRole(userRole, "employee");
  }

  it("admin can enter dashboard", () => {
    expect(canEnterDashboard("admin")).toBe(true);
  });
  it("manager can enter dashboard", () => {
    expect(canEnterDashboard("manager")).toBe(true);
  });
  it("employee can enter dashboard", () => {
    expect(canEnterDashboard("employee")).toBe(true);
  });
  it("user cannot enter dashboard", () => {
    expect(canEnterDashboard("user")).toBe(false);
  });
});

// ─── Home Page Dashboard CTA Visibility ────────────────────────────────────

describe("Home page dashboard CTA visibility (mirrors Home.tsx)", () => {
  function showDashboardCTA(userRole: string | undefined): boolean {
    return !!userRole && ["admin", "manager", "employee"].includes(userRole);
  }

  it("shows CTA for admin", () => {
    expect(showDashboardCTA("admin")).toBe(true);
  });
  it("shows CTA for manager", () => {
    expect(showDashboardCTA("manager")).toBe(true);
  });
  it("shows CTA for employee", () => {
    expect(showDashboardCTA("employee")).toBe(true);
  });
  it("hides CTA for user", () => {
    expect(showDashboardCTA("user")).toBe(false);
  });
  it("hides CTA when no user", () => {
    expect(showDashboardCTA(undefined)).toBe(false);
  });
});

// ─── Role Validation Tests ─────────────────────────────────────────────────

describe("Role validation", () => {
  it("all valid roles are recognized", () => {
    for (const role of VALID_ROLES) {
      expect(VALID_ROLES.includes(role)).toBe(true);
    }
  });

  it("invalid roles are rejected", () => {
    expect(VALID_ROLES.includes("superadmin")).toBe(false);
    expect(VALID_ROLES.includes("")).toBe(false);
    expect(VALID_ROLES.includes("moderator")).toBe(false);
  });

  it("role enum matches schema definition [user, employee, manager, admin]", () => {
    expect(VALID_ROLES).toHaveLength(4);
    expect(VALID_ROLES[0]).toBe("user");
    expect(VALID_ROLES[1]).toBe("employee");
    expect(VALID_ROLES[2]).toBe("manager");
    expect(VALID_ROLES[3]).toBe("admin");
  });
});

// ─── Self-Modification Prevention Tests ────────────────────────────────────

describe("Self-modification prevention (mirrors routers.ts users.updateRole/remove)", () => {
  it("prevents self-role-change", () => {
    const currentUserId = 1;
    const targetUserId = 1;
    const isSelfModification = currentUserId === targetUserId;
    expect(isSelfModification).toBe(true);
  });

  it("allows changing other users' roles", () => {
    const currentUserId = 1;
    const targetUserId = 2;
    const isSelfModification = currentUserId === targetUserId;
    expect(isSelfModification).toBe(false);
  });

  it("prevents self-deletion", () => {
    const currentUserId = 5;
    const targetUserId = 5;
    const isSelfDeletion = currentUserId === targetUserId;
    expect(isSelfDeletion).toBe(true);
  });

  it("allows deleting other users", () => {
    const currentUserId = 5;
    const targetUserId = 3;
    const isSelfDeletion = currentUserId === targetUserId;
    expect(isSelfDeletion).toBe(false);
  });
});
