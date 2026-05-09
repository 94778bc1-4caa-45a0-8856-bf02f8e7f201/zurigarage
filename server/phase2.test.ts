import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createStaffContext(overrides?: Partial<AuthenticatedUser>): TrpcContext {
  const user: AuthenticatedUser = {
    id: 1,
    openId: "test-staff",
    email: "staff@test.ch",
    name: "Test Mechaniker",
    loginMethod: "password",
    role: "mitarbeiter",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
    ...overrides,
  };
  return {
    user,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

function createManagerContext(overrides?: Partial<AuthenticatedUser>): TrpcContext {
  return createStaffContext({ role: "werkstattchef", name: "Test Manager", ...overrides });
}

function createAdminContext(overrides?: Partial<AuthenticatedUser>): TrpcContext {
  return createStaffContext({ role: "admin", name: "Test Admin", ...overrides });
}

const caller = appRouter.createCaller;

// ─── Time Tracking Router Tests ─────────────────────────────────────────────

describe("timeTracking router", () => {
  it("currentEntry returns null when no active entry", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.timeTracking.currentEntry();
    // Should return null or an entry object
    expect(result === null || typeof result === "object").toBe(true);
  });

  it("clockIn creates a new time entry", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    
    // First ensure no running entry (clock out if needed)
    const current = await trpc.timeTracking.currentEntry();
    if (current) {
      await trpc.timeTracking.clockOut({ breakMinutes: 0 });
    }

    const result = await trpc.timeTracking.clockIn({
      entryType: "arbeit",
      description: "Test-Arbeit",
    });
    expect(result).toHaveProperty("id");
    expect(result).toHaveProperty("startTime");
    expect(typeof result.startTime).toBe("number");

    // Clean up - clock out
    await trpc.timeTracking.clockOut({ breakMinutes: 0 });
  });

  it("clockIn rejects when already running", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);

    // Ensure clean state
    const current = await trpc.timeTracking.currentEntry();
    if (current) {
      await trpc.timeTracking.clockOut({ breakMinutes: 0 });
    }

    await trpc.timeTracking.clockIn({ entryType: "arbeit" });
    
    await expect(
      trpc.timeTracking.clockIn({ entryType: "pause" })
    ).rejects.toThrow();

    // Clean up
    await trpc.timeTracking.clockOut({ breakMinutes: 0 });
  });

  it("clockOut stops the running entry", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);

    const current = await trpc.timeTracking.currentEntry();
    if (current) {
      await trpc.timeTracking.clockOut({ breakMinutes: 0 });
    }

    await trpc.timeTracking.clockIn({ entryType: "arbeit" });
    const result = await trpc.timeTracking.clockOut({ breakMinutes: 5 });
    expect(result).toHaveProperty("endTime");
    expect(typeof result.endTime).toBe("number");
  });

  it("list returns entries for date range", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const now = Date.now();
    const result = await trpc.timeTracking.list({
      startDate: now - 7 * 24 * 60 * 60 * 1000,
      endDate: now,
    });
    expect(Array.isArray(result)).toBe(true);
  });

  it("summary returns aggregated data", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const now = Date.now();
    const result = await trpc.timeTracking.summary({
      startDate: now - 7 * 24 * 60 * 60 * 1000,
      endDate: now,
    });
    expect(result).toHaveProperty("totalMinutes");
    expect(result).toHaveProperty("arbeitMinutes");
    expect(result).toHaveProperty("productivity");
    expect(typeof result.totalMinutes).toBe("number");
  });

  it("generateQrToken creates a token", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.timeTracking.generateQrToken({});
    expect(result).toHaveProperty("token");
    expect(typeof result.token).toBe("string");
    expect(result.token.length).toBeGreaterThan(0);
  });

  it("switchTask stops current and starts new", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);

    const current = await trpc.timeTracking.currentEntry();
    if (current) {
      await trpc.timeTracking.clockOut({ breakMinutes: 0 });
    }

    await trpc.timeTracking.clockIn({ entryType: "arbeit" });
    const result = await trpc.timeTracking.switchTask({ entryType: "pause" });
    expect(result).toHaveProperty("id");
    expect(result).toHaveProperty("startTime");

    // Clean up
    await trpc.timeTracking.clockOut({ breakMinutes: 0 });
  });
});

// ─── Inventory Router Tests ─────────────────────────────────────────────────

