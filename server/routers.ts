import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, managerProcedure, staffProcedure, publicProcedure, router } from "./_core/trpc";
import { sdk } from "./_core/sdk";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { publishToSocialMedia, testFacebookConnection, testInstagramConnection, testTikTokConnection } from "./socialPublisher";
import { pushBookingToInca } from "./incaClient";
import {
  createAppointment,
  getAppointmentById,
  getAppointmentsByDateRange,
  getAllAppointmentsByDateRange,
  updateAppointmentStatus,
  updateAppointment,
  countAppointmentsForSlot,
  createBlockedSlot,
  getBlockedSlotsForDate,
  getBlockedSlotsForRange,
  deleteBlockedSlot,
  isSlotBlocked,
  getBusinessHours,
  upsertBusinessHours,
  getBusinessHoursForDay,
  seedDefaultBusinessHours,
  searchAppointments,
  getAppointmentByToken,
  setAppointmentCancellationToken,
  getWeeklyStats,
  findReturningCustomer,
  createTireStorage,
  getTireStorageById,
  getAllActiveTireStorage,
  searchTireStorage,
  getTireStorageByLicensePlate,
  getTireStorageByPhone,
  updateTireStorage,
  deactivateTireStorage,
  getTireStorageStats,
  listAllUsers,
  updateUserRole,
  deleteUser,
  createInvitation,
  getInvitationByToken,
  listInvitations,
  markInvitationUsed,
  revokeInvitation,
  getManagersAndAdmins,
  getUserByOpenId,
  searchCustomers,
  getCustomerDetails,
  searchCustomersMaster,
  getCustomerMasterById,
  createCustomerMaster,
  updateCustomerMaster,
  deleteCustomerMaster,
  getCustomerAppointments,
  getCustomerStorage,
  getCustomerMessages,
  getCustomerCount,
  getAllActiveCustomers,
  findDuplicateCustomers,
  bulkInsertCustomers,
  getDashboardStats,
  getAllMessageTemplates,
  createMessageTemplate,
  updateMessageTemplate,
  deleteMessageTemplate,
  logSentMessage,
  getSentMessagesByPhone,
  getSentMessagesByCustomer,
  getConfigValue,
  getConfigByPrefix,
  getAllConfig,
  setConfigValue,
  deleteConfigValue,
  getConfigMap,
  logActivity,
  getActivityLogs,
  getActivityActions,
  getActivityStats,
  getUserActivitySummary,
  createCampaign,
  getAllCampaigns,
  getCampaignById,
  updateCampaign,
  getScheduledCampaigns,
  getCampaignRecipients,
  getUserPermissions,
  setUserPermissions,
  hasPermission,
  ALL_PERMISSIONS,
  PERMISSION_LABELS,
  PERMISSION_GROUPS,
  PermissionKey,
  createSocialMediaPost,
  getAllSocialMediaPosts,
  getSocialMediaPostById,
  updateSocialMediaPost,
  deleteSocialMediaPost,
  getCampaignRecipientsEnhanced,
  getUserByEmail,
  createStaffUser,
  upsertUser,
  createPasswordResetToken,
  getValidResetToken,
  markResetTokenUsed,
  updateUserPassword,
  createIncaPushLog,
  getIncaPushLogs,
  getIncaPushStats,
} from "./db";
import { nanoid } from "nanoid";
import { getZurichHolidays, isZurichHoliday, isWeekend, calculatePrice, getSwissToday, getSwissTime, isDateInPast, isDateBeforeStorageMinimum } from "@shared/booking";
import { notifyOwner } from "./_core/notification";
import { sendEmail, sendEmailWithAttachment, buildInvitationEmail } from "./emailService";
import { storagePut } from "./storage";
import {
  sendBookingConfirmation,
  sendCancellationNotification,
  sendRescheduleNotification,
  isTwilioConfigured,
  isWhatsAppConfigured,
  processReminders,
  sendSMS,
  sendWhatsApp as sendWhatsAppMsg,
} from "./notifications";
import {
  sendBookingConfirmationEmail,
  sendCancellationEmail,
  sendRescheduleEmail,
  sendReminderEmail,
  sendCustomerEmail,
  isEmailConfigured,
  isEmailConfiguredAsync,
} from "./emailService";
import {
  searchByLicensePlate as relaSearchByLicensePlate,
  getWheelSetDetails as relaGetWheelSetDetails,
  setDeliveryDate as relaSetDeliveryDate,
  testConnection as relaTestConnection,
  invalidateSession as relaInvalidateSession,
  getAllStoredWheelSets as relaGetAllStored,
  getAllOrderedWheelSets as relaGetAllOrdered,
  getTireTypeCache,
  isTireTypeEnrichmentRunning,
} from "./relaClient";
import { relaOrders } from "../drizzle/schema";
import { processRelaAutoOrders } from "./relaScheduler";
import { vehicleRouter } from "./routers/vehicleRouter";
import { quotationRouter } from "./routers/quotationRouter";
import { workOrderRouter } from "./routers/workOrderRouter";
import { invoiceRouter } from "./routers/invoiceRouter";
import { timeTrackingRouter } from "./routers/timeTrackingRouter";
import { inventoryRouter } from "./routers/inventoryRouter";
import { workshopPlannerRouter } from "./routers/workshopPlannerRouter";
import { supplierRouter } from "./routers/supplierRouter";
import { debtorRouter } from "./routers/debtorRouter";
import { posRouter } from "./routers/posRouter";
import { financeRouter } from "./routers/financeRouter";
import { parkingRouter } from "./routers/parkingRouter";
import { securityRouter } from "./routers/securityRouter";
import { attendanceRouter } from "./routers/attendanceRouter";
import { efficiencyRouter } from "./routers/efficiencyRouter";
import { bankRouter } from "./routers/bankRouter";
import { customerPortalRouter } from "./routers/customerPortalRouter";
import { dunningRouter } from "./routers/dunningRouter";
import { partsRouter } from "./routers/partsRouter";
import { serviceCatalogRouter } from "./routers/serviceCatalogRouter";
import { ENV } from "./_core/env";
import { documentsRouter } from "./routers/documents";
import {
  checkRateLimit,
  sanitizeLicensePlate,
  sanitizeDetailCm,
  sanitizeDeliveryNote,
  logRelaAudit,
  notifyRelaError,
  getSecuritySummary,
} from "./relaSecurity";

// Seed default business hours on startup
seedDefaultBusinessHours().catch(console.error);

/** Default lunch break times */
const DEFAULT_LUNCH_START = "12:00";
const DEFAULT_LUNCH_END = "13:00";

/** Get lunch break configuration from DB or use defaults */
async function getLunchBreakConfig(): Promise<{ enabled: boolean; start: string; end: string }> {
  const enabled = await getConfigValue("lunch_break_enabled");
  if (enabled === "false") return { enabled: false, start: DEFAULT_LUNCH_START, end: DEFAULT_LUNCH_END };
  const start = (await getConfigValue("lunch_break_start")) || DEFAULT_LUNCH_START;
  const end = (await getConfigValue("lunch_break_end")) || DEFAULT_LUNCH_END;
  return { enabled: true, start, end };
}

/** Check if a time slot falls within the lunch break */
function isInLunchBreak(slot: string, lunchStart: string, lunchEnd: string): boolean {
  const [slotH, slotM] = slot.split(":").map(Number);
  const [startH, startM] = lunchStart.split(":").map(Number);
  const [endH, endM] = lunchEnd.split(":").map(Number);
  const slotMin = slotH * 60 + slotM;
  const startMin = startH * 60 + startM;
  const endMin = endH * 60 + endM;
  return slotMin >= startMin && slotMin < endMin;
}

/** Generate time slots between open and close time */
function generateTimeSlots(openTime: string, closeTime: string, durationMin: number): string[] {
  const slots: string[] = [];
  const [openH, openM] = openTime.split(":").map(Number);
  const [closeH, closeM] = closeTime.split(":").map(Number);
  let currentMin = openH * 60 + openM;
  const endMin = closeH * 60 + closeM;
  while (currentMin + durationMin <= endMin) {
    const h = Math.floor(currentMin / 60);
    const m = currentMin % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    currentMin += durationMin;
  }
  return slots;
}

/** Get start of day in UTC ms for a YYYY-MM-DD string */
function dateToMs(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).setHours(0, 0, 0, 0);
}

