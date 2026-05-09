import { and, between, desc, eq, isNull, like, lte, or, sql, asc, gte, count, type SQL } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  InsertUser,
  InsertScanDocument,
  ScanDocument,
  users,
  scanDocuments,
  appointments,
  InsertAppointment,
  blockedSlots,
  InsertBlockedSlot,
  businessHours,
  InsertBusinessHour,
  tireStorage,
  InsertTireStorage,
  invitations,
  InsertInvitation,
  messageTemplates,
  InsertMessageTemplate,
  sentMessages,
  InsertSentMessage,
  systemConfig,
  activityLog,
  InsertActivityLog,
  campaigns,
  InsertCampaign,
  userPermissions,
  InsertUserPermission,
  customers,
  InsertCustomer,
  Customer,
  socialMediaPosts,
  InsertSocialMediaPost,
  passwordResetTokens,
  incaPushLog,
  InsertIncaPushLog,
  vehicles,
  InsertVehicle,
  Vehicle,
  contactHistory,
  InsertContactHistory,
  quotations,
  InsertQuotation,
  Quotation,
  quotationItems,
  InsertQuotationItem,
  workOrders,
  InsertWorkOrder,
  WorkOrder,
  workOrderItems,
  InsertWorkOrderItem,
  workOrderPhotos,
  InsertWorkOrderPhoto,
  invoices,
  InsertInvoice,
  Invoice,
  invoiceItems,
  InsertInvoiceItem,
  documentSequences,
  attendanceSessions,
  InsertAttendanceSession,
  workOrderTimeLogs,
  InsertWorkOrderTimeLog,
  shifts,
  InsertShift,
  Shift,
  absences,
  InsertAbsence,
  Absence,
  bankTransactions,
  InsertBankTransaction,
  BankTransaction,
  bankImportLogs,
  InsertBankImportLog,
  paymentMatches,
  InsertPaymentMatch,
  salarySettings,
  InsertSalarySetting,
  SalarySetting,
  salaryRecords,
  InsertSalaryRecord,
  SalaryRecord,
  dunningSettings,
  DunningSetting,
  InsertDunningSetting,
  dunningRecords,
  DunningRecord,
  InsertDunningRecord,
  vacationBalances,
  VacationBalance,
  InsertVacationBalance,
  serviceCatalog,
  ServiceCatalogItem,
  InsertServiceCatalogItem,
} from "../drizzle/schema";
import { parseLineItemsJson, type LineItemCategory } from "./scanDocuments";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

// ─── User Helpers ───────────────────────────────────────────────────────────

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }
  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};
    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];
    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = "admin";
      updateSet.role = "admin";
    }
    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }
    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }
    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

/** List all users (for admin user management) */
export async function listAllUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(users).orderBy(users.createdAt);
}

/** Update a user's role */
export async function updateUserRole(userId: number, role: 'user' | 'mitarbeiter' | 'werkstatt' | 'werkstattchef' | 'hr' | 'buchhalter' | 'manager' | 'admin' | 'geschaeftsfuehrer') {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(users).set({ role }).where(eq(users.id, userId));
}

/** Get a user by email */
export async function getUserByEmail(email: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.email, email)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