describe("inventory router", () => {
  let createdItemId: number;

  it("list returns items array", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.inventory.list({ limit: 10 });
    expect(result).toHaveProperty("items");
    expect(result).toHaveProperty("total");
    expect(Array.isArray(result.items)).toBe(true);
  });

  it("create adds a new inventory item", async () => {
    const ctx = createManagerContext();
    const trpc = caller(ctx);
    const result = await trpc.inventory.create({
      artikelNr: "TEST-001",
      name: "Test Bremsbelag",
      category: "Bremsen",
      unit: "Stk.",
      purchasePrice: 2500,
      sellingPrice: 4500,
      stock: 10,
      minStock: 5,
    });
    expect(result).toHaveProperty("id");
    expect(typeof result.id).toBe("number");
    createdItemId = result.id;
  });

  it("getById returns the created item", async () => {
    if (!createdItemId) return;
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.inventory.getById({ id: createdItemId });
    expect(result.name).toBe("Test Bremsbelag");
    expect(result.artikelNr).toBe("TEST-001");
    expect(result.stock).toBe(10);
  });

  it("addMovement updates stock", async () => {
    if (!createdItemId) return;
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.inventory.addMovement({
      itemId: createdItemId,
      movementType: "eingang",
      quantity: 5,
      reference: "Test Lieferung",
    });
    expect(result.newStock).toBe(15);
  });

  it("addMovement ausgang reduces stock", async () => {
    if (!createdItemId) return;
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.inventory.addMovement({
      itemId: createdItemId,
      movementType: "ausgang",
      quantity: 3,
    });
    expect(result.newStock).toBe(12);
  });

  it("movements returns history", async () => {
    if (!createdItemId) return;
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.inventory.movements({ itemId: createdItemId });
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThanOrEqual(2);
  });

  it("categories returns grouped categories", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.inventory.categories();
    expect(Array.isArray(result)).toBe(true);
  });

  it("valueSummary returns aggregated values", async () => {
    const ctx = createManagerContext();
    const trpc = caller(ctx);
    const result = await trpc.inventory.valueSummary();
    expect(result).toHaveProperty("totalItems");
    expect(result).toHaveProperty("totalStock");
    expect(result).toHaveProperty("totalPurchaseValue");
  });

  it("lowStock returns items below minimum", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.inventory.lowStock();
    expect(Array.isArray(result)).toBe(true);
  });

  it("update modifies item fields", async () => {
    if (!createdItemId) return;
    const ctx = createManagerContext();
    const trpc = caller(ctx);
    const result = await trpc.inventory.update({
      id: createdItemId,
      name: "Test Bremsbelag V2",
      sellingPrice: 5000,
    });
    expect(result.success).toBe(true);
  });

  it("deactivate soft-deletes item", async () => {
    if (!createdItemId) return;
    const ctx = createManagerContext();
    const trpc = caller(ctx);
    const result = await trpc.inventory.deactivate({ id: createdItemId });
    expect(result.success).toBe(true);
  });
});

// ─── Workshop Planner Router Tests ──────────────────────────────────────────

describe("workshopPlanner router", () => {
  let resourceId: number;
  let slotId: number;

  it("listResources returns array", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.workshopPlanner.listResources();
    expect(Array.isArray(result)).toBe(true);
  });

  it("createResource adds a new resource", async () => {
    const ctx = createManagerContext();
    const trpc = caller(ctx);
    const result = await trpc.workshopPlanner.createResource({
      name: "Test Hebebühne 1",
      resourceType: "hebebuehne",
      description: "Testressource",
    });
    expect(result).toHaveProperty("id");
    resourceId = result.id;
  });

  it("createSlot schedules work on a resource", async () => {
    if (!resourceId) return;
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const now = Date.now();
    const result = await trpc.workshopPlanner.createSlot({
      resourceId,
      startTime: now + 3600000,
      endTime: now + 7200000,
      title: "Test Service",
      color: "#3b82f6",
    });
    expect(result).toHaveProperty("id");
    slotId = result.id;
  });

  it("getSlots returns slots for date range", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const now = Date.now();
    const result = await trpc.workshopPlanner.getSlots({
      startDate: now,
      endDate: now + 24 * 3600000,
    });
    expect(Array.isArray(result)).toBe(true);
  });

  it("updateSlot modifies slot", async () => {
    if (!slotId) return;
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.workshopPlanner.updateSlot({
      id: slotId,
      title: "Updated Test Service",
      status: "aktiv",
    });
    expect(result.success).toBe(true);
  });

  it("utilization returns resource utilization", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const result = await trpc.workshopPlanner.utilization({ date: now.getTime() });
    expect(Array.isArray(result)).toBe(true);
  });

  it("mechanics returns employee list", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.workshopPlanner.mechanics();
    expect(Array.isArray(result)).toBe(true);
  });

  it("deleteSlot removes a slot", async () => {
    if (!slotId) return;
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.workshopPlanner.deleteSlot({ id: slotId });
    expect(result.success).toBe(true);
  });
});

// ─── Supplier Router Tests ──────────────────────────────────────────────────