export const appRouter = router({
  system: systemRouter,
  documents: documentsRouter,
  serviceCatalog: serviceCatalogRouter,
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ─── Staff Password Auth ─────────────────────────────────────────────────
  staffAuth: router({
    /** Register a new staff user via invitation token */
    register: publicProcedure
      .input(z.object({
        token: z.string().min(1),
        name: z.string().min(2, "Name muss mindestens 2 Zeichen haben"),
        email: z.string().email("Ungültige E-Mail-Adresse"),
        password: z.string().min(6, "Passwort muss mindestens 6 Zeichen haben"),
      }))
      .mutation(async ({ input, ctx }) => {
        // Validate invitation
        const invitation = await getInvitationByToken(input.token);
        if (!invitation) throw new Error("Einladung nicht gefunden");
        if (invitation.isUsed) throw new Error("Einladung bereits verwendet");
        if (invitation.isRevoked) throw new Error("Einladung widerrufen");
        if (invitation.expiresAt < new Date()) throw new Error("Einladung abgelaufen");

        // Check if email is already in use
        const existingUser = await getUserByEmail(input.email);
        if (existingUser) throw new Error("Diese E-Mail-Adresse wird bereits verwendet");

        // Hash password
        const passwordHash = await bcrypt.hash(input.password, 12);

        // Create staff user
        const { id: userId, openId } = await createStaffUser({
          name: input.name,
          email: input.email,
          passwordHash,
          role: invitation.assignedRole,
        });

        // Mark invitation as used
        await markInvitationUsed(invitation.id, userId);

        // Create session
        const sessionToken = await sdk.createSessionToken(openId, {
          name: input.name,
          expiresInMs: ONE_YEAR_MS,
        });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

        // Log activity
        logActivity({
          userId,
          userName: input.name,
          action: "staff_registriert",
          description: `Mitarbeiter ${input.name} hat sich registriert (Rolle: ${invitation.assignedRole})`,
          entityType: "user",
          entityId: userId,
          metadata: { role: invitation.assignedRole },
        }).catch(console.error);

        return { success: true, role: invitation.assignedRole };
      }),

    /** Login with email + password */
    login: publicProcedure
      .input(z.object({
        email: z.string().email("Ungültige E-Mail-Adresse"),
        password: z.string().min(1, "Passwort erforderlich"),
      }))
      .mutation(async ({ input, ctx }) => {
        // Find user by email
        const user = await getUserByEmail(input.email);
        if (!user || !user.passwordHash) {
          throw new Error("E-Mail oder Passwort ist falsch");
        }

        // Verify password
        const isValid = await bcrypt.compare(input.password, user.passwordHash);
        if (!isValid) {
          throw new Error("E-Mail oder Passwort ist falsch");
        }

        // Check that user has staff role
        if (user.role === 'user') {
          throw new Error("Kein Zugriff auf den Mitarbeiterbereich");
        }

        // Update last signed in
        await upsertUser({ openId: user.openId, lastSignedIn: new Date() });

        // Create session
        const sessionToken = await sdk.createSessionToken(user.openId, {
          name: user.name || "",
          expiresInMs: ONE_YEAR_MS,
        });
        const cookieOptions = getSessionCookieOptions(ctx.req);
        ctx.res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });

        return { success: true, role: user.role, name: user.name };
      }),

    /** Request a password reset - sends email with reset link */
    requestReset: publicProcedure
      .input(z.object({
        email: z.string().email("Ungültige E-Mail-Adresse"),
        origin: z.string().url(),
      }))
      .mutation(async ({ input }) => {
        const user = await getUserByEmail(input.email);
        // Always return success to prevent email enumeration
        if (!user || !user.passwordHash) {
          return { success: true };
        }

        // Generate reset token
        const token = nanoid(48);
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
        await createPasswordResetToken(user.id, token, expiresAt);

        // Send reset email
        const resetUrl = `${input.origin}/termine/passwort-reset?token=${token}`;
        try {
          await sendEmail(
            input.email,
            "Passwort zurücksetzen - Züri Garage",
            `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #1a1a1a;">Passwort zurücksetzen</h2>
                <p>Hallo ${user.name || "Mitarbeiter"},</p>
                <p>Sie haben eine Anfrage zum Zurücksetzen Ihres Passworts gestellt. Klicken Sie auf den folgenden Link, um ein neues Passwort zu setzen:</p>
                <p style="margin: 24px 0;">
                  <a href="${resetUrl}" style="background-color: #1a1a1a; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; display: inline-block;">Neues Passwort setzen</a>
                </p>
                <p style="color: #666; font-size: 14px;">Dieser Link ist <strong>1 Stunde</strong> gültig.</p>
                <p style="color: #666; font-size: 14px;">Falls Sie diese Anfrage nicht gestellt haben, können Sie diese E-Mail ignorieren.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
                <p style="color: #999; font-size: 12px;">Züri Garage - Terminverwaltung</p>
              </div>
            `
          );
        } catch (e) {
          console.error("Failed to send password reset email:", e);
        }

        return { success: true };
      }),

    /** Reset password with token */
    resetPassword: publicProcedure
      .input(z.object({
        token: z.string().min(1),
        password: z.string().min(6, "Passwort muss mindestens 6 Zeichen haben"),
      }))
      .mutation(async ({ input }) => {
        const resetToken = await getValidResetToken(input.token);
        if (!resetToken) {
          throw new Error("Der Link ist ungültig oder abgelaufen. Bitte fordern Sie einen neuen Link an.");
        }

        // Hash new password
        const passwordHash = await bcrypt.hash(input.password, 12);

        // Update user password
        await updateUserPassword(resetToken.userId, passwordHash);

        // Mark token as used
        await markResetTokenUsed(resetToken.id);

        return { success: true };
      }),
  }),

  // ─── Public Booking API ─────────────────────────────────────────────────

  booking: router({
    /** Get holidays for a given year */
    getHolidays: publicProcedure
      .input(z.object({ year: z.number() }))
      .query(({ input }) => {
        return getZurichHolidays(input.year);
      }),

    /** Get available time slots for a specific date */
    getAvailableSlots: publicProcedure
      .input(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
      .query(async ({ input }) => {
        // Check if date is in the past (Swiss time)
        if (isDateInPast(input.date)) {
          return { available: false, reason: "Datum liegt in der Vergangenheit", slots: [] };
        }

        const dateObj = new Date(input.date + "T00:00:00");
        const dayOfWeek = dateObj.getDay();

        // Check weekend
        if (isWeekend(dateObj)) {
          return { available: false, reason: "Wochenende", slots: [] };
        }

        // Check holiday
        const holiday = isZurichHoliday(input.date);
        if (holiday.isHoliday) {
          return { available: false, reason: holiday.name, slots: [] };
        }

        // Get business hours for this day
        const hours = await getBusinessHoursForDay(dayOfWeek);
        if (!hours || !hours.isActive) {
          return { available: false, reason: "Geschlossen", slots: [] };
        }

        // Generate all possible slots
        const allSlots = generateTimeSlots(hours.openTime, hours.closeTime, hours.slotDuration);
        const dateMs = dateToMs(input.date);

        // Get lunch break config
        const lunchBreak = await getLunchBreakConfig();

        // Check each slot for availability
        const blockedList = await getBlockedSlotsForDate(dateMs);
        const isFullDayBlocked = blockedList.some((b) => b.timeSlot === null);
        if (isFullDayBlocked) {
          return { available: false, reason: "Tag blockiert", slots: [] };
        }

        const blockedTimeSlots = new Set(blockedList.map((b) => b.timeSlot).filter(Boolean));

        // Check if today - filter out past time slots
        const swissToday = getSwissToday();
        const swissTime = getSwissTime();
        const isToday = input.date === swissToday;

        const slotsWithAvailability = await Promise.all(
          allSlots.map(async (slot) => {
            // If today, hide past time slots
            if (isToday && slot <= swissTime) {
              return { time: slot, available: false, remaining: 0 };
            }
            if (blockedTimeSlots.has(slot)) {
              return { time: slot, available: false, remaining: 0 };
            }
            // Skip lunch break slots
            if (lunchBreak.enabled && isInLunchBreak(slot, lunchBreak.start, lunchBreak.end)) {
              return { time: slot, available: false, remaining: 0, isLunchBreak: true };
            }
            const count = await countAppointmentsForSlot(dateMs, slot);
            const remaining = Math.max(0, hours.maxPerSlot - count);
            return { time: slot, available: remaining > 0, remaining };
          })
        );

        return {
          available: true,
          reason: null,
          slots: slotsWithAvailability,
          businessHours: { open: hours.openTime, close: hours.closeTime },
        };
      }),

    /** Public Rela lookup - search stored wheels by license plate for booking flow */
    relaLookup: publicProcedure
      .input(z.object({ licensePlate: z.string().min(2) }))
      .query(async ({ input }) => {
        // Rate limit: max 10 lookups per minute per IP (public endpoint)
        const rl = checkRateLimit(`rela_public_lookup`, 10, 60_000);
        if (!rl.allowed) {
          return { found: false, wheelSets: [], error: "Zu viele Anfragen. Bitte warten." };
        }

        // Normalize license plate (spaces don't matter)
        const { valid, sanitized } = sanitizeLicensePlate(input.licensePlate);
        if (!valid) {
          return { found: false, wheelSets: [], error: "Ungültiges Kontrollschild-Format" };
        }

        try {
          // Check if Rela is configured
          if (!ENV.relaUrl || !ENV.relaUsername || !ENV.relaPassword) {
            return { found: false, wheelSets: [], error: null };
          }

          const results = await relaSearchByLicensePlate(sanitized);
          if (!results || results.length === 0) {
            return { found: false, wheelSets: [], error: null };
          }

          // Get details for each result
          const detailed = [];
          for (const ws of results) {
            if (ws.detailCm) {
              const details = await relaGetWheelSetDetails(ws.detailCm);
              if (details) detailed.push(details);
              else detailed.push(ws);
            } else {
              detailed.push(ws);
            }
          }

          // Audit log (anonymous for public)
          await logRelaAudit({
            userId: 0,
            userName: "Buchungsseite",
            action: "rela_public_lookup",
            licensePlate: sanitized,
            success: true,
          });

          return { found: true, wheelSets: detailed, error: null };
        } catch (e: any) {
          console.error("Rela public lookup error:", e.message);
          return { found: false, wheelSets: [], error: null };
        }
      }),

    /** Create a new booking */
    create: publicProcedure
      .input(
        z.object({
          customerName: z.string().min(2, "Name muss mindestens 2 Zeichen haben"),
          customerPhone: z.string().min(5, "Telefonnummer ist erforderlich"),
          customerEmail: z.string().email("Gültige E-Mail-Adresse erforderlich"),
          licensePlate: z.string().min(2, "Kontrollschild ist erforderlich"),
          serviceType: z.enum(["reifenmontage", "raedermontage"]),
          hasStorage: z.boolean(),
          vehicleType: z.string().default(""),
          tireSize: z.string().default(""),
          rimType: z.string().default(""),
          tireSource: z.string().default(""),
          sizeCategory: z.string().default(""),
          isRunflat: z.boolean().default(false),
          wheelCount: z.number().default(4),
          customerRemarks: z.string().optional(),
          language: z.enum(["de", "fr", "en", "it"]).default("de"),
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          timeSlot: z.string().regex(/^\d{2}:\d{2}$/),
        })
      )
      .mutation(async ({ input }) => {
        // Validate: no bookings in the past (Swiss time)
        if (isDateInPast(input.date)) {
          throw new Error("Buchung in der Vergangenheit nicht möglich");
        }
        // Validate: no past time slots on today
        const swissToday = getSwissToday();
        if (input.date === swissToday) {
          const swissTime = getSwissTime();
          if (input.timeSlot <= swissTime) {
            throw new Error("Dieser Zeitslot ist bereits vergangen");
          }
        }

        const dateObj = new Date(input.date + "T00:00:00");

        // Validate date
        if (isWeekend(dateObj)) {
          throw new Error("Buchung an Wochenenden nicht möglich");
        }
        const holiday = isZurichHoliday(input.date);
        if (holiday.isHoliday) {
          throw new Error(`Buchung an ${holiday.name} nicht möglich`);
        }

        // 72h business-day rule for stored tires (3 Arbeitstage)
        if (input.hasStorage && isDateBeforeStorageMinimum(input.date)) {
          throw new Error("Eingelagerte Reifen benötigen mind. 3 Arbeitstage (72 Std.) Vorlaufzeit. Bitte wählen Sie ein späteres Datum.");
        }

        const dateMs = dateToMs(input.date);

        // Check if slot is blocked
        const blocked = await isSlotBlocked(dateMs, input.timeSlot);
        if (blocked) {
          throw new Error("Dieser Zeitslot ist nicht verfügbar");
        }

        // Check lunch break
        const lunchBreak = await getLunchBreakConfig();
        if (lunchBreak.enabled && isInLunchBreak(input.timeSlot, lunchBreak.start, lunchBreak.end)) {
          throw new Error("Dieser Zeitslot liegt in der Mittagspause");
        }

        // Check capacity
        const dayOfWeek = dateObj.getDay();
        const hours = await getBusinessHoursForDay(dayOfWeek);
        if (!hours) throw new Error("Keine Geschäftszeiten für diesen Tag");

        // Validate that the time slot is within business hours
        const allSlots = generateTimeSlots(hours.openTime, hours.closeTime, hours.slotDuration);
        if (!allSlots.includes(input.timeSlot)) {
          throw new Error("Dieser Zeitslot liegt ausserhalb der Geschäftszeiten");
        }

        const count = await countAppointmentsForSlot(dateMs, input.timeSlot);
        if (count >= hours.maxPerSlot) {
          throw new Error("Dieser Zeitslot ist bereits ausgebucht");
        }

        // Generate cancellation token
        const cancellationToken = nanoid(32);

        // Create appointment
        const id = await createAppointment({
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          customerEmail: input.customerEmail,
          licensePlate: input.licensePlate,
          serviceType: input.serviceType,
          hasStorage: input.hasStorage,
          vehicleType: input.vehicleType,
          tireSize: input.tireSize,
          rimType: input.rimType,
          tireSource: input.tireSource,
          sizeCategory: input.sizeCategory,
          isRunflat: input.isRunflat,
          wheelCount: input.wheelCount,
          customerRemarks: input.customerRemarks ?? null,
          language: input.language,
          appointmentDate: dateMs,
          timeSlot: input.timeSlot,
          status: "confirmed",
          cancellationToken,
        });

        // Notify owner
        const serviceLabel = input.serviceType === "reifenmontage" ? "Reifenmontage" : "Rädermontage";
        const storageLabel = input.hasStorage ? "Ja" : "Nein";
        const vehicleLabel = input.vehicleType || "Nicht angegeben";
        const tireSizeLabel = input.tireSize || "Nicht angegeben";
        const bookingNotificationContent = `Service: ${serviceLabel}\nDatum: ${input.date}\nZeit: ${input.timeSlot}\nTelefon: ${input.customerPhone}\nE-Mail: ${input.customerEmail}\nKontrollschild: ${input.licensePlate}\nFahrzeugtyp: ${vehicleLabel}\nReifengrösse: ${tireSizeLabel}\nEingelagert: ${storageLabel}${input.customerRemarks ? "\nBemerkungen: " + input.customerRemarks : ""}`;
        notifyOwner({
          title: `Neue Buchung: ${input.customerName}`,
          content: bookingNotificationContent,
        }).catch(console.error);

        // Notify managers via email about new booking
        getManagersAndAdmins().then(async (managers) => {
          for (const mgr of managers) {
            if (mgr.email) {
              sendBookingConfirmationEmail({
                customerName: `[Manager-Info] ${input.customerName}`,
                customerEmail: mgr.email,
                licensePlate: input.licensePlate,
                serviceType: input.serviceType,
                hasStorage: input.hasStorage,
                date: input.date,
                timeSlot: input.timeSlot,
                vehicleType: input.vehicleType,
                tireSize: input.tireSize,
                customerRemarks: input.customerRemarks,
                cancellationToken: "",
              }).catch(console.error);
            }
          }
        }).catch(console.error);

        // Send SMS & WhatsApp confirmation
        sendBookingConfirmation(id, {
          customerName: input.customerName,
          customerPhone: input.customerPhone,
          licensePlate: input.licensePlate,
          serviceType: input.serviceType,
          hasStorage: input.hasStorage,
          date: input.date,
          timeSlot: input.timeSlot,
          cancellationToken,
          language: input.language,
        }).catch(console.error);

        // Send E-Mail confirmation
        sendBookingConfirmationEmail({
          customerName: input.customerName,
          customerEmail: input.customerEmail,
          licensePlate: input.licensePlate,
          serviceType: input.serviceType,
          hasStorage: input.hasStorage,
          date: input.date,
          timeSlot: input.timeSlot,
          vehicleType: input.vehicleType,
          tireSize: input.tireSize,
          customerRemarks: input.customerRemarks,
          cancellationToken,
          language: input.language,
        }).catch(console.error);

        // Send notification email to info@zuerigarage.ch for internal calendar blocking
        const rimLabel = input.rimType === "alu" ? "Alufelgen" : input.rimType === "stahl" ? "Stahlfelgen" : "Nicht angegeben";
        const tireSourceLabel = input.tireSource === "eingelagert" ? "Eingelagert" : input.tireSource === "mitgebracht" ? "Mitgebracht" : "Nicht angegeben";
        const infoEmailHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #18181b; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
              <h2 style="margin: 0;">Neue Online-Buchung</h2>
              <p style="margin: 4px 0 0; opacity: 0.8;">Bitte Termin im Kalender blockieren</p>
            </div>
            <div style="border: 1px solid #e4e4e7; border-top: none; padding: 20px; border-radius: 0 0 8px 8px;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a; width: 140px;">Kunde</td>
                  <td style="padding: 10px 0;">${input.customerName}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Datum</td>
                  <td style="padding: 10px 0; font-size: 16px; font-weight: bold;">${input.date}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Uhrzeit</td>
                  <td style="padding: 10px 0; font-size: 16px; font-weight: bold;">${input.timeSlot} Uhr</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Service</td>
                  <td style="padding: 10px 0;">${serviceLabel}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Kontrollschild</td>
                  <td style="padding: 10px 0;">${input.licensePlate}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Telefon</td>
                  <td style="padding: 10px 0;"><a href="tel:${input.customerPhone}">${input.customerPhone}</a></td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">E-Mail</td>
                  <td style="padding: 10px 0;"><a href="mailto:${input.customerEmail}">${input.customerEmail}</a></td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Fahrzeugtyp</td>
                  <td style="padding: 10px 0;">${vehicleLabel}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Reifengrösse</td>
                  <td style="padding: 10px 0;">${tireSizeLabel}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Felgentyp</td>
                  <td style="padding: 10px 0;">${rimLabel}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Reifenquelle</td>
                  <td style="padding: 10px 0;">${tireSourceLabel}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Einlagerung</td>
                  <td style="padding: 10px 0;">${storageLabel}</td>
                </tr>
                ${input.customerRemarks ? `<tr><td style="padding: 10px 0; font-weight: bold; color: #71717a;">Bemerkungen</td><td style="padding: 10px 0;">${input.customerRemarks}</td></tr>` : ""}
              </table>
            </div>
            <p style="color: #a1a1aa; font-size: 12px; margin-top: 16px; text-align: center;">Diese E-Mail wurde automatisch vom Züri Garage Buchungssystem gesendet.</p>
          </div>
        `;
        // Format date for subject line (e.g. "20.04.2026")
        const [yyyy, mm, dd] = input.date.split("-");
        const formattedDateForSubject = `${dd}.${mm}.${yyyy}`;

        // Generate ICS calendar file for easy import into Outlook/Google Calendar
        const [startHour, startMin] = input.timeSlot.split(":").map(Number);
        const icsStartDate = `${yyyy}${mm}${dd}T${String(startHour).padStart(2, "0")}${String(startMin).padStart(2, "0")}00`;
        const endHour = startHour + 1; // 1 hour appointment
        const icsEndDate = `${yyyy}${mm}${dd}T${String(endHour).padStart(2, "0")}${String(startMin).padStart(2, "0")}00`;
        const icsContent = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//Zueri Garage//Buchungssystem//DE",
          "CALSCALE:GREGORIAN",
          "METHOD:REQUEST",
          "BEGIN:VEVENT",
          `DTSTART;TZID=Europe/Zurich:${icsStartDate}`,
          `DTEND;TZID=Europe/Zurich:${icsEndDate}`,
          `SUMMARY:${serviceLabel} - ${input.customerName} (${input.licensePlate})`,
          `DESCRIPTION:Kunde: ${input.customerName}\nTelefon: ${input.customerPhone}\nE-Mail: ${input.customerEmail}\nKontrollschild: ${input.licensePlate}\nService: ${serviceLabel}\nEinlagerung: ${storageLabel}${input.customerRemarks ? "\nBemerkungen: " + input.customerRemarks : ""}`,
          `LOCATION:Z\u00fcri Garage`,
          `STATUS:CONFIRMED`,
          `UID:${id}-${Date.now()}@zuerigarage.ch`,
          "END:VEVENT",
          "END:VCALENDAR",
        ].join("\r\n");

        sendEmailWithAttachment(
          "info@zuerigarage.ch",
          `Buchung via online auf Webseite Z\u00fcri Garage AG \u2013 ${input.customerName} \u2013 ${formattedDateForSubject}`,
          infoEmailHtml,
          [{
            filename: `termin-${input.date}-${input.timeSlot.replace(":", "")}.ics`,
            content: icsContent,
            contentType: "text/calendar; charset=utf-8; method=REQUEST",
          }]
        ).catch(console.error);

        // Audit log
        logActivity({
          action: "buchung_erstellt",
          description: `Neue Buchung: ${input.customerName} (${input.licensePlate}) am ${input.date} um ${input.timeSlot}`,
          entityType: "appointment",
          entityId: id,
          metadata: { serviceType: input.serviceType, hasStorage: input.hasStorage },
        }).catch(console.error);

        // If hasStorage, trigger Rela order immediately with delivery 1 day before appointment
        if (input.hasStorage && ENV.relaUrl && ENV.relaUsername && ENV.relaPassword) {
          (async () => {
            try {
              const { valid: plateValid, sanitized: plateSanitized } = sanitizeLicensePlate(input.licensePlate);
              if (!plateValid) {
                console.log(`[RelaBooking] Invalid plate format: ${input.licensePlate}`);
                return;
              }

              console.log(`[RelaBooking] Searching Rela for ${plateSanitized} (Booking #${id})`);
              const results = await relaSearchByLicensePlate(plateSanitized);
              if (!results || results.length === 0) {
                console.log(`[RelaBooking] No wheel sets found for ${plateSanitized}`);
                // Log as error so admin can see it
                const db = await (await import("./db")).getDb();
                if (db) {
                  await db.insert(relaOrders).values({
                    licensePlate: plateSanitized,
                    reifenpass: "",
                    appointmentId: id,
                    customerId: null,
                    deliveryDate: dateMs - 86400000, // 1 day before appointment
                    status: "fehler",
                    isAutomatic: true,
                    errorMessage: "Keine eingelagerten Radsätze bei Rela gefunden (bei Buchung)",
                    orderedBy: null,
                    tireDetails: null,
                  });
                }
                await notifyRelaError({
                  licensePlate: plateSanitized,
                  appointmentDate: `${input.date} ${input.timeSlot}`,
                  errorMessage: "Keine eingelagerten Radsätze bei Rela gefunden (Buchung mit Einlagerung=Ja)",
                  isAutomatic: true,
                });
                await logRelaAudit({
                  userId: 0,
                  userName: "Online-Buchung",
                  action: "rela_auto_order",
                  licensePlate: plateSanitized,
                  success: false,
                  errorMessage: "Keine eingelagerten Radsätze bei Rela gefunden",
                });
                return;
              }

              for (const ws of results) {
                if (!ws.detailCm) continue;
                const details = await relaGetWheelSetDetails(ws.detailCm);
                const reifenpass = details?.reifenpass || ws.reifenpass || "";

                // Set delivery date to 1 day before appointment
                const deliveryDate = new Date(input.date + "T00:00:00");
                deliveryDate.setDate(deliveryDate.getDate() - 1);
                const deliveryDateMs = deliveryDate.getTime();

                console.log(`[RelaBooking] Ordering ${reifenpass} for ${plateSanitized}, delivery: ${deliveryDate.toISOString().split("T")[0]}`);
                const result = await relaSetDeliveryDate(
                  ws.detailCm,
                  deliveryDate,
                  `Online-Buchung #${id} - ${input.customerName}`
                );

                // Log the order with correct delivery date (1 day before appointment)
                const db = await (await import("./db")).getDb();
                if (db) {
                  await db.insert(relaOrders).values({
                    licensePlate: plateSanitized,
                    reifenpass,
                    appointmentId: id,
                    customerId: null,
                    deliveryDate: deliveryDateMs,
                    status: result.success ? "bestellt" : "fehler",
                    isAutomatic: true,
                    errorMessage: result.error || null,
                    orderedBy: null,
                    tireDetails: details ? JSON.stringify(details.tires || []) : null,
                  });
                }

                if (result.success) {
                  console.log(`[RelaBooking] Successfully ordered ${reifenpass} for ${plateSanitized}`);
                } else {
                  console.error(`[RelaBooking] Failed to order ${reifenpass}: ${result.error}`);
                  await notifyRelaError({
                    licensePlate: plateSanitized,
                    reifenpass,
                    appointmentDate: `${input.date} ${input.timeSlot}`,
                    errorMessage: result.error || "Unbekannter Fehler bei Online-Buchung",
                    isAutomatic: true,
                  });
                }

                await logRelaAudit({
                  userId: 0,
                  userName: "Online-Buchung",
                  action: "rela_auto_order",
                  licensePlate: plateSanitized,
                  reifenpass,
                  detailCm: ws.detailCm,
                  success: result.success,
                  errorMessage: result.error,
                });
              }
            } catch (e: any) {
              console.error(`[RelaBooking] Auto-order error for booking #${id}:`, e.message);
              // Try to log the failure
              try {
                const db = await (await import("./db")).getDb();
                if (db) {
                  await db.insert(relaOrders).values({
                    licensePlate: input.licensePlate,
                    reifenpass: "",
                    appointmentId: id,
                    customerId: null,
                    deliveryDate: dateMs - 86400000,
                    status: "fehler",
                    isAutomatic: true,
                    errorMessage: `Booking-time error: ${e.message}`,
                    orderedBy: null,
                    tireDetails: null,
                  });
                }
              } catch {} // best effort
              await notifyRelaError({
                licensePlate: input.licensePlate,
                appointmentDate: `${input.date} ${input.timeSlot}`,
                errorMessage: `Fehler bei automatischer Bestellung: ${e.message}`,
                isAutomatic: true,
              }).catch(() => {});
            }
          })().catch(console.error);
        }

        // Push booking to Inca Werkstattplaner (fire-and-forget, with logging)
        (async () => {
          try {
            const incaResult = await pushBookingToInca({
              customerName: input.customerName,
              customerEmail: input.customerEmail,
              customerPhone: input.customerPhone,
              licensePlate: input.licensePlate,
              serviceType: input.serviceType,
              date: input.date,
              timeSlot: input.timeSlot,
              customerAddress: "",
              customerRemarks: input.customerRemarks,
            });
            // Log the push result to the database
            await createIncaPushLog({
              appointmentId: id,
              customerName: input.customerName,
              licensePlate: input.licensePlate,
              serviceType: input.serviceType,
              appointmentDate: input.date,
              timeSlot: input.timeSlot,
              success: incaResult.success,
              httpStatus: incaResult.httpStatus,
              incaResponse: incaResult.incaResponse,
              errorMessage: incaResult.error || null,
            });
          } catch (err: any) {
            console.error("[Inca] Push to Werkstattplaner failed:", err.message);
            // Still try to log the failure
            await createIncaPushLog({
              appointmentId: id,
              customerName: input.customerName,
              licensePlate: input.licensePlate,
              serviceType: input.serviceType,
              appointmentDate: input.date,
              timeSlot: input.timeSlot,
              success: false,
              httpStatus: 0,
              incaResponse: "",
              errorMessage: err.message,
            }).catch(() => {});
          }
        })();

        return { id, success: true, cancellationToken };
      }),

    /** Look up returning customer by phone or license plate */
    findReturningCustomer: publicProcedure
      .input(z.object({ identifier: z.string().min(2) }))
      .query(async ({ input }) => {
        const apt = await findReturningCustomer(input.identifier);
        if (!apt) return null;
        return {
          customerName: apt.customerName,
          customerPhone: apt.customerPhone,
          customerEmail: apt.customerEmail,
          licensePlate: apt.licensePlate,
          vehicleType: apt.vehicleType,
          tireSize: apt.tireSize,
          hasStorage: apt.hasStorage,
        };
      }),

    /** Get appointment by cancellation token (public) */
    getByToken: publicProcedure
      .input(z.object({ token: z.string().min(1) }))
      .query(async ({ input }) => {
        const apt = await getAppointmentByToken(input.token);
        if (!apt) throw new Error("Termin nicht gefunden");
        return {
          id: apt.id,
          customerName: apt.customerName,
          licensePlate: apt.licensePlate,
          serviceType: apt.serviceType,
          hasStorage: apt.hasStorage,
          appointmentDate: apt.appointmentDate,
          timeSlot: apt.timeSlot,
          status: apt.status,
        };
      }),

    /** Cancel appointment by token (public - customer self-service) */
    cancelByToken: publicProcedure
      .input(z.object({ token: z.string().min(1) }))
      .mutation(async ({ input }) => {
        const apt = await getAppointmentByToken(input.token);
        if (!apt) throw new Error("Termin nicht gefunden");
        if (apt.status !== "confirmed") throw new Error("Termin kann nicht storniert werden");

        await updateAppointmentStatus(apt.id, "cancelled");

        // Notify owner about customer self-cancellation
        const dateObj = new Date(Number(apt.appointmentDate));
        const dateStr = `${dateObj.getDate()}.${dateObj.getMonth() + 1}.${dateObj.getFullYear()}`;
        const dateStrPadded = `${String(dateObj.getDate()).padStart(2, "0")}.${String(dateObj.getMonth() + 1).padStart(2, "0")}.${dateObj.getFullYear()}`;
        notifyOwner({
          title: `Stornierung durch Kunde: ${apt.customerName}`,
          content: `Der Kunde hat seinen Termin selbst storniert.\nDatum: ${dateStr}\nZeit: ${apt.timeSlot}\nKontrollschild: ${apt.licensePlate}`,
        }).catch(console.error);

        // Send cancellation notification to info@zuerigarage.ch
        const serviceLabel = apt.serviceType === "reifenmontage" ? "Reifenmontage" : "R\u00e4dermontage";
        const cancelEmailHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #dc2626; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
              <h2 style="margin: 0;">Termin Storniert</h2>
              <p style="margin: 4px 0 0; opacity: 0.9;">Bitte Termin im Kalender freigeben</p>
            </div>
            <div style="border: 1px solid #e4e4e7; border-top: none; padding: 20px; border-radius: 0 0 8px 8px;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a; width: 140px;">Kunde</td>
                  <td style="padding: 10px 0;">${apt.customerName}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Datum</td>
                  <td style="padding: 10px 0; font-size: 16px; font-weight: bold;">${dateStrPadded}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Uhrzeit</td>
                  <td style="padding: 10px 0; font-size: 16px; font-weight: bold;">${apt.timeSlot} Uhr</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Service</td>
                  <td style="padding: 10px 0;">${serviceLabel}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Kontrollschild</td>
                  <td style="padding: 10px 0;">${apt.licensePlate}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Telefon</td>
                  <td style="padding: 10px 0;"><a href="tel:${apt.customerPhone}">${apt.customerPhone}</a></td>
                </tr>
                <tr>
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Storniert durch</td>
                  <td style="padding: 10px 0; color: #dc2626; font-weight: bold;">Kunde (selbst storniert)</td>
                </tr>
              </table>
            </div>
            <p style="color: #a1a1aa; font-size: 12px; margin-top: 16px; text-align: center;">Diese E-Mail wurde automatisch vom Z\u00fcri Garage Buchungssystem gesendet.</p>
          </div>
        `;
        sendEmail(
          "info@zuerigarage.ch",
          `Stornierung \u2013 ${apt.customerName} \u2013 ${dateStrPadded}`,
          cancelEmailHtml
        ).catch(console.error);

        logActivity({
          action: "buchung_storniert_kunde",
          description: `Kunde ${apt.customerName} hat Termin am ${dateStr} um ${apt.timeSlot} storniert`,
          entityType: "appointment",
          entityId: apt.id,
        }).catch(console.error);

        return { success: true };
      }),
  }),

  // ─── Admin API ──────────────────────────────────────────────────────────

  admin: router({
    /** Get dashboard overview statistics */
    dashboardStats: staffProcedure.query(async () => {
      return getDashboardStats();
    }),

    /** Get all appointments for a date range (staff+) */
    getAppointments: staffProcedure
      .input(
        z.object({
          startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        })
      )
      .query(async ({ input }) => {
        const startMs = dateToMs(input.startDate);
        const endMs = dateToMs(input.endDate) + 86400000 - 1;
        return getAllAppointmentsByDateRange(startMs, endMs);
      }),

    /** Update appointment status (with cancellation notification) (manager+) */
    updateStatus: managerProcedure
      .input(
        z.object({
          id: z.number(),
          status: z.enum(["confirmed", "cancelled", "completed"]),
        })
      )
      .mutation(async ({ input }) => {
        // If cancelling, send notification to customer
        if (input.status === "cancelled") {
          const apt = await getAppointmentById(input.id);
          if (apt && apt.status === "confirmed") {
            const dateObj = new Date(Number(apt.appointmentDate));
            const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}`;
            sendCancellationNotification({
              customerName: apt.customerName,
              customerPhone: apt.customerPhone,
              licensePlate: apt.licensePlate,
              serviceType: apt.serviceType,
              hasStorage: apt.hasStorage,
              date: dateStr,
              timeSlot: apt.timeSlot,
              language: apt.language || "de",
            }).catch(console.error);
            // Send cancellation email to customer
            sendCancellationEmail({
              customerName: apt.customerName,
              customerEmail: apt.customerEmail,
              licensePlate: apt.licensePlate,
              serviceType: apt.serviceType,
              hasStorage: apt.hasStorage,
              date: dateStr,
              timeSlot: apt.timeSlot,
            }).catch(console.error);

            // Send cancellation notification to info@zuerigarage.ch
            const adminDateObj = new Date(Number(apt.appointmentDate));
            const adminDateStr = `${String(adminDateObj.getDate()).padStart(2, "0")}.${String(adminDateObj.getMonth() + 1).padStart(2, "0")}.${adminDateObj.getFullYear()}`;
            const adminServiceLabel = apt.serviceType === "reifenmontage" ? "Reifenmontage" : "R\u00e4dermontage";
            const adminCancelHtml = `
              <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <div style="background: #dc2626; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
                  <h2 style="margin: 0;">Termin Storniert (Admin)</h2>
                  <p style="margin: 4px 0 0; opacity: 0.9;">Bitte Termin im Kalender freigeben</p>
                </div>
                <div style="border: 1px solid #e4e4e7; border-top: none; padding: 20px; border-radius: 0 0 8px 8px;">
                  <table style="width: 100%; border-collapse: collapse;">
                    <tr style="border-bottom: 1px solid #f4f4f5;">
                      <td style="padding: 10px 0; font-weight: bold; color: #71717a; width: 140px;">Kunde</td>
                      <td style="padding: 10px 0;">${apt.customerName}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f4f4f5;">
                      <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Datum</td>
                      <td style="padding: 10px 0; font-size: 16px; font-weight: bold;">${adminDateStr}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f4f4f5;">
                      <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Uhrzeit</td>
                      <td style="padding: 10px 0; font-size: 16px; font-weight: bold;">${apt.timeSlot} Uhr</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f4f4f5;">
                      <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Service</td>
                      <td style="padding: 10px 0;">${adminServiceLabel}</td>
                    </tr>
                    <tr style="border-bottom: 1px solid #f4f4f5;">
                      <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Kontrollschild</td>
                      <td style="padding: 10px 0;">${apt.licensePlate}</td>
                    </tr>
                    <tr>
                      <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Storniert durch</td>
                      <td style="padding: 10px 0; color: #dc2626; font-weight: bold;">Admin / Manager</td>
                    </tr>
                  </table>
                </div>
                <p style="color: #a1a1aa; font-size: 12px; margin-top: 16px; text-align: center;">Diese E-Mail wurde automatisch vom Z\u00fcri Garage Buchungssystem gesendet.</p>
              </div>
            `;
            sendEmail(
              "info@zuerigarage.ch",
              `Stornierung \u2013 ${apt.customerName} \u2013 ${adminDateStr}`,
              adminCancelHtml
            ).catch(console.error);
          }
        }
        await updateAppointmentStatus(input.id, input.status);

        // Audit log
        const statusApt = await getAppointmentById(input.id);
        logActivity({
          userId: undefined,
          action: input.status === "cancelled" ? "buchung_storniert_admin" : `buchung_status_${input.status}`,
          description: `Termin #${input.id} Status geändert auf ${input.status}${statusApt ? ` (${statusApt.customerName})` : ""}`,
          entityType: "appointment",
          entityId: input.id,
        }).catch(console.error);

        return { success: true };
      }),

    /** Update appointment details (with reschedule notification) (manager+) */
    updateAppointment: managerProcedure
      .input(
        z.object({
          id: z.number(),
          customerName: z.string().optional(),
          customerPhone: z.string().optional(),
          customerEmail: z.string().optional(),
          licensePlate: z.string().optional(),
          serviceType: z.enum(["reifenmontage", "raedermontage"]).optional(),
          hasStorage: z.boolean().optional(),
          vehicleType: z.string().optional(),
          tireSize: z.string().optional(),
          customerRemarks: z.string().optional(),
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
          timeSlot: z.string().regex(/^\d{2}:\d{2}$/).optional(),
          notes: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { id, date, ...rest } = input;
        const updateData: Record<string, unknown> = { ...rest };

        // Check if date or time changed for reschedule notification
        const oldApt = await getAppointmentById(id);
        let dateChanged = false;
        let newDateStr = "";
        let newTimeSlot = "";

        if (oldApt && oldApt.status === "confirmed") {
          const oldDateObj = new Date(Number(oldApt.appointmentDate));
          const oldDateStr = `${oldDateObj.getFullYear()}-${String(oldDateObj.getMonth() + 1).padStart(2, "0")}-${String(oldDateObj.getDate()).padStart(2, "0")}`;

          newDateStr = date || oldDateStr;
          newTimeSlot = input.timeSlot || oldApt.timeSlot;

          if ((date && date !== oldDateStr) || (input.timeSlot && input.timeSlot !== oldApt.timeSlot)) {
            dateChanged = true;
          }
        }

        if (date) {
          updateData.appointmentDate = dateToMs(date);
        }
        await updateAppointment(id, updateData as any);

        // Send reschedule notification if date/time changed
        if (dateChanged && oldApt) {
          const oldDateObj = new Date(Number(oldApt.appointmentDate));
          const oldDateStr = `${oldDateObj.getFullYear()}-${String(oldDateObj.getMonth() + 1).padStart(2, "0")}-${String(oldDateObj.getDate()).padStart(2, "0")}`;
          sendRescheduleNotification(
            {
              customerName: oldApt.customerName,
              customerPhone: oldApt.customerPhone,
              licensePlate: oldApt.licensePlate,
              serviceType: oldApt.serviceType,
              hasStorage: oldApt.hasStorage,
              date: oldDateStr,
              timeSlot: oldApt.timeSlot,
              language: oldApt.language || "de",
            },
            newDateStr,
            newTimeSlot
          ).catch(console.error);
          // Send reschedule email
          sendRescheduleEmail(
            {
              customerName: oldApt.customerName,
              customerEmail: oldApt.customerEmail,
              licensePlate: oldApt.licensePlate,
              serviceType: oldApt.serviceType,
              hasStorage: oldApt.hasStorage,
              date: oldDateStr,
              timeSlot: oldApt.timeSlot,
            },
            newDateStr,
            newTimeSlot
          ).catch(console.error);
        }

        return { success: true };
      }),

    /** Detect collisions for a date range - finds slots with more bookings than capacity */
    detectCollisions: staffProcedure
      .input(
        z.object({
          startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        })
      )
      .query(async ({ input }) => {
        const startMs = dateToMs(input.startDate);
        const endMs = dateToMs(input.endDate) + 86400000 - 1;
        const apts = await getAppointmentsByDateRange(startMs, endMs);

        // Group confirmed appointments by date+timeSlot
        const slotMap: Record<string, typeof apts> = {};
        for (const apt of apts) {
          const key = `${apt.appointmentDate}_${apt.timeSlot}`;
          if (!slotMap[key]) slotMap[key] = [];
          slotMap[key].push(apt);
        }

        // Check each slot against capacity
        const collisions: Array<{
          date: string;
          timeSlot: string;
          appointments: typeof apts;
          maxPerSlot: number;
        }> = [];

        for (const [key, slotApts] of Object.entries(slotMap)) {
          if (slotApts.length <= 1) continue; // No collision with single booking
          const dateMs = Number(key.split("_")[0]);
          const dateObj = new Date(dateMs);
          const dayOfWeek = dateObj.getDay();
          const hours = await getBusinessHoursForDay(dayOfWeek);
          const maxPerSlot = hours?.maxPerSlot ?? 2;

          if (slotApts.length > maxPerSlot) {
            const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}`;
            collisions.push({
              date: dateStr,
              timeSlot: slotApts[0].timeSlot,
              appointments: slotApts,
              maxPerSlot,
            });
          }
        }

        return collisions;
      }),

    /** Reschedule appointment with customer notification (manager+) */
    rescheduleAppointment: managerProcedure
      .input(
        z.object({
          id: z.number(),
          newDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          newTimeSlot: z.string().regex(/^\d{2}:\d{2}$/),
          reason: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const apt = await getAppointmentById(input.id);
        if (!apt) throw new Error("Termin nicht gefunden");
        if (apt.status !== "confirmed") throw new Error("Nur bestätigte Termine können verschoben werden");

        // Check capacity of new slot
        const newDateMs = dateToMs(input.newDate);
        const newDateObj = new Date(newDateMs);
        const dayOfWeek = newDateObj.getDay();
        const hours = await getBusinessHoursForDay(dayOfWeek);
        if (!hours) throw new Error("Keine Geschäftszeiten für diesen Tag");
        const count = await countAppointmentsForSlot(newDateMs, input.newTimeSlot);
        if (count >= hours.maxPerSlot) {
          throw new Error("Der neue Zeitslot ist bereits ausgebucht");
        }

        // Save old details for notification
        const oldDateObj = new Date(Number(apt.appointmentDate));
        const oldDateStr = `${oldDateObj.getFullYear()}-${String(oldDateObj.getMonth() + 1).padStart(2, "0")}-${String(oldDateObj.getDate()).padStart(2, "0")}`;
        const oldTimeSlot = apt.timeSlot;

        // Update appointment
        await updateAppointment(input.id, {
          appointmentDate: newDateMs,
          timeSlot: input.newTimeSlot,
        });

        // Send reschedule notifications to customer (SMS/WhatsApp)
        sendRescheduleNotification(
          {
            customerName: apt.customerName,
            customerPhone: apt.customerPhone,
            licensePlate: apt.licensePlate,
            serviceType: apt.serviceType,
            hasStorage: apt.hasStorage,
            date: oldDateStr,
            timeSlot: oldTimeSlot,
            language: apt.language || "de",
          },
          input.newDate,
          input.newTimeSlot
        ).catch(console.error);

        // Send reschedule email to customer (noreply from Züri Garage AG)
        sendRescheduleEmail(
          {
            customerName: apt.customerName,
            customerEmail: apt.customerEmail,
            licensePlate: apt.licensePlate,
            serviceType: apt.serviceType,
            hasStorage: apt.hasStorage,
            date: oldDateStr,
            timeSlot: oldTimeSlot,
          },
          input.newDate,
          input.newTimeSlot
        ).catch(console.error);

        // Send notification to info@zuerigarage.ch
        const oldDisplayDate = `${String(oldDateObj.getDate()).padStart(2, "0")}.${String(oldDateObj.getMonth() + 1).padStart(2, "0")}.${oldDateObj.getFullYear()}`;
        const [ny, nm, nd] = input.newDate.split("-");
        const newDisplayDate = `${nd}.${nm}.${ny}`;
        const serviceLabel = apt.serviceType === "reifenmontage" ? "Reifenmontage" : "Rädermontage";
        const rescheduleInfoHtml = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #f59e0b; color: white; padding: 20px; border-radius: 8px 8px 0 0;">
              <h2 style="margin: 0;">Termin Verschoben</h2>
              <p style="margin: 4px 0 0; opacity: 0.9;">Bitte Kalender aktualisieren</p>
            </div>
            <div style="border: 1px solid #e4e4e7; border-top: none; padding: 20px; border-radius: 0 0 8px 8px;">
              <table style="width: 100%; border-collapse: collapse;">
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a; width: 140px;">Kunde</td>
                  <td style="padding: 10px 0;">${apt.customerName}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Alter Termin</td>
                  <td style="padding: 10px 0; text-decoration: line-through; color: #a1a1aa;">${oldDisplayDate} um ${oldTimeSlot} Uhr</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Neuer Termin</td>
                  <td style="padding: 10px 0; font-size: 16px; font-weight: bold; color: #16a34a;">${newDisplayDate} um ${input.newTimeSlot} Uhr</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Service</td>
                  <td style="padding: 10px 0;">${serviceLabel}</td>
                </tr>
                <tr style="border-bottom: 1px solid #f4f4f5;">
                  <td style="padding: 10px 0; font-weight: bold; color: #71717a;">Kontrollschild</td>
                  <td style="padding: 10px 0;">${apt.licensePlate}</td>
                </tr>
                ${input.reason ? `<tr><td style="padding: 10px 0; font-weight: bold; color: #71717a;">Grund</td><td style="padding: 10px 0;">${input.reason}</td></tr>` : ""}
              </table>
            </div>
            <p style="color: #a1a1aa; font-size: 12px; margin-top: 16px; text-align: center;">Diese E-Mail wurde automatisch vom Züri Garage Buchungssystem gesendet.</p>
          </div>
        `;
        sendEmail(
          "info@zuerigarage.ch",
          `Termin verschoben – ${apt.customerName} – ${oldDisplayDate} → ${newDisplayDate}`,
          rescheduleInfoHtml
        ).catch(console.error);

        // Audit log
        logActivity({
          action: "buchung_verschoben",
          description: `Termin #${input.id} verschoben: ${oldDisplayDate} ${oldTimeSlot} → ${newDisplayDate} ${input.newTimeSlot} (${apt.customerName})${input.reason ? " – Grund: " + input.reason : ""}`,
          entityType: "appointment",
          entityId: input.id,
        }).catch(console.error);

        return { success: true, oldDate: oldDateStr, oldTime: oldTimeSlot, newDate: input.newDate, newTime: input.newTimeSlot };
      }),

    /** Quick reschedule via drag-and-drop (manager+) */
    quickReschedule: managerProcedure
      .input(
        z.object({
          id: z.number(),
          newDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          newTimeSlot: z.string().regex(/^\d{2}:\d{2}$/),
          notify: z.boolean().default(false),
        })
      )
      .mutation(async ({ input }) => {
        const apt = await getAppointmentById(input.id);
        if (!apt) throw new Error("Termin nicht gefunden");
        if (apt.status !== "confirmed") throw new Error("Nur bestätigte Termine können verschoben werden");
        const newDateMs = dateToMs(input.newDate);
        const newDateObj = new Date(newDateMs);
        const dayOfWeek = newDateObj.getDay();
        if (isWeekend(newDateObj)) throw new Error("Wochenende – keine Termine möglich");
        const holiday = isZurichHoliday(input.newDate);
        if (holiday.isHoliday) throw new Error(`Feiertag: ${holiday.name}`);
        const hours = await getBusinessHoursForDay(dayOfWeek);
        if (!hours) throw new Error("Keine Geschäftszeiten für diesen Tag");
        const count = await countAppointmentsForSlot(newDateMs, input.newTimeSlot);
        if (count >= hours.maxPerSlot) throw new Error("Der neue Zeitslot ist bereits ausgebucht");
        const oldDateObj = new Date(Number(apt.appointmentDate));
        const oldDateStr = `${oldDateObj.getFullYear()}-${String(oldDateObj.getMonth() + 1).padStart(2, "0")}-${String(oldDateObj.getDate()).padStart(2, "0")}`;
        const oldTimeSlot = apt.timeSlot;
        await updateAppointment(input.id, { appointmentDate: newDateMs, timeSlot: input.newTimeSlot });
        if (input.notify) {
          sendRescheduleNotification(
            { customerName: apt.customerName, customerPhone: apt.customerPhone, licensePlate: apt.licensePlate, serviceType: apt.serviceType, hasStorage: apt.hasStorage, date: oldDateStr, timeSlot: oldTimeSlot, language: apt.language || "de" },
            input.newDate, input.newTimeSlot
          ).catch(console.error);
          sendRescheduleEmail(
            { customerName: apt.customerName, customerEmail: apt.customerEmail, licensePlate: apt.licensePlate, serviceType: apt.serviceType, hasStorage: apt.hasStorage, date: oldDateStr, timeSlot: oldTimeSlot },
            input.newDate, input.newTimeSlot
          ).catch(console.error);
        }
        logActivity({
          action: "buchung_verschoben",
          description: `Termin #${input.id} per Drag-and-Drop verschoben: ${oldDateStr} ${oldTimeSlot} → ${input.newDate} ${input.newTimeSlot} (${apt.customerName})${input.notify ? " – Kunde benachrichtigt" : ""}`,
          entityType: "appointment",
          entityId: input.id,
        }).catch(console.error);
        return { success: true, oldDate: oldDateStr, oldTime: oldTimeSlot, newDate: input.newDate, newTime: input.newTimeSlot, customerName: apt.customerName };
      }),

    /** Cancel appointment with collision reason and customer notification (manager+) */
    cancelWithReason: managerProcedure
      .input(
        z.object({
          id: z.number(),
          reason: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const apt = await getAppointmentById(input.id);
        if (!apt) throw new Error("Termin nicht gefunden");
        if (apt.status !== "confirmed") throw new Error("Nur bestätigte Termine können storniert werden");

        await updateAppointmentStatus(input.id, "cancelled");

        // Send cancellation notifications to customer
        const dateObj = new Date(Number(apt.appointmentDate));
        const dateStr = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, "0")}-${String(dateObj.getDate()).padStart(2, "0")}`;
        sendCancellationNotification({
          customerName: apt.customerName,
          customerPhone: apt.customerPhone,
          licensePlate: apt.licensePlate,
          serviceType: apt.serviceType,
          hasStorage: apt.hasStorage,
          date: dateStr,
          timeSlot: apt.timeSlot,
        }).catch(console.error);

        sendCancellationEmail({
          customerName: apt.customerName,
          customerEmail: apt.customerEmail,
          licensePlate: apt.licensePlate,
          serviceType: apt.serviceType,
          hasStorage: apt.hasStorage,
          date: dateStr,
          timeSlot: apt.timeSlot,
        }).catch(console.error);

        // Send cancellation to info@zuerigarage.ch
        const displayDate = `${String(dateObj.getDate()).padStart(2, "0")}.${String(dateObj.getMonth() + 1).padStart(2, "0")}.${dateObj.getFullYear()}`;
        sendEmail(
          "info@zuerigarage.ch",
          `Stornierung (Kollision) – ${apt.customerName} – ${displayDate}`,
          `<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;"><div style="background: #dc2626; color: white; padding: 20px; border-radius: 8px 8px 0 0;"><h2 style="margin: 0;">Termin Storniert (Kollision)</h2><p style="margin: 4px 0 0; opacity: 0.9;">Bitte Termin im Kalender freigeben</p></div><div style="border: 1px solid #e4e4e7; border-top: none; padding: 20px; border-radius: 0 0 8px 8px;"><table style="width: 100%; border-collapse: collapse;"><tr style="border-bottom: 1px solid #f4f4f5;"><td style="padding: 10px 0; font-weight: bold; color: #71717a; width: 140px;">Kunde</td><td style="padding: 10px 0;">${apt.customerName}</td></tr><tr style="border-bottom: 1px solid #f4f4f5;"><td style="padding: 10px 0; font-weight: bold; color: #71717a;">Datum</td><td style="padding: 10px 0; font-weight: bold;">${displayDate}</td></tr><tr style="border-bottom: 1px solid #f4f4f5;"><td style="padding: 10px 0; font-weight: bold; color: #71717a;">Uhrzeit</td><td style="padding: 10px 0; font-weight: bold;">${apt.timeSlot} Uhr</td></tr><tr style="border-bottom: 1px solid #f4f4f5;"><td style="padding: 10px 0; font-weight: bold; color: #71717a;">Kontrollschild</td><td style="padding: 10px 0;">${apt.licensePlate}</td></tr>${input.reason ? `<tr><td style="padding: 10px 0; font-weight: bold; color: #71717a;">Grund</td><td style="padding: 10px 0;">${input.reason}</td></tr>` : ""}</table></div><p style="color: #a1a1aa; font-size: 12px; margin-top: 16px; text-align: center;">Diese E-Mail wurde automatisch vom Züri Garage Buchungssystem gesendet.</p></div>`
        ).catch(console.error);

        // Audit log
        logActivity({
          action: "buchung_storniert_kollision",
          description: `Termin #${input.id} storniert wegen Kollision: ${apt.customerName} am ${displayDate} ${apt.timeSlot}${input.reason ? " – Grund: " + input.reason : ""}`,
          entityType: "appointment",
          entityId: input.id,
        }).catch(console.error);

        return { success: true };
      }),

    /** Block a time slot or entire day (manager+) */
    blockSlot: managerProcedure
      .input(
        z.object({
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          timeSlot: z.string().nullable().optional(),
          reason: z.string().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const dateMs = dateToMs(input.date);
        const id = await createBlockedSlot({
          blockedDate: dateMs,
          timeSlot: input.timeSlot ?? null,
          reason: input.reason ?? null,
          blockedBy: ctx.user.id,
        });
        return { id, success: true };
      }),

    /** Unblock a slot (manager+) */
    unblockSlot: managerProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteBlockedSlot(input.id);
        return { success: true };
      }),

    /** Get blocked slots for a date range (staff+) */
    getBlockedSlots: staffProcedure
      .input(
        z.object({
          startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        })
      )
      .query(async ({ input }) => {
        const startMs = dateToMs(input.startDate);
        const endMs = dateToMs(input.endDate) + 86400000 - 1;
        return getBlockedSlotsForRange(startMs, endMs);
      }),

    /** Get all time slots for a day with their status (booked/blocked/available) */
    getDaySlots: staffProcedure
      .input(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }))
      .query(async ({ input }) => {
        const dateObj = new Date(input.date + "T00:00:00");
        const dayOfWeek = dateObj.getDay();

        // Check weekend/holiday
        if (isWeekend(dateObj)) {
          return { available: false, reason: "Wochenende", slots: [] };
        }
        const holiday = isZurichHoliday(input.date);
        if (holiday.isHoliday) {
          return { available: false, reason: holiday.name, slots: [] };
        }

        const hours = await getBusinessHoursForDay(dayOfWeek);
        if (!hours || !hours.isActive) {
          return { available: false, reason: "Geschlossen", slots: [] };
        }

        const allSlots = generateTimeSlots(hours.openTime, hours.closeTime, hours.slotDuration);
        const dateMs = dateToMs(input.date);

        // Get lunch break config
        const lunchBreak = await getLunchBreakConfig();

        const blockedList = await getBlockedSlotsForDate(dateMs);
        const isFullDayBlocked = blockedList.some((b) => b.timeSlot === null);
        if (isFullDayBlocked) {
          return { available: false, reason: "Tag blockiert", slots: [], lunchBreak };
        }

        const blockedMap = new Map(blockedList.filter(b => b.timeSlot).map(b => [b.timeSlot!, b]));

        const slotsWithStatus = await Promise.all(
          allSlots.map(async (slot) => {
            const blocked = blockedMap.get(slot);
            const count = await countAppointmentsForSlot(dateMs, slot);
            const isLunch = lunchBreak.enabled && isInLunchBreak(slot, lunchBreak.start, lunchBreak.end);
            return {
              time: slot,
              booked: count,
              maxPerSlot: hours.maxPerSlot,
              isBlocked: !!blocked,
              isLunchBreak: isLunch,
              blockedId: blocked?.id ?? null,
              blockedReason: blocked?.reason ?? null,
            };
          })
        );

        return {
          available: true,
          reason: null,
          slots: slotsWithStatus,
          lunchBreak,
        };
      }),

    /** Get lunch break configuration */
    getLunchBreak: staffProcedure.query(async () => {
      return getLunchBreakConfig();
    }),

    /** Update lunch break configuration */
    updateLunchBreak: adminProcedure
      .input(z.object({
        enabled: z.boolean(),
        start: z.string().regex(/^\d{2}:\d{2}$/),
        end: z.string().regex(/^\d{2}:\d{2}$/),
      }))
      .mutation(async ({ input }) => {
        await setConfigValue("lunch_break_enabled", String(input.enabled), false, "Mittagspause aktiviert");
        await setConfigValue("lunch_break_start", input.start, false, "Mittagspause Startzeit");
        await setConfigValue("lunch_break_end", input.end, false, "Mittagspause Endzeit");
        return { success: true };
      }),

    /** Get business hours configuration */
    getBusinessHours: adminProcedure.query(async () => {
      return getBusinessHours();
    }),

    /** Update business hours for a day */
    updateBusinessHours: adminProcedure
      .input(
        z.object({
          dayOfWeek: z.number().min(0).max(6),
          openTime: z.string().regex(/^\d{2}:\d{2}$/),
          closeTime: z.string().regex(/^\d{2}:\d{2}$/),
          slotDuration: z.number().min(15).max(120),
          maxPerSlot: z.number().min(1).max(20),
          isActive: z.boolean(),
        })
      )
      .mutation(async ({ input }) => {
        await upsertBusinessHours(input);
        return { success: true };
      }),

    /** Dashboard stats (staff+) */
    getStats: staffProcedure.query(async () => {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const todayMs = dateToMs(todayStr);
      const weekStartMs = todayMs - now.getDay() * 86400000;
      const weekEndMs = weekStartMs + 7 * 86400000 - 1;

      const todayAppointments = await getAppointmentsByDateRange(todayMs, todayMs + 86400000 - 1);
      const weekAppointments = await getAppointmentsByDateRange(weekStartMs, weekEndMs);

      return {
        todayCount: todayAppointments.length,
        weekCount: weekAppointments.length,
        todayAppointments,
      };
    }),

    /** Get notification configuration status (staff+) */
    getNotificationStatus: staffProcedure.query(async () => {
      return {
        smsConfigured: await isTwilioConfigured(),
        whatsappConfigured: await isWhatsAppConfigured(),
        emailConfigured: await isEmailConfiguredAsync(),
      };
    }),

    /** Search appointments by name, phone, license plate, or email (staff+) */
    searchAppointments: staffProcedure
      .input(z.object({ query: z.string().min(1) }))
      .query(async ({ input }) => {
        return searchAppointments(input.query);
      }),

    /** Export appointments as CSV for a date range (manager+) */
    exportCSV: managerProcedure
      .input(
        z.object({
          startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
          endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        })
      )
      .query(async ({ input }) => {
        const startMs = dateToMs(input.startDate);
        const endMs = dateToMs(input.endDate) + 86400000 - 1;
        const appointments = await getAllAppointmentsByDateRange(startMs, endMs);

        const headers = [
          "Datum","Zeit","Name","Telefon","E-Mail","Kontrollschild",
          "Fahrzeugtyp","Reifengr\u00f6sse","Service","Eingelagert","Status","Bemerkungen","Admin-Notizen"
        ];

        const escapeCSV = (val: string) => {
          if (val.includes('"') || val.includes(',') || val.includes('\n')) {
            return '"' + val.replace(/"/g, '""') + '"';
          }
          return val;
        };

        const rows = appointments.map((apt) => {
          const d = new Date(apt.appointmentDate);
          const dateStr = `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
          const serviceLabel = apt.serviceType === "reifenmontage" ? "Reifenmontage" : "R\u00e4dermontage";
          const statusLabel = apt.status === "confirmed" ? "Best\u00e4tigt" : apt.status === "cancelled" ? "Storniert" : "Abgeschlossen";
          return [
            dateStr,
            apt.timeSlot,
            apt.customerName,
            apt.customerPhone,
            apt.customerEmail,
            apt.licensePlate,
            apt.vehicleType || "",
            apt.tireSize || "",
            serviceLabel,
            apt.hasStorage ? "Ja" : "Nein",
            statusLabel,
            apt.customerRemarks || "",
            apt.notes || "",
          ].map(escapeCSV).join(",");
        });

        const csvContent = [headers.join(","), ...rows].join("\n");
        return { csv: csvContent, count: appointments.length };
      }),

    /** Get monthly overview - appointment counts per day (staff+) */
    getMonthOverview: staffProcedure
      .input(z.object({ year: z.number(), month: z.number().min(1).max(12) }))
      .query(async ({ input }) => {
        const firstDay = new Date(input.year, input.month - 1, 1);
        const lastDay = new Date(input.year, input.month, 0);
        const startMs = firstDay.setHours(0, 0, 0, 0);
        const endMs = new Date(input.year, input.month, 0).setHours(23, 59, 59, 999);

        const allAppointments = await getAllAppointmentsByDateRange(startMs, endMs);
        const holidays = getZurichHolidays(input.year);

        // Group by date
        const dayCounts: Record<string, { total: number; confirmed: number; cancelled: number; completed: number }> = {};
        for (const apt of allAppointments) {
          const d = new Date(apt.appointmentDate);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          if (!dayCounts[key]) dayCounts[key] = { total: 0, confirmed: 0, cancelled: 0, completed: 0 };
          dayCounts[key].total++;
          if (apt.status === "confirmed") dayCounts[key].confirmed++;
          else if (apt.status === "cancelled") dayCounts[key].cancelled++;
          else if (apt.status === "completed") dayCounts[key].completed++;
        }

        return {
          year: input.year,
          month: input.month,
          daysInMonth: lastDay.getDate(),
          firstDayOfWeek: new Date(input.year, input.month - 1, 1).getDay(),
          dayCounts,
          holidays: holidays.filter(h => {
            const [hy, hm] = h.date.split("-").map(Number);
            return hy === input.year && hm === input.month;
          }),
          totalAppointments: allAppointments.length,
          totalConfirmed: allAppointments.filter(a => a.status === "confirmed").length,
        };
      }),

    /** Get statistics for charts (staff+) */
    getStatistics: staffProcedure
      .input(z.object({ year: z.number(), month: z.number().min(1).max(12) }))
      .query(async ({ input }) => {
        const firstDay = new Date(input.year, input.month - 1, 1);
        const lastDay = new Date(input.year, input.month, 0);
        const startMs = firstDay.setHours(0, 0, 0, 0);
        const endMs = new Date(input.year, input.month, 0).setHours(23, 59, 59, 999);

        const allApts = await getAllAppointmentsByDateRange(startMs, endMs);

        // Per-day breakdown
        const dailyData: Record<string, { date: string; confirmed: number; cancelled: number; completed: number }> = {};
        for (let d = 1; d <= lastDay.getDate(); d++) {
          const key = `${input.year}-${String(input.month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
          dailyData[key] = { date: key, confirmed: 0, cancelled: 0, completed: 0 };
        }
        for (const apt of allApts) {
          const dObj = new Date(apt.appointmentDate);
          const key = `${dObj.getFullYear()}-${String(dObj.getMonth() + 1).padStart(2, "0")}-${String(dObj.getDate()).padStart(2, "0")}`;
          if (dailyData[key]) {
            if (apt.status === "confirmed") dailyData[key].confirmed++;
            else if (apt.status === "cancelled") dailyData[key].cancelled++;
            else if (apt.status === "completed") dailyData[key].completed++;
          }
        }

        // Service type breakdown
        const serviceBreakdown = { reifenmontage: 0, raedermontage: 0 };
        for (const apt of allApts) {
          if (apt.status !== "cancelled") {
            if (apt.serviceType === "reifenmontage") serviceBreakdown.reifenmontage++;
            else serviceBreakdown.raedermontage++;
          }
        }

        // Time slot popularity
        const timeSlotCounts: Record<string, number> = {};
        for (const apt of allApts) {
          if (apt.status !== "cancelled") {
            timeSlotCounts[apt.timeSlot] = (timeSlotCounts[apt.timeSlot] || 0) + 1;
          }
        }
        const popularSlots = Object.entries(timeSlotCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([slot, count]) => ({ slot, count }));

        // Storage breakdown
        const storageBreakdown = { stored: 0, notStored: 0 };
        for (const apt of allApts) {
          if (apt.status !== "cancelled") {
            if (apt.hasStorage) storageBreakdown.stored++;
            else storageBreakdown.notStored++;
          }
        }

        return {
          daily: Object.values(dailyData).sort((a, b) => a.date.localeCompare(b.date)),
          serviceBreakdown,
          popularSlots,
          storageBreakdown,
          totalBookings: allApts.length,
          totalActive: allApts.filter(a => a.status !== "cancelled").length,
          totalCancelled: allApts.filter(a => a.status === "cancelled").length,
        };
      }),

    /** Manually trigger reminder check (manager+) */
    triggerReminders: managerProcedure.mutation(async () => {
      const count = await processReminders();
      return { success: true, remindersSent: count };
    }),
  }),

  // ─── User Management API (Admin only) ───────────────────────────────

  users: router({
    /** List all users */
    list: adminProcedure.query(async () => {
      return listAllUsers();
    }),

    /** Update a user's role */
    updateRole: adminProcedure
      .input(
        z.object({
          userId: z.number(),
          role: z.enum(["user", "mitarbeiter", "werkstatt", "werkstattchef", "hr", "buchhalter", "manager", "admin", "geschaeftsfuehrer"]),
        })
      )
      .mutation(async ({ input, ctx }) => {
        // Prevent self-demotion
        if (input.userId === ctx.user.id) {
          throw new Error("Sie können Ihre eigene Rolle nicht ändern");
        }
        await updateUserRole(input.userId, input.role);

        logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "rolle_geaendert",
          description: `Rolle von Benutzer #${input.userId} geändert auf ${input.role}`,
          entityType: "user",
          entityId: input.userId,
          metadata: { newRole: input.role },
        }).catch(console.error);

        return { success: true };
      }),

    /** Remove a user (revoke access) */
    remove: adminProcedure
      .input(z.object({ userId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        // Prevent self-deletion
        if (input.userId === ctx.user.id) {
          throw new Error("Sie können sich nicht selbst entfernen");
        }
        await deleteUser(input.userId);

        logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "benutzer_entfernt",
          description: `Benutzer #${input.userId} entfernt`,
          entityType: "user",
          entityId: input.userId,
        }).catch(console.error);

        return { success: true };
      }),
  }),

  // ─── Invitation System (Admin only) ───────────────────────────────────

  invitations: router({
    /** Create a new invitation link */
    create: adminProcedure
      .input(
        z.object({
          assignedRole: z.enum(["mitarbeiter", "werkstatt", "werkstattchef", "hr", "buchhalter", "manager", "admin", "geschaeftsfuehrer"]),
          label: z.string().optional(),
          email: z.string().email().optional(),
          expiresInDays: z.number().min(1).max(90).default(7),
          origin: z.string(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const token = nanoid(32);
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + input.expiresInDays);

        await createInvitation({
          token,
          assignedRole: input.assignedRole,
          label: input.label ?? null,
          createdBy: ctx.user.id,
          expiresAt,
        });

        // Build invite URL that goes through OAuth with invite token in state
        const inviteUrl = `${input.origin}/termine/einladung/${token}`;

        // Send invitation email if email address provided
        let emailSent = false;
        if (input.email) {
          const roleLabelMap: Record<string, string> = { geschaeftsfuehrer: "Geschäftsführer", admin: "Administrator", werkstattchef: "Werkstattchef", hr: "HR", buchhalter: "Buchhalter", werkstatt: "Werkstatt", mitarbeiter: "Mitarbeiter" };
          const roleLabel = roleLabelMap[input.assignedRole] || input.assignedRole;
          const inviterName = ctx.user.name || "Administrator";
          const recipientName = input.label || "Mitarbeiter";
          const expiryStr = expiresAt.toLocaleDateString("de-CH", { day: "2-digit", month: "long", year: "numeric" });
          const { subject, html } = await buildInvitationEmail({
            recipientName,
            inviterName,
            roleLabel,
            inviteUrl,
            expiryDate: expiryStr,
          });
          emailSent = await sendEmail(input.email, subject, html);
        }

        return { success: true, token, inviteUrl, emailSent };
      }),

    /** List all invitations */
    list: adminProcedure.query(async () => {
      return listInvitations();
    }),

    /** Revoke an invitation */
    revoke: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await revokeInvitation(input.id);

        logActivity({
          action: "einladung_widerrufen",
          description: `Einladung #${input.id} widerrufen`,
          entityType: "invitation",
          entityId: input.id,
        }).catch(console.error);

        return { success: true };
      }),

    /** Validate an invitation token (public - for invite landing page) */
    validate: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        const invitation = await getInvitationByToken(input.token);
        if (!invitation) return { valid: false, reason: "Einladung nicht gefunden" };
        if (invitation.isUsed) return { valid: false, reason: "Einladung bereits verwendet" };
        if (invitation.isRevoked) return { valid: false, reason: "Einladung widerrufen" };
        if (invitation.expiresAt < new Date()) return { valid: false, reason: "Einladung abgelaufen" };
        return {
          valid: true,
          assignedRole: invitation.assignedRole,
          label: invitation.label,
        };
      }),

    /** Accept an invitation (for already-logged-in users) */
    accept: publicProcedure
      .input(z.object({ token: z.string() }))
      .mutation(async ({ input, ctx }) => {
        if (!ctx.user) throw new Error("Bitte zuerst einloggen");
        const invitation = await getInvitationByToken(input.token);
        if (!invitation) throw new Error("Einladung nicht gefunden");
        if (invitation.isUsed) throw new Error("Einladung bereits verwendet");
        if (invitation.isRevoked) throw new Error("Einladung widerrufen");
        if (invitation.expiresAt < new Date()) throw new Error("Einladung abgelaufen");

        // Resolve DB user by openId to ensure correct user ID
        const dbUser = await getUserByOpenId(ctx.user.openId);
        if (!dbUser) throw new Error("Benutzer nicht gefunden");

        await updateUserRole(dbUser.id, invitation.assignedRole);
        await markInvitationUsed(invitation.id, dbUser.id);

        logActivity({
          userId: dbUser.id,
          userName: dbUser.name,
          action: "einladung_angenommen",
          description: `Einladung angenommen, Rolle ${invitation.assignedRole} zugewiesen`,
          entityType: "invitation",
          entityId: invitation.id,
          metadata: { role: invitation.assignedRole },
        }).catch(console.error);

        return { success: true, role: invitation.assignedRole };
      }),
  }),

  /** Tire/Wheel Storage Management */
  storage: router({
    /** Get all active storage entries (manager+) */
    list: managerProcedure.query(async () => {
      return getAllActiveTireStorage();
    }),

    /** Search storage entries (manager+) */
    search: managerProcedure
      .input(z.object({ query: z.string() }))
      .query(async ({ input }) => {
        return searchTireStorage(input.query);
      }),

    /** Get storage stats (manager+) */
    stats: managerProcedure.query(async () => {
      return getTireStorageStats();
    }),

    /** Create new storage entry (manager+) */
    create: managerProcedure
      .input(
        z.object({
          customerName: z.string().min(1),
          customerPhone: z.string().min(1),
          customerEmail: z.string().email().optional(),
          licensePlate: z.string().min(1),
          storageType: z.enum(["reifen", "raeder"]),
          tireBrand: z.string().optional(),
          tireSize: z.string().optional(),
          rimType: z.string().optional(),
          season: z.enum(["sommer", "winter", "ganzjahr"]).optional(),
          quantity: z.number().min(1).max(20).default(4),
          storageLocation: z.string().optional(),
          conditionNotes: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const id = await createTireStorage({
          ...input,
          licensePlate: input.licensePlate.trim().toUpperCase(),
          customerEmail: input.customerEmail ?? null,
          tireBrand: input.tireBrand ?? null,
          tireSize: input.tireSize ?? null,
          rimType: input.rimType ?? null,
          season: input.season ?? null,
          storageLocation: input.storageLocation ?? null,
          conditionNotes: input.conditionNotes ?? null,
        });
        return { success: true, id };
      }),

    /** Update storage entry (manager+) */
    update: managerProcedure
      .input(
        z.object({
          id: z.number(),
          customerName: z.string().min(1).optional(),
          customerPhone: z.string().min(1).optional(),
          customerEmail: z.string().email().optional().nullable(),
          licensePlate: z.string().min(1).optional(),
          storageType: z.enum(["reifen", "raeder"]).optional(),
          tireBrand: z.string().optional().nullable(),
          tireSize: z.string().optional().nullable(),
          rimType: z.string().optional().nullable(),
          season: z.enum(["sommer", "winter", "ganzjahr"]).optional().nullable(),
          quantity: z.number().min(1).max(20).optional(),
          storageLocation: z.string().optional().nullable(),
          conditionNotes: z.string().optional().nullable(),
        })
      )
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        if (data.licensePlate) data.licensePlate = data.licensePlate.trim().toUpperCase();
        await updateTireStorage(id, data);
        return { success: true };
      }),

    /** Deactivate (end) storage entry (manager+) */
    deactivate: managerProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deactivateTireStorage(input.id);
        return { success: true };
      }),

    /** Check if customer has stored tires/wheels (public - for booking form) */
    checkByLicensePlate: publicProcedure
      .input(z.object({ licensePlate: z.string() }))
      .query(async ({ input }) => {
        const entries = await getTireStorageByLicensePlate(input.licensePlate);
        return {
          hasStorage: entries.length > 0,
          entries: entries.map(e => ({
            id: e.id,
            storageType: e.storageType,
            tireBrand: e.tireBrand,
            tireSize: e.tireSize,
            rimType: e.rimType,
            season: e.season,
            quantity: e.quantity,
          })),
        };
      }),

    /** Check by phone number (public - for booking form) */
    checkByPhone: publicProcedure
      .input(z.object({ phone: z.string() }))
      .query(async ({ input }) => {
        const entries = await getTireStorageByPhone(input.phone);
        return {
          hasStorage: entries.length > 0,
          entries: entries.map(e => ({
            id: e.id,
            storageType: e.storageType,
            tireBrand: e.tireBrand,
            tireSize: e.tireSize,
            rimType: e.rimType,
            season: e.season,
            quantity: e.quantity,
          })),
        };
      }),
  }),

  // ─── Customer Management (Kundenstamm) ───────────────────────────────────

  customers: router({
    /** Search customers in the dedicated customers table */
    search: staffProcedure
      .input(z.object({ query: z.string().min(1) }))
      .query(async ({ input }) => {
        return searchCustomersMaster(input.query);
      }),

    /** Get total customer count */
    count: staffProcedure.query(async () => {
      return getCustomerCount();
    }),

    /** Get full customer details by ID */
    getById: staffProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        const customer = await getCustomerMasterById(input.id);
        if (!customer) return null;

        // Get linked appointments, storage, and messages
        const [customerAppointments, storage, messages] = await Promise.all([
          getCustomerAppointments(customer),
          getCustomerStorage(customer),
          getCustomerMessages(customer),
        ]);

        return {
          ...customer,
          appointments: customerAppointments,
          storage,
          messages,
        };
      }),

    /** Create a new customer */
    create: managerProcedure
      .input(
        z.object({
          firstName: z.string().default(""),
          lastName: z.string().default(""),
          gender: z.number().default(0),
          address: z.string().default(""),
          addressExtra: z.string().default(""),
          zip: z.string().default(""),
          city: z.string().default(""),
          country: z.string().default("CH"),
          telHome: z.string().default(""),
          telOffice: z.string().default(""),
          mobile: z.string().default(""),
          email: z.string().default(""),
          birthday: z.string().default(""),
          customerNumber: z.string().default(""),
          licensePlate: z.string().default(""),
          vehicleInfo: z.string().default(""),
          notes: z.string().optional(),
          smsConsent: z.boolean().default(true),
          emailConsent: z.boolean().default(true),
        })
      )
      .mutation(async ({ input, ctx }) => {
        // Check permission
        const canCreate = await hasPermission(ctx.user.id, ctx.user.role, "kunde_anlegen");
        if (!canCreate) {
          throw new Error("Keine Berechtigung zum Anlegen von Kunden.");
        }

        const id = await createCustomerMaster(input);

        logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "kunde_angelegt",
          description: `Kunde ${input.firstName} ${input.lastName} angelegt`,
          entityType: "customer",
          entityId: id,
        }).catch(console.error);

        return { id };
      }),

    /** Update an existing customer */
    update: managerProcedure
      .input(
        z.object({
          id: z.number(),
          firstName: z.string().optional(),
          lastName: z.string().optional(),
          gender: z.number().optional(),
          address: z.string().optional(),
          addressExtra: z.string().optional(),
          zip: z.string().optional(),
          city: z.string().optional(),
          country: z.string().optional(),
          telHome: z.string().optional(),
          telOffice: z.string().optional(),
          mobile: z.string().optional(),
          email: z.string().optional(),
          birthday: z.string().optional(),
          customerNumber: z.string().optional(),
          licensePlate: z.string().optional(),
          vehicleInfo: z.string().optional(),
          notes: z.string().nullable().optional(),
          smsConsent: z.boolean().optional(),
          emailConsent: z.boolean().optional(),
          isActive: z.boolean().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const canEdit = await hasPermission(ctx.user.id, ctx.user.role, "kunde_bearbeiten");
        if (!canEdit) {
          throw new Error("Keine Berechtigung zum Bearbeiten von Kunden.");
        }

        const { id, ...data } = input;
        await updateCustomerMaster(id, data);

        logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "kunde_bearbeitet",
          description: `Kunde #${id} bearbeitet`,
          entityType: "customer",
          entityId: id,
        }).catch(console.error);

        return { success: true };
      }),

    /** Soft-delete a customer */
    delete: managerProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const canDelete = await hasPermission(ctx.user.id, ctx.user.role, "kunde_loeschen");
        if (!canDelete) {
          throw new Error("Keine Berechtigung zum Löschen von Kunden.");
        }

        await deleteCustomerMaster(input.id);

        logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "kunde_geloescht",
          description: `Kunde #${input.id} deaktiviert`,
          entityType: "customer",
          entityId: input.id,
        }).catch(console.error);

        return { success: true };
      }),

    /** Send SMS or WhatsApp message to a customer */
    sendMessage: managerProcedure
      .input(
        z.object({
          customerPhone: z.string(),
          customerName: z.string(),
          licensePlate: z.string().default(""),
          channel: z.enum(["sms", "whatsapp"]),
          content: z.string().min(1),
          templateId: z.number().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        // Check channel-specific permission
        const permKey = input.channel === "sms" ? "sms_senden" : "whatsapp_senden";
        const canSend = await hasPermission(ctx.user.id, ctx.user.role, permKey);
        if (!canSend) {
          throw new Error(`Keine Berechtigung zum Senden von ${input.channel.toUpperCase()}-Nachrichten.`);
        }

        let success = false;
        let errorMessage: string | null = null;

        try {
          if (input.channel === "sms") {
            success = await sendSMS(input.customerPhone, input.content);
          } else {
            success = await sendWhatsAppMsg(input.customerPhone, input.content);
          }
          if (!success) {
            errorMessage = input.channel === "sms"
              ? "SMS-Versand fehlgeschlagen. Twilio nicht konfiguriert oder Fehler beim Senden."
              : "WhatsApp-Versand fehlgeschlagen. Twilio WhatsApp nicht konfiguriert oder Fehler beim Senden.";
          }
        } catch (err: any) {
          errorMessage = err.message || "Unbekannter Fehler";
        }

        // Log the message
        await logSentMessage({
          customerPhone: input.customerPhone,
          customerName: input.customerName,
          licensePlate: input.licensePlate,
          channel: input.channel,
          content: input.content,
          templateId: input.templateId ?? null,
          success,
          errorMessage,
          sentBy: ctx.user.id,
        });

        // Audit log
        logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "nachricht_gesendet",
          description: `${input.channel.toUpperCase()} an ${input.customerName} (${input.customerPhone}): ${success ? "erfolgreich" : "fehlgeschlagen"}`,
          entityType: "message",
          metadata: { channel: input.channel, customerPhone: input.customerPhone, success },
        }).catch(console.error);

        return { success, errorMessage };
      }),

    /** Send email to a customer */
    sendEmail: managerProcedure
      .input(
        z.object({
          customerEmail: z.string().email(),
          customerName: z.string(),
          customerPhone: z.string().default(""),
          licensePlate: z.string().default(""),
          subject: z.string().min(1),
          content: z.string().min(1),
          templateId: z.number().optional(),
          attachments: z.array(z.object({
            url: z.string(),
            filename: z.string(),
            contentType: z.string(),
          })).optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        // Check email_senden permission
        const canSend = await hasPermission(ctx.user.id, ctx.user.role, "email_senden");
        if (!canSend) {
          throw new Error("Keine Berechtigung zum Senden von E-Mails.");
        }

        let success = false;
        let errorMessage: string | null = null;

        try {
          // Download attachments from S3 URLs and convert to base64
          let emailAttachments: Array<{ filename: string; content: string; contentType: string }> | undefined;
          if (input.attachments?.length) {
            emailAttachments = await Promise.all(
              input.attachments.map(async (att) => {
                const res = await fetch(att.url);
                const buffer = Buffer.from(await res.arrayBuffer());
                return {
                  filename: att.filename,
                  content: buffer.toString("base64"),
                  contentType: att.contentType,
                };
              })
            );
          }
          success = await sendCustomerEmail(input.customerEmail, input.subject, input.content, emailAttachments);
          if (!success) {
            errorMessage = "E-Mail-Versand fehlgeschlagen. SMTP nicht konfiguriert oder Fehler beim Senden.";
          }
        } catch (err: any) {
          errorMessage = err.message || "Unbekannter Fehler";
        }

        // Log the email in sent_messages
        await logSentMessage({
          customerPhone: input.customerPhone,
          customerName: input.customerName,
          licensePlate: input.licensePlate,
          channel: "email",
          content: input.content,
          emailSubject: input.subject,
          customerEmail: input.customerEmail,
          templateId: input.templateId ?? null,
          success,
          errorMessage,
          sentBy: ctx.user.id,
        });

        // Audit log
        logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "email_gesendet",
          description: `E-Mail an ${input.customerName} (${input.customerEmail}): ${success ? "erfolgreich" : "fehlgeschlagen"}`,
          entityType: "message",
          metadata: { channel: "email", customerEmail: input.customerEmail, subject: input.subject, success },
        }).catch(console.error);

        return { success, errorMessage };
      }),

    /** Get message history for a customer (SMS, WhatsApp, and Email) */
    messageHistory: staffProcedure
      .input(z.object({ phone: z.string(), email: z.string().optional() }))
      .query(async ({ input }) => {
        return getSentMessagesByCustomer(input.phone, input.email);
      }),

    /** Check for duplicate customers */
    checkDuplicates: staffProcedure
      .input(z.object({
        firstName: z.string().optional(),
        lastName: z.string().optional(),
        licensePlate: z.string().optional(),
        mobile: z.string().optional(),
        telHome: z.string().optional(),
        email: z.string().optional(),
        excludeId: z.number().optional(),
      }))
      .query(async ({ input }) => {
        const { excludeId, ...data } = input;
        return findDuplicateCustomers(data, excludeId);
      }),

    /** Import customers from CSV data (Admin only) */
    importCSV: adminProcedure
      .input(z.object({
        rows: z.array(z.object({
          firstName: z.string().default(""),
          lastName: z.string().default(""),
          gender: z.number().default(0),
          address: z.string().default(""),
          addressExtra: z.string().default(""),
          zip: z.string().default(""),
          city: z.string().default(""),
          country: z.string().default("CH"),
          telHome: z.string().default(""),
          telOffice: z.string().default(""),
          mobile: z.string().default(""),
          email: z.string().default(""),
          birthday: z.string().default(""),
          customerNumber: z.string().default(""),
          licensePlate: z.string().default(""),
          vehicleInfo: z.string().default(""),
          notes: z.string().optional(),
          smsConsent: z.boolean().default(true),
          emailConsent: z.boolean().default(true),
        })),
      }))
      .mutation(async ({ input, ctx }) => {
        const result = await bulkInsertCustomers(input.rows.map(r => ({
          ...r,
          notes: r.notes || null,
          isActive: true,
          legacyCreatedAt: "",
        })));

        logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "kunden_importiert",
          description: `${result.imported} Kunden importiert (${result.errors.length} Fehler)`,
          entityType: "customer",
          metadata: { imported: result.imported, errors: result.errors.length },
        }).catch(console.error);

        return result;
      }),

    /** Export all active customers as CSV (Manager + Admin) */
    exportCSV: managerProcedure.query(async () => {
      const allCustomers = await getAllActiveCustomers();

      const headers = [
        "Kundennummer","Anrede","Vorname","Nachname","Adresse","Adresszusatz",
        "PLZ","Ort","Land","Tel. Privat","Tel. Geschäft","Mobil","E-Mail",
        "Geburtstag","Kontrollschild","Fahrzeug","SMS-Einwilligung","E-Mail-Einwilligung","Notizen"
      ];

      const escapeCSV = (val: string) => {
        if (val.includes('"') || val.includes(',') || val.includes('\n')) {
          return '"' + val.replace(/"/g, '""') + '"';
        }
        return val;
      };

      const genderLabel = (g: number) => g === 1 ? "Frau" : g === 2 ? "Herr" : "";

      const rows = allCustomers.map((c) => [
        c.customerNumber || "",
        genderLabel(c.gender),
        c.firstName,
        c.lastName,
        c.address || "",
        c.addressExtra || "",
        c.zip || "",
        c.city || "",
        c.country || "CH",
        c.telHome || "",
        c.telOffice || "",
        c.mobile || "",
        c.email || "",
        c.birthday || "",
        c.licensePlate || "",
        c.vehicleInfo || "",
        c.smsConsent ? "Ja" : "Nein",
        c.emailConsent ? "Ja" : "Nein",
        c.notes || "",
      ].map(escapeCSV).join(","));

      const csvContent = [headers.join(","), ...rows].join("\n");
      return { csv: csvContent, count: allCustomers.length };
    }),
  }),

  // ─── Message Templates (Admin only) ──────────────────────────────────────

  messageTemplates: router({
    /** Get all templates */
    list: staffProcedure.query(async () => {
      return getAllMessageTemplates();
    }),

    /** Create a new template */
    create: managerProcedure
      .input(
        z.object({
          name: z.string().min(1),
          content: z.string().min(1),
          category: z.string().default("allgemein"),
          channel: z.enum(["sms", "whatsapp", "email", "alle"]).default("alle"),
          emailSubject: z.string().optional(),
          sortOrder: z.number().default(0),
        })
      )
      .mutation(async ({ input }) => {
        const id = await createMessageTemplate({
          name: input.name,
          content: input.content,
          category: input.category,
          channel: input.channel,
          emailSubject: input.emailSubject ?? null,
          sortOrder: input.sortOrder,
          isDefault: false,
        });
        return { success: true, id };
      }),

    /** Update a template */
    update: managerProcedure
      .input(
        z.object({
          id: z.number(),
          name: z.string().min(1).optional(),
          content: z.string().min(1).optional(),
          category: z.string().optional(),
          channel: z.enum(["sms", "whatsapp", "email", "alle"]).optional(),
          emailSubject: z.string().nullable().optional(),
          sortOrder: z.number().optional(),
        })
      )
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        await updateMessageTemplate(id, data);
        return { success: true };
      }),

    /** Delete a template */
    delete: managerProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        await deleteMessageTemplate(input.id);
        return { success: true };
      }),
  }),

  // ─── System Configuration (Admin only) ────────────────────────────────────

  config: router({
    /** Get all config entries (secrets are masked) */
    getAll: adminProcedure.query(async () => {
      const all = await getAllConfig();
      return all.map((c) => ({
        ...c,
        configValue: c.isSecret ? "••••••••" : c.configValue,
      }));
    }),

    /** Get config by prefix (secrets masked) */
    getByPrefix: adminProcedure
      .input(z.object({ prefix: z.string() }))
      .query(async ({ input }) => {
        const entries = await getConfigByPrefix(input.prefix);
        return entries.map((c) => ({
          ...c,
          configValue: c.isSecret ? "••••••••" : c.configValue,
        }));
      }),

    /** Save a config value */
    set: adminProcedure
      .input(
        z.object({
          key: z.string().min(1),
          value: z.string(),
          isSecret: z.boolean().default(false),
          description: z.string().optional(),
        })
      )
      .mutation(async ({ input }) => {
        await setConfigValue(input.key, input.value, input.isSecret, input.description);
        return { success: true };
      }),

    /** Save multiple config values at once */
    setBatch: adminProcedure
      .input(
        z.object({
          entries: z.array(
            z.object({
              key: z.string().min(1),
              value: z.string(),
              isSecret: z.boolean().default(false),
              description: z.string().optional(),
            })
          ),
        })
      )
      .mutation(async ({ input }) => {
        for (const entry of input.entries) {
          await setConfigValue(entry.key, entry.value, entry.isSecret, entry.description);
        }
        return { success: true };
      }),

    /** Delete a config entry */
    delete: adminProcedure
      .input(z.object({ key: z.string() }))
      .mutation(async ({ input }) => {
        await deleteConfigValue(input.key);
        return { success: true };
      }),

    /** Get communication channel status */
    channelStatus: adminProcedure.query(async () => {
      const twilioConfig = await getConfigMap("twilio.");
      const smtpConfig = await getConfigMap("smtp.");
      const facebookConfig = await getConfigMap("facebook.");
      const instagramConfig = await getConfigMap("instagram.");
      const tiktokConfig = await getConfigMap("tiktok.");

      return {
        sms: {
          configured: !!(twilioConfig.account_sid && twilioConfig.auth_token && twilioConfig.phone_number),
          hasAccountSid: !!twilioConfig.account_sid,
          hasAuthToken: !!twilioConfig.auth_token,
          hasPhoneNumber: !!twilioConfig.phone_number,
        },
        whatsapp: {
          configured: !!(twilioConfig.account_sid && twilioConfig.auth_token && twilioConfig.whatsapp_number),
          hasWhatsAppNumber: !!twilioConfig.whatsapp_number,
        },
        email: {
          configured: !!(smtpConfig.host && smtpConfig.user && smtpConfig.pass),
          hasHost: !!smtpConfig.host,
          hasUser: !!smtpConfig.user,
          hasPass: !!smtpConfig.pass,
          hasFrom: !!smtpConfig.from_email,
        },
        facebook: {
          configured: !!(facebookConfig.page_id && facebookConfig.access_token),
          hasPageId: !!facebookConfig.page_id,
          hasAccessToken: !!facebookConfig.access_token,
          pageName: facebookConfig.page_name || "",
        },
        instagram: {
          configured: !!(instagramConfig.business_account_id && (instagramConfig.access_token || facebookConfig.access_token)),
          hasBusinessAccountId: !!instagramConfig.business_account_id,
          hasAccessToken: !!(instagramConfig.access_token || facebookConfig.access_token),
          accountName: instagramConfig.account_name || "",
        },
        tiktok: {
          configured: !!(tiktokConfig.access_token && tiktokConfig.open_id),
          hasAccessToken: !!tiktokConfig.access_token,
          hasOpenId: !!tiktokConfig.open_id,
          accountName: tiktokConfig.account_name || "",
        },
      };
    }),

    /** Test SMS connection */
    testSms: adminProcedure
      .input(z.object({ testPhone: z.string().min(5) }))
      .mutation(async ({ input }) => {
        const config = await getConfigMap("twilio.");
        if (!config.account_sid || !config.auth_token || !config.phone_number) {
          return { success: false, error: "Twilio SMS ist nicht vollständig konfiguriert." };
        }
        try {
          const twilio = (await import("twilio")).default;
          const client = twilio(config.account_sid, config.auth_token);
          await client.messages.create({
            body: "Züri Garage: SMS-Testverbindung erfolgreich! ✓",
            from: config.phone_number,
            to: input.testPhone,
          });
          return { success: true };
        } catch (err: any) {
          return { success: false, error: err.message || "SMS-Test fehlgeschlagen" };
        }
      }),

    /** Test WhatsApp connection */
    testWhatsApp: adminProcedure
      .input(z.object({ testPhone: z.string().min(5) }))
      .mutation(async ({ input }) => {
        const config = await getConfigMap("twilio.");
        if (!config.account_sid || !config.auth_token || !config.whatsapp_number) {
          return { success: false, error: "Twilio WhatsApp ist nicht vollständig konfiguriert." };
        }
        try {
          const twilio = (await import("twilio")).default;
          const client = twilio(config.account_sid, config.auth_token);
          await client.messages.create({
            body: "Züri Garage: WhatsApp-Testverbindung erfolgreich! ✓",
            from: `whatsapp:${config.whatsapp_number}`,
            to: `whatsapp:${input.testPhone}`,
          });
          return { success: true };
        } catch (err: any) {
          return { success: false, error: err.message || "WhatsApp-Test fehlgeschlagen" };
        }
      }),

    /** Test SMTP email connection */
    testEmail: adminProcedure
      .input(z.object({ testEmail: z.string().email() }))
      .mutation(async ({ input }) => {
        const config = await getConfigMap("smtp.");
        if (!config.host || !config.user || !config.pass) {
          return { success: false, error: "SMTP ist nicht vollständig konfiguriert." };
        }
        try {
          const nodemailer = (await import("nodemailer")).default;
          const transporter = nodemailer.createTransport({
            host: config.host,
            port: parseInt(config.port || "587"),
            secure: config.port === "465",
            auth: { user: config.user, pass: config.pass },
          });
          await transporter.sendMail({
            from: config.from_email || config.user,
            to: input.testEmail,
            subject: "Züri Garage: E-Mail-Testverbindung",
            html: `<div style="font-family:sans-serif;padding:20px;"><h2>E-Mail-Test erfolgreich!</h2><p>Die SMTP-Konfiguration funktioniert korrekt.</p><p style="color:#888;font-size:12px;">Gesendet von Züri Garage Kalender</p></div>`,
          });
          return { success: true };
        } catch (err: any) {
          return { success: false, error: err.message || "E-Mail-Test fehlgeschlagen" };
        }
      }),

    /** Test Facebook connection */
    testFacebook: adminProcedure.mutation(async () => {
      return testFacebookConnection();
    }),

    /** Test Instagram connection */
    testInstagram: adminProcedure.mutation(async () => {
      return testInstagramConnection();
    }),

    /** Test TikTok connection */
    testTikTok: adminProcedure.mutation(async () => {
      return testTikTokConnection();
    }),
  }),

  // ─── Activity Log ──────────────────────────────────────────────────────
  activityLog: router({
    list: adminProcedure
      .input(
        z.object({
          limit: z.number().min(1).max(200).optional().default(50),
          offset: z.number().min(0).optional().default(0),
          action: z.string().optional(),
          entityType: z.string().optional(),
          userId: z.number().optional(),
          dateFrom: z.date().optional(),
          dateTo: z.date().optional(),
        })
      )
      .query(async ({ input }) => {
        return getActivityLogs(input);
      }),

    actions: adminProcedure.query(async () => {
      return getActivityActions();
    }),

    /** Get activity stats (today, this week, per user) */
    stats: adminProcedure.query(async () => {
      return getActivityStats();
    }),

    /** Get per-user activity summary */
    userSummary: adminProcedure
      .input(z.object({ userId: z.number() }))
      .query(async ({ input }) => {
        return getUserActivitySummary(input.userId);
      }),
  }),

  // ─── Campaigns ─────────────────────────────────────────────────────────
  campaigns: router({
    list: managerProcedure.query(async () => {
      return getAllCampaigns();
    }),

    getById: managerProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return getCampaignById(input.id);
      }),

    create: adminProcedure
      .input(
        z.object({
          name: z.string().min(1),
          campaignType: z.enum(["saisonwechsel", "erinnerung", "angebot", "individuell"]),
          messageContent: z.string().min(1),
          channel: z.enum(["sms", "whatsapp", "email", "beide", "alle"]),
          targetAudience: z.enum(["alle_einlagerung", "sommer_einlagerung", "winter_einlagerung", "alle_kunden"]),
          scheduledAt: z.date().optional(),
          emailSubject: z.string().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const id = await createCampaign({
          ...input,
          status: input.scheduledAt ? "geplant" : "entwurf",
          createdBy: ctx.user.id,
        });
        await logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "kampagne_erstellt",
          description: `Kampagne "${input.name}" erstellt (${input.campaignType}, ${input.channel})`,
          entityType: "campaign",
          entityId: id,
        });
        return { id };
      }),

    preview: managerProcedure
      .input(z.object({ targetAudience: z.enum(["alle_einlagerung", "sommer_einlagerung", "winter_einlagerung", "alle_kunden"]) }))
      .query(async ({ input }) => {
        const recipients = await getCampaignRecipients(input.targetAudience);
        return { count: recipients.length, recipients: recipients.slice(0, 20) };
      }),

    send: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const campaign = await getCampaignById(input.id);
        if (!campaign) throw new Error("Kampagne nicht gefunden");
        if (campaign.status === "abgeschlossen" || campaign.status === "wird_gesendet") {
          throw new Error("Kampagne wurde bereits gesendet");
        }

        await updateCampaign(input.id, { status: "wird_gesendet" });

        const recipients = await getCampaignRecipientsEnhanced(campaign.targetAudience);
        let successCount = 0;
        let failCount = 0;
        const channelStats = { sms: 0, whatsapp: 0, email: 0 };

        for (const recipient of recipients) {
          const message = campaign.messageContent
            .replace(/\{kundenname\}/gi, recipient.customerName)
            .replace(/\{kontrollschild\}/gi, recipient.licensePlate || "");

          try {
            const ch = campaign.channel;
            if (ch === "sms" || ch === "beide" || ch === "alle") {
              await sendSMS(recipient.customerPhone, message);
              channelStats.sms++;
            }
            if (ch === "whatsapp" || ch === "beide" || ch === "alle") {
              await sendWhatsAppMsg(recipient.customerPhone, message);
              channelStats.whatsapp++;
            }
            if (ch === "email" || ch === "alle") {
              if (recipient.customerEmail) {
                const emailHtml = `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:20px">
                    <h2 style="color:#1a1a1a">${campaign.emailSubject || campaign.name}</h2>
                    <p style="white-space:pre-wrap;line-height:1.6">${message}</p>
                    <hr style="border:none;border-top:1px solid #eee;margin:20px 0">
                    <p style="color:#888;font-size:12px">Z&uuml;ri Garage &middot; Huttenstrasse 63 &middot; 8006 Z&uuml;rich</p>
                  </div>`;
                await sendEmail(
                  recipient.customerEmail,
                  campaign.emailSubject || campaign.name,
                  emailHtml
                );
                channelStats.email++;
              }
            }
            successCount++;
          } catch {
            failCount++;
          }
        }

        await updateCampaign(input.id, {
          status: "abgeschlossen",
          sentAt: new Date(),
          recipientCount: recipients.length,
          successCount,
          failCount,
        });

        await logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "kampagne_gesendet",
          description: `Kampagne "${campaign.name}" gesendet: ${successCount} erfolgreich, ${failCount} fehlgeschlagen`,
          entityType: "campaign",
          entityId: input.id,
          metadata: { recipientCount: recipients.length, successCount, failCount },
        });

        return { recipientCount: recipients.length, successCount, failCount };
      }),

    cancel: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const campaign = await getCampaignById(input.id);
        if (!campaign) throw new Error("Kampagne nicht gefunden");
        if (campaign.status === "abgeschlossen") throw new Error("Abgeschlossene Kampagne kann nicht abgebrochen werden");
        await updateCampaign(input.id, { status: "abgebrochen" });
        await logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "kampagne_abgebrochen",
          description: `Kampagne "${campaign.name}" abgebrochen`,
          entityType: "campaign",
          entityId: input.id,
        });
        return { success: true };
      }),
  }),

  // ─── Social Media Posts ─────────────────────────────────────────────────
  socialMedia: router({
    list: managerProcedure.query(async () => {
      return getAllSocialMediaPosts();
    }),

    getById: managerProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input }) => {
        return getSocialMediaPostById(input.id);
      }),

    /** Upload an image for a social media post */
    uploadImage: managerProcedure
      .input(z.object({
        base64: z.string().min(1),
        filename: z.string().min(1),
        mimeType: z.string().min(1),
      }))
      .mutation(async ({ input }) => {
        const buffer = Buffer.from(input.base64, "base64");
        // Max 10MB
        if (buffer.length > 10 * 1024 * 1024) {
          throw new Error("Bild darf maximal 10 MB gross sein");
        }
        const ext = input.filename.split(".").pop() || "jpg";
        const key = `social-media/${nanoid(12)}.${ext}`;
        const { url } = await storagePut(key, buffer, input.mimeType);
        return { url };
      }),

    create: managerProcedure
      .input(
        z.object({
          title: z.string().min(1),
          content: z.string().min(1),
          hashtags: z.string().optional(),
          imageUrl: z.string().optional(),
          platforms: z.enum(["instagram", "facebook", "tiktok", "beide", "alle"]).default("beide"),
          status: z.enum(["entwurf", "geplant", "veroeffentlicht"]).default("entwurf"),
          scheduledAt: z.date().optional(),
          campaignId: z.number().optional(),
          notes: z.string().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const id = await createSocialMediaPost({
          ...input,
          createdBy: ctx.user.id,
        });
        await logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "social_post_erstellt",
          description: `Social-Media-Post "${input.title}" erstellt`,
          entityType: "social_media_post",
          entityId: id,
        });
        return { id };
      }),

    update: managerProcedure
      .input(
        z.object({
          id: z.number(),
          title: z.string().min(1).optional(),
          content: z.string().min(1).optional(),
          hashtags: z.string().optional(),
          imageUrl: z.string().nullable().optional(),
          platforms: z.enum(["instagram", "facebook", "tiktok", "beide", "alle"]).optional(),
          status: z.enum(["entwurf", "geplant", "veroeffentlicht"]).optional(),
          scheduledAt: z.date().nullable().optional(),
          notes: z.string().nullable().optional(),
        })
      )
      .mutation(async ({ input, ctx }) => {
        const { id, ...data } = input;
        await updateSocialMediaPost(id, data as any);
        if (input.status === "veroeffentlicht") {
          await updateSocialMediaPost(id, { publishedAt: new Date() } as any);
        }
        await logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "social_post_aktualisiert",
          description: `Social-Media-Post #${id} aktualisiert`,
          entityType: "social_media_post",
          entityId: id,
        });
        return { success: true };
      }),

    delete: adminProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await deleteSocialMediaPost(input.id);
        await logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "social_post_geloescht",
          description: `Social-Media-Post #${input.id} gel\u00f6scht`,
          entityType: "social_media_post",
          entityId: input.id,
        });
        return { success: true };
      }),

    markPublished: managerProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        await updateSocialMediaPost(input.id, {
          status: "veroeffentlicht",
          publishedAt: new Date(),
        } as any);
        await logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "social_post_veroeffentlicht",
          description: `Social-Media-Post #${input.id} als ver\u00f6ffentlicht markiert`,
          entityType: "social_media_post",
          entityId: input.id,
        });
        return { success: true };
      }),

    /** Publish a post directly to social media platforms via API */
    publish: managerProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const post = await getSocialMediaPostById(input.id);
        if (!post) throw new Error("Post nicht gefunden");

        const results = await publishToSocialMedia({
          content: post.content,
          hashtags: post.hashtags || undefined,
          imageUrl: post.imageUrl || undefined,
          platforms: post.platforms,
        });

        // Update post with results
        const updateData: Record<string, any> = {
          publishResults: JSON.stringify(results),
        };

        const anySuccess = results.some((r) => r.success);
        if (anySuccess) {
          updateData.status = "veroeffentlicht";
          updateData.publishedAt = new Date();
        }

        // Save individual platform post IDs
        for (const r of results) {
          if (r.success && r.postId) {
            if (r.platform === "facebook") updateData.facebookPostId = r.postId;
            if (r.platform === "instagram") updateData.instagramMediaId = r.postId;
            if (r.platform === "tiktok") updateData.tiktokVideoId = r.postId;
          }
        }

        await updateSocialMediaPost(input.id, updateData as any);

        await logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "social_post_api_veroeffentlicht",
          description: `Social-Media-Post #${input.id} via API ver\u00f6ffentlicht (${results.filter((r) => r.success).length}/${results.length} erfolgreich)`,
          entityType: "social_media_post",
          entityId: input.id,
          metadata: { results } as any,
        });

        return { results };
      }),

    /** Publish to a single platform */
    publishToPlatform: managerProcedure
      .input(z.object({
        id: z.number(),
        platform: z.enum(["facebook", "instagram", "tiktok"]),
      }))
      .mutation(async ({ input, ctx }) => {
        const post = await getSocialMediaPostById(input.id);
        if (!post) throw new Error("Post nicht gefunden");

        const results = await publishToSocialMedia({
          content: post.content,
          hashtags: post.hashtags || undefined,
          imageUrl: post.imageUrl || undefined,
          platforms: input.platform,
        });

        const result = results[0];
        if (!result) throw new Error("Kein Ergebnis");

        // Merge with existing publish results
        let existingResults: any[] = [];
        try {
          existingResults = post.publishResults ? JSON.parse(post.publishResults) : [];
        } catch { /* ignore */ }

        // Replace or add the result for this platform
        const idx = existingResults.findIndex((r: any) => r.platform === input.platform);
        if (idx >= 0) existingResults[idx] = result;
        else existingResults.push(result);

        const updateData: Record<string, any> = {
          publishResults: JSON.stringify(existingResults),
        };

        if (result.success && result.postId) {
          if (input.platform === "facebook") updateData.facebookPostId = result.postId;
          if (input.platform === "instagram") updateData.instagramMediaId = result.postId;
          if (input.platform === "tiktok") updateData.tiktokVideoId = result.postId;
        }

        // If any platform was successful, mark as published
        if (result.success || existingResults.some((r: any) => r.success)) {
          updateData.status = "veroeffentlicht";
          updateData.publishedAt = new Date();
        }

        await updateSocialMediaPost(input.id, updateData as any);

        await logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name,
          action: "social_post_plattform_veroeffentlicht",
          description: `Social-Media-Post #${input.id} auf ${input.platform} ver\u00f6ffentlicht (${result.success ? "erfolgreich" : "fehlgeschlagen"})`,
          entityType: "social_media_post",
          entityId: input.id,
          metadata: { platform: input.platform, result } as any,
        });

        return { result };
      }),
  }),

  // ─── Permissions ──────────────────────────────────────────────────────────
  permissions: router({
    /** Get available permissions metadata */
    metadata: staffProcedure.query(() => {
      return {
        permissions: ALL_PERMISSIONS,
        labels: PERMISSION_LABELS,
        groups: PERMISSION_GROUPS,
      };
    }),

    /** Get permissions for a specific user */
    getForUser: adminProcedure
      .input(z.object({ userId: z.number() }))
      .query(async ({ input }) => {
        return getUserPermissions(input.userId);
      }),

    /** Set permissions for a specific user (batch) */
    setForUser: adminProcedure
      .input(
        z.object({
          userId: z.number(),
          permissions: z.record(z.string(), z.boolean()),
        })
      )
      .mutation(async ({ input, ctx }) => {
        await setUserPermissions(input.userId, input.permissions, ctx.user.id);
        await logActivity({
          userId: ctx.user.id,
          userName: ctx.user.name || "Admin",
          action: "berechtigungen_geaendert",
          description: `Berechtigungen f\u00fcr Benutzer #${input.userId} aktualisiert`,
          entityType: "user",
          entityId: input.userId,
          metadata: input.permissions as Record<string, unknown>,
        });
        return { success: true };
      }),

    /** Check if current user has a specific permission */
    check: staffProcedure
      .input(z.object({ permission: z.string() }))
      .query(async ({ input, ctx }) => {
        const granted = await hasPermission(ctx.user.id, ctx.user.role, input.permission);
        return { granted };
      }),

    /** Get all permissions for the current user */
    mine: staffProcedure.query(async ({ ctx }) => {
      if (ctx.user.role === "admin") {
        // Admin has all permissions
        const all: Record<string, boolean> = {};
        for (const p of ALL_PERMISSIONS) all[p] = true;
        return all;
      }
      return getUserPermissions(ctx.user.id);
    }),
  }),

  /** Rela Partner System - Tire/Wheel Storage */
  rela: router({
    /** Test connection to Rela system */
    testConnection: adminProcedure.mutation(async ({ ctx }) => {
      // Rate limit: max 5 connection tests per minute
      const rl = checkRateLimit(`rela_test_${ctx.user.id}`, 5, 60_000);
      if (!rl.allowed) {
        throw new Error(`Rate Limit: Bitte warten Sie ${Math.ceil(rl.resetIn / 1000)} Sekunden`);
      }

      const result = await relaTestConnection();

      // Audit log
      await logRelaAudit({
        userId: ctx.user.id,
        userName: ctx.user.name || "Admin",
        action: "rela_test",
        success: result.success,
        errorMessage: result.error,
      });

      return result;
    }),

    /** Search for stored wheel sets by license plate */
    search: staffProcedure
      .input(z.object({ licensePlate: z.string().min(1) }))
      .query(async ({ input, ctx }) => {
        // Rate limit: max 30 searches per minute per user
        const rl = checkRateLimit(`rela_search_${ctx.user.id}`, 30, 60_000);
        if (!rl.allowed) {
          throw new Error(`Rate Limit: Bitte warten Sie ${Math.ceil(rl.resetIn / 1000)} Sekunden`);
        }

        // Input sanitization
        const { valid, sanitized, error } = sanitizeLicensePlate(input.licensePlate);
        if (!valid) {
          throw new Error(error || "Ungültiges Kontrollschild");
        }

        let success = true;
        let errorMsg: string | undefined;
        try {
          const results = await relaSearchByLicensePlate(sanitized);
          // Get details for each result
          const detailed = [];
          for (const ws of results) {
            if (ws.detailCm) {
              const details = await relaGetWheelSetDetails(ws.detailCm);
              if (details) detailed.push(details);
              else detailed.push(ws);
            } else {
              detailed.push(ws);
            }
          }

          // Audit log
          await logRelaAudit({
            userId: ctx.user.id,
            userName: ctx.user.name || "Staff",
            action: "rela_search",
            licensePlate: sanitized,
            success: true,
          });

          return detailed;
        } catch (e: any) {
          await logRelaAudit({
            userId: ctx.user.id,
            userName: ctx.user.name || "Staff",
            action: "rela_search",
            licensePlate: sanitized,
            success: false,
            errorMessage: e.message,
          });
          throw e;
        }
      }),

    /** Get wheel set details by detail CM */
    getDetails: staffProcedure
      .input(z.object({ detailCm: z.string() }))
      .query(async ({ input, ctx }) => {
        // Rate limit
        const rl = checkRateLimit(`rela_details_${ctx.user.id}`, 30, 60_000);
        if (!rl.allowed) {
          throw new Error(`Rate Limit: Bitte warten Sie ${Math.ceil(rl.resetIn / 1000)} Sekunden`);
        }

        // Input sanitization
        const { valid, sanitized, error } = sanitizeDetailCm(input.detailCm);
        if (!valid) {
          throw new Error(error || "Ungültiger Parameter");
        }

        const result = await relaGetWheelSetDetails(sanitized);

        // Audit log
        await logRelaAudit({
          userId: ctx.user.id,
          userName: ctx.user.name || "Staff",
          action: "rela_details",
          detailCm: sanitized,
          reifenpass: result?.reifenpass,
          success: !!result,
        });

        return result;
      }),

    /** Manually set delivery date for a wheel set */
    setDeliveryDate: managerProcedure
      .input(z.object({
        detailCm: z.string(),
        deliveryDate: z.number(),
        licensePlate: z.string(),
        reifenpass: z.string(),
        appointmentId: z.number().optional(),
        customerId: z.number().optional(),
        deliveryNote: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        // Rate limit: max 10 orders per minute
        const rl = checkRateLimit(`rela_order_${ctx.user.id}`, 10, 60_000);
        if (!rl.allowed) {
          throw new Error(`Rate Limit: Bitte warten Sie ${Math.ceil(rl.resetIn / 1000)} Sekunden`);
        }

        // Input sanitization
        const cmCheck = sanitizeDetailCm(input.detailCm);
        if (!cmCheck.valid) throw new Error(cmCheck.error);
        const plateCheck = sanitizeLicensePlate(input.licensePlate);
        if (!plateCheck.valid) throw new Error(plateCheck.error);
        const safeNote = input.deliveryNote ? sanitizeDeliveryNote(input.deliveryNote) : undefined;

        const date = new Date(input.deliveryDate);
        const result = await relaSetDeliveryDate(
          cmCheck.sanitized,
          date,
          safeNote
        );

        // Audit log
        await logRelaAudit({
          userId: ctx.user.id,
          userName: ctx.user.name || "Manager",
          action: "rela_order",
          licensePlate: plateCheck.sanitized,
          reifenpass: input.reifenpass,
          detailCm: cmCheck.sanitized,
          success: result.success,
          errorMessage: result.error,
        });

        // Notify admin on error
        if (!result.success) {
          await notifyRelaError({
            licensePlate: plateCheck.sanitized,
            reifenpass: input.reifenpass,
            errorMessage: result.error || "Unbekannter Fehler",
            isAutomatic: false,
          });
        }

        const db = await (await import("./db")).getDb();
        if (db) {
          // Log the order
          await db.insert(relaOrders).values({
            licensePlate: input.licensePlate,
            reifenpass: input.reifenpass,
            appointmentId: input.appointmentId ?? null,
            customerId: input.customerId ?? null,
            deliveryDate: input.deliveryDate,
            status: result.success ? "bestellt" : "fehler",
            isAutomatic: false,
            errorMessage: result.error || null,
            orderedBy: ctx.user.id,
          });

          // Log activity
          await logActivity({
            userId: ctx.user.id,
            userName: ctx.user.name || "Unbekannt",
            action: "rela_bestellung",
            description: `Rela-Bestellung: ${input.reifenpass} für ${input.licensePlate} am ${date.toLocaleDateString("de-CH")}`,
            entityType: "rela_order",
            entityId: input.appointmentId ?? undefined,
          });
        }

        return result;
      }),

    /** Get Rela order history */
    getOrders: staffProcedure
      .input(z.object({
        licensePlate: z.string().optional(),
        appointmentId: z.number().optional(),
        status: z.enum(["bestellt", "geliefert", "fehler", "storniert"]).optional(),
        isAutomatic: z.boolean().optional(),
        dateFrom: z.number().optional(),
        dateTo: z.number().optional(),
        limit: z.number().default(100),
        offset: z.number().default(0),
      }))
      .query(async ({ input }) => {
        const db = await (await import("./db")).getDb();
        if (!db) return { orders: [], total: 0 };
        const { desc, eq: eqOp, and: andOp, like, gte, lte, sql, count } = await import("drizzle-orm");

        const conditions: any[] = [];

        if (input.licensePlate) {
          conditions.push(like(relaOrders.licensePlate, `%${input.licensePlate}%`));
        }
        if (input.appointmentId) {
          conditions.push(eqOp(relaOrders.appointmentId, input.appointmentId));
        }
        if (input.status) {
          conditions.push(eqOp(relaOrders.status, input.status));
        }
        if (input.isAutomatic !== undefined) {
          conditions.push(eqOp(relaOrders.isAutomatic, input.isAutomatic));
        }
        if (input.dateFrom) {
          conditions.push(gte(relaOrders.createdAt, new Date(input.dateFrom)));
        }
        if (input.dateTo) {
          conditions.push(lte(relaOrders.createdAt, new Date(input.dateTo)));
        }

        const whereClause = conditions.length > 0 ? andOp(...conditions) : undefined;

        // Get total count
        const [{ total: totalCount }] = await db
          .select({ total: count() })
          .from(relaOrders)
          .where(whereClause as any) as any;

        // Get paginated results
        let query = db.select().from(relaOrders);
        if (whereClause) {
          query = query.where(whereClause as any) as any;
        }
        const orders = await (query as any)
          .orderBy(desc(relaOrders.createdAt))
          .limit(input.limit)
          .offset(input.offset);

        return { orders, total: Number(totalCount) };
      }),

    /** Get ALL stored wheel sets from Rela (live) */
    getAllStored: staffProcedure.query(async () => {
      const configured = !!(ENV.relaUrl && ENV.relaUsername && ENV.relaPassword);
      if (!configured) return { items: [], error: "Rela nicht konfiguriert", enriching: false };
      try {
        const items = await relaGetAllStored();
        return { items, error: null, enriching: isTireTypeEnrichmentRunning() };
      } catch (e: any) {
        console.error("[Rela] getAllStored error:", e.message);
        return { items: [], error: e.message, enriching: false };
      }
    }),

    /** Get tire type enrichment status (for polling) */
    tireTypeStatus: staffProcedure.query(async () => {
      const cache = getTireTypeCache();
      const enriching = isTireTypeEnrichmentRunning();
      return {
        cacheSize: cache.size,
        enriching,
        cache: Object.fromEntries(cache),
      };
    }),

    /** Get ALL ordered wheel sets from Rela (live - Bestellte Radsätze) */
    getAllOrdered: staffProcedure.query(async () => {
      const configured = !!(ENV.relaUrl && ENV.relaUsername && ENV.relaPassword);
      if (!configured) return { items: [], error: "Rela nicht konfiguriert" };
      try {
        const items = await relaGetAllOrdered();
        return { items, error: null };
      } catch (e: any) {
        console.error("[Rela] getAllOrdered error:", e.message);
        return { items: [], error: e.message };
      }
    }),

    /** Get Rela connection status */
    status: staffProcedure.query(async () => {
      const configured = !!(ENV.relaUrl && ENV.relaUsername && ENV.relaPassword);
      return {
        configured,
        url: ENV.relaUrl ? new URL(ENV.relaUrl).hostname : "",
      };
    }),

    /** Get security summary */
    securitySummary: adminProcedure.query(async () => {
      return getSecuritySummary();
    }),

    /** Get password rotation status */
    passwordStatus: adminProcedure.query(async () => {
      const { isPasswordRotationOverdue } = await import("./relaMaintenance");
      return isPasswordRotationOverdue();
    }),

    /** Record that the Rela password was changed */
    recordPasswordChange: adminProcedure.mutation(async ({ ctx }) => {
      const { recordPasswordChange } = await import("./relaMaintenance");
      await recordPasswordChange();

      await logRelaAudit({
        userId: ctx.user.id,
        userName: ctx.user.name || "Admin",
        action: "rela_password_change",
        success: true,
      });

      return { success: true };
    }),

    /** Trigger manual auto-order check */
    triggerAutoOrder: adminProcedure.mutation(async ({ ctx }) => {
      // Rate limit: max 3 triggers per minute
      const rl = checkRateLimit(`rela_trigger_${ctx.user.id}`, 3, 60_000);
      if (!rl.allowed) {
        throw new Error(`Rate Limit: Bitte warten Sie ${Math.ceil(rl.resetIn / 1000)} Sekunden`);
      }

      // Audit log
      await logRelaAudit({
        userId: ctx.user.id,
        userName: ctx.user.name || "Admin",
        action: "rela_trigger",
        success: true,
      });

      const count = await processRelaAutoOrders();
      return { orderedCount: count };
    }),

    /** Trigger manual customer sync */
    syncCustomers: adminProcedure.mutation(async ({ ctx }) => {
      const rl = checkRateLimit(`rela_sync_${ctx.user.id}`, 2, 60_000);
      if (!rl.allowed) {
        throw new Error(`Rate Limit: Bitte warten Sie ${Math.ceil(rl.resetIn / 1000)} Sekunden`);
      }

      const { processCustomerSync } = await import("./relaMaintenance");
      const result = await processCustomerSync();

      await logRelaAudit({
        userId: ctx.user.id,
        userName: ctx.user.name || "Admin",
        action: "rela_trigger",
        success: true,
      });

      return result;
    }),

    /** Get last sync result */
    lastSyncResult: staffProcedure.query(async () => {
      const { getLastSyncResult } = await import("./relaMaintenance");
      return getLastSyncResult();
    }),
  }),

  // ─── Inca Werkstattplaner Status ──────────────────────────────────────────
  inca: router({
    /** Get Inca push statistics */
    stats: staffProcedure.query(async () => {
      return getIncaPushStats();
    }),

    /** Get recent Inca push logs */
    logs: staffProcedure
      .input(z.object({ limit: z.number().min(1).max(200).default(50) }).optional())
      .query(async ({ input }) => {
        return getIncaPushLogs(input?.limit ?? 50);
      }),

    /** Get available Inca services for the garage */
    services: publicProcedure.query(async () => {
      const { INCA_SERVICES } = await import("./incaClient");
      return Object.entries(INCA_SERVICES).map(([key, svc]) => ({
        key,
        id: svc.id,
        name: svc.name,
        duration: svc.duration,
        price: svc.price,
      }));
    }),

    /** Manually retry pushing a booking to Inca */
    retryPush: adminProcedure
      .input(z.object({ appointmentId: z.number() }))
      .mutation(async ({ input }) => {
        const apt = await getAppointmentById(input.appointmentId);
        if (!apt) throw new Error("Termin nicht gefunden");

        // Convert appointment timestamp to YYYY-MM-DD date string
        const aptDate = new Date(apt.appointmentDate);
        const dateStr = `${aptDate.getFullYear()}-${String(aptDate.getMonth() + 1).padStart(2, "0")}-${String(aptDate.getDate()).padStart(2, "0")}`;

        const incaResult = await pushBookingToInca({
          customerName: apt.customerName,
          customerEmail: apt.customerEmail,
          customerPhone: apt.customerPhone,
          licensePlate: apt.licensePlate,
          serviceType: apt.serviceType as "reifenmontage" | "raedermontage",
          date: dateStr,
          timeSlot: apt.timeSlot,
          customerAddress: "",
          customerRemarks: apt.customerRemarks || undefined,
        });

        await createIncaPushLog({
          appointmentId: input.appointmentId,
          customerName: apt.customerName,
          licensePlate: apt.licensePlate,
          serviceType: apt.serviceType as "reifenmontage" | "raedermontage",
          appointmentDate: dateStr,
          timeSlot: apt.timeSlot,
          success: incaResult.success,
          httpStatus: incaResult.httpStatus,
          incaResponse: incaResult.incaResponse,
          errorMessage: incaResult.error || null,
        });

        return incaResult;
      }),
  }),

  // ─── Company Info (public for Auftragsblatt, InvoicePayment, etc.) ──────
  companyInfo: router({
    /** Public: Get company info for display on public pages */
    get: publicProcedure.query(async () => {
      const config = await getConfigMap("company.");
      return {
        companyName: config.name || "Züri Garage AG",
        street: config.street || "Huttenstrasse 63",
        zip: config.zip || "8006",
        city: config.city || "Zürich",
        country: config.country || "CH",
        phone: config.phone || "",
        email: config.email || "",
        website: config.website || "www.zuerigarage.ch",
        iban: config.iban || "",
        qrIban: config.qr_iban || "",
        bankName: config.bank_name || "",
        mwstNr: config.mwst_nr || "",
        logoUrl: config.logo_url || "",
      };
    }),
    /** Admin: Update company info */
    update: adminProcedure
      .input(z.object({
        companyName: z.string().optional(),
        street: z.string().optional(),
        zip: z.string().optional(),
        city: z.string().optional(),
        country: z.string().optional(),
        phone: z.string().optional(),
        email: z.string().optional(),
        website: z.string().optional(),
        iban: z.string().optional(),
        qrIban: z.string().optional(),
        bankName: z.string().optional(),
        mwstNr: z.string().optional(),
        logoUrl: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const mapping: Record<string, string | undefined> = {
          "company.name": input.companyName,
          "company.street": input.street,
          "company.zip": input.zip,
          "company.city": input.city,
          "company.country": input.country,
          "company.phone": input.phone,
          "company.email": input.email,
          "company.website": input.website,
          "company.iban": input.iban,
          "company.qr_iban": input.qrIban,
          "company.bank_name": input.bankName,
          "company.mwst_nr": input.mwstNr,
          "company.logo_url": input.logoUrl,
        };
        for (const [key, value] of Object.entries(mapping)) {
          if (value !== undefined) {
            await setConfigValue(key, value, false, `Firmendaten: ${key}`);
          }
        }
        return { success: true };
      }),
  }),

  // ─── DMS Module ─────────────────────────────────────────────────────────
  vehicle: vehicleRouter,
  quotation: quotationRouter,
  workOrder: workOrderRouter,
  invoice: invoiceRouter,

  // ─── Phase 2 Module ──────────────────────────────────────────────────────
  timeTracking: timeTrackingRouter,
  inventory: inventoryRouter,
  workshopPlanner: workshopPlannerRouter,
  supplier: supplierRouter,

  // ─── Phase 5 Module ──────────────────────────────────────────────────────
  debtor: debtorRouter,
  pos: posRouter,
  finance: financeRouter,
  parking: parkingRouter,
  securityHub: securityRouter,
  attendance: attendanceRouter,
  efficiency: efficiencyRouter,
  bank: bankRouter,
  dunning: dunningRouter,
  customerPortal: customerPortalRouter,
  parts: partsRouter,
});

export type AppRouter = typeof appRouter;
