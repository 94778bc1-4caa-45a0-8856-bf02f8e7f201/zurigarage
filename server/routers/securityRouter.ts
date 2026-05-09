import { z } from "zod";
import { router } from "../_core/trpc";
import { adminProcedure, financeProcedure, ownerProcedure, protectedProcedure } from "../_core/trpc";
import { getDb } from "../db";
import { loginAttempts, bankAccounts, users, activityLog } from "../../drizzle/schema";
import { eq, desc, sql, and, gte, count } from "drizzle-orm";
import bcrypt from "bcryptjs";

// ─── Brute-force protection ──────────────────────────────────────
const MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

async function checkBruteForce(email: string): Promise<{ locked: boolean; remainingMinutes: number }> {
  const db = (await getDb())!;
  const cutoff = new Date(Date.now() - LOCKOUT_MINUTES * 60 * 1000);
  const [result] = await db
    .select({ cnt: count() })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.email, email.toLowerCase()),
        eq(loginAttempts.success, false),
        gte(loginAttempts.attemptedAt, cutoff)
      )
    );
  const failedCount = result?.cnt ?? 0;
  if (failedCount >= MAX_ATTEMPTS) {
    // Find the last failed attempt to calculate remaining lockout
    const [lastAttempt] = await db
      .select({ attemptedAt: loginAttempts.attemptedAt })
      .from(loginAttempts)
      .where(and(eq(loginAttempts.email, email.toLowerCase()), eq(loginAttempts.success, false)))
      .orderBy(desc(loginAttempts.attemptedAt))
      .limit(1);
    const lockoutEnd = new Date(lastAttempt!.attemptedAt.getTime() + LOCKOUT_MINUTES * 60 * 1000);
    const remaining = Math.ceil((lockoutEnd.getTime() - Date.now()) / 60000);
    return { locked: true, remainingMinutes: Math.max(1, remaining) };
  }
  return { locked: false, remainingMinutes: 0 };
}

async function recordLoginAttempt(email: string, success: boolean, ipAddress?: string, userAgent?: string) {
  const db = (await getDb())!;
  await db.insert(loginAttempts).values({
    email: email.toLowerCase(),
    success,
    ipAddress: ipAddress || null,
    userAgent: userAgent || null,
  });
}