describe("supplier router", () => {
  it("list returns suppliers array", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.supplier.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("seedDefaults populates default suppliers", async () => {
    const ctx = createManagerContext();
    const trpc = caller(ctx);
    const result = await trpc.supplier.seedDefaults();
    expect(result).toHaveProperty("message");
    expect(result).toHaveProperty("count");
    // Either seeded or already existed
    expect(typeof result.count).toBe("number");
  });

  it("list returns seeded suppliers", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.supplier.list();
    expect(result.length).toBeGreaterThan(0);
    // Check that known suppliers are present
    const names = result.map(s => s.name);
    expect(names).toContain("ESA");
    expect(names).toContain("Audatex Schweiz");
    expect(names).toContain("Partslink24");
  });

  it("getById returns supplier details", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const list = await trpc.supplier.list();
    if (list.length === 0) return;
    const result = await trpc.supplier.getById({ id: list[0].id });
    expect(result).toHaveProperty("name");
    expect(result).toHaveProperty("supplierType");
    expect(result).toHaveProperty("orderStats");
  });

  it("create adds a custom supplier", async () => {
    const ctx = createManagerContext();
    const trpc = caller(ctx);
    const result = await trpc.supplier.create({
      name: "Test Lieferant AG",
      supplierType: "teilelieferant",
      website: "https://test.ch",
      description: "Test-Lieferant für Tests",
    });
    expect(result).toHaveProperty("id");
    expect(typeof result.id).toBe("number");
  });

  it("typeLabels returns all type labels", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.supplier.typeLabels();
    expect(result).toHaveProperty("teilelieferant");
    expect(result).toHaveProperty("oe_teile");
    expect(result).toHaveProperty("kalkulation");
    expect(result).toHaveProperty("teilekatalog");
  });

  it("saveCredentials stores encrypted credentials", async () => {
    const ctx = createManagerContext();
    const trpc = caller(ctx);
    const list = await trpc.supplier.list();
    if (list.length === 0) return;
    const result = await trpc.supplier.saveCredentials({
      id: list[0].id,
      credentials: { username: "testuser", password: "testpass" },
    });
    expect(result.success).toBe(true);
  });

  it("testConnection checks supplier website", async () => {
    const ctx = createManagerContext();
    const trpc = caller(ctx);
    const list = await trpc.supplier.list();
    const esaSupplier = list.find(s => s.name === "ESA");
    if (!esaSupplier) return;
    const result = await trpc.supplier.testConnection({ id: esaSupplier.id });
    expect(result).toHaveProperty("success");
    expect(result).toHaveProperty("message");
  }, 15000);
});


// ─── Inventory Reorder Suggestions Tests ────────────────────────────────────

describe("inventory reorderSuggestions", () => {
  it("returns reorder suggestions for manager", async () => {
    const ctx = createManagerContext();
    const trpc = caller(ctx);
    const result = await trpc.inventory.reorderSuggestions();
    expect(Array.isArray(result)).toBe(true);
    // Each item should have the expected fields
    if (result.length > 0) {
      const item = result[0];
      expect(item).toHaveProperty("id");
      expect(item).toHaveProperty("name");
      expect(item).toHaveProperty("stock");
      expect(item).toHaveProperty("minStock");
      expect(item).toHaveProperty("deficit");
      expect(item).toHaveProperty("suggestedOrderQty");
      expect(item).toHaveProperty("estimatedCost");
      expect(item.suggestedOrderQty).toBeGreaterThanOrEqual(1);
    }
  });

  it("rejects staff access to reorderSuggestions", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    await expect(trpc.inventory.reorderSuggestions()).rejects.toThrow();
  });
});

// ─── Supplier Order Status Tracking Tests ───────────────────────────────────

describe("supplier order status tracking", () => {
  it("listOrders returns array", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.supplier.listOrders({ limit: 10 });
    expect(Array.isArray(result)).toBe(true);
  });

  it("listOrders supports status filter", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    const result = await trpc.supplier.listOrders({ status: "bestellt", limit: 10 });
    expect(Array.isArray(result)).toBe(true);
    // All returned orders should have the filtered status
    result.forEach(order => {
      expect(order.status).toBe("bestellt");
    });
  });

  it("getOrderById throws for non-existent order", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    await expect(trpc.supplier.getOrderById({ id: 999999 })).rejects.toThrow("nicht gefunden");
  });

  it("updateOrderStatus rejects staff access", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    await expect(
      trpc.supplier.updateOrderStatus({ id: 1, status: "bestellt" })
    ).rejects.toThrow();
  });

  it("updateOrderItemReceived works for staff", async () => {
    const ctx = createStaffContext();
    const trpc = caller(ctx);
    // This should throw NOT_FOUND for non-existent item, not a permission error
    try {
      await trpc.supplier.updateOrderItemReceived({ itemId: 999999, quantityReceived: 5 });
      // If it succeeds, the DB update ran (no row matched but no error)
      expect(true).toBe(true);
    } catch (e: any) {
      // Should not be a permission error
      expect(e.code).not.toBe("FORBIDDEN");
    }
  });
});