/** Create a staff user with password (for invitation-based registration) */
export async function createStaffUser(data: {
  name: string;
  email: string;
  passwordHash: string;
  role: 'mitarbeiter' | 'werkstatt' | 'werkstattchef' | 'hr' | 'buchhalter' | 'manager' | 'admin' | 'geschaeftsfuehrer';
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Generate a unique openId for password-based users (prefixed with 'staff_')
  const openId = `staff_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  const result = await db.insert(users).values({
    openId,
    name: data.name,
    email: data.email,
    passwordHash: data.passwordHash,
    loginMethod: 'password',
    role: data.role,
    lastSignedIn: new Date(),
  });
  return { id: result[0].insertId, openId };
}

/** Update user password hash */
export async function updateUserPassword(userId: number, passwordHash: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(users).set({ passwordHash }).where(eq(users.id, userId));
}

/** Delete a user (revoke access) */
export async function deleteUser(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(users).where(eq(users.id, userId));
}

// ─── Password Reset Token Helpers ─────────────────────────────────────────────────────────

/** Create a password reset token for a user */
export async function createPasswordResetToken(userId: number, token: string, expiresAt: Date) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(passwordResetTokens).values({ userId, token, expiresAt });
}

/** Get a valid (unused, not expired) password reset token */
export async function getValidResetToken(token: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db
    .select()
    .from(passwordResetTokens)
    .where(eq(passwordResetTokens.token, token))
    .limit(1);
  if (!rows.length) return null;
  const row = rows[0];
  if (row.usedAt) return null; // already used
  if (new Date() > row.expiresAt) return null; // expired
  return row;
}

/** Mark a password reset token as used */
export async function markResetTokenUsed(tokenId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(passwordResetTokens).set({ usedAt: new Date() }).where(eq(passwordResetTokens.id, tokenId));
}

// ─── Appointment Helpers ──────────────────────────────────────────────────────────────────────

export async function createAppointment(data: InsertAppointment) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(appointments).values(data);
  return result[0].insertId;
}

export async function getAppointmentById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(appointments).where(eq(appointments.id, id)).limit(1);
  return result[0];
}

export async function getAppointmentsByDateRange(startMs: number, endMs: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(appointments)
    .where(
      and(
        between(appointments.appointmentDate, startMs, endMs),
        eq(appointments.status, "confirmed")
      )
    )
    .orderBy(appointments.appointmentDate, appointments.timeSlot);
}

export async function getAllAppointmentsByDateRange(startMs: number, endMs: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(appointments)
    .where(between(appointments.appointmentDate, startMs, endMs))
    .orderBy(appointments.appointmentDate, appointments.timeSlot);
}

export async function updateAppointmentStatus(id: number, status: "confirmed" | "cancelled" | "completed") {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(appointments).set({ status }).where(eq(appointments.id, id));
}

export async function updateAppointment(id: number, data: Partial<InsertAppointment>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(appointments).set(data).where(eq(appointments.id, id));
}

export async function countAppointmentsForSlot(dateMs: number, timeSlot: string) {
  const db = await getDb();
  if (!db) return 0;
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(appointments)
    .where(
      and(
        eq(appointments.appointmentDate, dateMs),
        eq(appointments.timeSlot, timeSlot),
        eq(appointments.status, "confirmed")
      )
    );
  return result[0]?.count ?? 0;
}

// ─── Blocked Slots Helpers ──────────────────────────────────────────────────

export async function createBlockedSlot(data: InsertBlockedSlot) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(blockedSlots).values(data);
  return result[0].insertId;
}

export async function getBlockedSlotsForDate(dateMs: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(blockedSlots).where(eq(blockedSlots.blockedDate, dateMs));
}

export async function getBlockedSlotsForRange(startMs: number, endMs: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(blockedSlots)
    .where(between(blockedSlots.blockedDate, startMs, endMs));
}

export async function deleteBlockedSlot(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(blockedSlots).where(eq(blockedSlots.id, id));
}

export async function isSlotBlocked(dateMs: number, timeSlot: string): Promise<boolean> {
  const db = await getDb();
  if (!db) return false;
  const result = await db
    .select()
    .from(blockedSlots)
    .where(
      and(
        eq(blockedSlots.blockedDate, dateMs),
        or(isNull(blockedSlots.timeSlot), eq(blockedSlots.timeSlot, timeSlot))
      )
    )
    .limit(1);
  return result.length > 0;
}

// ─── Business Hours Helpers ─────────────────────────────────────────────────

export async function getBusinessHours() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(businessHours).orderBy(businessHours.dayOfWeek);
}

export async function getBusinessHoursForDay(dayOfWeek: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(businessHours)
    .where(eq(businessHours.dayOfWeek, dayOfWeek))
    .limit(1);
  return result[0];
}

export async function upsertBusinessHours(data: InsertBusinessHour) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await db
    .select()
    .from(businessHours)
    .where(eq(businessHours.dayOfWeek, data.dayOfWeek))
    .limit(1);
  if (existing.length > 0) {
    await db
      .update(businessHours)
      .set(data)
      .where(eq(businessHours.dayOfWeek, data.dayOfWeek));
  } else {
    await db.insert(businessHours).values(data);
  }
}

/** Find returning customer by phone or license plate */
export async function findReturningCustomer(identifier: string) {
  const db = await getDb();
  if (!db) return undefined;
  const searchTerm = identifier.trim();
  const result = await db
    .select()
    .from(appointments)
    .where(
      or(
        sql`${appointments.customerPhone} = ${searchTerm}`,
        sql`${appointments.licensePlate} = ${searchTerm}`
      )
    )
    .orderBy(sql`${appointments.createdAt} DESC`)
    .limit(1);
  return result[0];
}

/** Search appointments by name, phone, email, or license plate */
export async function searchAppointments(query: string) {
  const db = await getDb();
  if (!db) return [];
  const searchTerm = `%${query}%`;
  return db
    .select()
    .from(appointments)
    .where(
      or(
        sql`${appointments.customerName} LIKE ${searchTerm}`,
        sql`${appointments.customerPhone} LIKE ${searchTerm}`,
        sql`${appointments.customerEmail} LIKE ${searchTerm}`,
        sql`${appointments.licensePlate} LIKE ${searchTerm}`
      )
    )
    .orderBy(sql`${appointments.appointmentDate} DESC`)
    .limit(50);
}

/** Get appointment by cancellation token */
export async function getAppointmentByToken(token: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db
    .select()
    .from(appointments)
    .where(eq(appointments.cancellationToken, token))
    .limit(1);
  return result[0];
}

/** Set cancellation token for an appointment */
export async function setAppointmentCancellationToken(id: number, token: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(appointments).set({ cancellationToken: token }).where(eq(appointments.id, id));
}

/** Get weekly stats for a given range of weeks */
export async function getWeeklyStats(startMs: number, endMs: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(appointments)
    .where(between(appointments.appointmentDate, startMs, endMs))
    .orderBy(appointments.appointmentDate);
}

// ─── Tire Storage Helpers ──────────────────────────────────────────────────

export async function createTireStorage(data: InsertTireStorage) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(tireStorage).values(data);
  return result[0].insertId;
}

export async function getTireStorageById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(tireStorage).where(eq(tireStorage.id, id)).limit(1);
  return result[0];
}

export async function getAllActiveTireStorage() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(tireStorage)
    .where(eq(tireStorage.isActive, true))
    .orderBy(sql`${tireStorage.customerName} ASC`);
}

export async function searchTireStorage(query: string) {
  const db = await getDb();
  if (!db) return [];
  const searchTerm = `%${query}%`;
  return db
    .select()
    .from(tireStorage)
    .where(
      and(
        eq(tireStorage.isActive, true),
        or(
          sql`${tireStorage.customerName} LIKE ${searchTerm}`,
          sql`${tireStorage.customerPhone} LIKE ${searchTerm}`,
          sql`${tireStorage.licensePlate} LIKE ${searchTerm}`
        )
      )
    )
    .orderBy(sql`${tireStorage.customerName} ASC`)
    .limit(50);
}

export async function getTireStorageByLicensePlate(licensePlate: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(tireStorage)
    .where(
      and(
        eq(tireStorage.licensePlate, licensePlate.trim().toUpperCase()),
        eq(tireStorage.isActive, true)
      )
    );
}

export async function getTireStorageByPhone(phone: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(tireStorage)
    .where(
      and(
        eq(tireStorage.customerPhone, phone.trim()),
        eq(tireStorage.isActive, true)
      )
    );
}

export async function updateTireStorage(id: number, data: Partial<InsertTireStorage>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(tireStorage).set(data).where(eq(tireStorage.id, id));
}

export async function deactivateTireStorage(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(tireStorage).set({ isActive: false, storageEnd: new Date() }).where(eq(tireStorage.id, id));
}

export async function getTireStorageStats() {
  const db = await getDb();
  if (!db) return { total: 0, reifen: 0, raeder: 0 };
  const result = await db
    .select({
      total: sql<number>`COUNT(*)`,
      reifen: sql<number>`SUM(CASE WHEN storageType = 'reifen' THEN 1 ELSE 0 END)`,
      raeder: sql<number>`SUM(CASE WHEN storageType = 'raeder' THEN 1 ELSE 0 END)`,
    })
    .from(tireStorage)
    .where(eq(tireStorage.isActive, true));
  return result[0] ?? { total: 0, reifen: 0, raeder: 0 };
}

// ─── Invitation Helpers ────────────────────────────────────────────────────

/** Create a new invitation */
export async function createInvitation(data: InsertInvitation) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(invitations).values(data);
  return result[0].insertId;
}

/** Get invitation by token */
export async function getInvitationByToken(token: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(invitations).where(eq(invitations.token, token)).limit(1);
  return result[0];
}

/** List all invitations */
export async function listInvitations() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(invitations).orderBy(sql`${invitations.createdAt} DESC`);
}

/** Mark invitation as used */
export async function markInvitationUsed(id: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(invitations).set({ isUsed: true, usedBy: userId, usedAt: new Date() }).where(eq(invitations.id, id));
}

/** Revoke an invitation */
export async function revokeInvitation(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(invitations).set({ isRevoked: true }).where(eq(invitations.id, id));
}

/** Get users by role (for notifications) */
export async function getUsersByRole(role: 'user' | 'mitarbeiter' | 'werkstatt' | 'werkstattchef' | 'hr' | 'buchhalter' | 'manager' | 'admin' | 'geschaeftsfuehrer') {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(users).where(eq(users.role, role));
}

/** Get all managers and admins (for notifications) */
export async function getManagersAndAdmins() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(users).where(
    or(eq(users.role, 'admin'), eq(users.role, 'geschaeftsfuehrer'), eq(users.role, 'werkstattchef'))
  );
}

export async function seedDefaultBusinessHours() {
  const db = await getDb();
  if (!db) return;
  const existing = await db.select().from(businessHours);
  if (existing.length > 0) return; // Already seeded
  // Monday (1) through Friday (5) - default hours
  const days = [1, 2, 3, 4, 5];
  for (const day of days) {
    await db.insert(businessHours).values({
      dayOfWeek: day,
      openTime: "07:30",
      closeTime: "17:00",
      slotDuration: 60,
      maxPerSlot: 1,
      isActive: true,
    });
  }
  // Saturday (6) and Sunday (0) - inactive
  for (const day of [0, 6]) {
    await db.insert(businessHours).values({
      dayOfWeek: day,
      openTime: "08:00",
      closeTime: "12:00",
      slotDuration: 30,
      maxPerSlot: 0,
      isActive: false,
    });
  }
}

// ─── Customer Search (aggregated from appointments + tire_storage) ──────────

export interface CustomerRecord {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  licensePlate: string;
  lastAppointmentDate: number | null;
  totalAppointments: number;
  hasActiveStorage: boolean;
}

/** Search customers across appointments and tire_storage */
export async function searchCustomers(query: string): Promise<CustomerRecord[]> {
  const db = await getDb();
  if (!db) return [];
  const q = `%${query}%`;
  
  // Search in appointments (grouped by license plate)
  const appointmentResults = await db
    .select({
      customerName: appointments.customerName,
      customerPhone: appointments.customerPhone,
      customerEmail: appointments.customerEmail,
      licensePlate: appointments.licensePlate,
      lastAppointmentDate: sql<number>`MAX(${appointments.appointmentDate})`.as("lastAppointmentDate"),
      totalAppointments: sql<number>`COUNT(*)`.as("totalAppointments"),
    })
    .from(appointments)
    .where(
      or(
        sql`${appointments.customerName} LIKE ${q}`,
        sql`${appointments.customerPhone} LIKE ${q}`,
        sql`${appointments.customerEmail} LIKE ${q}`,
        sql`${appointments.licensePlate} LIKE ${q}`
      )
    )
    .groupBy(appointments.licensePlate)
    .orderBy(sql`MAX(${appointments.appointmentDate}) DESC`)
    .limit(50);

  // Check active storage for each result
  const results: CustomerRecord[] = [];
  for (const row of appointmentResults) {
    const storageCheck = await db
      .select({ count: sql<number>`COUNT(*)` })
      .from(tireStorage)
      .where(
        and(
          eq(tireStorage.licensePlate, row.licensePlate),
          eq(tireStorage.isActive, true)
        )
      );
    results.push({
      ...row,
      hasActiveStorage: (storageCheck[0]?.count ?? 0) > 0,
    });
  }
  return results;
}

/** Get customer details by license plate */
export async function getCustomerDetails(licensePlate: string) {
  const db = await getDb();
  if (!db) return null;

  // Get all appointments for this license plate
  const customerAppointments = await db
    .select()
    .from(appointments)
    .where(eq(appointments.licensePlate, licensePlate))
    .orderBy(sql`${appointments.appointmentDate} DESC`)
    .limit(20);

  if (customerAppointments.length === 0) return null;

  // Get active storage
  const storage = await db
    .select()
    .from(tireStorage)
    .where(
      and(
        eq(tireStorage.licensePlate, licensePlate),
        eq(tireStorage.isActive, true)
      )
    );

  // Get sent messages for this customer's phone
  const phone = customerAppointments[0].customerPhone;
  const messages = await db
    .select()
    .from(sentMessages)
    .where(eq(sentMessages.customerPhone, phone))
    .orderBy(sql`${sentMessages.createdAt} DESC`)
    .limit(20);

  return {
    customerName: customerAppointments[0].customerName,
    customerPhone: customerAppointments[0].customerPhone,
    customerEmail: customerAppointments[0].customerEmail,
    licensePlate,
    appointments: customerAppointments,
    storage,
    messages,
  };
}

// ─── Message Templates ──────────────────────────────────────────────────────

/** Get all message templates */
export async function getAllMessageTemplates() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(messageTemplates).orderBy(messageTemplates.sortOrder);
}

/** Create a message template */
export async function createMessageTemplate(data: Omit<InsertMessageTemplate, "id" | "createdAt" | "updatedAt">) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(messageTemplates).values(data);
  return result[0].insertId;
}

/** Update a message template */
export async function updateMessageTemplate(id: number, data: Partial<Pick<InsertMessageTemplate, "name" | "content" | "category" | "channel" | "emailSubject" | "sortOrder">>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(messageTemplates).set(data).where(eq(messageTemplates.id, id));
}

/** Delete a message template */
export async function deleteMessageTemplate(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(messageTemplates).where(eq(messageTemplates.id, id));
}

// ─── Sent Messages ──────────────────────────────────────────────────────────

/** Log a sent message */
export async function logSentMessage(data: Omit<InsertSentMessage, "id" | "createdAt">) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(sentMessages).values(data);
  return result[0].insertId;
}

/** Get sent messages for a customer phone */
export async function getSentMessagesByPhone(phone: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(sentMessages)
    .where(eq(sentMessages.customerPhone, phone))
    .orderBy(sql`${sentMessages.createdAt} DESC`)
    .limit(50);
}

/** Get sent messages for a customer by phone OR email */
export async function getSentMessagesByCustomer(phone: string, email?: string) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [eq(sentMessages.customerPhone, phone)];
  if (email) {
    conditions.push(eq(sentMessages.customerEmail, email));
  }
  return db
    .select()
    .from(sentMessages)
    .where(or(...conditions))
    .orderBy(sql`${sentMessages.createdAt} DESC`)
    .limit(100);
}

// ─── System Configuration ──────────────────────────────────────────────────

/** Get a single config value by key */
export async function getConfigValue(key: string): Promise<string | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(systemConfig).where(eq(systemConfig.configKey, key)).limit(1);
  return rows[0]?.configValue ?? null;
}

/** Get all config values matching a prefix (e.g. 'twilio.', 'smtp.') */
export async function getConfigByPrefix(prefix: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(systemConfig)
    .where(sql`${systemConfig.configKey} LIKE ${prefix + '%'}`);
}

/** Get all config entries */
export async function getAllConfig() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(systemConfig).orderBy(systemConfig.configKey);
}

/** Upsert a config value */
export async function setConfigValue(key: string, value: string, isSecret: boolean = false, description?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // Check if exists
  const existing = await db.select().from(systemConfig).where(eq(systemConfig.configKey, key)).limit(1);
  
  if (existing.length > 0) {
    await db
      .update(systemConfig)
      .set({ configValue: value, isSecret, ...(description ? { description } : {}) })
      .where(eq(systemConfig.configKey, key));
  } else {
    await db.insert(systemConfig).values({ configKey: key, configValue: value, isSecret, description });
  }
}

/** Delete a config entry */
export async function deleteConfigValue(key: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(systemConfig).where(eq(systemConfig.configKey, key));
}

/** Get multiple config values as a map */
export async function getConfigMap(prefix: string): Promise<Record<string, string>> {
  const entries = await getConfigByPrefix(prefix);
  const map: Record<string, string> = {};
  for (const entry of entries) {
    // Remove prefix from key for cleaner access
    const shortKey = entry.configKey.replace(prefix, "");
    map[shortKey] = entry.configValue;
  }
  return map;
}

// ─── Activity Log Helpers ──────────────────────────────────────────────────

export async function logActivity(entry: {
  userId?: number | null;
  userName?: string | null;
  action: string;
  description: string;
  entityType?: string;
  entityId?: number;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
}): Promise<void> {
  const db = await getDb();
  if (!db) return;
  try {
    await db.insert(activityLog).values({
      userId: entry.userId ?? undefined,
      userName: entry.userName ?? undefined,
      action: entry.action,
      description: entry.description,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata ? JSON.stringify(entry.metadata) : undefined,
      ipAddress: entry.ipAddress,
    });
  } catch (error) {
    console.error("[ActivityLog] Failed to log:", error);
  }
}

export async function getActivityLogs(opts: {
  limit?: number;
  offset?: number;
  action?: string;
  entityType?: string;
  userId?: number;
  dateFrom?: Date;
  dateTo?: Date;
}): Promise<{ logs: any[]; total: number }> {
  const db = await getDb();
  if (!db) return { logs: [], total: 0 };
  const limit = opts.limit || 50;
  const offset = opts.offset || 0;

  const conditions: any[] = [];
  if (opts.action) conditions.push(eq(activityLog.action, opts.action));
  if (opts.entityType) conditions.push(eq(activityLog.entityType, opts.entityType));
  if (opts.userId) conditions.push(eq(activityLog.userId, opts.userId));
  if (opts.dateFrom) conditions.push(gte(activityLog.createdAt, opts.dateFrom));
  if (opts.dateTo) conditions.push(lte(activityLog.createdAt, opts.dateTo));

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [logs, countResult] = await Promise.all([
    db
      .select()
      .from(activityLog)
      .where(where)
      .orderBy(desc(activityLog.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(activityLog)
      .where(where),
  ]);

  return { logs, total: countResult[0]?.count || 0 };
}

export async function getActivityActions(): Promise<string[]> {
  const db = await getDb();
  if (!db) return [];
  const result = await db
    .selectDistinct({ action: activityLog.action })
    .from(activityLog)
    .orderBy(activityLog.action);
  return result.map((r) => r.action);
}

export async function getActivityStats(): Promise<{
  today: number;
  thisWeek: number;
  thisMonth: number;
  total: number;
  topUsers: { userId: number | null; userName: string | null; count: number }[];
  recentActions: { action: string; count: number }[];
}> {
  const db = await getDb();
  if (!db) return { today: 0, thisWeek: 0, thisMonth: 0, total: 0, topUsers: [], recentActions: [] };

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const [todayRes, weekRes, monthRes, totalRes, topUsersRes, recentActionsRes] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(activityLog).where(gte(activityLog.createdAt, todayStart)),
    db.select({ count: sql<number>`count(*)` }).from(activityLog).where(gte(activityLog.createdAt, weekStart)),
    db.select({ count: sql<number>`count(*)` }).from(activityLog).where(gte(activityLog.createdAt, monthStart)),
    db.select({ count: sql<number>`count(*)` }).from(activityLog),
    db.select({
      userId: activityLog.userId,
      userName: activityLog.userName,
      count: sql<number>`count(*)`,
    }).from(activityLog)
      .where(gte(activityLog.createdAt, weekStart))
      .groupBy(activityLog.userId, activityLog.userName)
      .orderBy(desc(sql`count(*)`))
      .limit(10),
    db.select({
      action: activityLog.action,
      count: sql<number>`count(*)`,
    }).from(activityLog)
      .where(gte(activityLog.createdAt, weekStart))
      .groupBy(activityLog.action)
      .orderBy(desc(sql`count(*)`))
      .limit(10),
  ]);

  return {
    today: todayRes[0]?.count || 0,
    thisWeek: weekRes[0]?.count || 0,
    thisMonth: monthRes[0]?.count || 0,
    total: totalRes[0]?.count || 0,
    topUsers: topUsersRes,
    recentActions: recentActionsRes,
  };
}

export async function getUserActivitySummary(userId: number): Promise<{
  totalActions: number;
  lastActive: Date | null;
  actionBreakdown: { action: string; count: number }[];
  recentLogs: any[];
  dailyActivity: { date: string; count: number }[];
}> {
  const db = await getDb();
  if (!db) return { totalActions: 0, lastActive: null, actionBreakdown: [], recentLogs: [], dailyActivity: [] };

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const [totalRes, lastActiveRes, breakdownRes, recentRes, dailyRes] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(activityLog).where(eq(activityLog.userId, userId)),
    db.select({ latest: sql<Date>`MAX(createdAt)` }).from(activityLog).where(eq(activityLog.userId, userId)),
    db.select({
      action: activityLog.action,
      count: sql<number>`count(*)`,
    }).from(activityLog)
      .where(eq(activityLog.userId, userId))
      .groupBy(activityLog.action)
      .orderBy(desc(sql`count(*)`))
      .limit(20),
    db.select().from(activityLog)
      .where(eq(activityLog.userId, userId))
      .orderBy(desc(activityLog.createdAt))
      .limit(20),
    db.select({
      date: sql<string>`DATE(createdAt)`,
      count: sql<number>`count(*)`,
    }).from(activityLog)
      .where(and(eq(activityLog.userId, userId), gte(activityLog.createdAt, thirtyDaysAgo)))
      .groupBy(sql`DATE(createdAt)`)
      .orderBy(desc(sql`DATE(createdAt)`))
      .limit(30),
  ]);

  return {
    totalActions: totalRes[0]?.count || 0,
    lastActive: lastActiveRes[0]?.latest || null,
    actionBreakdown: breakdownRes,
    recentLogs: recentRes,
    dailyActivity: dailyRes,
  };
}

// ─── Campaign Helpers ──────────────────────────────────────────────────────

export async function createCampaign(data: InsertCampaign): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(campaigns).values(data).$returningId();
  return result.id;
}

export async function getAllCampaigns(): Promise<any[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(campaigns)
    .orderBy(desc(campaigns.createdAt));
}

export async function getCampaignById(id: number): Promise<any | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(campaigns).where(eq(campaigns.id, id)).limit(1);
  return rows[0] || null;
}

export async function updateCampaign(
  id: number,
  data: Partial<InsertCampaign>
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(campaigns).set(data).where(eq(campaigns.id, id));
}

export async function getScheduledCampaigns(): Promise<any[]> {
  const db = await getDb();
  if (!db) return [];
  const now = new Date();
  return db
    .select()
    .from(campaigns)
    .where(
      and(
        eq(campaigns.status, "geplant"),
        lte(campaigns.scheduledAt, now)
      )
    );
}

export async function getCampaignRecipients(
  targetAudience: string
): Promise<{ customerName: string; customerPhone: string; licensePlate: string }[]> {
  const db = await getDb();
  if (!db) return [];

  if (targetAudience === "alle_kunden") {
    // All unique customers from appointments
    const rows = await db
      .selectDistinct({
        customerName: appointments.customerName,
        customerPhone: appointments.customerPhone,
        licensePlate: appointments.licensePlate,
      })
      .from(appointments);
    // Deduplicate by phone
    const seenPhones = new Set<string>();
    return rows.filter((r) => {
      if (seenPhones.has(r.customerPhone)) return false;
      seenPhones.add(r.customerPhone);
      return true;
    });
  }

  // Storage-based audiences
  const conditions: any[] = [eq(tireStorage.isActive, true)];
  if (targetAudience === "sommer_einlagerung") {
    conditions.push(eq(tireStorage.season, "sommer"));
  } else if (targetAudience === "winter_einlagerung") {
    conditions.push(eq(tireStorage.season, "winter"));
  }
  // "alle_einlagerung" = all active storage

  const rows = await db
    .select({
      customerName: tireStorage.customerName,
      customerPhone: tireStorage.customerPhone,
      licensePlate: tireStorage.licensePlate,
    })
    .from(tireStorage)
    .where(and(...conditions));

  // Deduplicate by phone
  const seen = new Set<string>();
  return rows.filter((r) => {
    if (seen.has(r.customerPhone)) return false;
    seen.add(r.customerPhone);
    return true;
  });
}

// ─── Permission Helpers ─────────────────────────────────────────────────────

/** All available permission keys */
export const ALL_PERMISSIONS = [
  "sms_senden",
  "whatsapp_senden",
  "email_senden",
  "kunde_anlegen",
  "kunde_bearbeiten",
  "kunde_loeschen",
  "termine_verwalten",
  "einlagerung_verwalten",
  "scan_zentrale_verwalten",
  "kampagnen_senden",
  "vorlagen_verwalten",
  "mahnwesen_einsehen",
  "mahnwesen_versenden",
  "mahnwesen_einstellungen",
  "ferien_einsehen",
  "ferien_verwalten",
  "monatsabschluss_einsehen",
  "lohnabrechnung_einsehen",
  "bank_import",
  "debitoren_einsehen",
  "finanzen_einsehen",
] as const;

export type PermissionKey = (typeof ALL_PERMISSIONS)[number];

/** Permission labels for the UI */
export const PERMISSION_LABELS: Record<PermissionKey, string> = {
  sms_senden: "SMS senden",
  whatsapp_senden: "WhatsApp senden",
  email_senden: "E-Mail senden",
  kunde_anlegen: "Kunde anlegen",
  kunde_bearbeiten: "Kunde bearbeiten",
  kunde_loeschen: "Kunde löschen",
  termine_verwalten: "Termine verwalten",
  einlagerung_verwalten: "Einlagerung verwalten",
  scan_zentrale_verwalten: "Scan-Zentrale verwalten",
  kampagnen_senden: "Kampagnen senden",
  vorlagen_verwalten: "Vorlagen verwalten",
  mahnwesen_einsehen: "Mahnwesen einsehen",
  mahnwesen_versenden: "Mahnungen versenden",
  mahnwesen_einstellungen: "Mahnungs-Einstellungen ändern",
  ferien_einsehen: "Feriensaldi einsehen",
  ferien_verwalten: "Feriensaldi verwalten",
  monatsabschluss_einsehen: "Monatsabschluss einsehen",
  lohnabrechnung_einsehen: "Lohnabrechnung einsehen",
  bank_import: "Bank-Import durchführen",
  debitoren_einsehen: "Debitoren einsehen",
  finanzen_einsehen: "Umsatz & MwSt einsehen",
};

/** Permission groups for organized display */
export const PERMISSION_GROUPS = [
  {
    label: "Kundenkommunikation",
    permissions: ["sms_senden", "whatsapp_senden", "email_senden"] as PermissionKey[],
  },
  {
    label: "Kundenverwaltung",
    permissions: ["kunde_anlegen", "kunde_bearbeiten", "kunde_loeschen"] as PermissionKey[],
  },
  {
    label: "Betrieb",
    permissions: ["termine_verwalten", "einlagerung_verwalten", "scan_zentrale_verwalten"] as PermissionKey[],
  },
  {
    label: "Marketing & Vorlagen",
    permissions: ["kampagnen_senden", "vorlagen_verwalten"] as PermissionKey[],
  },
  {
    label: "Finanzen",
    permissions: ["mahnwesen_einsehen", "mahnwesen_versenden", "mahnwesen_einstellungen", "debitoren_einsehen", "finanzen_einsehen", "bank_import", "lohnabrechnung_einsehen", "monatsabschluss_einsehen"] as PermissionKey[],
  },
  {
    label: "Personal",
    permissions: ["ferien_einsehen", "ferien_verwalten"] as PermissionKey[],
  },
];

/** Get all permissions for a user */
export async function getUserPermissions(userId: number): Promise<Record<string, boolean>> {
  const db = await getDb();
  if (!db) return {};
  const rows = await db
    .select()
    .from(userPermissions)
    .where(eq(userPermissions.userId, userId));
  const result: Record<string, boolean> = {};
  for (const row of rows) {
    result[row.permission] = row.granted;
  }
  return result;
}

/** Set a single permission for a user */
export async function setUserPermission(
  userId: number,
  permission: string,
  granted: boolean,
  grantedBy: number
): Promise<void> {
  const db = await getDb();
  if (!db) return;
  // Check if permission already exists
  const existing = await db
    .select()
    .from(userPermissions)
    .where(and(eq(userPermissions.userId, userId), eq(userPermissions.permission, permission)));
  if (existing.length > 0) {
    await db
      .update(userPermissions)
      .set({ granted, grantedBy })
      .where(and(eq(userPermissions.userId, userId), eq(userPermissions.permission, permission)));
  } else {
    await db.insert(userPermissions).values({ userId, permission, granted, grantedBy });
  }
}

/** Set multiple permissions for a user at once */
export async function setUserPermissions(
  userId: number,
  permissions: Record<string, boolean>,
  grantedBy: number
): Promise<void> {
  for (const [permission, granted] of Object.entries(permissions)) {
    await setUserPermission(userId, permission, granted, grantedBy);
  }
}

/** Check if a user has a specific permission. Admin always returns true. */
export async function hasPermission(
  userId: number,
  userRole: string,
  permission: string
): Promise<boolean> {
  // Admin always has all permissions
  if (userRole === "admin") return true;
  const perms = await getUserPermissions(userId);
  return perms[permission] === true;
}

// ─── Customer Master Data Helpers ─────────────────────────────────────────

/** Search customers in the dedicated customers table */
export async function searchCustomersMaster(query: string, opts?: { limit?: number; includeInactive?: boolean }) {
  const db = await getDb();
  if (!db) return [];
  const q = `%${query}%`;
  const limit = opts?.limit ?? 50;

  const conditions = [
    or(
      like(customers.firstName, q),
      like(customers.lastName, q),
      like(customers.mobile, q),
      like(customers.telHome, q),
      like(customers.telOffice, q),
      like(customers.email, q),
      like(customers.licensePlate, q),
      like(customers.customerNumber, q),
      sql`CONCAT(${customers.firstName}, ' ', ${customers.lastName}) LIKE ${q}`
    ),
  ];

  if (!opts?.includeInactive) {
    conditions.push(eq(customers.isActive, true));
  }

  return db
    .select()
    .from(customers)
    .where(and(...conditions))
    .orderBy(customers.lastName, customers.firstName)
    .limit(limit);
}

/** Get a single customer by ID */
export async function getCustomerMasterById(id: number): Promise<Customer | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(customers).where(eq(customers.id, id)).limit(1);
  return rows[0];
}

/** Create a new customer */
export async function createCustomerMaster(data: Omit<InsertCustomer, "id" | "createdAt" | "updatedAt">): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(customers).values(data).$returningId();
  return result.id;
}

/** Update an existing customer */
export async function updateCustomerMaster(id: number, data: Partial<InsertCustomer>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Remove id/createdAt from update data
  const { id: _id, createdAt: _ca, ...updateData } = data as any;
  await db.update(customers).set(updateData).where(eq(customers.id, id));
}

/** Soft-delete a customer (set isActive = false) */
export async function deleteCustomerMaster(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(customers).set({ isActive: false }).where(eq(customers.id, id));
}

/** Get customer appointments by matching phone numbers or license plate */
export async function getCustomerAppointments(customer: { mobile: string; telHome: string; telOffice: string; licensePlate: string }) {
  const db = await getDb();
  if (!db) return [];

  const phoneConditions: any[] = [];
  if (customer.mobile) phoneConditions.push(eq(appointments.customerPhone, customer.mobile));
  if (customer.telHome) phoneConditions.push(eq(appointments.customerPhone, customer.telHome));
  if (customer.telOffice) phoneConditions.push(eq(appointments.customerPhone, customer.telOffice));
  if (customer.licensePlate) phoneConditions.push(eq(appointments.licensePlate, customer.licensePlate));

  if (phoneConditions.length === 0) return [];

  return db
    .select()
    .from(appointments)
    .where(or(...phoneConditions))
    .orderBy(desc(appointments.appointmentDate))
    .limit(30);
}

/** Get customer storage entries by matching phone or license plate */
export async function getCustomerStorage(customer: { mobile: string; telHome: string; telOffice: string; licensePlate: string }) {
  const db = await getDb();
  if (!db) return [];

  const conditions: any[] = [];
  if (customer.mobile) conditions.push(eq(tireStorage.customerPhone, customer.mobile));
  if (customer.telHome) conditions.push(eq(tireStorage.customerPhone, customer.telHome));
  if (customer.telOffice) conditions.push(eq(tireStorage.customerPhone, customer.telOffice));
  if (customer.licensePlate) conditions.push(eq(tireStorage.licensePlate, customer.licensePlate));

  if (conditions.length === 0) return [];

  return db
    .select()
    .from(tireStorage)
    .where(and(eq(tireStorage.isActive, true), or(...conditions)))
    .orderBy(desc(tireStorage.storageStart));
}

/** Get sent messages for a customer by matching any of their phone numbers or email */
export async function getCustomerMessages(customer: { mobile: string; telHome: string; telOffice: string; email?: string }) {
  const db = await getDb();
  if (!db) return [];

  const conditions: any[] = [];
  if (customer.mobile) conditions.push(eq(sentMessages.customerPhone, customer.mobile));
  if (customer.telHome) conditions.push(eq(sentMessages.customerPhone, customer.telHome));
  if (customer.telOffice) conditions.push(eq(sentMessages.customerPhone, customer.telOffice));
  if (customer.email) conditions.push(eq(sentMessages.customerEmail, customer.email));

  if (conditions.length === 0) return [];

  return db
    .select()
    .from(sentMessages)
    .where(or(...conditions))
    .orderBy(desc(sentMessages.createdAt))
    .limit(100);
}

/** Get total customer count (active only) */
export async function getCustomerCount(): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  const result = await db
    .select({ count: sql<number>`COUNT(*)` })
    .from(customers)
    .where(eq(customers.isActive, true));
  return result[0]?.count ?? 0;
}

/** Get all active customers (for CSV export) */
export async function getAllActiveCustomers() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(customers)
    .where(eq(customers.isActive, true))
    .orderBy(customers.lastName, customers.firstName);
}

/** Find potential duplicate customers by name, license plate, phone, or email */
export async function findDuplicateCustomers(data: {
  firstName?: string;
  lastName?: string;
  licensePlate?: string;
  mobile?: string;
  telHome?: string;
  email?: string;
}, excludeId?: number): Promise<Customer[]> {
  const db = await getDb();
  if (!db) return [];

  const conditions: any[] = [];

  // Match by full name (case-insensitive)
  if (data.firstName && data.lastName) {
    conditions.push(
      and(
        sql`LOWER(${customers.firstName}) = LOWER(${data.firstName})`,
        sql`LOWER(${customers.lastName}) = LOWER(${data.lastName})`
      )
    );
  }

  // Match by license plate (exact, non-empty)
  if (data.licensePlate && data.licensePlate.trim()) {
    conditions.push(eq(customers.licensePlate, data.licensePlate.trim()));
  }

  // Match by mobile phone (non-empty)
  if (data.mobile && data.mobile.trim()) {
    conditions.push(eq(customers.mobile, data.mobile.trim()));
  }

  // Match by home phone (non-empty)
  if (data.telHome && data.telHome.trim()) {
    conditions.push(eq(customers.telHome, data.telHome.trim()));
  }

  // Match by email (non-empty, case-insensitive)
  if (data.email && data.email.trim()) {
    conditions.push(sql`LOWER(${customers.email}) = LOWER(${data.email.trim()})`);
  }

  if (conditions.length === 0) return [];

  const baseConditions = [
    eq(customers.isActive, true),
    or(...conditions),
  ];

  if (excludeId) {
    baseConditions.push(sql`${customers.id} != ${excludeId}`);
  }

  return db
    .select()
    .from(customers)
    .where(and(...baseConditions))
    .limit(10);
}

/** Bulk insert customers (for CSV import) */
export async function bulkInsertCustomers(
  data: Omit<InsertCustomer, "id" | "createdAt" | "updatedAt">[]
): Promise<{ imported: number; errors: string[] }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  let imported = 0;
  const errors: string[] = [];

  // Insert in batches of 50
  for (let i = 0; i < data.length; i += 50) {
    const batch = data.slice(i, i + 50);
    try {
      await db.insert(customers).values(batch);
      imported += batch.length;
    } catch (err: any) {
      // If batch fails, try one by one
      for (let j = 0; j < batch.length; j++) {
        try {
          await db.insert(customers).values(batch[j]);
          imported++;
        } catch (singleErr: any) {
          errors.push(`Zeile ${i + j + 2}: ${singleErr.message || "Fehler"}`);
        }
      }
    }
  }

  return { imported, errors };
}

/** Get dashboard statistics */
export async function getDashboardStats() {
  const db = await getDb();
  if (!db) return null;

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  const weekStart = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay() + 1); // Monday
  if (weekStart > todayStart) weekStart.setDate(weekStart.getDate() - 7);
  const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  // Fetch Rela stored count in parallel with DB queries
  let relaStoredCount = 0;
  try {
    const { getAllStoredWheelSets } = await import("./relaClient");
    const { ENV } = await import("./_core/env");
    if (ENV.relaUrl && ENV.relaUsername && ENV.relaPassword) {
      const items = await getAllStoredWheelSets();
      relaStoredCount = items.length;
    }
  } catch (e: any) {
    console.error("[DashboardStats] Rela count error:", e.message);
  }

  const [
    todayAppointments,
    weekAppointments,
    monthAppointments,
    totalCustomers,
    activeStorageCount,
    pendingAppointments,
    recentMessages,
    openWorkOrdersCount,
    openQuotationsCount,
    unpaidInvoicesCount,
    monthRevenueResult,
    totalVehiclesCount,
    overdueInvoicesResult,
    overdueTotalResult,
    todayAttendanceCount,
  ] = await Promise.all([
    // Today's appointments (appointmentDate is Unix ms timestamp)
    db.select({ count: sql<number>`COUNT(*)` })
      .from(appointments)
      .where(and(
        sql`${appointments.appointmentDate} >= ${todayStart.getTime()}`,
        sql`${appointments.appointmentDate} < ${todayEnd.getTime()}`,
        sql`${appointments.status} != 'cancelled'`
      )),
    // This week's appointments
    db.select({ count: sql<number>`COUNT(*)` })
      .from(appointments)
      .where(and(
        sql`${appointments.appointmentDate} >= ${weekStart.getTime()}`,
        sql`${appointments.appointmentDate} < ${weekEnd.getTime()}`,
        sql`${appointments.status} != 'cancelled'`
      )),
    // This month's appointments
    db.select({ count: sql<number>`COUNT(*)` })
      .from(appointments)
      .where(and(
        sql`${appointments.appointmentDate} >= ${monthStart.getTime()}`,
        sql`${appointments.appointmentDate} < ${monthEnd.getTime()}`,
        sql`${appointments.status} != 'cancelled'`
      )),
    // Total active customers
    db.select({ count: sql<number>`COUNT(*)` })
      .from(customers)
      .where(eq(customers.isActive, true)),
    // Active tire storage (local)
    db.select({ count: sql<number>`COUNT(*)` })
      .from(tireStorage)
      .where(eq(tireStorage.isActive, true)),
    // Pending appointments (confirmed, future)
    db.select({ count: sql<number>`COUNT(*)` })
      .from(appointments)
      .where(and(
        eq(appointments.status, "confirmed"),
        sql`${appointments.appointmentDate} >= ${todayStart.getTime()}`
      )),
    // Messages sent this month
    db.select({ count: sql<number>`COUNT(*)` })
      .from(sentMessages)
      .where(sql`${sentMessages.createdAt} >= ${monthStart}`),
    // Open work orders
    db.select({ count: sql<number>`COUNT(*)` })
      .from(workOrders)
      .where(sql`${workOrders.status} IN ('offen', 'in_arbeit', 'wartet_auf_teile')`),
    // Open quotations (sent, not yet accepted/declined)
    db.select({ count: sql<number>`COUNT(*)` })
      .from(quotations)
      .where(eq(quotations.status, "gesendet")),
    // Unpaid invoices
    db.select({ count: sql<number>`COUNT(*)` })
      .from(invoices)
      .where(sql`${invoices.status} IN ('entwurf', 'versendet', 'ueberfaellig')`),
    // Month revenue (paid invoices)
    db.select({ total: sql<number>`COALESCE(SUM(${invoices.total}), 0)` })
      .from(invoices)
      .where(and(
        eq(invoices.status, "bezahlt"),
        sql`${invoices.paidAt} >= ${monthStart.getTime()}`,
        sql`${invoices.paidAt} < ${monthEnd.getTime()}`
      )),
    // Total vehicles
    db.select({ count: sql<number>`COUNT(*)` })
      .from(vehicles)
      .where(eq(vehicles.isActive, true)),
    // Overdue invoices count
    db.select({ count: sql<number>`COUNT(*)` })
      .from(invoices)
      .where(eq(invoices.status, "ueberfaellig")),
    // Overdue invoices total amount
    db.select({ total: sql<number>`COALESCE(SUM(${invoices.total} - ${invoices.paidAmount}), 0)` })
      .from(invoices)
      .where(eq(invoices.status, "ueberfaellig")),
    // Today's attendance (checked in)
    db.select({ count: sql<number>`COUNT(*)` })
      .from(attendanceSessions)
      .where(and(
        sql`${attendanceSessions.date} = ${todayStart.toISOString().slice(0, 10)}`,
        sql`${attendanceSessions.clockIn} IS NOT NULL`
      )),
  ]);

  const localStorageCount = activeStorageCount[0]?.count ?? 0;

  return {
    todayAppointments: todayAppointments[0]?.count ?? 0,
    weekAppointments: weekAppointments[0]?.count ?? 0,
    monthAppointments: monthAppointments[0]?.count ?? 0,
    totalCustomers: totalCustomers[0]?.count ?? 0,
    activeStorage: relaStoredCount + localStorageCount,
    relaStorageCount: relaStoredCount,
    localStorageCount: localStorageCount,
    pendingAppointments: pendingAppointments[0]?.count ?? 0,
    messagesSentThisMonth: recentMessages[0]?.count ?? 0,
    // DMS KPIs
    openWorkOrders: openWorkOrdersCount[0]?.count ?? 0,
    openQuotations: openQuotationsCount[0]?.count ?? 0,
    unpaidInvoices: unpaidInvoicesCount[0]?.count ?? 0,
    monthRevenue: monthRevenueResult[0]?.total ?? 0, // in Rappen
    totalVehicles: totalVehiclesCount[0]?.count ?? 0,
    // New Phase 11 KPIs
    overdueInvoices: overdueInvoicesResult[0]?.count ?? 0,
    overdueTotal: overdueTotalResult[0]?.total ?? 0, // in Rappen
    todayAttendance: todayAttendanceCount[0]?.count ?? 0,
  };
}

// ─── Social Media Post Helpers ─────────────────────────────────────────────

export async function createSocialMediaPost(data: Omit<InsertSocialMediaPost, "id" | "createdAt" | "updatedAt">): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(socialMediaPosts).values(data).$returningId();
  return result.id;
}

export async function getAllSocialMediaPosts(): Promise<any[]> {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(socialMediaPosts)
    .orderBy(desc(socialMediaPosts.createdAt));
}

export async function getSocialMediaPostById(id: number): Promise<any | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(socialMediaPosts).where(eq(socialMediaPosts.id, id)).limit(1);
  return rows[0] || null;
}

export async function updateSocialMediaPost(id: number, data: Partial<InsertSocialMediaPost>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const { id: _id, createdAt: _ca, ...updateData } = data as any;
  await db.update(socialMediaPosts).set(updateData).where(eq(socialMediaPosts.id, id));
}

export async function deleteSocialMediaPost(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(socialMediaPosts).where(eq(socialMediaPosts.id, id));
}

// ─── Enhanced Campaign Recipients (with email) ─────────────────────────────

export async function getCampaignRecipientsEnhanced(
  targetAudience: string
): Promise<{ customerName: string; customerPhone: string; customerEmail: string | null; licensePlate: string }[]> {
  const db = await getDb();
  if (!db) return [];

  if (targetAudience === "alle_kunden") {
    // Use customers table for full contact data
    const rows = await db
      .select({
        customerName: sql<string>`CONCAT(${customers.firstName}, ' ', ${customers.lastName})`,
        customerPhone: customers.mobile,
        customerEmail: customers.email,
        licensePlate: customers.licensePlate,
      })
      .from(customers)
      .where(eq(customers.isActive, true));
    // Deduplicate by phone
    const seenPhones = new Set<string>();
    return rows.filter((r) => {
      const phone = r.customerPhone || "";
      if (!phone || seenPhones.has(phone)) return false;
      seenPhones.add(phone);
      return true;
    });
  }

  // Storage-based audiences - join with customers for email
  const conditions: any[] = [eq(tireStorage.isActive, true)];
  if (targetAudience === "sommer_einlagerung") {
    conditions.push(eq(tireStorage.season, "sommer"));
  } else if (targetAudience === "winter_einlagerung") {
    conditions.push(eq(tireStorage.season, "winter"));
  }

  const rows = await db
    .select({
      customerName: tireStorage.customerName,
      customerPhone: tireStorage.customerPhone,
      customerEmail: tireStorage.customerEmail,
      licensePlate: tireStorage.licensePlate,
    })
    .from(tireStorage)
    .where(and(...conditions));

  const seen = new Set<string>();
  return rows.filter((r) => {
    if (seen.has(r.customerPhone)) return false;
    seen.add(r.customerPhone);
    return true;
  });
}

// ─── Inca Push Log Helpers ──────────────────────────────────────────────────

export async function createIncaPushLog(data: InsertIncaPushLog) {
  const db = await getDb();
  if (!db) return null;
  const [result] = await db.insert(incaPushLog).values(data);
  return result.insertId;
}

export async function getIncaPushLogs(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(incaPushLog)
    .orderBy(desc(incaPushLog.createdAt))
    .limit(limit);
}

export async function getIncaPushLogsByAppointment(appointmentId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(incaPushLog)
    .where(eq(incaPushLog.appointmentId, appointmentId))
    .orderBy(desc(incaPushLog.createdAt));
}

export async function getIncaPushStats() {
  const db = await getDb();
  if (!db) return { total: 0, success: 0, failed: 0, lastPush: null };

  const allLogs = await db.select().from(incaPushLog);
  const total = allLogs.length;
  const success = allLogs.filter((l) => l.success).length;
  const failed = total - success;
  const lastPush = allLogs.length > 0
    ? allLogs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]
    : null;

  return { total, success, failed, lastPush };
}


// ═══════════════════════════════════════════════════════════════════════════
// Phase 1 DMS Helpers
// ═══════════════════════════════════════════════════════════════════════════

// ─── Vehicle Helpers ────────────────────────────────────────────────────────

export async function createVehicle(data: InsertVehicle): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(vehicles).values(data);
  return (result as any).insertId;
}

export async function updateVehicle(id: number, data: Partial<InsertVehicle>): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(vehicles).set(data).where(eq(vehicles.id, id));
}

export async function getVehicleById(id: number): Promise<Vehicle | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(vehicles).where(eq(vehicles.id, id));
  return rows[0] ?? null;
}

export async function getVehiclesByCustomerId(customerId: number): Promise<Vehicle[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(vehicles).where(and(eq(vehicles.customerId, customerId), eq(vehicles.isActive, true))).orderBy(desc(vehicles.updatedAt));
}

export async function searchVehicles(query: string, limit = 50): Promise<Vehicle[]> {
  const db = await getDb();
  if (!db) return [];
  const q = `%${query}%`;
  return db.select().from(vehicles).where(
    and(
      eq(vehicles.isActive, true),
      or(
        like(vehicles.licensePlate, q),
        like(vehicles.vin, q),
        like(vehicles.brand, q),
        like(vehicles.model, q),
      )
    )
  ).orderBy(desc(vehicles.updatedAt)).limit(limit);
}

export async function getVehicleByLicensePlate(plate: string): Promise<Vehicle | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(vehicles).where(eq(vehicles.licensePlate, plate.toUpperCase().replace(/\s/g, "")));
  return rows[0] ?? null;
}

// ─── Contact History Helpers ────────────────────────────────────────────────

export async function createContactHistory(data: InsertContactHistory): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(contactHistory).values(data);
  return (result as any).insertId;
}

export async function getContactHistoryByCustomer(customerId: number, limit = 50): Promise<typeof contactHistory.$inferSelect[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(contactHistory).where(eq(contactHistory.customerId, customerId)).orderBy(desc(contactHistory.createdAt)).limit(limit);
}

// ─── Document Sequence Helpers ──────────────────────────────────────────────

export async function getNextDocumentNumber(docType: "quotation" | "workorder" | "invoice"): Promise<string> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const currentYear = new Date().getFullYear();

  // Get or create sequence
  const rows = await db.select().from(documentSequences).where(eq(documentSequences.documentType, docType));
  let seq = rows[0];

  if (!seq) {
    const prefixes: Record<string, string> = { quotation: "OFF", workorder: "AUF", invoice: "RE" };
    await db.insert(documentSequences).values({ documentType: docType, currentNumber: 0, prefix: prefixes[docType], year: currentYear });
    const newRows = await db.select().from(documentSequences).where(eq(documentSequences.documentType, docType));
    seq = newRows[0];
  }

  // Reset counter if year changed
  if (seq.year !== currentYear) {
    await db.update(documentSequences).set({ currentNumber: 0, year: currentYear }).where(eq(documentSequences.id, seq.id));
    seq.currentNumber = 0;
    seq.year = currentYear;
  }

  // Increment
  const nextNum = seq.currentNumber + 1;
  await db.update(documentSequences).set({ currentNumber: nextNum }).where(eq(documentSequences.id, seq.id));

  return `${seq.prefix}-${seq.year}-${String(nextNum).padStart(4, "0")}`;
}

// ─── Quotation Helpers ──────────────────────────────────────────────────────

export async function createQuotation(data: InsertQuotation): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(quotations).values(data);
  return (result as any).insertId;
}

export async function updateQuotation(id: number, data: Partial<InsertQuotation>): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(quotations).set(data).where(eq(quotations.id, id));
}

export async function getQuotationById(id: number): Promise<Quotation | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(quotations).where(eq(quotations.id, id));
  return rows[0] ?? null;
}

export async function getQuotationByToken(token: string): Promise<Quotation | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(quotations).where(eq(quotations.accessToken, token));
  return rows[0] ?? null;
}

export async function listQuotations(opts: { customerId?: number; status?: string; search?: string; limit?: number; offset?: number } = {}) {
  const db = await getDb();
  if (!db) return [];
  const conditions: any[] = [];
  if (opts.customerId) conditions.push(eq(quotations.customerId, opts.customerId));
  if (opts.status) conditions.push(eq(quotations.status, opts.status as any));
  if (opts.search) {
    const q = `%${opts.search}%`;
    conditions.push(or(
      like(quotations.quotationNumber, q),
      like(quotations.title, q),
      like(customers.firstName, q),
      like(customers.lastName, q),
      like(customers.companyName, q),
      like(vehicles.licensePlate, q),
      like(vehicles.brand, q),
      like(vehicles.model, q),
    ));
  }
  const rows = await db.select({
    id: quotations.id,
    quotationNumber: quotations.quotationNumber,
    customerId: quotations.customerId,
    vehicleId: quotations.vehicleId,
    title: quotations.title,
    description: quotations.description,
    internalNotes: quotations.internalNotes,
    status: quotations.status,
    accessToken: quotations.accessToken,
    subtotal: quotations.subtotal,
    vatRate: quotations.vatRate,
    vatAmount: quotations.vatAmount,
    discountPercent: quotations.discountPercent,
    discountAmount: quotations.discountAmount,
    total: quotations.total,
    hourlyRate: quotations.hourlyRate,
    validUntil: quotations.validUntil,
    respondedAt: quotations.respondedAt,
    customerResponse: quotations.customerResponse,
    signatureData: quotations.signatureData,
    signerName: quotations.signerName,
    signedAt: quotations.signedAt,
    sentAt: quotations.sentAt,
    sentVia: quotations.sentVia,
    createdBy: quotations.createdBy,
    workOrderId: quotations.workOrderId,
    createdAt: quotations.createdAt,
    updatedAt: quotations.updatedAt,
    customerFirstName: customers.firstName,
    customerLastName: customers.lastName,
    customerCompanyName: customers.companyName,
    vehicleLicensePlate: vehicles.licensePlate,
    vehicleBrand: vehicles.brand,
    vehicleModel: vehicles.model,
  }).from(quotations)
    .leftJoin(customers, eq(quotations.customerId, customers.id))
    .leftJoin(vehicles, eq(quotations.vehicleId, vehicles.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(quotations.createdAt))
    .limit(opts.limit ?? 50)
    .offset(opts.offset ?? 0);
  return rows;
}

export async function createQuotationItem(data: InsertQuotationItem): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(quotationItems).values(data);
  return (result as any).insertId;
}

export async function getQuotationItems(quotationId: number): Promise<typeof quotationItems.$inferSelect[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(quotationItems).where(eq(quotationItems.quotationId, quotationId)).orderBy(asc(quotationItems.position));
}

export async function deleteQuotationItems(quotationId: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(quotationItems).where(eq(quotationItems.quotationId, quotationId));
}

// ─── Work Order Helpers ─────────────────────────────────────────────────────

export async function createWorkOrder(data: InsertWorkOrder): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(workOrders).values(data);
  return (result as any).insertId;
}

export async function updateWorkOrder(id: number, data: Partial<InsertWorkOrder>): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(workOrders).set(data).where(eq(workOrders.id, id));
}

export async function getWorkOrderById(id: number): Promise<WorkOrder | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(workOrders).where(eq(workOrders.id, id));
  return rows[0] ?? null;
}

export async function listWorkOrders(opts: { customerId?: number; vehicleId?: number; status?: string; limit?: number; offset?: number } = {}): Promise<WorkOrder[]> {
  const db = await getDb();
  if (!db) return [];
  const conditions = [];
  if (opts.customerId) conditions.push(eq(workOrders.customerId, opts.customerId));
  if (opts.vehicleId) conditions.push(eq(workOrders.vehicleId, opts.vehicleId));
  if (opts.status) conditions.push(eq(workOrders.status, opts.status as any));
  const query = conditions.length > 0 ? db.select().from(workOrders).where(and(...conditions)) : db.select().from(workOrders);
  return query.orderBy(desc(workOrders.createdAt)).limit(opts.limit ?? 50).offset(opts.offset ?? 0);
}

export async function createWorkOrderItem(data: InsertWorkOrderItem): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(workOrderItems).values(data);
  return (result as any).insertId;
}

export async function getWorkOrderItems(workOrderId: number): Promise<typeof workOrderItems.$inferSelect[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(workOrderItems).where(eq(workOrderItems.workOrderId, workOrderId)).orderBy(asc(workOrderItems.position));
}

export async function deleteWorkOrderItems(workOrderId: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(workOrderItems).where(eq(workOrderItems.workOrderId, workOrderId));
}

// ─── Work Order Photo Helpers ───────────────────────────────────────────────

export async function createWorkOrderPhoto(data: InsertWorkOrderPhoto): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(workOrderPhotos).values(data);
  return (result as any).insertId;
}

export async function getWorkOrderPhotos(workOrderId: number, category?: string): Promise<typeof workOrderPhotos.$inferSelect[]> {
  const db = await getDb();
  if (!db) return [];
  const conditions = [eq(workOrderPhotos.workOrderId, workOrderId)];
  if (category) conditions.push(eq(workOrderPhotos.category, category as any));
  return db.select().from(workOrderPhotos).where(and(...conditions)).orderBy(desc(workOrderPhotos.createdAt));
}

export async function deleteWorkOrderPhoto(id: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(workOrderPhotos).where(eq(workOrderPhotos.id, id));
}

// ─── Invoice Helpers ────────────────────────────────────────────────────────

export async function createInvoice(data: InsertInvoice): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(invoices).values(data);
  return (result as any).insertId;
}

export async function updateInvoice(id: number, data: Partial<InsertInvoice>): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.update(invoices).set(data).where(eq(invoices.id, id));
}

export async function getInvoiceById(id: number): Promise<Invoice | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(invoices).where(eq(invoices.id, id));
  return rows[0] ?? null;
}

export async function getInvoiceByToken(token: string): Promise<Invoice | null> {
  const db = await getDb();
  if (!db) return null;
  const rows = await db.select().from(invoices).where(eq(invoices.qrReference, token));
  return rows[0] ?? null;
}

export async function listInvoices(opts: { customerId?: number; status?: string; search?: string; limit?: number; offset?: number } = {}) {
  const db = await getDb();
  if (!db) return [];
  const conditions: any[] = [];
  if (opts.customerId) conditions.push(eq(invoices.customerId, opts.customerId));
  if (opts.status) conditions.push(eq(invoices.status, opts.status as any));
  if (opts.search) {
    const q = `%${opts.search}%`;
    conditions.push(or(
      like(invoices.invoiceNumber, q),
      like(invoices.title, q),
      like(customers.firstName, q),
      like(customers.lastName, q),
      like(customers.companyName, q),
      like(vehicles.licensePlate, q),
      like(vehicles.brand, q),
      like(vehicles.model, q),
    ));
  }
  const rows = await db.select({
    id: invoices.id,
    invoiceNumber: invoices.invoiceNumber,
    customerId: invoices.customerId,
    vehicleId: invoices.vehicleId,
    workOrderId: invoices.workOrderId,
    title: invoices.title,
    description: invoices.description,
    status: invoices.status,
    subtotal: invoices.subtotal,
    vatRate: invoices.vatRate,
    vatAmount: invoices.vatAmount,
    discountPercent: invoices.discountPercent,
    discountAmount: invoices.discountAmount,
    total: invoices.total,
    paidAmount: invoices.paidAmount,
    dueDate: invoices.dueDate,
    paymentTerms: invoices.paymentTerms,
    sentAt: invoices.sentAt,
    sentVia: invoices.sentVia,
    paidAt: invoices.paidAt,
    paymentMethod: invoices.paymentMethod,
    reminderCount: invoices.reminderCount,
    lastReminderAt: invoices.lastReminderAt,
    createdBy: invoices.createdBy,
    createdAt: invoices.createdAt,
    updatedAt: invoices.updatedAt,
    customerFirstName: customers.firstName,
    customerLastName: customers.lastName,
    customerCompanyName: customers.companyName,
    vehicleLicensePlate: vehicles.licensePlate,
    vehicleBrand: vehicles.brand,
    vehicleModel: vehicles.model,
  }).from(invoices)
    .leftJoin(customers, eq(invoices.customerId, customers.id))
    .leftJoin(vehicles, eq(invoices.vehicleId, vehicles.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(invoices.createdAt))
    .limit(opts.limit ?? 50)
    .offset(opts.offset ?? 0);
  return rows;
}

export async function createInvoiceItem(data: InsertInvoiceItem): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(invoiceItems).values(data);
  return (result as any).insertId;
}

export async function getInvoiceItems(invoiceId: number): Promise<typeof invoiceItems.$inferSelect[]> {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId)).orderBy(asc(invoiceItems.position));
}

export async function deleteInvoiceItems(invoiceId: number): Promise<void> {
  const db = await getDb();
  if (!db) return;
  await db.delete(invoiceItems).where(eq(invoiceItems.invoiceId, invoiceId));
}

// ─── DMS Stats Helpers ──────────────────────────────────────────────────────

export async function getDmsStats() {
  const db = await getDb();
  if (!db) return { openWorkOrders: 0, pendingQuotations: 0, unpaidInvoices: 0, totalVehicles: 0 };

  const [openWo] = await db.select({ c: count() }).from(workOrders).where(
    or(eq(workOrders.status, "offen"), eq(workOrders.status, "in_arbeit"), eq(workOrders.status, "wartet_auf_teile"))
  );
  const [pendingQ] = await db.select({ c: count() }).from(quotations).where(eq(quotations.status, "gesendet"));
  const [unpaidI] = await db.select({ c: count() }).from(invoices).where(
    or(eq(invoices.status, "versendet"), eq(invoices.status, "ueberfaellig"))
  );
  const [totalV] = await db.select({ c: count() }).from(vehicles).where(eq(vehicles.isActive, true));

  return {
    openWorkOrders: openWo?.c ?? 0,
    pendingQuotations: pendingQ?.c ?? 0,
    unpaidInvoices: unpaidI?.c ?? 0,
    totalVehicles: totalV?.c ?? 0,
  };
}

// ─── Attendance Session Helpers ──────────────────────────────────────────────

/** Get today's attendance session for a user */
export async function getAttendanceToday(userId: number, dateStr: string) {
  const db = await getDb();
  if (!db) return null;
  const [session] = await db
    .select()
    .from(attendanceSessions)
    .where(and(eq(attendanceSessions.userId, userId), eq(attendanceSessions.date, dateStr)))
    .limit(1);
  return session || null;
}

/** Clock in for the day */
export async function attendanceClockIn(userId: number, dateStr: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const now = Date.now();
  const [result] = await db.insert(attendanceSessions).values({
    userId,
    date: dateStr,
    clockIn: now,
    status: "active",
  });
  return { id: result.insertId, clockIn: now };
}

/** Clock out for the day */
export async function attendanceClockOut(sessionId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const now = Date.now();
  await db.update(attendanceSessions).set({ clockOut: now, status: "completed" }).where(eq(attendanceSessions.id, sessionId));
  return { clockOut: now };
}

/** Start break */
export async function attendanceBreakStart(sessionId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const now = Date.now();
  await db.update(attendanceSessions).set({ breakStart: now, status: "on_break" }).where(eq(attendanceSessions.id, sessionId));
  return { breakStart: now };
}

/** End break */
export async function attendanceBreakEnd(sessionId: number, breakMinutesToAdd: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const now = Date.now();
  await db.update(attendanceSessions).set({
    breakEnd: now,
    breakMinutes: sql`${attendanceSessions.breakMinutes} + ${breakMinutesToAdd}`,
    status: "active",
  }).where(eq(attendanceSessions.id, sessionId));
  return { breakEnd: now };
}

/** Get attendance sessions for a date range */
export async function getAttendanceRange(userId: number, startDate: string, endDate: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(attendanceSessions)
    .where(and(
      eq(attendanceSessions.userId, userId),
      gte(attendanceSessions.date, startDate),
      lte(attendanceSessions.date, endDate),
    ))
    .orderBy(desc(attendanceSessions.date));
}

/** Get all employees' attendance for today */
export async function getAllAttendanceToday(dateStr: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      session: attendanceSessions,
      userName: users.name,
      userRole: users.role,
    })
    .from(attendanceSessions)
    .innerJoin(users, eq(attendanceSessions.userId, users.id))
    .where(eq(attendanceSessions.date, dateStr))
    .orderBy(attendanceSessions.clockIn);
}

// ─── Work Order Time Log Helpers ─────────────────────────────────────────────

/** Get active time log for a user on a work order */
export async function getActiveWorkOrderTimeLog(workOrderId: number, userId: number) {
  const db = await getDb();
  if (!db) return null;
  const [log] = await db
    .select()
    .from(workOrderTimeLogs)
    .where(and(
      eq(workOrderTimeLogs.workOrderId, workOrderId),
      eq(workOrderTimeLogs.userId, userId),
      isNull(workOrderTimeLogs.endTime),
    ))
    .limit(1);
  return log || null;
}

/** Get any active work order time log for a user (across all orders) */
export async function getAnyActiveWorkOrderTimeLog(userId: number) {
  const db = await getDb();
  if (!db) return null;
  const [log] = await db
    .select()
    .from(workOrderTimeLogs)
    .where(and(
      eq(workOrderTimeLogs.userId, userId),
      isNull(workOrderTimeLogs.endTime),
    ))
    .limit(1);
  return log || null;
}

/** Start work on a work order (QR scan) */
export async function startWorkOrderTimeLog(workOrderId: number, userId: number, isQrScan: boolean = true) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const now = Date.now();
  const [result] = await db.insert(workOrderTimeLogs).values({
    workOrderId,
    userId,
    startTime: now,
    isQrScan,
  });
  return { id: result.insertId, startTime: now };
}

/** Stop work on a work order (QR scan) */
export async function stopWorkOrderTimeLog(logId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [log] = await db.select().from(workOrderTimeLogs).where(eq(workOrderTimeLogs.id, logId)).limit(1);
  if (!log) throw new Error("Time log not found");
  const now = Date.now();
  const durationMinutes = Math.round((now - log.startTime) / 60000);
  await db.update(workOrderTimeLogs).set({
    endTime: now,
    durationMinutes,
  }).where(eq(workOrderTimeLogs.id, logId));
  return { endTime: now, durationMinutes };
}

/** Get all time logs for a work order */
export async function getWorkOrderTimeLogs(workOrderId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      log: workOrderTimeLogs,
      userName: users.name,
    })
    .from(workOrderTimeLogs)
    .innerJoin(users, eq(workOrderTimeLogs.userId, users.id))
    .where(eq(workOrderTimeLogs.workOrderId, workOrderId))
    .orderBy(desc(workOrderTimeLogs.startTime));
}

/** Get total actual minutes for a work order */
export async function getWorkOrderTotalMinutes(workOrderId: number) {
  const db = await getDb();
  if (!db) return 0;
  const [result] = await db
    .select({ total: sql<number>`COALESCE(SUM(${workOrderTimeLogs.durationMinutes}), 0)` })
    .from(workOrderTimeLogs)
    .where(eq(workOrderTimeLogs.workOrderId, workOrderId));
  return result?.total ?? 0;
}

/** Update work order actual minutes total */
export async function updateWorkOrderActualMinutes(workOrderId: number) {
  const db = await getDb();
  if (!db) return;
  const totalMinutes = await getWorkOrderTotalMinutes(workOrderId);
  await db.update(workOrders).set({ actualMinutesTotal: totalMinutes }).where(eq(workOrders.id, workOrderId));
}

/** Get work order by QR token */
export async function getWorkOrderByQrToken(qrToken: string) {
  const db = await getDb();
  if (!db) return null;
  const [order] = await db
    .select()
    .from(workOrders)
    .where(eq(workOrders.qrToken, qrToken))
    .limit(1);
  return order || null;
}

/** Set QR token on a work order */
export async function setWorkOrderQrToken(workOrderId: number, qrToken: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(workOrders).set({ qrToken }).where(eq(workOrders.id, workOrderId));
}

/** Get all time logs for a user in a date range */
export async function getUserWorkOrderTimeLogs(userId: number, startMs: number, endMs: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({
      log: workOrderTimeLogs,
      orderNumber: workOrders.orderNumber,
      orderTitle: workOrders.title,
    })
    .from(workOrderTimeLogs)
    .innerJoin(workOrders, eq(workOrderTimeLogs.workOrderId, workOrders.id))
    .where(and(
      eq(workOrderTimeLogs.userId, userId),
      gte(workOrderTimeLogs.startTime, startMs),
      lte(workOrderTimeLogs.startTime, endMs),
    ))
    .orderBy(desc(workOrderTimeLogs.startTime));
}


// ─── Phase 9: Efficiency Dashboard & Shift Planning ─────────────────────────

/** Get employee efficiency stats for a date range */
export async function getEmployeeEfficiencyStats(startMs: number, endMs: number) {
  const db = await getDb();
  if (!db) return [];
  // Get all completed work orders in the range with assigned employees
  const orders = await db
    .select({
      assignedTo: workOrders.assignedTo,
      targetMinutesTotal: workOrders.targetMinutesTotal,
      actualMinutesTotal: workOrders.actualMinutesTotal,
      status: workOrders.status,
    })
    .from(workOrders)
    .where(and(
      gte(workOrders.createdAt, new Date(startMs)),
      lte(workOrders.createdAt, new Date(endMs)),
      sql`${workOrders.assignedTo} IS NOT NULL`,
    ));

  // Group by employee
  const byEmployee = new Map<number, { targetTotal: number; actualTotal: number; orderCount: number; completedCount: number }>();
  for (const o of orders) {
    if (!o.assignedTo) continue;
    const existing = byEmployee.get(o.assignedTo) || { targetTotal: 0, actualTotal: 0, orderCount: 0, completedCount: 0 };
    existing.orderCount++;
    if (o.status === "fertig" || o.status === "abgeholt") existing.completedCount++;
    existing.targetTotal += o.targetMinutesTotal || 0;
    existing.actualTotal += o.actualMinutesTotal || 0;
    byEmployee.set(o.assignedTo, existing);
  }

  // Get attendance for the same period
  const startDate = new Date(startMs).toISOString().slice(0, 10);
  const endDate = new Date(endMs).toISOString().slice(0, 10);
  const attendanceRows = await db
    .select({
      userId: attendanceSessions.userId,
      clockIn: attendanceSessions.clockIn,
      clockOut: attendanceSessions.clockOut,
      breakMinutes: attendanceSessions.breakMinutes,
    })
    .from(attendanceSessions)
    .where(and(
      gte(attendanceSessions.date, startDate),
      lte(attendanceSessions.date, endDate),
    ));

  const attendanceByEmployee = new Map<number, number>();
  for (const a of attendanceRows) {
    if (!a.clockOut) continue;
    const workMinutes = Math.round((a.clockOut - a.clockIn) / 60000) - (a.breakMinutes || 0);
    const existing = attendanceByEmployee.get(a.userId) || 0;
    attendanceByEmployee.set(a.userId, existing + workMinutes);
  }

  // Get user names
  const userIds = Array.from(new Set([...Array.from(byEmployee.keys()), ...Array.from(attendanceByEmployee.keys())]));
  if (userIds.length === 0) return [];
  const userRows = await db.select({ id: users.id, name: users.name, role: users.role }).from(users).where(sql`${users.id} IN (${sql.join(userIds.map(id => sql`${id}`), sql`, `)})`);
  const userMap = new Map(userRows.map(u => [u.id, u]));

  return userIds.map(userId => {
    const stats = byEmployee.get(userId) || { targetTotal: 0, actualTotal: 0, orderCount: 0, completedCount: 0 };
    const attendanceMinutes = attendanceByEmployee.get(userId) || 0;
    const user = userMap.get(userId);
    const efficiency = stats.targetTotal > 0 && stats.actualTotal > 0
      ? Math.round((stats.targetTotal / stats.actualTotal) * 100)
      : null;
    const productivity = attendanceMinutes > 0 && stats.actualTotal > 0
      ? Math.round((stats.actualTotal / attendanceMinutes) * 100)
      : null;
    return {
      userId,
      userName: user?.name || "Unbekannt",
      role: user?.role || "mitarbeiter",
      orderCount: stats.orderCount,
      completedCount: stats.completedCount,
      targetMinutes: stats.targetTotal,
      actualMinutes: stats.actualTotal,
      attendanceMinutes,
      efficiency,
      productivity,
    };
  }).sort((a, b) => (b.efficiency || 0) - (a.efficiency || 0));
}

// ─── Shifts & Absences ──────────────────────────────────────────────────────

// shifts & absences imported in main block above

export async function listShifts(startDate: string, endDate: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ shift: shifts, userName: users.name })
    .from(shifts)
    .innerJoin(users, eq(shifts.userId, users.id))
    .where(and(gte(shifts.date, startDate), lte(shifts.date, endDate)))
    .orderBy(asc(shifts.date), asc(shifts.startTime));
}

export async function createShift(data: InsertShift): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(shifts).values(data);
  return (result as any).insertId;
}

export async function updateShift(id: number, data: Partial<InsertShift>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(shifts).set(data).where(eq(shifts.id, id));
}

export async function deleteShift(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(shifts).where(eq(shifts.id, id));
}

export async function listAbsences(startDate: string, endDate: string) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select({ absence: absences, userName: users.name })
    .from(absences)
    .innerJoin(users, eq(absences.userId, users.id))
    .where(and(gte(absences.startDate, startDate), lte(absences.startDate, endDate)))
    .orderBy(asc(absences.startDate));
}

export async function createAbsence(data: InsertAbsence): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(absences).values(data);
  return (result as any).insertId;
}

export async function updateAbsence(id: number, data: Partial<InsertAbsence>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(absences).set(data).where(eq(absences.id, id));
}

export async function deleteAbsence(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(absences).where(eq(absences.id, id));
}

export async function getShiftConflicts(userId: number, date: string, startTime: string, endTime: string, excludeId?: number) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [
    eq(shifts.userId, userId),
    eq(shifts.date, date),
    // Overlapping time check
    sql`${shifts.startTime} < ${endTime}`,
    sql`${shifts.endTime} > ${startTime}`,
  ];
  if (excludeId) conditions.push(sql`${shifts.id} != ${excludeId}`);
  return db.select().from(shifts).where(and(...conditions));
}

export async function getAbsenceConflicts(userId: number, startDate: string, endDate: string, excludeId?: number) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [
    eq(absences.userId, userId),
    // Overlapping date check
    sql`${absences.startDate} <= ${endDate}`,
    sql`${absences.endDate} >= ${startDate}`,
  ];
  if (excludeId) conditions.push(sql`${absences.id} != ${excludeId}`);
  return db.select().from(absences).where(and(...conditions));
}

/** Get all staff users for shift planning */
export async function getStaffUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select({ id: users.id, name: users.name, role: users.role })
    .from(users)
    .where(sql`${users.role} IN ('mitarbeiter', 'werkstatt', 'werkstattchef', 'hr', 'buchhalter', 'manager', 'admin', 'geschaeftsfuehrer')`)
    .orderBy(asc(users.name));
}


// ─── Bank Transaction Helpers ────────────────────────────────────────────────

export async function createBankImportLog(data: InsertBankImportLog): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(bankImportLogs).values(data);
  return (result as any).insertId;
}

export async function updateBankImportLog(id: number, data: Partial<InsertBankImportLog>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(bankImportLogs).set(data).where(eq(bankImportLogs.id, id));
}

export async function listBankImportLogs(bankAccountId?: number) {
  const db = await getDb();
  if (!db) return [];
  const q = db.select().from(bankImportLogs).orderBy(desc(bankImportLogs.createdAt));
  if (bankAccountId) return q.where(eq(bankImportLogs.bankAccountId, bankAccountId));
  return q;
}

export async function createBankTransaction(data: InsertBankTransaction): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(bankTransactions).values(data);
  return (result as any).insertId;
}

export async function createBankTransactionsBatch(txns: InsertBankTransaction[]): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (txns.length === 0) return 0;
  await db.insert(bankTransactions).values(txns);
  return txns.length;
}

export async function listBankTransactions(filters: {
  bankAccountId?: number;
  startDate?: string;
  endDate?: string;
  matchStatus?: string;
  creditDebit?: string;
  search?: string;
  limit?: number;
  offset?: number;
}) {
  const db = await getDb();
  if (!db) return { transactions: [], total: 0 };
  const conditions = [];
  if (filters.bankAccountId) conditions.push(eq(bankTransactions.bankAccountId, filters.bankAccountId));
  if (filters.startDate) conditions.push(gte(bankTransactions.bookingDate, filters.startDate));
  if (filters.endDate) conditions.push(lte(bankTransactions.bookingDate, filters.endDate));
  if (filters.matchStatus) conditions.push(eq(bankTransactions.matchStatus, filters.matchStatus as any));
  if (filters.creditDebit) conditions.push(eq(bankTransactions.creditDebit, filters.creditDebit as any));
  if (filters.search) {
    conditions.push(or(
      like(bankTransactions.counterpartyName, `%${filters.search}%`),
      like(bankTransactions.paymentReference, `%${filters.search}%`),
      like(bankTransactions.remittanceInfo, `%${filters.search}%`)
    ));
  }
  const where = conditions.length > 0 ? and(...conditions) : undefined;
  const [txns, countResult] = await Promise.all([
    db.select().from(bankTransactions).where(where).orderBy(desc(bankTransactions.bookingDate)).limit(filters.limit || 50).offset(filters.offset || 0),
    db.select({ count: count() }).from(bankTransactions).where(where),
  ]);
  return { transactions: txns, total: countResult[0]?.count ?? 0 };
}

export async function getBankTransactionById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(bankTransactions).where(eq(bankTransactions.id, id)).limit(1);
  return rows[0];
}

export async function updateBankTransactionMatch(id: number, matchStatus: string, matchedInvoiceId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(bankTransactions).set({
    matchStatus: matchStatus as any,
    matchedInvoiceId: matchedInvoiceId ?? null,
  }).where(eq(bankTransactions.id, id));
}

/** Check for duplicate transactions */
export async function findDuplicateTransaction(bankAccountId: number, bookingDate: string, amount: string, paymentReference: string | null) {
  const db = await getDb();
  if (!db) return null;
  const conditions = [
    eq(bankTransactions.bankAccountId, bankAccountId),
    eq(bankTransactions.bookingDate, bookingDate),
    eq(bankTransactions.amount, amount),
  ];
  if (paymentReference) {
    conditions.push(eq(bankTransactions.paymentReference, paymentReference));
  }
  const rows = await db.select().from(bankTransactions).where(and(...conditions)).limit(1);
  return rows[0] || null;
}

// ─── Payment Match Helpers ───────────────────────────────────────────────────

export async function createPaymentMatch(data: InsertPaymentMatch): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(paymentMatches).values(data);
  return (result as any).insertId;
}

export async function listPaymentMatches(invoiceId?: number) {
  const db = await getDb();
  if (!db) return [];
  if (invoiceId) {
    return db.select().from(paymentMatches).where(eq(paymentMatches.invoiceId, invoiceId));
  }
  return db.select().from(paymentMatches).orderBy(desc(paymentMatches.createdAt));
}

export async function deletePaymentMatch(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(paymentMatches).where(eq(paymentMatches.id, id));
}

// ─── Salary Settings Helpers ─────────────────────────────────────────────────

export async function getSalarySettings(userId: number): Promise<SalarySetting | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(salarySettings)
    .where(and(eq(salarySettings.userId, userId), isNull(salarySettings.validUntil)))
    .orderBy(desc(salarySettings.validFrom))
    .limit(1);
  return rows[0];
}

export async function listAllSalarySettings() {
  const db = await getDb();
  if (!db) return [];
  return db.select({ settings: salarySettings, userName: users.name })
    .from(salarySettings)
    .innerJoin(users, eq(salarySettings.userId, users.id))
    .where(isNull(salarySettings.validUntil))
    .orderBy(asc(users.name));
}

export async function createSalarySetting(data: InsertSalarySetting): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Close previous setting
  await db.update(salarySettings)
    .set({ validUntil: data.validFrom })
    .where(and(eq(salarySettings.userId, data.userId), isNull(salarySettings.validUntil)));
  const [result] = await db.insert(salarySettings).values(data);
  return (result as any).insertId;
}

export async function updateSalarySetting(id: number, data: Partial<InsertSalarySetting>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(salarySettings).set(data).where(eq(salarySettings.id, id));
}

// ─── Salary Records Helpers ──────────────────────────────────────────────────

export async function createSalaryRecord(data: InsertSalaryRecord): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(salaryRecords).values(data);
  return (result as any).insertId;
}

export async function getSalaryRecord(userId: number, month: string): Promise<SalaryRecord | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(salaryRecords)
    .where(and(eq(salaryRecords.userId, userId), eq(salaryRecords.month, month)))
    .limit(1);
  return rows[0];
}

export async function listSalaryRecords(month: string) {
  const db = await getDb();
  if (!db) return [];
  return db.select({ record: salaryRecords, userName: users.name })
    .from(salaryRecords)
    .innerJoin(users, eq(salaryRecords.userId, users.id))
    .where(eq(salaryRecords.month, month))
    .orderBy(asc(users.name));
}

export async function listSalaryRecordsByUser(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(salaryRecords)
    .where(eq(salaryRecords.userId, userId))
    .orderBy(desc(salaryRecords.month));
}

export async function updateSalaryRecord(id: number, data: Partial<InsertSalaryRecord>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(salaryRecords).set(data).where(eq(salaryRecords.id, id));
}

export async function deleteSalaryRecord(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(salaryRecords).where(eq(salaryRecords.id, id));
}


// ─── Dunning Settings Helpers ─────────────────────────────────────────────
export async function listDunningSettings() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(dunningSettings).orderBy(asc(dunningSettings.level));
}

export async function getDunningSettingByLevel(level: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(dunningSettings).where(eq(dunningSettings.level, level)).limit(1);
  return rows[0];
}

export async function upsertDunningSetting(data: Partial<InsertDunningSetting> & { level: number }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await getDunningSettingByLevel(data.level);
  if (existing) {
    await db.update(dunningSettings).set(data).where(eq(dunningSettings.id, existing.id));
    return existing.id;
  } else {
    const result = await db.insert(dunningSettings).values(data as InsertDunningSetting);
    return result[0].insertId;
  }
}

// ─── Dunning Records Helpers ──────────────────────────────────────────────
export async function createDunningRecord(data: InsertDunningRecord) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(dunningRecords).values(data);
  return result[0].insertId;
}

export async function listAllDunningRecords(limit = 50) {
  const db = await getDb();
  if (!db) return [];
  return db.select({
    id: dunningRecords.id,
    invoiceId: dunningRecords.invoiceId,
    customerId: dunningRecords.customerId,
    level: dunningRecords.level,
    fee: dunningRecords.fee,
    status: dunningRecords.status,
    sentVia: dunningRecords.sentVia,
    sentAt: dunningRecords.sentAt,
    notes: dunningRecords.notes,
    createdAt: dunningRecords.createdAt,
    invoiceNumber: invoices.invoiceNumber,
    customerName: sql<string>`COALESCE(${customers.companyName}, CONCAT(${customers.firstName}, ' ', ${customers.lastName}))`,
  })
    .from(dunningRecords)
    .innerJoin(invoices, eq(dunningRecords.invoiceId, invoices.id))
    .innerJoin(customers, eq(dunningRecords.customerId, customers.id))
    .orderBy(desc(dunningRecords.createdAt))
    .limit(limit);
}
export async function listDunningRecordsByInvoice(invoiceId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(dunningRecords).where(eq(dunningRecords.invoiceId, invoiceId)).orderBy(desc(dunningRecords.createdAt));
}

export async function listDunningRecordsByCustomer(customerId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(dunningRecords).where(eq(dunningRecords.customerId, customerId)).orderBy(desc(dunningRecords.createdAt));
}

export async function getLatestDunningForInvoice(invoiceId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(dunningRecords)
    .where(eq(dunningRecords.invoiceId, invoiceId))
    .orderBy(desc(dunningRecords.level))
    .limit(1);
  return rows[0];
}

/** Get all overdue invoices that need dunning */
export async function getOverdueInvoicesForDunning() {
  const db = await getDb();
  if (!db) return [];
  const now = new Date();
  return db.select({
    invoice: invoices,
    customer: customers,
    latestDunningLevel: sql<number>`COALESCE((SELECT MAX(level) FROM dunning_records WHERE dunning_records.invoiceId = ${invoices.id}), 0)`,
    lastDunningDate: sql<Date | null>`(SELECT MAX(sentAt) FROM dunning_records WHERE dunning_records.invoiceId = ${invoices.id})`,
  })
    .from(invoices)
    .innerJoin(customers, eq(invoices.customerId, customers.id))
    .where(and(
      sql`${invoices.status} IN ('versendet', 'ueberfaellig')`,
      lte(invoices.dueDate, now)
    ))
    .orderBy(asc(invoices.dueDate));
}

// ─── Vacation Balance Helpers ─────────────────────────────────────────────
export async function getVacationBalance(userId: number, year: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(vacationBalances)
    .where(and(eq(vacationBalances.userId, userId), eq(vacationBalances.year, year)))
    .limit(1);
  return rows[0];
}

export async function upsertVacationBalance(data: { userId: number; year: number } & Partial<InsertVacationBalance>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const existing = await getVacationBalance(data.userId, data.year);
  if (existing) {
    await db.update(vacationBalances).set(data).where(eq(vacationBalances.id, existing.id));
    return existing.id;
  } else {
    const result = await db.insert(vacationBalances).values(data as InsertVacationBalance);
    return result[0].insertId;
  }
}

export async function listVacationBalancesByYear(year: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select({
    balance: vacationBalances,
    user: { id: users.id, name: users.name, role: users.role },
  })
    .from(vacationBalances)
    .innerJoin(users, eq(vacationBalances.userId, users.id))
    .where(eq(vacationBalances.year, year))
    .orderBy(users.name);
}

/** Count approved vacation days for a user in a given year */
export async function countUsedVacationDays(userId: number, year: number) {
  const db = await getDb();
  if (!db) return 0;
  const startOfYear = `${year}-01-01`;
  const endOfYear = `${year}-12-31`;
  const rows = await db.select({
    totalDays: sql<number>`COALESCE(SUM(DATEDIFF(${absences.endDate}, ${absences.startDate}) + 1), 0)`,
  })
    .from(absences)
    .where(and(
      eq(absences.userId, userId),
      eq(absences.absenceType, "ferien"),
      eq(absences.status, "genehmigt"),
      gte(absences.startDate, startOfYear),
      lte(absences.endDate, endOfYear)
    ));
  return Number(rows[0]?.totalDays ?? 0);
}


// ─── Service Catalog (Stammdaten) ─────────────────────────────────────────

export async function listServiceCatalogItems(filters?: {
  category?: string;
  itemType?: string;
  isActive?: boolean;
}): Promise<ServiceCatalogItem[]> {
  const db = await getDb();
  if (!db) return [];
  const conditions: any[] = [];
  if (filters?.category) conditions.push(eq(serviceCatalog.category, filters.category as any));
  if (filters?.itemType) conditions.push(eq(serviceCatalog.itemType, filters.itemType as any));
  if (filters?.isActive !== undefined) conditions.push(eq(serviceCatalog.isActive, filters.isActive));
  
  return db.select().from(serviceCatalog)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(serviceCatalog.category, serviceCatalog.sortOrder, serviceCatalog.name);
}

export async function getServiceCatalogItemById(id: number): Promise<ServiceCatalogItem | undefined> {
  const db = await getDb();
  if (!db) return undefined;
  const [item] = await db.select().from(serviceCatalog).where(eq(serviceCatalog.id, id)).limit(1);
  return item;
}

export async function createServiceCatalogItem(data: Omit<InsertServiceCatalogItem, "id" | "createdAt" | "updatedAt">): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const [result] = await db.insert(serviceCatalog).values(data);
  return result.insertId;
}

export async function updateServiceCatalogItem(id: number, data: Partial<InsertServiceCatalogItem>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(serviceCatalog).set(data).where(eq(serviceCatalog.id, id));
}

export async function deleteServiceCatalogItem(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(serviceCatalog).where(eq(serviceCatalog.id, id));
}

// ─── Work Order Signature ─────────────────────────────────────────────────

export async function saveWorkOrderSignature(workOrderId: number, signatureData: string): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(workOrders).set({
    customerSignature: signatureData,
  } as any).where(eq(workOrders.id, workOrderId));
}

// ─── Scan Center Helpers ────────────────────────────────────────────────────

export type ScanDocumentFilters = {
  status?: ScanDocument["status"];
  documentType?: ScanDocument["documentType"];
  paymentStatus?: ScanDocument["paymentStatus"];
  orderNumber?: string;
  invoiceNumber?: string;
  rasNumber?: string;
  licensePlate?: string;
  supplierName?: string;
  dateFrom?: string;
  dateTo?: string;
  search?: string;
};

export type LineItemCategoryTotals = Record<LineItemCategory, number>;

export type OrderReconciliation = {
  status: "ok" | "abweichung" | "unvollstaendig" | "keine_positionen";
  salesLineItemCount: number;
  purchaseLineItemCount: number;
  matchedLineItemCount: number;
  unmatchedSalesLineItemCount: number;
  unmatchedPurchaseLineItemCount: number;
  salesTotalCents: number;
  purchaseTotalCents: number;
  unmatchedSalesCents: number;
  unmatchedPurchaseCents: number;
  differenceCents: number;
  categoryTotals: {
    sales: LineItemCategoryTotals;
    purchase: LineItemCategoryTotals;
  };
  findings: string[];
};

export type OrderDossier = {
  orderNumber: string;
  customerName: string | null;
  licensePlate: string | null;
  supplierNames: string[];
  documentCount: number;
  archivedCount: number;
  manualReviewCount: number;
  latestCreatedAt: Date;
  documents: ScanDocument[];
  reconciliation: OrderReconciliation;
};

export type RevenueReport = {
  documentCount: number;
  paidDocumentCount: number;
  openDocumentCount: number;
  overdueDocumentCount: number;
  totalRevenueCents: number;
  partsRevenueCents: number;
  tiresRevenueCents: number;
  laborRevenueCents: number;
  fluidsRevenueCents: number;
  purchaseCostCents: number;
  grossMarginCents: number;
  grossMarginPercent: number | null;
  unmatchedPurchaseCents: number;
};

export async function createScanDocument(input: InsertScanDocument) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(scanDocuments).values(input);
  const result = await db
    .select()
    .from(scanDocuments)
    .where(eq(scanDocuments.storedFileKey, input.storedFileKey))
    .limit(1);

  return result[0];
}

function addTextSearchCondition(conditions: SQL[], search?: string) {
  const term = search?.trim();
  if (!term) return;

  const normalizedPlateTerm = term.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const searchConditions: SQL[] = [
    like(scanDocuments.orderNumber, `%${term}%`),
    like(scanDocuments.invoiceNumber, `%${term}%`),
    like(scanDocuments.rasNumber, `%${term}%`),
    like(scanDocuments.customerName, `%${term}%`),
    like(scanDocuments.supplierName, `%${term}%`),
    like(scanDocuments.paymentReference, `%${term}%`),
    like(scanDocuments.downloadFileName, `%${term}%`),
    like(scanDocuments.originalFileName, `%${term}%`),
  ];

  if (normalizedPlateTerm) {
    searchConditions.push(like(scanDocuments.licensePlate, `%${normalizedPlateTerm}%`));
  } else {
    searchConditions.push(like(scanDocuments.licensePlate, `%${term}%`));
  }

  const condition = or(...searchConditions);
  if (condition) conditions.push(condition);
}

export async function listScanDocuments(ownerId: number, filters: ScanDocumentFilters = {}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const conditions: SQL[] = [eq(scanDocuments.ownerId, ownerId)];

  if (filters.status) conditions.push(eq(scanDocuments.status, filters.status));
  if (filters.documentType) conditions.push(eq(scanDocuments.documentType, filters.documentType));
  if (filters.paymentStatus) conditions.push(eq(scanDocuments.paymentStatus, filters.paymentStatus));
  if (filters.orderNumber?.trim()) conditions.push(like(scanDocuments.orderNumber, `%${filters.orderNumber.trim()}%`));
  if (filters.invoiceNumber?.trim()) conditions.push(like(scanDocuments.invoiceNumber, `%${filters.invoiceNumber.trim()}%`));
  if (filters.rasNumber?.trim()) conditions.push(like(scanDocuments.rasNumber, `%${filters.rasNumber.trim()}%`));
  if (filters.licensePlate?.trim()) conditions.push(like(scanDocuments.licensePlate, `%${filters.licensePlate.trim().toUpperCase().replace(/[^A-Z0-9]/g, "")}%`));
  if (filters.supplierName?.trim()) conditions.push(like(scanDocuments.supplierName, `%${filters.supplierName.trim()}%`));
  if (filters.dateFrom?.trim()) conditions.push(gte(scanDocuments.documentDate, filters.dateFrom.trim()));
  if (filters.dateTo?.trim()) conditions.push(lte(scanDocuments.documentDate, filters.dateTo.trim()));
  addTextSearchCondition(conditions, filters.search);

  return db
    .select()
    .from(scanDocuments)
    .where(and(...conditions))
    .orderBy(desc(scanDocuments.createdAt));
}

function emptyCategoryTotals(): LineItemCategoryTotals {
  return { parts: 0, tires: 0, labor: 0, fluids: 0, other: 0 };
}

function addCategoryTotal(totals: LineItemCategoryTotals, category: LineItemCategory, cents: number) {
  totals[category] += cents;
}

type ReconciliationCandidate = ReturnType<typeof parseLineItemsJson>[number] & {
  documentId: number;
  documentType: ScanDocument["documentType"];
  supplierName: string | null;
};

function normalizeLineItemText(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function textOverlapScore(a: string, b: string) {
  const aTokens = new Set(normalizeLineItemText(a).split(" ").filter(token => token.length >= 3));
  const bTokens = new Set(normalizeLineItemText(b).split(" ").filter(token => token.length >= 3));
  if (aTokens.size === 0 || bTokens.size === 0) return 0;
  let shared = 0;
  Array.from(aTokens).forEach(token => {
    if (bTokens.has(token)) shared += 1;
  });
  return shared / Math.max(aTokens.size, bTokens.size);
}

function lineItemMatchScore(purchaseItem: ReconciliationCandidate, salesItem: ReconciliationCandidate) {
  let score = 0;
  const textScore = textOverlapScore(purchaseItem.description, salesItem.description);
  const amountTolerance = Math.max(100, Math.round(Math.max(purchaseItem.totalCents, salesItem.totalCents) * 0.1));
  if (purchaseItem.category === salesItem.category) score += 3;
  if (Math.abs(purchaseItem.quantity - salesItem.quantity) <= 0.01) score += 2;
  if (Math.abs(purchaseItem.totalCents - salesItem.totalCents) <= amountTolerance) score += 3;
  if (textScore >= 0.35) score += 2;
  if (purchaseItem.supplierArticleNumber && salesItem.supplierArticleNumber && purchaseItem.supplierArticleNumber === salesItem.supplierArticleNumber) score += 2;
  return { score, textScore };
}

function formatMoney(cents: number) {
  return `CHF ${(cents / 100).toFixed(2)}`;
}

export function reconcileOrderDocuments(documents: ScanDocument[]): OrderReconciliation {
  const sales = emptyCategoryTotals();
  const purchase = emptyCategoryTotals();
  const salesItems: ReconciliationCandidate[] = [];
  const purchaseItems: ReconciliationCandidate[] = [];
  let salesTotalCents = 0;
  let purchaseTotalCents = 0;
  const findings: string[] = [];
  const hasSupplierDocument = documents.some(document => document.documentType === "lieferschein");
  const hasBillingDocument = documents.some(document => ["auftrag", "beleg"].includes(document.documentType));

  for (const document of documents) {
    const lineItems = parseLineItemsJson(document.lineItemsJson);
    const lineItemTotal = lineItems.reduce((sum, item) => sum + item.totalCents, 0);
    if (["auftrag", "beleg"].includes(document.documentType)) {
      salesTotalCents += lineItemTotal || document.amountTotalCents || 0;
      for (const item of lineItems) {
        salesItems.push({ ...item, documentId: document.id, documentType: document.documentType, supplierName: document.supplierName });
        addCategoryTotal(sales, item.category, item.totalCents);
      }
    }
    if (document.documentType === "lieferschein") {
      purchaseTotalCents += lineItemTotal || document.purchaseAmountCents || 0;
      for (const item of lineItems) {
        purchaseItems.push({ ...item, documentId: document.id, documentType: document.documentType, supplierName: document.supplierName });
        addCategoryTotal(purchase, item.category, item.totalCents);
      }
    }
  }

  const matchedSalesIndexes = new Set<number>();
  const matchedPurchaseIndexes = new Set<number>();
  for (let purchaseIndex = 0; purchaseIndex < purchaseItems.length; purchaseIndex += 1) {
    const purchaseItem = purchaseItems[purchaseIndex];
    let bestMatch: { index: number; score: number; textScore: number } | null = null;
    for (let salesIndex = 0; salesIndex < salesItems.length; salesIndex += 1) {
      if (matchedSalesIndexes.has(salesIndex)) continue;
      const salesItem = salesItems[salesIndex];
      const match = lineItemMatchScore(purchaseItem, salesItem);
      if (!bestMatch || match.score > bestMatch.score || (match.score === bestMatch.score && match.textScore > bestMatch.textScore)) {
        bestMatch = { index: salesIndex, ...match };
      }
    }
    if (bestMatch && bestMatch.score >= 5) {
      matchedPurchaseIndexes.add(purchaseIndex);
      matchedSalesIndexes.add(bestMatch.index);
    }
  }

  const unmatchedPurchaseItems = purchaseItems.filter((_item, index) => !matchedPurchaseIndexes.has(index));
  const unmatchedSalesItems = salesItems.filter((_item, index) => !matchedSalesIndexes.has(index));
  const unmatchedPurchaseCents = unmatchedPurchaseItems.reduce((sum, item) => sum + item.totalCents, 0);
  const unmatchedSalesCents = unmatchedSalesItems.reduce((sum, item) => sum + item.totalCents, 0);

  if (!hasSupplierDocument) findings.push("Lieferantenbeleg fehlt für diesen Auftrag.");
  if (!hasBillingDocument) findings.push("Auftrag oder Rechnung/Beleg fehlt für diesen Auftrag.");
  if (salesItems.length === 0) findings.push("Keine verrechneten Positionen strukturiert erkannt.");
  if (purchaseItems.length === 0) findings.push("Keine Lieferantenpositionen strukturiert erkannt.");

  for (const item of unmatchedPurchaseItems.slice(0, 3)) {
    const supplier = item.supplierName ? `${item.supplierName}: ` : "";
    findings.push(`Nicht verrechnete Lieferantenposition: ${supplier}${item.description} (${item.quantity} ${item.unit}, ${formatMoney(item.totalCents)}).`);
  }
  for (const item of unmatchedSalesItems.slice(0, 3)) {
    findings.push(`Verrechnete Position ohne passenden Lieferschein: ${item.description} (${item.quantity} ${item.unit}, ${formatMoney(item.totalCents)}).`);
  }

  const differenceCents = salesTotalCents - purchaseTotalCents;
  const hasPositions = salesItems.length + purchaseItems.length > 0;
  let status: OrderReconciliation["status"] = "ok";
  if (!hasPositions) status = "keine_positionen";
  else if (!hasSupplierDocument || !hasBillingDocument || salesItems.length === 0 || purchaseItems.length === 0) status = "unvollstaendig";
  else if (unmatchedPurchaseItems.length > 0 || unmatchedSalesItems.length > 0 || Math.abs(differenceCents) > 500) {
    status = "abweichung";
    if (Math.abs(differenceCents) > 500) findings.push(`Differenz zwischen verrechneten Positionen und Lieferantenpositionen: ${formatMoney(differenceCents)}.`);
  }

  if (status === "ok") findings.push("Verrechnete und gelieferte Positionen sind nach Auftragsnummer, Positionstext, Menge und Betrag plausibel abgleichbar.");

  return {
    status,
    salesLineItemCount: salesItems.length,
    purchaseLineItemCount: purchaseItems.length,
    matchedLineItemCount: matchedPurchaseIndexes.size,
    unmatchedSalesLineItemCount: unmatchedSalesItems.length,
    unmatchedPurchaseLineItemCount: unmatchedPurchaseItems.length,
    salesTotalCents,
    purchaseTotalCents,
    unmatchedSalesCents,
    unmatchedPurchaseCents,
    differenceCents,
    categoryTotals: { sales, purchase },
    findings,
  };
}

function createdAtTime(document: Pick<ScanDocument, "createdAt">) {
  const value = document.createdAt instanceof Date ? document.createdAt : new Date(document.createdAt);
  const time = value.getTime();
  return Number.isNaN(time) ? 0 : time;
}

export function groupScanDocumentsByOrder(documents: ScanDocument[]): OrderDossier[] {
  type InternalDossier = OrderDossier & { supplierNameSet: Set<string> };
  const dossiers = new Map<string, InternalDossier>();

  for (const document of documents) {
    const orderNumber = document.orderNumber?.trim();
    if (!orderNumber) continue;

    const existing = dossiers.get(orderNumber);
    const latestCreatedAt = document.createdAt instanceof Date ? document.createdAt : new Date(document.createdAt);
    const dossier = existing ?? {
      orderNumber,
      customerName: document.customerName ?? null,
      licensePlate: document.licensePlate ?? null,
      supplierNames: [],
      supplierNameSet: new Set<string>(),
      documentCount: 0,
      archivedCount: 0,
      manualReviewCount: 0,
      latestCreatedAt,
      documents: [],
      reconciliation: reconcileOrderDocuments([]),
    };

    dossier.documents.push(document);
    dossier.documentCount += 1;
    if (document.status === "archiviert") dossier.archivedCount += 1;
    if (document.status === "manuelle_kontrolle") dossier.manualReviewCount += 1;
    if (document.supplierName) dossier.supplierNameSet.add(document.supplierName);

    if (createdAtTime(document) >= createdAtTime({ createdAt: dossier.latestCreatedAt })) {
      dossier.latestCreatedAt = latestCreatedAt;
      dossier.customerName = document.customerName ?? dossier.customerName;
      dossier.licensePlate = document.licensePlate ?? dossier.licensePlate;
    }

    dossier.documents.sort((a, b) => createdAtTime(b) - createdAtTime(a));
    dossier.supplierNames = Array.from(dossier.supplierNameSet).sort((a, b) => a.localeCompare(b, "de-CH"));
    dossier.reconciliation = reconcileOrderDocuments(dossier.documents);
    dossiers.set(orderNumber, dossier);
  }

  return Array.from(dossiers.values())
    .map(({ supplierNameSet: _supplierNameSet, ...dossier }) => dossier)
    .sort((a, b) => createdAtTime({ createdAt: b.latestCreatedAt }) - createdAtTime({ createdAt: a.latestCreatedAt }));
}

export async function listScanDocumentOrderDossiers(ownerId: number, filters: ScanDocumentFilters = {}) {
  const documents = await listScanDocuments(ownerId, filters);
  return groupScanDocumentsByOrder(documents);
}

export function summarizeRevenue(documents: ScanDocument[]): RevenueReport {
  const report: RevenueReport = {
    documentCount: documents.length,
    paidDocumentCount: 0,
    openDocumentCount: 0,
    overdueDocumentCount: 0,
    totalRevenueCents: 0,
    partsRevenueCents: 0,
    tiresRevenueCents: 0,
    laborRevenueCents: 0,
    fluidsRevenueCents: 0,
    purchaseCostCents: 0,
    grossMarginCents: 0,
    grossMarginPercent: null,
    unmatchedPurchaseCents: 0,
  };

  const orderedDocuments: ScanDocument[] = [];

  for (const document of documents) {
    if (document.orderNumber) orderedDocuments.push(document);
    if (document.paymentStatus === "bezahlt") report.paidDocumentCount += 1;
    if (document.paymentStatus === "offen") report.openDocumentCount += 1;
    if (document.paymentStatus === "ueberfaellig") report.overdueDocumentCount += 1;

    report.totalRevenueCents += document.amountTotalCents ?? 0;
    report.partsRevenueCents += document.amountPartsCents ?? 0;
    report.tiresRevenueCents += document.amountTiresCents ?? 0;
    report.laborRevenueCents += document.amountLaborCents ?? 0;
    report.fluidsRevenueCents += document.amountFluidsCents ?? 0;
    report.purchaseCostCents += document.purchaseAmountCents ?? 0;

    if (document.documentType === "lieferschein" && !document.orderNumber && document.purchaseAmountCents > 0) {
      report.unmatchedPurchaseCents += document.purchaseAmountCents;
    }
  }

  report.unmatchedPurchaseCents += groupScanDocumentsByOrder(orderedDocuments)
    .reduce((sum, dossier) => sum + dossier.reconciliation.unmatchedPurchaseCents, 0);

  report.grossMarginCents = report.totalRevenueCents - report.purchaseCostCents;
  report.grossMarginPercent = report.totalRevenueCents > 0
    ? Math.round((report.grossMarginCents / report.totalRevenueCents) * 1000) / 10
    : null;

  return report;
}

export async function getRevenueReport(ownerId: number, filters: ScanDocumentFilters = {}) {
  const documents = await listScanDocuments(ownerId, filters);
  return summarizeRevenue(documents);
}

export async function getScanDocument(ownerId: number, id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db
    .select()
    .from(scanDocuments)
    .where(and(eq(scanDocuments.ownerId, ownerId), eq(scanDocuments.id, id)))
    .limit(1);

  return result[0];
}

export async function updateScanDocument(
  ownerId: number,
  id: number,
  values: Partial<Pick<ScanDocument, "documentType" | "status" | "orderNumber" | "invoiceNumber" | "rasNumber" | "customerName" | "licensePlate" | "documentDate" | "supplierName" | "supplierKey" | "supplierVerificationStatus" | "paymentStatus" | "paymentReference" | "amountTotalCents" | "amountPartsCents" | "amountTiresCents" | "amountLaborCents" | "amountFluidsCents" | "purchaseAmountCents" | "lineItemsJson" | "lineItemsTotalCents" | "confidence" | "downloadFileName" | "notes">>,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db
    .update(scanDocuments)
    .set(values)
    .where(and(eq(scanDocuments.ownerId, ownerId), eq(scanDocuments.id, id)));

  return getScanDocument(ownerId, id);
}