// ─── Security Router ─────────────────────────────────────────────
export const securityRouter = router({
  /** Get login attempts (admin only) */
  getLoginAttempts: adminProcedure
    .input(z.object({
      limit: z.number().min(1).max(200).default(50),
      email: z.string().optional(),
      onlyFailed: z.boolean().default(false),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const conditions = [];
      if (input.email) conditions.push(eq(loginAttempts.email, input.email.toLowerCase()));
      if (input.onlyFailed) conditions.push(eq(loginAttempts.success, false));

      const rows = await db
        .select()
        .from(loginAttempts)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(loginAttempts.attemptedAt))
        .limit(input.limit);
      return rows;
    }),

  /** Get security dashboard stats */
  securityDashboard: adminProcedure.query(async () => {
    const db = (await getDb())!;
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [failed24h] = await db
      .select({ cnt: count() })
      .from(loginAttempts)
      .where(and(eq(loginAttempts.success, false), gte(loginAttempts.attemptedAt, last24h)));

    const [success24h] = await db
      .select({ cnt: count() })
      .from(loginAttempts)
      .where(and(eq(loginAttempts.success, true), gte(loginAttempts.attemptedAt, last24h)));

    const [failed7d] = await db
      .select({ cnt: count() })
      .from(loginAttempts)
      .where(and(eq(loginAttempts.success, false), gte(loginAttempts.attemptedAt, last7d)));

    // Count locked accounts (5+ failed attempts in last 15 min)
    const lockoutCutoff = new Date(now.getTime() - LOCKOUT_MINUTES * 60 * 1000);
    const lockedEmails = await db
      .select({ email: loginAttempts.email, cnt: count() })
      .from(loginAttempts)
      .where(and(eq(loginAttempts.success, false), gte(loginAttempts.attemptedAt, lockoutCutoff)))
      .groupBy(loginAttempts.email);
    const lockedCount = lockedEmails.filter(e => e.cnt >= MAX_ATTEMPTS).length;

    // Total active users
    const [totalUsers] = await db
      .select({ cnt: count() })
      .from(users)
      .where(eq(users.isActive, true));

    return {
      failedAttempts24h: failed24h?.cnt ?? 0,
      successfulLogins24h: success24h?.cnt ?? 0,
      failedAttempts7d: failed7d?.cnt ?? 0,
      lockedAccounts: lockedCount,
      totalActiveUsers: totalUsers?.cnt ?? 0,
      maxAttempts: MAX_ATTEMPTS,
      lockoutMinutes: LOCKOUT_MINUTES,
    };
  }),

  /** Unlock a locked account (clear failed attempts) */
  unlockAccount: adminProcedure
    .input(z.object({ email: z.string().email() }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      // Delete failed attempts for this email in the lockout window
      const lockoutCutoff = new Date(Date.now() - LOCKOUT_MINUTES * 60 * 1000);
      await db.delete(loginAttempts).where(
        and(
          eq(loginAttempts.email, input.email.toLowerCase()),
          eq(loginAttempts.success, false),
          gte(loginAttempts.attemptedAt, lockoutCutoff)
        )
      );
      // Audit log
      await db.insert(activityLog).values({
        userId: ctx.user.id,
        userName: ctx.user.name || "Admin",
        action: "unlock_account",
        description: `Konto entsperrt: ${input.email}`,
        entityType: "user",
        metadata: JSON.stringify({ email: input.email }),
      });
      return { success: true };
    }),

  /** Force password reset for a user */
  forcePasswordReset: adminProcedure
    .input(z.object({
      userId: z.number(),
      newPassword: z.string().min(12, "Passwort muss mindestens 12 Zeichen lang sein"),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const hash = await bcrypt.hash(input.newPassword, 12);
      await db.update(users).set({
        passwordHash: hash,
        updatedAt: new Date(),
      }).where(eq(users.id, input.userId));
      // Audit
      await db.insert(activityLog).values({
        userId: ctx.user.id,
        userName: ctx.user.name || "Admin",
        action: "force_password_reset",
        description: `Passwort zurückgesetzt für User #${input.userId}`,
        entityType: "user",
        entityId: input.userId,
        metadata: JSON.stringify({ targetUserId: input.userId }),
      });
      return { success: true };
    }),

  /** Get activity/audit log */
  getAuditLog: adminProcedure
    .input(z.object({
      limit: z.number().min(1).max(500).default(100),
      userId: z.number().optional(),
      action: z.string().optional(),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const conditions = [];
      if (input.userId) conditions.push(eq(activityLog.userId, input.userId));
      if (input.action) conditions.push(eq(activityLog.action, input.action));

      const rows = await db
        .select({
          id: activityLog.id,
          userId: activityLog.userId,
          action: activityLog.action,
          description: activityLog.description,
          createdAt: activityLog.createdAt,
          userName: users.name,
        })
        .from(activityLog)
        .leftJoin(users, eq(activityLog.userId, users.id))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(activityLog.createdAt))
        .limit(input.limit);
      return rows;
    }),

  // ─── Bank Accounts ─────────────────────────────────────────────
  /** List all bank accounts */
  listBankAccounts: financeProcedure.query(async () => {
    const db = (await getDb())!;
    const rows = await db.select().from(bankAccounts).orderBy(desc(bankAccounts.isDefault), bankAccounts.name);
    return rows;
  }),

  /** Create a bank account */
  createBankAccount: adminProcedure
    .input(z.object({
      name: z.string().min(1),
      bank: z.string().min(1),
      iban: z.string().min(15).max(34),
      qrIban: z.string().max(34).optional(),
      bic: z.string().max(11).optional(),
      accountHolder: z.string().min(1),
      accountType: z.string().default("geschaeft"),
      isDefault: z.boolean().default(false),
      integrationType: z.string().default("manual"),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      // If setting as default, unset other defaults
      if (input.isDefault) {
        await db.update(bankAccounts).set({ isDefault: false }).where(eq(bankAccounts.isDefault, true));
      }
      const [result] = await db.insert(bankAccounts).values({
        name: input.name,
        bank: input.bank,
        iban: input.iban.replace(/\s/g, "").toUpperCase(),
        qrIban: input.qrIban?.replace(/\s/g, "").toUpperCase() || null,
        bic: input.bic?.toUpperCase() || null,
        accountHolder: input.accountHolder,
        accountType: input.accountType,
        isDefault: input.isDefault,
        integrationType: input.integrationType,
      });
      // Audit
      await db.insert(activityLog).values({
        userId: ctx.user.id,
        userName: ctx.user.name || "Admin",
        action: "create_bank_account",
        description: `Bankkonto erstellt: ${input.name} (${input.bank})`,
        entityType: "bank_account",
        metadata: JSON.stringify({ iban: input.iban.slice(0, 4) + "****" }),
      });
      return { id: result.insertId };
    }),

  /** Update a bank account */
  updateBankAccount: adminProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(1).optional(),
      bank: z.string().min(1).optional(),
      iban: z.string().min(15).max(34).optional(),
      qrIban: z.string().max(34).optional(),
      bic: z.string().max(11).optional(),
      accountHolder: z.string().min(1).optional(),
      accountType: z.string().optional(),
      isDefault: z.boolean().optional(),
      isActive: z.boolean().optional(),
      integrationType: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const { id, ...updates } = input;
      // If setting as default, unset other defaults
      if (updates.isDefault) {
        await db.update(bankAccounts).set({ isDefault: false }).where(eq(bankAccounts.isDefault, true));
      }
      // Clean IBAN/BIC
      if (updates.iban) updates.iban = updates.iban.replace(/\s/g, "").toUpperCase();
      if (updates.qrIban) updates.qrIban = updates.qrIban.replace(/\s/g, "").toUpperCase();
      if (updates.bic) updates.bic = updates.bic.toUpperCase();

      await db.update(bankAccounts).set(updates).where(eq(bankAccounts.id, id));
      // Audit
      await db.insert(activityLog).values({
        userId: ctx.user.id,
        userName: ctx.user.name || "Admin",
        action: "update_bank_account",
        description: `Bankkonto aktualisiert: #${id}`,
        entityType: "bank_account",
        entityId: id,
        metadata: JSON.stringify({ accountId: id, fields: Object.keys(updates) }),
      });
      return { success: true };
    }),

  /** Delete a bank account */
  deleteBankAccount: ownerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      await db.delete(bankAccounts).where(eq(bankAccounts.id, input.id));
      await db.insert(activityLog).values({
        userId: ctx.user.id,
        userName: ctx.user.name || "Admin",
        action: "delete_bank_account",
        description: `Bankkonto gelöscht: #${input.id}`,
        entityType: "bank_account",
        entityId: input.id,
      });
      return { success: true };
    }),

  /** Check brute force status for an email (admin diagnostic) */
  checkLockStatus: adminProcedure
    .input(z.object({ email: z.string().email() }))
    .query(async ({ input }) => {
      return checkBruteForce(input.email);
    }),
});

// Export helpers for use in auth flow
export { checkBruteForce, recordLoginAttempt };
