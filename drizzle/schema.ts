import { int, mysqlEnum, mysqlTable, text, timestamp, varchar, boolean, bigint, decimal } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  /** Hashed password for staff login (bcrypt) - null for OAuth-only users */
  passwordHash: varchar("passwordHash", { length: 255 }),
  role: mysqlEnum("role", ["user", "mitarbeiter", "werkstatt", "werkstattchef", "hr", "buchhalter", "manager", "admin", "geschaeftsfuehrer"]).default("user").notNull(),
  /** Whether the account is active (can be deactivated by admin) */
  isActive: boolean("isActive").default(true).notNull(),
  /** Phone number for 2FA or contact */
  phone: varchar("phone", { length: 20 }),
  /** Department / Abteilung */
  department: varchar("department", { length: 100 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const scanDocuments = mysqlTable("scan_documents", {
  id: int("id").autoincrement().primaryKey(),
  ownerId: int("ownerId").notNull(),
  documentType: mysqlEnum("documentType", ["auftrag", "lieferschein", "ras", "beleg", "unbekannt"]).default("unbekannt").notNull(),
  status: mysqlEnum("status", ["archiviert", "manuelle_kontrolle"]).default("manuelle_kontrolle").notNull(),
  originalFileName: varchar("originalFileName", { length: 255 }).notNull(),
  storedFileKey: text("storedFileKey").notNull(),
  storedFileUrl: text("storedFileUrl").notNull(),
  downloadFileName: varchar("downloadFileName", { length: 255 }).notNull(),
  mimeType: varchar("mimeType", { length: 128 }).notNull(),
  fileSize: int("fileSize").default(0).notNull(),
  orderNumber: varchar("orderNumber", { length: 64 }),
  invoiceNumber: varchar("invoiceNumber", { length: 64 }),
  rasNumber: varchar("rasNumber", { length: 64 }),
  customerName: varchar("customerName", { length: 255 }),
  licensePlate: varchar("licensePlate", { length: 32 }),
  documentDate: varchar("documentDate", { length: 10 }),
  supplierName: varchar("supplierName", { length: 255 }),
  supplierKey: varchar("supplierKey", { length: 64 }),
  supplierVerificationStatus: mysqlEnum("supplierVerificationStatus", ["nicht_erforderlich", "verifiziert", "unsicher", "unbekannt"]).default("nicht_erforderlich").notNull(),
  paymentStatus: mysqlEnum("paymentStatus", ["nicht_relevant", "unbekannt", "offen", "bezahlt", "ueberfaellig"]).default("nicht_relevant").notNull(),
  paymentReference: varchar("paymentReference", { length: 128 }),
  amountTotalCents: int("amountTotalCents").default(0).notNull(),
  amountPartsCents: int("amountPartsCents").default(0).notNull(),
  amountTiresCents: int("amountTiresCents").default(0).notNull(),
  amountLaborCents: int("amountLaborCents").default(0).notNull(),
  amountFluidsCents: int("amountFluidsCents").default(0).notNull(),
  purchaseAmountCents: int("purchaseAmountCents").default(0).notNull(),
  lineItemsJson: text("lineItemsJson"),
  lineItemsTotalCents: int("lineItemsTotalCents").default(0).notNull(),
  confidence: int("confidence").default(0).notNull(),
  extractedText: text("extractedText"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type ScanDocument = typeof scanDocuments.$inferSelect;
export type InsertScanDocument = typeof scanDocuments.$inferInsert;

/**
 * Appointments table - stores all customer bookings
 */
export const appointments = mysqlTable("appointments", {
  id: int("id").autoincrement().primaryKey(),
  /** Customer contact info */
  customerName: varchar("customerName", { length: 255 }).notNull(),
  customerPhone: varchar("customerPhone", { length: 50 }).notNull(),
  customerEmail: varchar("customerEmail", { length: 320 }).notNull(),
  /** Vehicle license plate (Kontrollschild) */
  licensePlate: varchar("licensePlate", { length: 20 }).notNull().default(""),
  /** Service type: reifenmontage or raedermontage */
  serviceType: mysqlEnum("serviceType", ["reifenmontage", "raedermontage"]).notNull(),
  /** Whether customer has tires/wheels stored at the garage */
  hasStorage: boolean("hasStorage").default(false).notNull(),
  /** Booking date as UTC timestamp (ms) */
  appointmentDate: bigint("appointmentDate", { mode: "number" }).notNull(),
  /** Time slot e.g. "08:00", "09:00" */
  timeSlot: varchar("timeSlot", { length: 10 }).notNull(),
  /** Status of the appointment */
  status: mysqlEnum("status", ["confirmed", "cancelled", "completed"]).default("confirmed").notNull(),
  /** Vehicle type (e.g. Limousine, SUV, Kombi) */
  vehicleType: varchar("vehicleType", { length: 100 }).default("").notNull(),
  /** Tire size (e.g. 225/45 R17) */
  tireSize: varchar("tireSize", { length: 50 }).default("").notNull(),
  /** Rim type: stahlfelgen or alufelgen */
  rimType: varchar("rimType", { length: 50 }).default("").notNull(),
  /** Tire source: eingelagert or extern */
  tireSource: varchar("tireSource", { length: 50 }).default("").notNull(),
  /** Size category for pricing: bis_17 or ab_18 */
  sizeCategory: varchar("sizeCategory", { length: 20 }).default("").notNull(),
  /** Whether tires are runflat */
  isRunflat: boolean("isRunflat").default(false).notNull(),
  /** Number of wheels (typically 4) */
  wheelCount: int("wheelCount").default(4).notNull(),
  /** Customer's preferred language (de, fr, en, it) */
  language: varchar("language", { length: 5 }).default("de").notNull(),
  /** Customer remarks */
  customerRemarks: text("customerRemarks"),
  /** Optional admin notes */
  notes: text("notes"),
  /** SMS confirmation sent */
  smsConfirmationSent: boolean("smsConfirmationSent").default(false).notNull(),
  /** WhatsApp confirmation sent */
  whatsappConfirmationSent: boolean("whatsappConfirmationSent").default(false).notNull(),
  /** Cancellation token for customer self-service */
  cancellationToken: varchar("cancellationToken", { length: 64 }).unique(),
  /** 24h reminder sent (SMS/WhatsApp) */
  reminderSent: boolean("reminderSent").default(false).notNull(),
  /** 24h email reminder sent */
  emailReminderSent: boolean("emailReminderSent").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Appointment = typeof appointments.$inferSelect;
export type InsertAppointment = typeof appointments.$inferInsert;

/**
 * Blocked slots - admin can block specific dates or time slots
 */
export const blockedSlots = mysqlTable("blocked_slots", {
  id: int("id").autoincrement().primaryKey(),
  /** Date as UTC timestamp (ms) - start of the day */
  blockedDate: bigint("blockedDate", { mode: "number" }).notNull(),
  /** If null, entire day is blocked. Otherwise specific time slot */
  timeSlot: varchar("timeSlot", { length: 10 }),
  /** Reason for blocking */
  reason: text("reason"),
  /** Who blocked it */
  blockedBy: int("blockedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type BlockedSlot = typeof blockedSlots.$inferSelect;
export type InsertBlockedSlot = typeof blockedSlots.$inferInsert;

/**
 * Business hours configuration per weekday (0=Sunday, 1=Monday, ..., 6=Saturday)
 */
export const businessHours = mysqlTable("business_hours", {
  id: int("id").autoincrement().primaryKey(),
  /** Day of week: 0=Sunday through 6=Saturday */
  dayOfWeek: int("dayOfWeek").notNull(),
  /** Opening time e.g. "07:30" */
  openTime: varchar("openTime", { length: 10 }).notNull(),
  /** Closing time e.g. "17:00" */
  closeTime: varchar("closeTime", { length: 10 }).notNull(),
  /** Slot duration in minutes */
  slotDuration: int("slotDuration").default(30).notNull(),
  /** Max appointments per slot */
  maxPerSlot: int("maxPerSlot").default(2).notNull(),
  /** Whether this day is active */
  isActive: boolean("isActive").default(true).notNull(),
});

export type BusinessHour = typeof businessHours.$inferSelect;
export type InsertBusinessHour = typeof businessHours.$inferInsert;

/**
 * Tire/wheel storage management - tracks which customers have tires/wheels stored
 */
export const tireStorage = mysqlTable("tire_storage", {
  id: int("id").autoincrement().primaryKey(),
  /** Customer name */
  customerName: varchar("customerName", { length: 255 }).notNull(),
  /** Customer phone */
  customerPhone: varchar("customerPhone", { length: 50 }).notNull(),
  /** Customer email */
  customerEmail: varchar("customerEmail", { length: 320 }),
  /** License plate */
  licensePlate: varchar("licensePlate", { length: 20 }).notNull(),
  /** What is stored: reifen (tires only) or raeder (complete wheels) */
  storageType: mysqlEnum("storageType", ["reifen", "raeder"]).notNull(),
  /** Tire brand/model */
  tireBrand: varchar("tireBrand", { length: 255 }),
  /** Tire size e.g. 225/45 R17 */
  tireSize: varchar("tireSize", { length: 50 }),
  /** Rim type if applicable */
  rimType: varchar("rimType", { length: 50 }),
  /** Season: sommer, winter, ganzjahr */
  season: mysqlEnum("season", ["sommer", "winter", "ganzjahr"]),
  /** Number of items stored (typically 4) */
  quantity: int("quantity").default(4).notNull(),
  /** Storage location/shelf number */
  storageLocation: varchar("storageLocation", { length: 100 }),
  /** Condition notes */
  conditionNotes: text("conditionNotes"),
  /** Storage start date */
  storageStart: timestamp("storageStart").defaultNow().notNull(),
  /** Storage end date (null = ongoing) */
  storageEnd: timestamp("storageEnd"),
  /** Whether storage is currently active */
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type TireStorage = typeof tireStorage.$inferSelect;
export type InsertTireStorage = typeof tireStorage.$inferInsert;

/**
 * Invitations - admin creates invite links with pre-assigned roles
 */
export const invitations = mysqlTable("invitations", {
  id: int("id").autoincrement().primaryKey(),
  /** Unique token for the invite link */
  token: varchar("token", { length: 64 }).notNull().unique(),
  /** Role to assign when invitation is accepted */
  assignedRole: mysqlEnum("assignedRole", ["mitarbeiter", "werkstatt", "werkstattchef", "hr", "buchhalter", "manager", "admin", "geschaeftsfuehrer"]).notNull(),
  /** Optional label/name for the invitee */
  label: varchar("label", { length: 255 }),
  /** Who created the invitation */
  createdBy: int("createdBy").notNull(),
  /** Whether the invitation has been used */
  isUsed: boolean("isUsed").default(false).notNull(),
  /** User who accepted the invitation (null if not yet used) */
  usedBy: int("usedBy"),
  /** When the invitation was used */
  usedAt: timestamp("usedAt"),
  /** Expiration date */
  expiresAt: timestamp("expiresAt").notNull(),
  /** Whether the invitation is revoked */
  isRevoked: boolean("isRevoked").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Invitation = typeof invitations.$inferSelect;
export type InsertInvitation = typeof invitations.$inferInsert;

/**
 * Message templates for customer communication (SMS/WhatsApp)
 */
export const messageTemplates = mysqlTable("message_templates", {
  id: int("id").autoincrement().primaryKey(),
  /** Template name for quick selection */
  name: varchar("name", { length: 255 }).notNull(),
  /** Template content with optional placeholders: {kundenname}, {kontrollschild}, {datum} */
  content: text("content").notNull(),
  /** Category for grouping */
  category: varchar("category", { length: 100 }).default("allgemein").notNull(),
  /** Whether this is a system default template */
  isDefault: boolean("isDefault").default(false).notNull(),
  /** Channel compatibility: sms, whatsapp, email, or alle (default) */
  channel: mysqlEnum("channel", ["sms", "whatsapp", "email", "alle"]).default("alle").notNull(),
  /** Email subject line (only for email templates) */
  emailSubject: varchar("emailSubject", { length: 500 }),
  /** Sort order */
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type MessageTemplate = typeof messageTemplates.$inferSelect;
export type InsertMessageTemplate = typeof messageTemplates.$inferInsert;

/**
 * Sent messages log - tracks all outbound SMS/WhatsApp messages to customers
 */
export const sentMessages = mysqlTable("sent_messages", {
  id: int("id").autoincrement().primaryKey(),
  /** Customer phone number */
  customerPhone: varchar("customerPhone", { length: 50 }).notNull(),
  /** Customer name (denormalized for history) */
  customerName: varchar("customerName", { length: 255 }).notNull(),
  /** License plate (for linking to customer) */
  licensePlate: varchar("licensePlate", { length: 20 }).default("").notNull(),
  /** Channel: sms, whatsapp, or email */
  channel: mysqlEnum("channel", ["sms", "whatsapp", "email"]).notNull(),
  /** Message content */
  content: text("content").notNull(),
  /** Email subject (only for email channel) */
  emailSubject: varchar("emailSubject", { length: 500 }),
  /** Customer email address (for email channel) */
  customerEmail: varchar("customerEmail", { length: 320 }),
  /** Template used (if any) */
  templateId: int("templateId"),
  /** Whether the message was sent successfully */
  success: boolean("success").default(false).notNull(),
  /** Error message if failed */
  errorMessage: text("errorMessage"),
  /** Who sent the message */
  sentBy: int("sentBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SentMessage = typeof sentMessages.$inferSelect;
export type InsertSentMessage = typeof sentMessages.$inferInsert;

/**
 * System configuration - stores service credentials and settings
 * Keys are namespaced: twilio.*, smtp.*, whatsapp.*
 */
export const systemConfig = mysqlTable("system_config", {
  id: int("id").autoincrement().primaryKey(),
  /** Config key, e.g. 'twilio.account_sid', 'smtp.host' */
  configKey: varchar("configKey", { length: 255 }).notNull().unique(),
  /** Config value (encrypted for sensitive data) */
  configValue: text("configValue").notNull(),
  /** Whether this value is a secret (should be masked in UI) */
  isSecret: boolean("isSecret").default(false).notNull(),
  /** Description for the admin UI */
  description: varchar("description", { length: 500 }),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SystemConfig = typeof systemConfig.$inferSelect;
export type InsertSystemConfig = typeof systemConfig.$inferInsert;

/**
 * Activity log - audit trail for all important actions
 */
export const activityLog = mysqlTable("activity_log", {
  id: int("id").autoincrement().primaryKey(),
  /** User who performed the action (null for system actions) */
  userId: int("userId"),
  /** User name (denormalized for display) */
  userName: varchar("userName", { length: 255 }),
  /** Action category */
  action: varchar("action", { length: 100 }).notNull(),
  /** Human-readable description */
  description: text("description").notNull(),
  /** Entity type affected (appointment, user, storage, message, campaign, etc.) */
  entityType: varchar("entityType", { length: 50 }),
  /** Entity ID affected */
  entityId: int("entityId"),
  /** Additional metadata as JSON string */
  metadata: text("metadata"),
  /** IP address of the request */
  ipAddress: varchar("ipAddress", { length: 45 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ActivityLog = typeof activityLog.$inferSelect;
export type InsertActivityLog = typeof activityLog.$inferInsert;

/**
 * Campaigns - bulk messaging campaigns (e.g. seasonal tire change reminders)
 */
export const campaigns = mysqlTable("campaigns", {
  id: int("id").autoincrement().primaryKey(),
  /** Campaign name */
  name: varchar("name", { length: 255 }).notNull(),
  /** Campaign type */
  campaignType: mysqlEnum("campaignType", ["saisonwechsel", "erinnerung", "angebot", "individuell"]).notNull(),
  /** Message content with placeholders */
  messageContent: text("messageContent").notNull(),
  /** Channel: sms, whatsapp, email, or combinations */
  channel: mysqlEnum("channel", ["sms", "whatsapp", "email", "beide", "alle"]).notNull(),
  /** E-Mail subject line (for email campaigns) */
  emailSubject: varchar("emailSubject", { length: 500 }),
  /** Target audience filter: all_storage = all customers with active storage */
  targetAudience: mysqlEnum("targetAudience", ["alle_einlagerung", "sommer_einlagerung", "winter_einlagerung", "alle_kunden"]).notNull(),
  /** Campaign status */
  status: mysqlEnum("status", ["entwurf", "geplant", "wird_gesendet", "abgeschlossen", "abgebrochen"]).default("entwurf").notNull(),
  /** Scheduled send date (null = manual send) */
  scheduledAt: timestamp("scheduledAt"),
  /** When the campaign was actually sent */
  sentAt: timestamp("sentAt"),
  /** Number of recipients */
  recipientCount: int("recipientCount").default(0).notNull(),
  /** Number of successfully sent messages */
  successCount: int("successCount").default(0).notNull(),
  /** Number of failed messages */
  failCount: int("failCount").default(0).notNull(),
  /** Who created the campaign */
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Campaign = typeof campaigns.$inferSelect;
export type InsertCampaign = typeof campaigns.$inferInsert;

/**
 * Social media posts - content prepared for Instagram/Facebook/etc.
 */
export const socialMediaPosts = mysqlTable("social_media_posts", {
  id: int("id").autoincrement().primaryKey(),
  /** Post title/internal name */
  title: varchar("title", { length: 255 }).notNull(),
  /** Post content/caption */
  content: text("content").notNull(),
  /** Hashtags (comma separated) */
  hashtags: text("hashtags"),
  /** Image URL (uploaded to S3) */
  imageUrl: text("imageUrl"),
  /** Target platforms */
  platforms: mysqlEnum("platforms", ["instagram", "facebook", "tiktok", "beide", "alle"]).default("beide").notNull(),
  /** Post status */
  status: mysqlEnum("status", ["entwurf", "geplant", "veroeffentlicht"]).default("entwurf").notNull(),
  /** Planned publish date */
  scheduledAt: timestamp("scheduledAt"),
  /** When it was actually published/copied */
  publishedAt: timestamp("publishedAt"),
  /** Associated campaign ID (optional) */
  campaignId: int("campaignId"),
  /** Who created the post */
  createdBy: int("createdBy").notNull(),
  /** Notes for internal use */
  notes: text("notes"),
  /** Facebook post ID after publishing */
  facebookPostId: varchar("facebookPostId", { length: 255 }),
  /** Instagram media ID after publishing */
  instagramMediaId: varchar("instagramMediaId", { length: 255 }),
  /** TikTok video ID after publishing */
  tiktokVideoId: varchar("tiktokVideoId", { length: 255 }),
  /** JSON with publish results per platform */
  publishResults: text("publishResults"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SocialMediaPost = typeof socialMediaPosts.$inferSelect;
export type InsertSocialMediaPost = typeof socialMediaPosts.$inferInsert;

/**
 * User permissions - granular module access control per user
 * Admin always has all permissions. This table controls employee/manager access.
 */
export const userPermissions = mysqlTable("user_permissions", {
  id: int("id").autoincrement().primaryKey(),
  /** User ID */
  userId: int("userId").notNull(),
  /** Permission key */
  permission: varchar("permission", { length: 100 }).notNull(),
  /** Whether this permission is granted */
  granted: boolean("granted").default(true).notNull(),
  /** Who granted this permission */
  grantedBy: int("grantedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type UserPermission = typeof userPermissions.$inferSelect;
export type InsertUserPermission = typeof userPermissions.$inferInsert;

/**
 * Customers table - dedicated customer master data
 */
export const customers = mysqlTable("customers", {
  id: int("id").autoincrement().primaryKey(),
  /** First name */
  firstName: varchar("firstName", { length: 255 }).default("").notNull(),
  /** Last name / company name */
  lastName: varchar("lastName", { length: 255 }).default("").notNull(),
  /** Company name (for business customers) */
  companyName: varchar("companyName", { length: 255 }).default("").notNull(),
  /** Customer type */
  customerType: mysqlEnum("customerType", ["privat", "firma", "flotte"]).default("privat").notNull(),
  /** VAT number (USt-ID) for business customers */
  vatNumber: varchar("vatNumber", { length: 50 }).default("").notNull(),
  /** Payment terms */
  paymentTerms: varchar("paymentTerms", { length: 100 }).default("30 Tage netto").notNull(),
  /** Preferred contact method */
  preferredContact: mysqlEnum("preferredContact", ["telefon", "email", "whatsapp", "sms"]).default("telefon"),
  /** Gender: 1=female, 2=male, 0=unknown */
  gender: int("gender").default(0).notNull(),
  /** Street address */
  address: varchar("address", { length: 500 }).default("").notNull(),
  /** Address extra line */
  addressExtra: varchar("addressExtra", { length: 255 }).default("").notNull(),
  /** Postal code */
  zip: varchar("zip", { length: 20 }).default("").notNull(),
  /** City */
  city: varchar("city", { length: 255 }).default("").notNull(),
  /** Country code */
  country: varchar("country", { length: 10 }).default("CH").notNull(),
  /** Home phone */
  telHome: varchar("telHome", { length: 50 }).default("").notNull(),
  /** Office phone */
  telOffice: varchar("telOffice", { length: 50 }).default("").notNull(),
  /** Mobile phone */
  mobile: varchar("mobile", { length: 50 }).default("").notNull(),
  /** Email */
  email: varchar("email", { length: 320 }).default("").notNull(),
  /** Birthday as string (DD.MM.YYYY) */
  birthday: varchar("birthday", { length: 20 }).default("").notNull(),
  /** External customer number from legacy system */
  customerNumber: varchar("customerNumber", { length: 50 }).default("").notNull(),
  /** License plate (Kontrollschild) - extracted from notes or manual */
  licensePlate: varchar("licensePlate", { length: 50 }).default("").notNull(),
  /** Vehicle info */
  vehicleInfo: varchar("vehicleInfo", { length: 500 }).default("").notNull(),
  /** Notes / remarks */
  notes: text("notes"),
  /** Whether customer is active */
  isActive: boolean("isActive").default(true).notNull(),
  /** SMS preferences */
  smsConsent: boolean("smsConsent").default(true).notNull(),
  /** Email preferences */
  emailConsent: boolean("emailConsent").default(true).notNull(),
  /** Original creation date from legacy system */
  legacyCreatedAt: varchar("legacyCreatedAt", { length: 20 }).default("").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Customer = typeof customers.$inferSelect;
export type InsertCustomer = typeof customers.$inferInsert;

/**
 * Password reset tokens for staff login
 */
export const passwordResetTokens = mysqlTable("password_reset_tokens", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  token: varchar("token", { length: 255 }).notNull().unique(),
  expiresAt: timestamp("expiresAt").notNull(),
  usedAt: timestamp("usedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;

/**
 * Available permission keys:
 * - sms_senden: Can send SMS to customers
 * - whatsapp_senden: Can send WhatsApp to customers
 * - kunde_anlegen: Can create new customer records
 * - kunde_bearbeiten: Can edit customer records
 * - kunde_loeschen: Can delete customer records
 * - termine_verwalten: Can manage appointments (confirm, cancel, complete)
 * - einlagerung_verwalten: Can manage tire/wheel storage
 * - kampagnen_senden: Can create and send campaigns
 * - vorlagen_verwalten: Can manage message templates
 */

/**
 * Rela orders - tracks tire/wheel delivery orders from the Rela partner system
 */
export const relaOrders = mysqlTable("rela_orders", {
  id: int("id").autoincrement().primaryKey(),
  /** License plate used for the search */
  licensePlate: varchar("licensePlate", { length: 50 }).notNull(),
  /** Rela Reifenpass code (e.g. ALRK) */
  reifenpass: varchar("reifenpass", { length: 20 }).notNull(),
  /** Rela order number */
  orderNumber: varchar("orderNumber", { length: 50 }).default("").notNull(),
  /** Linked appointment ID (if auto-ordered) */
  appointmentId: int("appointmentId"),
  /** Linked customer ID */
  customerId: int("customerId"),
  /** Requested delivery date as UTC timestamp (ms) */
  deliveryDate: bigint("deliveryDate", { mode: "number" }).notNull(),
  /** Order status */
  status: mysqlEnum("status", ["bestellt", "geliefert", "storniert", "fehler"]).default("bestellt").notNull(),
  /** Whether this was an automatic order (from scheduler) */
  isAutomatic: boolean("isAutomatic").default(false).notNull(),
  /** Tire details as JSON (brand, profile, dimension, tread depth) */
  tireDetails: text("tireDetails"),
  /** Error message if order failed */
  errorMessage: text("errorMessage"),
  /** Who triggered the order (null = system/scheduler) */
  orderedBy: int("orderedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type RelaOrder = typeof relaOrders.$inferSelect;
export type InsertRelaOrder = typeof relaOrders.$inferInsert;

/**
 * Inca push log - tracks all booking pushes to the Inca Werkstattplaner
 */
export const incaPushLog = mysqlTable("inca_push_log", {
  id: int("id").autoincrement().primaryKey(),
  /** Linked appointment ID */
  appointmentId: int("appointmentId").notNull(),
  /** Customer name (denormalized for display) */
  customerName: varchar("customerName", { length: 255 }).notNull(),
  /** License plate */
  licensePlate: varchar("licensePlate", { length: 50 }).notNull(),
  /** Service type pushed */
  serviceType: mysqlEnum("serviceType", ["reifenmontage", "raedermontage"]).notNull(),
  /** Appointment date (YYYY-MM-DD) */
  appointmentDate: varchar("appointmentDate", { length: 10 }).notNull(),
  /** Time slot (HH:mm) */
  timeSlot: varchar("timeSlot", { length: 10 }).notNull(),
  /** Whether the push was successful */
  success: boolean("success").default(false).notNull(),
  /** HTTP status code from Inca */
  httpStatus: int("httpStatus").default(0).notNull(),
  /** Raw response from Inca */
  incaResponse: varchar("incaResponse", { length: 50 }).default("").notNull(),
  /** Error message if push failed */
  errorMessage: text("errorMessage"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type IncaPushLog = typeof incaPushLog.$inferSelect;
export type InsertIncaPushLog = typeof incaPushLog.$inferInsert;

// ═══════════════════════════════════════════════════════════════════════════
// Phase 1 DMS Tables
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Vehicles - dedicated vehicle master data linked to customers
 */
export const vehicles = mysqlTable("vehicles", {
  id: int("id").autoincrement().primaryKey(),
  /** Owner customer ID */
  customerId: int("customerId").notNull(),
  /** Vehicle identification number (Fahrgestellnummer) */
  vin: varchar("vin", { length: 20 }).default("").notNull(),
  /** License plate (Kontrollschild) */
  licensePlate: varchar("licensePlate", { length: 20 }).default("").notNull(),
  /** Brand (Marke) e.g. BMW, VW, Mercedes */
  brand: varchar("brand", { length: 100 }).default("").notNull(),
  /** Model e.g. 320d, Golf, C-Klasse */
  model: varchar("model", { length: 100 }).default("").notNull(),
  /** Type/variant e.g. Limousine, Kombi, SUV */
  variant: varchar("variant", { length: 100 }).default("").notNull(),
  /** Year of first registration (Erstzulassung) */
  firstRegistration: varchar("firstRegistration", { length: 10 }).default("").notNull(),
  /** Color */
  color: varchar("color", { length: 50 }).default("").notNull(),
  /** Fuel type: benzin, diesel, elektro, hybrid, gas */
  fuelType: varchar("fuelType", { length: 50 }).default("").notNull(),
  /** Transmission: manuell, automatik */
  transmission: varchar("transmission", { length: 50 }).default("").notNull(),
  /** Engine displacement in ccm */
  displacement: int("displacement").default(0).notNull(),
  /** Power in kW */
  powerKw: int("powerKw").default(0).notNull(),
  /** Power in PS */
  powerPs: int("powerPs").default(0).notNull(),
  /** Current mileage in km */
  mileage: int("mileage").default(0).notNull(),
  /** Next MFK date (Motorfahrzeugkontrolle) */
  nextMfk: varchar("nextMfk", { length: 10 }).default("").notNull(),
  /** Vehicle type code (Typengenehmigung) */
  typeApproval: varchar("typeApproval", { length: 50 }).default("").notNull(),
  /** Weight in kg */
  weight: int("weight").default(0).notNull(),
  /** Insurance company */
  insurance: varchar("insurance", { length: 255 }).default("").notNull(),
  /** Insurance policy number */
  insurancePolicy: varchar("insurancePolicy", { length: 100 }).default("").notNull(),
  /** URL of scanned vehicle registration document */
  registrationDocUrl: text("registrationDocUrl"),
  /** Notes */
  notes: text("notes"),
  /** Whether vehicle is active */
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Vehicle = typeof vehicles.$inferSelect;
export type InsertVehicle = typeof vehicles.$inferInsert;

/**
 * Contact history - all interactions with a customer
 */
export const contactHistory = mysqlTable("contact_history", {
  id: int("id").autoincrement().primaryKey(),
  /** Customer ID */
  customerId: int("customerId").notNull(),
  /** Contact type */
  contactType: mysqlEnum("contactType", ["anruf", "email", "whatsapp", "sms", "besuch", "notiz"]).notNull(),
  /** Direction: eingehend or ausgehend */
  direction: mysqlEnum("direction", ["eingehend", "ausgehend"]).default("ausgehend").notNull(),
  /** Subject/summary */
  subject: varchar("subject", { length: 500 }).default("").notNull(),
  /** Content/notes */
  content: text("content"),
  /** Who made the contact */
  userId: int("userId"),
  /** User name (denormalized) */
  userName: varchar("userName", { length: 255 }).default("").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ContactHistory = typeof contactHistory.$inferSelect;
export type InsertContactHistory = typeof contactHistory.$inferInsert;

/**
 * Quotations (Offerten) - digital quotes sent to customers with acceptance link
 */
export const quotations = mysqlTable("quotations", {
  id: int("id").autoincrement().primaryKey(),
  /** Quotation number (e.g. OFF-2026-0001) */
  quotationNumber: varchar("quotationNumber", { length: 50 }).notNull(),
  /** Customer ID */
  customerId: int("customerId").notNull(),
  /** Vehicle ID (optional) */
  vehicleId: int("vehicleId"),
  /** Title/subject */
  title: varchar("title", { length: 500 }).notNull(),
  /** Description/notes for the customer */
  description: text("description"),
  /** Internal notes (not visible to customer) */
  internalNotes: text("internalNotes"),
  /** Status workflow */
  status: mysqlEnum("status", ["entwurf", "gesendet", "akzeptiert", "abgelehnt", "abgelaufen", "storniert"]).default("entwurf").notNull(),
  /** Unique token for customer access link */
  accessToken: varchar("accessToken", { length: 64 }).notNull().unique(),
  /** Subtotal before tax (in Rappen/cents) */
  subtotal: int("subtotal").default(0).notNull(),
  /** MwSt rate (e.g. 8.1) */
  vatRate: varchar("vatRate", { length: 10 }).default("8.1").notNull(),
  /** MwSt amount (in Rappen/cents) */
  vatAmount: int("vatAmount").default(0).notNull(),
  /** Discount in percent */
  discountPercent: varchar("discountPercent", { length: 10 }).default("0").notNull(),
  /** Discount amount (in Rappen/cents) */
  discountAmount: int("discountAmount").default(0).notNull(),
  /** Total amount including tax (in Rappen/cents) */
  total: int("total").default(0).notNull(),
  /** Hourly rate in Rappen (default: 18964 = CHF 189.64) */
  hourlyRate: int("hourlyRate").default(18964).notNull(),
  /** Valid until date */
  validUntil: timestamp("validUntil"),
  /** When the customer accepted/rejected */
  respondedAt: timestamp("respondedAt"),
  /** Customer response note */
  customerResponse: text("customerResponse"),
  /** Digital signature data (base64 PNG) */
  signatureData: text("signatureData"),
  /** Signer name (typed by customer) */
  signerName: varchar("signerName", { length: 255 }),
  /** When the signature was captured */
  signedAt: timestamp("signedAt"),
  /** When the quotation was sent to the customer */
  sentAt: timestamp("sentAt"),
  /** How it was sent */
  sentVia: mysqlEnum("sentVia", ["email", "whatsapp", "sms", "link"]),
  /** Created by user ID */
  createdBy: int("createdBy").notNull(),
  /** Linked work order ID (if converted) */
  workOrderId: int("workOrderId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Quotation = typeof quotations.$inferSelect;
export type InsertQuotation = typeof quotations.$inferInsert;

/**
 * Quotation items (Offerten-Positionen)
 */
export const quotationItems = mysqlTable("quotation_items", {
  id: int("id").autoincrement().primaryKey(),
  /** Parent quotation */
  quotationId: int("quotationId").notNull(),
  /** Position number for ordering */
  position: int("position").default(0).notNull(),
  /** Item type */
  itemType: mysqlEnum("itemType", ["arbeit", "material", "fremdleistung"]).notNull(),
  /** Description */
  description: varchar("description", { length: 1000 }).notNull(),
  /** Quantity (e.g. hours for arbeit, pieces for material) */
  quantity: varchar("quantity", { length: 20 }).default("1").notNull(),
  /** Unit (e.g. Std., Stk., Psch.) */
  unit: varchar("unit", { length: 20 }).default("Stk.").notNull(),
  /** Unit price in Rappen/cents */
  unitPrice: int("unitPrice").default(0).notNull(),
  /** Total price for this item in Rappen/cents */
  totalPrice: int("totalPrice").default(0).notNull(),
  /** Labor time in minutes (for arbeit type, used for Richtzeit comparison) */
  laborMinutes: int("laborMinutes").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type QuotationItem = typeof quotationItems.$inferSelect;
export type InsertQuotationItem = typeof quotationItems.$inferInsert;

/**
 * Work orders (Aufträge) - the core workshop document
 */
export const workOrders = mysqlTable("work_orders", {
  id: int("id").autoincrement().primaryKey(),
  /** Work order number (e.g. AUF-2026-0001) */
  orderNumber: varchar("orderNumber", { length: 50 }).notNull(),
  /** Customer ID */
  customerId: int("customerId").notNull(),
  /** Vehicle ID */
  vehicleId: int("vehicleId"),
  /** Source quotation ID (if created from quotation) */
  quotationId: int("quotationId"),
  /** Source appointment ID (if created from booking) */
  appointmentId: int("appointmentId"),
  /** Title/subject */
  title: varchar("title", { length: 500 }).notNull(),
  /** Description of work to be done */
  description: text("description"),
  /** Internal notes */
  internalNotes: text("internalNotes"),
  /** Status workflow */
  status: mysqlEnum("status", ["offen", "in_arbeit", "wartet_auf_teile", "fertig", "abgeholt", "storniert"]).default("offen").notNull(),
  /** Priority */
  priority: mysqlEnum("priority", ["normal", "hoch", "dringend"]).default("normal").notNull(),
  /** Assigned employee user ID */
  assignedTo: int("assignedTo"),
  /** Vehicle mileage at intake */
  mileageIn: int("mileageIn").default(0).notNull(),
  /** Vehicle mileage at delivery */
  mileageOut: int("mileageOut").default(0).notNull(),
  /** Planned start date as UTC timestamp (ms) */
  plannedStart: bigint("plannedStart", { mode: "number" }),
  /** Planned end date as UTC timestamp (ms) */
  plannedEnd: bigint("plannedEnd", { mode: "number" }),
  /** Actual start date as UTC timestamp (ms) */
  actualStart: bigint("actualStart", { mode: "number" }),
  /** Actual end date as UTC timestamp (ms) */
  actualEnd: bigint("actualEnd", { mode: "number" }),
  /** Subtotal before tax (in Rappen/cents) */
  subtotal: int("subtotal").default(0).notNull(),
  /** MwSt rate */
  vatRate: varchar("vatRate", { length: 10 }).default("8.1").notNull(),
  /** MwSt amount (in Rappen/cents) */
  vatAmount: int("vatAmount").default(0).notNull(),
  /** Discount percent */
  discountPercent: varchar("discountPercent", { length: 10 }).default("0").notNull(),
  /** Discount amount (in Rappen/cents) */
  discountAmount: int("discountAmount").default(0).notNull(),
  /** Total amount (in Rappen/cents) */
  total: int("total").default(0).notNull(),
  /** Hourly rate in Rappen */
  hourlyRate: int("hourlyRate").default(18964).notNull(),
  /** Created by user ID */
  createdBy: int("createdBy").notNull(),
  /** Linked invoice ID (if invoiced) */
  invoiceId: int("invoiceId"),
  /** QR token for workshop card scanning */
  qrToken: varchar("qrToken", { length: 64 }),
  /** Whether customer used key drop (Schlüsseleinwurf / 24h Annahme) */
  isKeyDrop: boolean("isKeyDrop").default(false).notNull(),
  /** Customer signature data (base64 or null) */
  customerSignature: text("customerSignature"),
  /** Whether the digital order confirmation was set by Kundendienst */
  isConfirmedByService: boolean("isConfirmedByService").default(false).notNull(),
  /** Total manufacturer target time in minutes for all positions */
  targetMinutesTotal: int("targetMinutesTotal").default(0).notNull(),
  /** Actual total work time in minutes (sum of all time logs) */
  actualMinutesTotal: int("actualMinutesTotal").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type WorkOrder = typeof workOrders.$inferSelect;
export type InsertWorkOrder = typeof workOrders.$inferInsert;

/**
 * Work order items (Auftrags-Positionen)
 */
export const workOrderItems = mysqlTable("work_order_items", {
  id: int("id").autoincrement().primaryKey(),
  /** Parent work order */
  workOrderId: int("workOrderId").notNull(),
  /** Position number for ordering */
  position: int("position").default(0).notNull(),
  /** Item type */
  itemType: mysqlEnum("itemType", ["arbeit", "material", "fremdleistung"]).notNull(),
  /** Source of this item */
  source: mysqlEnum("source", ["stammdaten", "freiposition", "lieferant", "werkstattdb"]).default("freiposition").notNull(),
  /** Reference to service catalog item (if source=stammdaten) */
  catalogItemId: int("catalogItemId"),
  /** Supplier name (if source=lieferant) */
  supplierName: varchar("supplierName", { length: 100 }).default("").notNull(),
  /** Article number (if source=lieferant or stammdaten) */
  articleNumber: varchar("articleNumber", { length: 100 }).default("").notNull(),
  /** Description */
  description: varchar("description", { length: 1000 }).notNull(),
  /** Quantity */
  quantity: varchar("quantity", { length: 20 }).default("1").notNull(),
  /** Unit */
  unit: varchar("unit", { length: 20 }).default("Stk.").notNull(),
  /** Unit price in Rappen/cents */
  unitPrice: int("unitPrice").default(0).notNull(),
  /** Total price in Rappen/cents */
  totalPrice: int("totalPrice").default(0).notNull(),
  /** Labor time in minutes */
  laborMinutes: int("laborMinutes").default(0).notNull(),
  /** Manufacturer target time in minutes (Hersteller-Vorgabezeit) */
  targetMinutes: int("targetMinutes").default(0).notNull(),
  /** Whether this item is completed */
  isCompleted: boolean("isCompleted").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type WorkOrderItem = typeof workOrderItems.$inferSelect;;
export type InsertWorkOrderItem = typeof workOrderItems.$inferInsert;

/**
 * Work order photos (Auftrags-Fotos) - Annahme-App photo documentation
 */
export const workOrderPhotos = mysqlTable("work_order_photos", {
  id: int("id").autoincrement().primaryKey(),
  /** Parent work order */
  workOrderId: int("workOrderId").notNull(),
  /** Photo category */
  category: mysqlEnum("category", ["annahme", "befund", "erledigt"]).default("annahme").notNull(),
  /** Photo URL (S3) */
  photoUrl: text("photoUrl").notNull(),
  /** Storage key for S3 */
  storageKey: varchar("storageKey", { length: 500 }).default("").notNull(),
  /** Caption/description */
  caption: varchar("caption", { length: 500 }).default("").notNull(),
  /** Who took the photo */
  takenBy: int("takenBy"),
  /** User name (denormalized) */
  takenByName: varchar("takenByName", { length: 255 }).default("").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type WorkOrderPhoto = typeof workOrderPhotos.$inferSelect;
export type InsertWorkOrderPhoto = typeof workOrderPhotos.$inferInsert;

/**
 * Invoices (Rechnungen) - generated from work orders
 */
export const invoices = mysqlTable("invoices", {
  id: int("id").autoincrement().primaryKey(),
  /** Invoice number (e.g. RE-2026-0001) */
  invoiceNumber: varchar("invoiceNumber", { length: 50 }).notNull(),
  /** Payment link token for online payment */
  paymentLinkToken: varchar("paymentLinkToken", { length: 64 }).default("").notNull(),
  /** Customer ID */
  customerId: int("customerId").notNull(),
  /** Vehicle ID (optional) */
  vehicleId: int("vehicleId"),
  /** Source work order ID */
  workOrderId: int("workOrderId"),
  /** Title/subject */
  title: varchar("title", { length: 500 }).notNull(),
  /** Description/notes */
  description: text("description"),
  /** Status */
  status: mysqlEnum("status", ["entwurf", "versendet", "bezahlt", "ueberfaellig", "teilbezahlt", "storniert"]).default("entwurf").notNull(),
  /** Subtotal before tax (in Rappen/cents) */
  subtotal: int("subtotal").default(0).notNull(),
  /** MwSt rate */
  vatRate: varchar("vatRate", { length: 10 }).default("8.1").notNull(),
  /** MwSt amount (in Rappen/cents) */
  vatAmount: int("vatAmount").default(0).notNull(),
  /** Discount percent */
  discountPercent: varchar("discountPercent", { length: 10 }).default("0").notNull(),
  /** Discount amount (in Rappen/cents) */
  discountAmount: int("discountAmount").default(0).notNull(),
  /** Total amount (in Rappen/cents) */
  total: int("total").default(0).notNull(),
  /** Amount paid so far (in Rappen/cents) */
  paidAmount: int("paidAmount").default(0).notNull(),
  /** Invoice date */
  invoiceDate: timestamp("invoiceDate").defaultNow().notNull(),
  /** Due date */
  dueDate: timestamp("dueDate"),
  /** Payment terms (e.g. "30 Tage netto") */
  paymentTerms: varchar("paymentTerms", { length: 100 }).default("30 Tage netto").notNull(),
  /** When the invoice was sent */
  sentAt: timestamp("sentAt"),
  /** How it was sent */
  sentVia: mysqlEnum("sentVia", ["email", "whatsapp", "post", "hand"]),
  /** When payment was received */
  paidAt: timestamp("paidAt"),
  /** Payment method */
  paymentMethod: varchar("paymentMethod", { length: 50 }).default("").notNull(),
  /** Swiss QR reference number */
  qrReference: varchar("qrReference", { length: 30 }).default("").notNull(),
  /** IBAN for QR-Bill */
  iban: varchar("iban", { length: 34 }).default("").notNull(),
  /** PDF URL (S3) */
  pdfUrl: text("pdfUrl"),
  /** Created by user ID */
  createdBy: int("createdBy").notNull(),
  /** Reminder count */
  reminderCount: int("reminderCount").default(0).notNull(),
  /** Last reminder sent */
  lastReminderAt: timestamp("lastReminderAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Invoice = typeof invoices.$inferSelect;
export type InsertInvoice = typeof invoices.$inferInsert;

/**
 * Invoice items (Rechnungs-Positionen)
 */
export const invoiceItems = mysqlTable("invoice_items", {
  id: int("id").autoincrement().primaryKey(),
  /** Parent invoice */
  invoiceId: int("invoiceId").notNull(),
  /** Position number */
  position: int("position").default(0).notNull(),
  /** Item type */
  itemType: mysqlEnum("itemType", ["arbeit", "material", "fremdleistung"]).notNull(),
  /** Description */
  description: varchar("description", { length: 1000 }).notNull(),
  /** Quantity */
  quantity: varchar("quantity", { length: 20 }).default("1").notNull(),
  /** Unit */
  unit: varchar("unit", { length: 20 }).default("Stk.").notNull(),
  /** Unit price in Rappen/cents */
  unitPrice: int("unitPrice").default(0).notNull(),
  /** Total price in Rappen/cents */
  totalPrice: int("totalPrice").default(0).notNull(),
  /** Labor time in minutes */
  laborMinutes: int("laborMinutes").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type InvoiceItem = typeof invoiceItems.$inferSelect;
export type InsertInvoiceItem = typeof invoiceItems.$inferInsert;

/**
 * Document number sequences - auto-incrementing numbers for quotations, work orders, invoices
 */
export const documentSequences = mysqlTable("document_sequences", {
  id: int("id").autoincrement().primaryKey(),
  /** Document type: quotation, workorder, invoice */
  documentType: varchar("documentType", { length: 50 }).notNull().unique(),
  /** Current sequence number */
  currentNumber: int("currentNumber").default(0).notNull(),
  /** Prefix (e.g. OFF, AUF, RE) */
  prefix: varchar("prefix", { length: 10 }).notNull(),
  /** Year */
  year: int("year").notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type DocumentSequence = typeof documentSequences.$inferSelect;
export type InsertDocumentSequence = typeof documentSequences.$inferInsert;

// ═══════════════════════════════════════════════════════════════════════════
// Phase 2 DMS Tables
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Time entries - employee time tracking (Zeiterfassung)
 */
export const timeEntries = mysqlTable("time_entries", {
  id: int("id").autoincrement().primaryKey(),
  /** Employee user ID */
  userId: int("userId").notNull(),
  /** Linked work order (optional) */
  workOrderId: int("workOrderId"),
  /** Entry type */
  entryType: mysqlEnum("entryType", ["arbeit", "pause", "fahrt", "reinigung", "verwaltung"]).default("arbeit").notNull(),
  /** Start time as UTC timestamp (ms) */
  startTime: bigint("startTime", { mode: "number" }).notNull(),
  /** End time as UTC timestamp (ms) - null if still running */
  endTime: bigint("endTime", { mode: "number" }),
  /** Break duration in minutes */
  breakMinutes: int("breakMinutes").default(0).notNull(),
  /** Description of work performed */
  description: varchar("description", { length: 500 }).default("").notNull(),
  /** Whether this entry was auto-created from QR scan */
  isQrScan: boolean("isQrScan").default(false).notNull(),
  /** Richtzeit (target time) in minutes from HaynesPro/AutoData */
  targetMinutes: int("targetMinutes").default(0).notNull(),
  /** Notes */
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type TimeEntry = typeof timeEntries.$inferSelect;
export type InsertTimeEntry = typeof timeEntries.$inferInsert;

/**
 * Inventory items - parts and materials stock (Lagerbewirtschaftung)
 */
export const inventoryItems = mysqlTable("inventory_items", {
  id: int("id").autoincrement().primaryKey(),
  /** Article number (Artikelnummer) */
  artikelNr: varchar("artikelNr", { length: 50 }).notNull(),
  /** Item name */
  name: varchar("name", { length: 255 }).notNull(),
  /** Description */
  description: text("description"),
  /** Category (e.g. Bremsen, Filter, Öl, Reifen, Werkzeug) */
  category: varchar("category", { length: 100 }).default("Allgemein").notNull(),
  /** Unit of measure (Stk., Liter, Meter, kg) */
  unit: varchar("unit", { length: 20 }).default("Stk.").notNull(),
  /** Purchase price in Rappen/cents (Einkaufspreis) */
  purchasePrice: int("purchasePrice").default(0).notNull(),
  /** Selling price in Rappen/cents (Verkaufspreis) */
  sellingPrice: int("sellingPrice").default(0).notNull(),
  /** Current stock quantity */
  stock: int("stock").default(0).notNull(),
  /** Minimum stock level (Mindestbestand) */
  minStock: int("minStock").default(0).notNull(),
  /** Maximum stock level (Maximalbestand) */
  maxStock: int("maxStock").default(0).notNull(),
  /** Storage location (Lagerort) */
  location: varchar("location", { length: 100 }).default("").notNull(),
  /** Preferred supplier ID */
  supplierId: int("supplierId"),
  /** Supplier article number */
  supplierArtikelNr: varchar("supplierArtikelNr", { length: 100 }).default("").notNull(),
  /** Barcode / EAN */
  barcode: varchar("barcode", { length: 50 }).default("").notNull(),
  /** TecDoc article number */
  tecDocNr: varchar("tecDocNr", { length: 50 }).default("").notNull(),
  /** OE number (Original Equipment) */
  oeNumber: varchar("oeNumber", { length: 100 }).default("").notNull(),
  /** Whether item is active */
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type InventoryItem = typeof inventoryItems.$inferSelect;
export type InsertInventoryItem = typeof inventoryItems.$inferInsert;

/**
 * Inventory movements - stock in/out tracking (Lagerbewegungen)
 */
export const inventoryMovements = mysqlTable("inventory_movements", {
  id: int("id").autoincrement().primaryKey(),
  /** Inventory item ID */
  itemId: int("itemId").notNull(),
  /** Movement type */
  movementType: mysqlEnum("movementType", ["eingang", "ausgang", "korrektur", "retoure", "inventur"]).notNull(),
  /** Quantity (positive for in, negative for out) */
  quantity: int("quantity").notNull(),
  /** Stock level after this movement */
  stockAfter: int("stockAfter").default(0).notNull(),
  /** Reference (e.g. Lieferschein-Nr., Auftrags-Nr.) */
  reference: varchar("reference", { length: 255 }).default("").notNull(),
  /** Linked work order ID (for ausgang) */
  workOrderId: int("workOrderId"),
  /** Linked supplier order ID (for eingang) */
  supplierOrderId: int("supplierOrderId"),
  /** Unit price at time of movement (Rappen) */
  unitPrice: int("unitPrice").default(0).notNull(),
  /** Notes */
  notes: text("notes"),
  /** Who performed the movement */
  userId: int("userId"),
  /** User name (denormalized) */
  userName: varchar("userName", { length: 255 }).default("").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type InventoryMovement = typeof inventoryMovements.$inferSelect;
export type InsertInventoryMovement = typeof inventoryMovements.$inferInsert;

/**
 * Workshop resources - lifts, workstations, special tools (Werkstattressourcen)
 */
export const workshopResources = mysqlTable("workshop_resources", {
  id: int("id").autoincrement().primaryKey(),
  /** Resource name (e.g. "Hebebühne 1", "Arbeitsplatz A") */
  name: varchar("name", { length: 255 }).notNull(),
  /** Resource type */
  resourceType: mysqlEnum("resourceType", ["hebebuehne", "arbeitsplatz", "spezialwerkzeug", "diagnose", "lackierkabine"]).notNull(),
  /** Current status */
  status: mysqlEnum("status", ["verfuegbar", "belegt", "wartung", "defekt"]).default("verfuegbar").notNull(),
  /** Description/notes */
  description: text("description"),
  /** Sort order for display */
  sortOrder: int("sortOrder").default(0).notNull(),
  /** Whether resource is active */
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type WorkshopResource = typeof workshopResources.$inferSelect;
export type InsertWorkshopResource = typeof workshopResources.$inferInsert;

/**
 * Workshop slots - scheduled work on resources (Werkstattplanung)
 */
export const workshopSlots = mysqlTable("workshop_slots", {
  id: int("id").autoincrement().primaryKey(),
  /** Resource ID */
  resourceId: int("resourceId").notNull(),
  /** Work order ID */
  workOrderId: int("workOrderId"),
  /** Assigned mechanic user ID */
  mechanicId: int("mechanicId"),
  /** Mechanic name (denormalized) */
  mechanicName: varchar("mechanicName", { length: 255 }).default("").notNull(),
  /** Start time as UTC timestamp (ms) */
  startTime: bigint("startTime", { mode: "number" }).notNull(),
  /** End time as UTC timestamp (ms) */
  endTime: bigint("endTime", { mode: "number" }).notNull(),
  /** Title/description */
  title: varchar("title", { length: 500 }).default("").notNull(),
  /** Status */
  status: mysqlEnum("status", ["geplant", "aktiv", "abgeschlossen", "storniert"]).default("geplant").notNull(),
  /** Color for calendar display */
  color: varchar("color", { length: 20 }).default("#3b82f6").notNull(),
  /** Notes */
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type WorkshopSlot = typeof workshopSlots.$inferSelect;
export type InsertWorkshopSlot = typeof workshopSlots.$inferInsert;

/**
 * Suppliers - external parts and service providers (Lieferanten)
 */
export const suppliers = mysqlTable("suppliers", {
  id: int("id").autoincrement().primaryKey(),
  /** Supplier name */
  name: varchar("name", { length: 255 }).notNull(),
  /** Supplier type/category */
  supplierType: mysqlEnum("supplierType", [
    "teilelieferant", "oe_teile", "werkstattdaten", "kalkulation",
    "teilekatalog", "werkstattbedarf", "schmierstoffe", "werkstattnetz", "grosshandel"
  ]).default("teilelieferant").notNull(),
  /** Website URL */
  website: varchar("website", { length: 500 }).default("").notNull(),
  /** API base URL (if applicable) */
  apiUrl: varchar("apiUrl", { length: 500 }).default("").notNull(),
  /** Logo URL (CDN) */
  logoUrl: text("logoUrl"),
  /** Short description */
  description: text("description"),
  /** Connection status */
  connectionStatus: mysqlEnum("connectionStatus", ["nicht_konfiguriert", "konfiguriert", "verbunden", "fehler"]).default("nicht_konfiguriert").notNull(),
  /** Encrypted credentials JSON (username, password, apiKey, etc.) */
  credentials: text("credentials"),
  /** Last successful connection test */
  lastConnectionTest: timestamp("lastConnectionTest"),
  /** Customer/account number at this supplier */
  accountNumber: varchar("accountNumber", { length: 100 }).default("").notNull(),
  /** Contact person at supplier */
  contactPerson: varchar("contactPerson", { length: 255 }).default("").notNull(),
  /** Contact email */
  contactEmail: varchar("contactEmail", { length: 320 }).default("").notNull(),
  /** Contact phone */
  contactPhone: varchar("contactPhone", { length: 50 }).default("").notNull(),
  /** Sort order for display */
  sortOrder: int("sortOrder").default(0).notNull(),
  /** Whether supplier is active */
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Supplier = typeof suppliers.$inferSelect;
export type InsertSupplier = typeof suppliers.$inferInsert;

/**
 * Supplier orders - parts ordered from suppliers (Lieferantenbestellungen)
 */
export const supplierOrders = mysqlTable("supplier_orders", {
  id: int("id").autoincrement().primaryKey(),
  /** Supplier ID */
  supplierId: int("supplierId").notNull(),
  /** Linked work order ID (optional) */
  workOrderId: int("workOrderId"),
  /** Order number at supplier */
  supplierOrderNumber: varchar("supplierOrderNumber", { length: 100 }).default("").notNull(),
  /** Our internal order reference */
  internalReference: varchar("internalReference", { length: 100 }).default("").notNull(),
  /** Order status */
  status: mysqlEnum("status", ["entwurf", "bestellt", "bestaetigt", "versendet", "geliefert", "teilgeliefert", "storniert"]).default("entwurf").notNull(),
  /** Total amount in Rappen/cents */
  totalAmount: int("totalAmount").default(0).notNull(),
  /** Order date as UTC timestamp (ms) */
  orderDate: bigint("orderDate", { mode: "number" }),
  /** Expected delivery date as UTC timestamp (ms) */
  expectedDelivery: bigint("expectedDelivery", { mode: "number" }),
  /** Actual delivery date as UTC timestamp (ms) */
  actualDelivery: bigint("actualDelivery", { mode: "number" }),
  /** Delivery note number (Lieferschein-Nr.) */
  deliveryNote: varchar("deliveryNote", { length: 100 }).default("").notNull(),
  /** Notes */
  notes: text("notes"),
  /** Who placed the order */
  orderedBy: int("orderedBy"),
  /** User name (denormalized) */
  orderedByName: varchar("orderedByName", { length: 255 }).default("").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type SupplierOrder = typeof supplierOrders.$inferSelect;
export type InsertSupplierOrder = typeof supplierOrders.$inferInsert;

/**
 * Supplier order items - individual items in a supplier order
 */
export const supplierOrderItems = mysqlTable("supplier_order_items", {
  id: int("id").autoincrement().primaryKey(),
  /** Parent supplier order */
  supplierOrderId: int("supplierOrderId").notNull(),
  /** Inventory item ID (if linked) */
  inventoryItemId: int("inventoryItemId"),
  /** Article number */
  artikelNr: varchar("artikelNr", { length: 100 }).notNull(),
  /** Description */
  description: varchar("description", { length: 500 }).notNull(),
  /** Quantity ordered */
  quantity: int("quantity").default(1).notNull(),
  /** Quantity received */
  quantityReceived: int("quantityReceived").default(0).notNull(),
  /** Unit */
  unit: varchar("unit", { length: 20 }).default("Stk.").notNull(),
  /** Unit price in Rappen/cents */
  unitPrice: int("unitPrice").default(0).notNull(),
  /** Total price in Rappen/cents */
  totalPrice: int("totalPrice").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type SupplierOrderItem = typeof supplierOrderItems.$inferSelect;
export type InsertSupplierOrderItem = typeof supplierOrderItems.$inferInsert;


// ═══════════════════════════════════════════════════════════════════════════════
// Phase 5: Debitoren, Kassensystem, MwSt
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Payment records - individual payment entries linked to invoices
 */
export const paymentRecords = mysqlTable("payment_records", {
  id: int("id").autoincrement().primaryKey(),
  /** Linked invoice ID */
  invoiceId: int("invoiceId").notNull(),
  /** Customer ID (denormalized for quick queries) */
  customerId: int("customerId").notNull(),
  /** Amount paid in Rappen/cents */
  amount: int("amount").notNull(),
  /** Payment date */
  paymentDate: timestamp("paymentDate").defaultNow().notNull(),
  /** Payment method */
  paymentMethod: mysqlEnum("paymentMethod", ["ueberweisung", "bar", "karte", "twint", "lsv", "sonstige"]).default("ueberweisung").notNull(),
  /** Bank reference / transaction ID */
  bankReference: varchar("bankReference", { length: 200 }).default("").notNull(),
  /** Notes */
  notes: text("notes"),
  /** Who recorded this payment */
  recordedBy: int("recordedBy").notNull(),
  /** Source: manual, csv_import, pos */
  source: mysqlEnum("source", ["manual", "csv_import", "pos"]).default("manual").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PaymentRecord = typeof paymentRecords.$inferSelect;
export type InsertPaymentRecord = typeof paymentRecords.$inferInsert;

/**
 * Dunning records - tracks reminder/dunning history per invoice
 */
export const dunningRecords = mysqlTable("dunning_records", {
  id: int("id").autoincrement().primaryKey(),
  /** Linked invoice ID */
  invoiceId: int("invoiceId").notNull(),
  /** Customer ID */
  customerId: int("customerId").notNull(),
  /** Dunning level (1, 2, 3) */
  level: int("level").notNull(),
  /** Dunning fee in Rappen/cents */
  fee: int("fee").default(0).notNull(),
  /** Due date for this dunning */
  dueDate: timestamp("dueDate").notNull(),
  /** Status */
  status: mysqlEnum("status", ["erstellt", "versendet", "bezahlt", "eskaliert"]).default("erstellt").notNull(),
  /** How it was sent */
  sentVia: mysqlEnum("sentVia", ["email", "post", "hand"]),
  /** Sent at */
  sentAt: timestamp("sentAt"),
  /** Notes */
  notes: text("notes"),
  /** Created by user */
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type DunningRecord = typeof dunningRecords.$inferSelect;
export type InsertDunningRecord = typeof dunningRecords.$inferInsert;

/**
 * POS transactions - cash register / point-of-sale transactions
 */
export const posTransactions = mysqlTable("pos_transactions", {
  id: int("id").autoincrement().primaryKey(),
  /** Linked invoice ID (optional) */
  invoiceId: int("invoiceId"),
  /** Customer ID (optional for walk-in) */
  customerId: int("customerId"),
  /** Transaction type */
  transactionType: mysqlEnum("transactionType", ["zahlung", "rueckerstattung", "storno"]).default("zahlung").notNull(),
  /** Payment method */
  paymentMethod: mysqlEnum("paymentMethod", ["bar", "karte", "twint", "ueberweisung", "gemischt"]).default("bar").notNull(),
  /** Amount in Rappen/cents */
  amount: int("amount").notNull(),
  /** Cash given (for change calculation, in Rappen) */
  cashGiven: int("cashGiven").default(0).notNull(),
  /** Change returned in Rappen */
  changeReturned: int("changeReturned").default(0).notNull(),
  /** Terminal ID / device name */
  terminalId: varchar("terminalId", { length: 100 }).default("").notNull(),
  /** External transaction reference (terminal receipt number) */
  externalRef: varchar("externalRef", { length: 200 }).default("").notNull(),
  /** Description */
  description: varchar("description", { length: 500 }).default("").notNull(),
  /** Status */
  status: mysqlEnum("status", ["abgeschlossen", "storniert", "ausstehend"]).default("abgeschlossen").notNull(),
  /** Cashier user ID */
  cashierId: int("cashierId").notNull(),
  /** Transaction date */
  transactionDate: timestamp("transactionDate").defaultNow().notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PosTransaction = typeof posTransactions.$inferSelect;
export type InsertPosTransaction = typeof posTransactions.$inferInsert;

/**
 * VAT periods - MwSt-Abrechnungsperioden
 */
export const vatPeriods = mysqlTable("vat_periods", {
  id: int("id").autoincrement().primaryKey(),
  /** Period type */
  periodType: mysqlEnum("periodType", ["quartal", "halbjahr", "jahr"]).default("quartal").notNull(),
  /** Year */
  year: int("year").notNull(),
  /** Period number (Q1=1, Q2=2, H1=1, H2=2, Jahr=1) */
  periodNumber: int("periodNumber").notNull(),
  /** Start date */
  startDate: timestamp("startDate").notNull(),
  /** End date */
  endDate: timestamp("endDate").notNull(),
  /** Revenue (Umsatz) in Rappen */
  revenue: int("revenue").default(0).notNull(),
  /** VAT collected (Umsatzsteuer) in Rappen */
  vatCollected: int("vatCollected").default(0).notNull(),
  /** Input VAT (Vorsteuer) from purchases in Rappen */
  inputVat: int("inputVat").default(0).notNull(),
  /** Net VAT payable (vatCollected - inputVat) in Rappen */
  netVat: int("netVat").default(0).notNull(),
  /** Status */
  status: mysqlEnum("status", ["offen", "berechnet", "eingereicht", "abgeschlossen"]).default("offen").notNull(),
  /** Submitted date */
  submittedAt: timestamp("submittedAt"),
  /** Notes */
  notes: text("notes"),
  /** Created by */
  createdBy: int("createdBy").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type VatPeriod = typeof vatPeriods.$inferSelect;
export type InsertVatPeriod = typeof vatPeriods.$inferInsert;

// ─── Phase 6: Parkplatzmanagement ───────────────────────────────────

export const parkingSpaces = mysqlTable("parking_spaces", {
  id: int("id").autoincrement().primaryKey(),
  number: varchar("number", { length: 20 }).notNull(),
  type: mysqlEnum("type", ["mietparkplatz", "depot", "kundenparkplatz"]).notNull().default("mietparkplatz"),
  status: mysqlEnum("status", ["frei", "vermietet", "reserviert", "gesperrt"]).notNull().default("frei"),
  location: varchar("location", { length: 100 }),
  notes: text("notes"),
  monthlyBaseCost: int("monthlyBaseCost").default(0), // in Rappen - Grundkosten für Gewinnberechnung
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const parkingContracts = mysqlTable("parking_contracts", {
  id: int("id").autoincrement().primaryKey(),
  parkingSpaceId: int("parkingSpaceId").notNull(),
  customerId: int("customerId"), // FK to customers
  tenantName: varchar("tenantName", { length: 255 }).notNull(),
  tenantPhone: varchar("tenantPhone", { length: 50 }),
  tenantEmail: varchar("tenantEmail", { length: 320 }),
  startDate: timestamp("startDate").notNull(),
  endDate: timestamp("endDate"), // null = unbefristet
  monthlyRent: int("monthlyRent").notNull(), // in Rappen
  deposit: int("deposit").default(0), // Kaution in Rappen
  depositPaid: boolean("depositPaid").default(false),
  nebenkosten: int("nebenkosten").default(0), // monatliche Nebenkosten in Rappen
  reinigungskosten: int("reinigungskosten").default(0), // monatliche Reinigung in Rappen
  status: mysqlEnum("status", ["aktiv", "gekuendigt", "beendet"]).notNull().default("aktiv"),
  kuendigungsDatum: timestamp("kuendigungsDatum"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const parkingPayments = mysqlTable("parking_payments", {
  id: int("id").autoincrement().primaryKey(),
  contractId: int("contractId").notNull(),
  parkingSpaceId: int("parkingSpaceId").notNull(),
  month: int("month").notNull(), // 1-12
  year: int("year").notNull(),
  rentAmount: int("rentAmount").notNull(), // in Rappen
  nebenkostenAmount: int("nebenkostenAmount").default(0),
  reinigungAmount: int("reinigungAmount").default(0),
  totalAmount: int("totalAmount").notNull(), // in Rappen
  status: mysqlEnum("status", ["offen", "bezahlt", "gemahnt"]).notNull().default("offen"),
  paidAt: timestamp("paidAt"),
  paymentMethod: varchar("paymentMethod", { length: 50 }),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

// ─── Phase 6: Firmeneinstellungen (für PDF) ─────────────────────────

export const companySettings = mysqlTable("company_settings", {
  id: int("id").autoincrement().primaryKey(),
  companyName: varchar("companyName", { length: 255 }).notNull().default("Züri Garage"),
  street: varchar("street", { length: 255 }),
  plz: varchar("plz", { length: 10 }),
  city: varchar("city", { length: 100 }),
  phone: varchar("phone", { length: 50 }),
  email: varchar("email", { length: 320 }),
  website: varchar("website", { length: 255 }),
  iban: varchar("iban", { length: 34 }),
  bankName: varchar("bankName", { length: 255 }),
  mwstNr: varchar("mwstNr", { length: 30 }), // CHE-xxx.xxx.xxx MWST
  logoUrl: text("logoUrl"),
  qrIban: varchar("qrIban", { length: 34 }), // QR-IBAN für Swiss QR-Bill
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

// ─── Phase 6: Mitarbeiter-Berechtigungen ────────────────────────────

export const employeePermissions = mysqlTable("employee_permissions", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  permission: varchar("permission", { length: 100 }).notNull(),
  granted: boolean("granted").notNull().default(true),
  grantedBy: int("grantedBy"), // who granted/revoked
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});


/**
 * Role Permissions - defines what each role can do per module
 */
export const rolePermissions = mysqlTable("role_permissions", {
  id: int("id").autoincrement().primaryKey(),
  role: varchar("role", { length: 50 }).notNull(),
  module: varchar("module", { length: 100 }).notNull(), // e.g. 'termine', 'rechnungen', 'lager', 'finanzen'
  canRead: boolean("canRead").default(false).notNull(),
  canWrite: boolean("canWrite").default(false).notNull(),
  canDelete: boolean("canDelete").default(false).notNull(),
  canExport: boolean("canExport").default(false).notNull(),
});
export type RolePermission = typeof rolePermissions.$inferSelect;

/**
 * Login Attempts - tracks failed login attempts for rate limiting
 */
export const loginAttempts = mysqlTable("login_attempts", {
  id: int("id").autoincrement().primaryKey(),
  email: varchar("email", { length: 320 }).notNull(),
  ipAddress: varchar("ipAddress", { length: 45 }),
  success: boolean("success").default(false).notNull(),
  attemptedAt: timestamp("attemptedAt").defaultNow().notNull(),
  /** User agent for forensics */
  userAgent: text("userAgent"),
});
export type LoginAttempt = typeof loginAttempts.$inferSelect;

/**
 * Bank Accounts - ZKB and PostFinance accounts for the garage
 */
export const bankAccounts = mysqlTable("bank_accounts", {
  id: int("id").autoincrement().primaryKey(),
  name: varchar("name", { length: 100 }).notNull(), // e.g. "ZKB Geschäftskonto"
  bank: varchar("bank", { length: 100 }).notNull(), // "ZKB" or "PostFinance"
  iban: varchar("iban", { length: 34 }).notNull(),
  qrIban: varchar("qrIban", { length: 34 }), // QR-IBAN for Swiss QR-Bill
  bic: varchar("bic", { length: 11 }),
  accountHolder: varchar("accountHolder", { length: 200 }).notNull(),
  /** Account type: geschaeft, lohn, mietkonto, etc. */
  accountType: varchar("accountType", { length: 50 }).default("geschaeft"),
  /** Whether this is the default account for invoices */
  isDefault: boolean("isDefault").default(false).notNull(),
  /** Whether this account is active */
  isActive: boolean("isActive").default(true).notNull(),
  /** Integration type: manual, ebics, blink */
  integrationType: varchar("integrationType", { length: 20 }).default("manual"),
  /** Encrypted EBICS/bLink credentials (JSON, AES-256 encrypted) */
  encryptedCredentials: text("encryptedCredentials"),
  /** Notes about the account */
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type BankAccount = typeof bankAccounts.$inferSelect;
export type InsertBankAccount = typeof bankAccounts.$inferInsert;


/**
 * Attendance sessions - daily check-in/check-out for employees (Anwesenheitszeit)
 * Separate from work order time tracking (Auftragszeit)
 */
export const attendanceSessions = mysqlTable("attendance_sessions", {
  id: int("id").autoincrement().primaryKey(),
  /** Employee user ID */
  userId: int("userId").notNull(),
  /** Date string YYYY-MM-DD (Swiss time) */
  date: varchar("date", { length: 10 }).notNull(),
  /** Clock-in time as UTC timestamp (ms) */
  clockIn: bigint("clockIn", { mode: "number" }).notNull(),
  /** Clock-out time as UTC timestamp (ms) - null if still active */
  clockOut: bigint("clockOut", { mode: "number" }),
  /** Break start time as UTC timestamp (ms) */
  breakStart: bigint("breakStart", { mode: "number" }),
  /** Break end time as UTC timestamp (ms) */
  breakEnd: bigint("breakEnd", { mode: "number" }),
  /** Total break minutes (can be manually adjusted) */
  breakMinutes: int("breakMinutes").default(0).notNull(),
  /** Status: active (clocked in), on_break, completed (clocked out) */
  status: mysqlEnum("status", ["active", "on_break", "completed"]).default("active").notNull(),
  /** Notes */
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type AttendanceSession = typeof attendanceSessions.$inferSelect;
export type InsertAttendanceSession = typeof attendanceSessions.$inferInsert;

/**
 * Work order time logs - QR-code based time tracking per work order (Auftragszeit)
 * Each scan creates a start or stop entry for a specific work order
 */
export const workOrderTimeLogs = mysqlTable("work_order_time_logs", {
  id: int("id").autoincrement().primaryKey(),
  /** Work order ID */
  workOrderId: int("workOrderId").notNull(),
  /** Employee user ID who scanned */
  userId: int("userId").notNull(),
  /** Start time as UTC timestamp (ms) */
  startTime: bigint("startTime", { mode: "number" }).notNull(),
  /** End time as UTC timestamp (ms) - null if still running */
  endTime: bigint("endTime", { mode: "number" }),
  /** Duration in minutes (calculated on end) */
  durationMinutes: int("durationMinutes").default(0).notNull(),
  /** Whether started via QR scan */
  isQrScan: boolean("isQrScan").default(true).notNull(),
  /** Notes */
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type WorkOrderTimeLog = typeof workOrderTimeLogs.$inferSelect;
export type InsertWorkOrderTimeLog = typeof workOrderTimeLogs.$inferInsert;

/**
 * Shifts - Employee shift planning
 */
export const shifts = mysqlTable("shifts", {
  id: int("id").autoincrement().primaryKey(),
  /** Employee user ID */
  userId: int("userId").notNull(),
  /** Date YYYY-MM-DD */
  date: varchar("date", { length: 10 }).notNull(),
  /** Shift type */
  shiftType: mysqlEnum("shiftType", ["frueh", "spaet", "ganztag", "frei"]).default("ganztag").notNull(),
  /** Start time HH:MM */
  startTime: varchar("startTime", { length: 5 }).notNull(),
  /** End time HH:MM */
  endTime: varchar("endTime", { length: 5 }).notNull(),
  /** Notes */
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Shift = typeof shifts.$inferSelect;
export type InsertShift = typeof shifts.$inferInsert;

/**
 * Absences - Employee absences (vacation, sick, etc.)
 */
export const absences = mysqlTable("absences", {
  id: int("id").autoincrement().primaryKey(),
  /** Employee user ID */
  userId: int("userId").notNull(),
  /** Start date YYYY-MM-DD */
  startDate: varchar("startDate", { length: 10 }).notNull(),
  /** End date YYYY-MM-DD */
  endDate: varchar("endDate", { length: 10 }).notNull(),
  /** Absence type */
  absenceType: mysqlEnum("absenceType", ["ferien", "krank", "frei", "weiterbildung", "militaer", "sonstiges"]).default("ferien").notNull(),
  /** Status */
  status: mysqlEnum("status", ["beantragt", "genehmigt", "abgelehnt"]).default("beantragt").notNull(),
  /** Notes */
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type Absence = typeof absences.$inferSelect;
export type InsertAbsence = typeof absences.$inferInsert;


// ─── Phase 10: Bank-Schnittstelle & Lohnabrechnung ──────────────────────────

/**
 * Bank transactions imported from camt.053 or CSV
 */
export const bankTransactions = mysqlTable("bank_transactions", {
  id: int("id").autoincrement().primaryKey(),
  /** Which bank account this belongs to */
  bankAccountId: int("bankAccountId").notNull(),
  /** Import batch ID */
  importLogId: int("importLogId"),
  /** Booking date YYYY-MM-DD */
  bookingDate: varchar("bookingDate", { length: 10 }).notNull(),
  /** Value date YYYY-MM-DD */
  valueDate: varchar("valueDate", { length: 10 }),
  /** Amount in CHF (positive = credit, negative = debit) */
  amount: decimal("amount", { precision: 12, scale: 2 }).notNull(),
  /** Currency (default CHF) */
  currency: varchar("currency", { length: 3 }).default("CHF").notNull(),
  /** Credit or Debit */
  creditDebit: mysqlEnum("creditDebit", ["credit", "debit"]).notNull(),
  /** Counterparty name */
  counterpartyName: text("counterpartyName"),
  /** Counterparty IBAN */
  counterpartyIban: varchar("counterpartyIban", { length: 34 }),
  /** Payment reference (QR reference, ISR reference, or free text) */
  paymentReference: varchar("paymentReference", { length: 100 }),
  /** Additional remittance info / Verwendungszweck */
  remittanceInfo: text("remittanceInfo"),
  /** Bank transaction code */
  bankTransactionCode: varchar("bankTransactionCode", { length: 20 }),
  /** Unique end-to-end ID from bank */
  endToEndId: varchar("endToEndId", { length: 64 }),
  /** Match status */
  matchStatus: mysqlEnum("matchStatus", ["unmatched", "auto_matched", "manual_matched", "ignored"]).default("unmatched").notNull(),
  /** Matched invoice ID (if matched) */
  matchedInvoiceId: int("matchedInvoiceId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type BankTransaction = typeof bankTransactions.$inferSelect;
export type InsertBankTransaction = typeof bankTransactions.$inferInsert;

/**
 * Bank import logs - tracks each file import
 */
export const bankImportLogs = mysqlTable("bank_import_logs", {
  id: int("id").autoincrement().primaryKey(),
  /** Bank account ID */
  bankAccountId: int("bankAccountId").notNull(),
  /** Original filename */
  fileName: varchar("fileName", { length: 255 }).notNull(),
  /** File format */
  fileFormat: mysqlEnum("fileFormat", ["camt053", "csv_zkb", "csv_postfinance", "csv_generic"]).notNull(),
  /** Number of transactions imported */
  transactionCount: int("transactionCount").default(0).notNull(),
  /** Number of duplicates skipped */
  duplicateCount: int("duplicateCount").default(0).notNull(),
  /** Number of errors */
  errorCount: int("errorCount").default(0).notNull(),
  /** Error details (JSON) */
  errorDetails: text("errorDetails"),
  /** Import status */
  status: mysqlEnum("status", ["pending", "processing", "completed", "failed"]).default("pending").notNull(),
  /** Who imported */
  importedBy: int("importedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type BankImportLog = typeof bankImportLogs.$inferSelect;
export type InsertBankImportLog = typeof bankImportLogs.$inferInsert;

/**
 * Payment matches - links bank transactions to invoices
 */
export const paymentMatches = mysqlTable("payment_matches", {
  id: int("id").autoincrement().primaryKey(),
  /** Bank transaction ID */
  bankTransactionId: int("bankTransactionId").notNull(),
  /** Invoice ID */
  invoiceId: int("invoiceId").notNull(),
  /** Matched amount (may differ from transaction if partial) */
  matchedAmount: decimal("matchedAmount", { precision: 12, scale: 2 }).notNull(),
  /** Match type */
  matchType: mysqlEnum("matchType", ["auto_reference", "auto_amount", "manual"]).notNull(),
  /** Confidence score 0-100 for auto matches */
  confidence: int("confidence").default(0).notNull(),
  /** Who confirmed/created the match */
  matchedBy: int("matchedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PaymentMatch = typeof paymentMatches.$inferSelect;
export type InsertPaymentMatch = typeof paymentMatches.$inferInsert;

/**
 * Salary settings per employee
 */
export const salarySettings = mysqlTable("salary_settings", {
  id: int("id").autoincrement().primaryKey(),
  /** Employee user ID */
  userId: int("userId").notNull(),
  /** Employment type */
  employmentType: mysqlEnum("employmentType", ["stundenlohn", "monatslohn"]).default("stundenlohn").notNull(),
  /** Hourly rate in CHF (for Stundenlohn) */
  hourlyRate: decimal("hourlyRate", { precision: 8, scale: 2 }),
  /** Monthly salary in CHF (for Monatslohn) */
  monthlySalary: decimal("monthlySalary", { precision: 10, scale: 2 }),
  /** Target hours per month (Soll-Stunden) */
  targetHoursPerMonth: decimal("targetHoursPerMonth", { precision: 6, scale: 2 }).default("173.33"),
  /** Overtime rate multiplier (e.g. 1.25 for 125%) */
  overtimeMultiplier: decimal("overtimeMultiplier", { precision: 4, scale: 2 }).default("1.25"),
  /** AHV/IV/EO rate (employee share, default 5.3%) */
  ahvRate: decimal("ahvRate", { precision: 5, scale: 3 }).default("5.300"),
  /** ALV rate (employee share, default 1.1%) */
  alvRate: decimal("alvRate", { precision: 5, scale: 3 }).default("1.100"),
  /** BVG monthly deduction */
  bvgDeduction: decimal("bvgDeduction", { precision: 8, scale: 2 }).default("0"),
  /** NBU monthly deduction */
  nbuDeduction: decimal("nbuDeduction", { precision: 8, scale: 2 }).default("0"),
  /** KTG monthly deduction */
  ktgDeduction: decimal("ktgDeduction", { precision: 8, scale: 2 }).default("0"),
  /** Additional deductions (JSON: [{name, amount}]) */
  additionalDeductions: text("additionalDeductions"),
  /** Valid from date */
  validFrom: varchar("validFrom", { length: 10 }).notNull(),
  /** Valid until date (null = current) */
  validUntil: varchar("validUntil", { length: 10 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SalarySetting = typeof salarySettings.$inferSelect;
export type InsertSalarySetting = typeof salarySettings.$inferInsert;

/**
 * Monthly salary records
 */
export const salaryRecords = mysqlTable("salary_records", {
  id: int("id").autoincrement().primaryKey(),
  /** Employee user ID */
  userId: int("userId").notNull(),
  /** Month YYYY-MM */
  month: varchar("month", { length: 7 }).notNull(),
  /** Total worked hours */
  workedHours: decimal("workedHours", { precision: 8, scale: 2 }).notNull(),
  /** Target hours for the month */
  targetHours: decimal("targetHours", { precision: 8, scale: 2 }).notNull(),
  /** Overtime hours */
  overtimeHours: decimal("overtimeHours", { precision: 8, scale: 2 }).default("0").notNull(),
  /** Gross salary (Bruttolohn) */
  grossSalary: decimal("grossSalary", { precision: 10, scale: 2 }).notNull(),
  /** AHV/IV/EO deduction */
  ahvDeduction: decimal("ahvDeduction", { precision: 8, scale: 2 }).default("0").notNull(),
  /** ALV deduction */
  alvDeduction: decimal("alvDeduction", { precision: 8, scale: 2 }).default("0").notNull(),
  /** BVG deduction */
  bvgDeduction: decimal("bvgDeduction", { precision: 8, scale: 2 }).default("0").notNull(),
  /** NBU deduction */
  nbuDeduction: decimal("nbuDeduction", { precision: 8, scale: 2 }).default("0").notNull(),
  /** KTG deduction */
  ktgDeduction: decimal("ktgDeduction", { precision: 8, scale: 2 }).default("0").notNull(),
  /** Other deductions total */
  otherDeductions: decimal("otherDeductions", { precision: 8, scale: 2 }).default("0").notNull(),
  /** Total deductions */
  totalDeductions: decimal("totalDeductions", { precision: 10, scale: 2 }).notNull(),
  /** Net salary (Nettolohn) */
  netSalary: decimal("netSalary", { precision: 10, scale: 2 }).notNull(),
  /** Status */
  status: mysqlEnum("salaryStatus", ["entwurf", "freigegeben", "ausbezahlt"]).default("entwurf").notNull(),
  /** Notes */
  notes: text("notes"),
  /** Approved by */
  approvedBy: int("approvedBy"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SalaryRecord = typeof salaryRecords.$inferSelect;
export type InsertSalaryRecord = typeof salaryRecords.$inferInsert;




// ─── Dunning Settings (Mahnungs-Einstellungen) ───────────────────────────
export const dunningSettings = mysqlTable("dunning_settings", {
  id: int("id").autoincrement().primaryKey(),
  /** Dunning level */
  level: int("level").notNull(),
  /** Days after due date to trigger this level */
  daysAfterDue: int("daysAfterDue").notNull(),
  /** Fee in Rappen/cents */
  fee: int("fee").default(0).notNull(),
  /** New payment term in days */
  newPaymentDays: int("newPaymentDays").default(10).notNull(),
  /** Email subject template */
  emailSubject: varchar("emailSubject", { length: 500 }).default("").notNull(),
  /** Email body template */
  emailBody: text("emailBody"),
  /** SMS text template */
  smsText: text("smsText"),
  /** Is this level active? */
  isActive: boolean("isActive").default(true).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type DunningSetting = typeof dunningSettings.$inferSelect;
export type InsertDunningSetting = typeof dunningSettings.$inferInsert;

// ─── Vacation Balances (Feriensaldo) ──────────────────────────────────────
export const vacationBalances = mysqlTable("vacation_balances", {
  id: int("id").autoincrement().primaryKey(),
  /** User/employee ID */
  userId: int("userId").notNull(),
  /** Year */
  year: int("year").notNull(),
  /** Annual entitlement in days */
  entitlement: int("entitlement").default(20).notNull(),
  /** Carried over from previous year */
  carryOver: int("carryOver").default(0).notNull(),
  /** Additional days (bonus, seniority) */
  additionalDays: int("additionalDays").default(0).notNull(),
  /** Manually adjusted days (positive or negative) */
  adjustment: int("adjustment").default(0).notNull(),
  /** Notes for adjustments */
  adjustmentNote: text("adjustmentNote"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type VacationBalance = typeof vacationBalances.$inferSelect;
export type InsertVacationBalance = typeof vacationBalances.$inferInsert;


// ═══════════════════════════════════════════════════════════════════════════════
// Teile-Vergleichsplattform (Parts Comparison)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Parts catalog - central article database for cross-supplier search
 */
export const partsCatalog = mysqlTable("parts_catalog", {
  id: int("id").autoincrement().primaryKey(),
  /** Article number (Artikelnummer) - primary search key */
  artikelNr: varchar("artikelNr", { length: 100 }).notNull(),
  /** OE number (Original Equipment number) */
  oeNummer: varchar("oeNummer", { length: 100 }).default("").notNull(),
  /** Part name / description */
  bezeichnung: varchar("bezeichnung", { length: 500 }).notNull(),
  /** Category (e.g. Bremsen, Filter, Zündung) */
  kategorie: varchar("kategorie", { length: 100 }).default("").notNull(),
  /** Brand / Hersteller */
  hersteller: varchar("hersteller", { length: 200 }).default("").notNull(),
  /** Vehicle type / compatibility */
  fahrzeugtyp: varchar("fahrzeugtyp", { length: 500 }).default("").notNull(),
  /** EAN / barcode */
  ean: varchar("ean", { length: 50 }).default("").notNull(),
  /** Image URL */
  imageUrl: text("imageUrl"),
  /** Whether this is an original part, ident part, or universal */
  teilTyp: mysqlEnum("teilTyp", ["original", "ident", "universal"]).default("ident").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type PartsCatalogEntry = typeof partsCatalog.$inferSelect;
export type InsertPartsCatalogEntry = typeof partsCatalog.$inferInsert;

/**
 * Supplier prices - price/availability per supplier per article
 */
export const supplierPrices = mysqlTable("supplier_prices", {
  id: int("id").autoincrement().primaryKey(),
  /** Link to parts_catalog */
  partId: int("partId").notNull(),
  /** Link to suppliers */
  supplierId: int("supplierId").notNull(),
  /** Supplier's own article number */
  supplierArtikelNr: varchar("supplierArtikelNr", { length: 100 }).default("").notNull(),
  /** Price in Rappen/cents (CHF) */
  preis: int("preis").default(0).notNull(),
  /** List price / UVP in Rappen */
  listenpreis: int("listenpreis").default(0).notNull(),
  /** Discount percentage (e.g. 15 = 15%) */
  rabatt: int("rabatt").default(0).notNull(),
  /** Availability status */
  verfuegbarkeit: mysqlEnum("verfuegbarkeit", ["sofort", "lager", "1-2_tage", "3-5_tage", "auf_anfrage", "nicht_verfuegbar"]).default("auf_anfrage").notNull(),
  /** Estimated delivery time in hours */
  lieferzeitStunden: int("lieferzeitStunden").default(0).notNull(),
  /** Stock quantity (if known) */
  lagerbestand: int("lagerbestand").default(0).notNull(),
  /** Last price update timestamp (ms) */
  lastUpdated: bigint("lastUpdated", { mode: "number" }),
  /** Whether this price is still valid */
  isActive: boolean("isActive").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type SupplierPrice = typeof supplierPrices.$inferSelect;
export type InsertSupplierPrice = typeof supplierPrices.$inferInsert;

/**
 * Parts cart - shopping cart for multi-supplier ordering
 */
export const partsCart = mysqlTable("parts_cart", {
  id: int("id").autoincrement().primaryKey(),
  /** User who added the item */
  userId: int("userId").notNull(),
  /** Article number from supplier */
  artikelNr: varchar("artikelNr", { length: 100 }).notNull(),
  /** OE number */
  oeNummer: varchar("oeNummer", { length: 500 }).default("").notNull(),
  /** Article description */
  bezeichnung: varchar("bezeichnung", { length: 500 }).notNull(),
  /** Manufacturer / brand */
  hersteller: varchar("hersteller", { length: 100 }).notNull(),
  /** Supplier source (e.g. 'rhiag', 'derendinger', 'esa') */
  source: varchar("source", { length: 100 }).notNull(),
  /** Price (decimal) */
  preis: decimal("preis", { precision: 10, scale: 2 }).notNull(),
  /** List price / UVP */
  listenpreis: decimal("listenpreis", { precision: 10, scale: 2 }).default("0").notNull(),
  /** Discount percentage */
  rabatt: decimal("rabatt", { precision: 5, scale: 2 }).default("0").notNull(),
  /** Quantity */
  menge: int("menge").default(1).notNull(),
  /** Availability status */
  verfuegbarkeit: varchar("verfuegbarkeit", { length: 50 }).default("").notNull(),
  /** Delivery time in hours */
  lieferzeitStunden: int("lieferzeitStunden").default(0).notNull(),
  /** Stock quantity */
  lagerbestand: int("lagerbestand").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type PartsCartItem = typeof partsCart.$inferSelect;
export type InsertPartsCartItem = typeof partsCart.$inferInsert;

/**
 * Parts orders - Sammelbestellungen grouped by supplier
 */
export const partsOrders = mysqlTable("parts_orders", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  source: varchar("source", { length: 100 }).notNull(),
  status: mysqlEnum("status", ["pending", "ordered", "delivered", "cancelled"]).default("pending").notNull(),
  totalPreis: decimal("totalPreis", { precision: 10, scale: 2 }).notNull(),
  anzahlArtikel: int("anzahlArtikel").notNull(),
  notizen: text("notizen"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type PartsOrder = typeof partsOrders.$inferSelect;
export type InsertPartsOrder = typeof partsOrders.$inferInsert;

/**
 * Parts order items - individual items within a Sammelbestellung
 */
export const partsOrderItems = mysqlTable("parts_order_items", {
  id: int("id").autoincrement().primaryKey(),
  orderId: int("orderId").notNull(),
  artikelNr: varchar("artikelNr", { length: 100 }).notNull(),
  oeNummer: varchar("oeNummer", { length: 500 }).default("").notNull(),
  bezeichnung: varchar("bezeichnung", { length: 500 }).notNull(),
  hersteller: varchar("hersteller", { length: 100 }).notNull(),
  source: varchar("source", { length: 100 }).notNull(),
  preis: decimal("preis", { precision: 10, scale: 2 }).notNull(),
  listenpreis: decimal("listenpreis", { precision: 10, scale: 2 }).default("0").notNull(),
  menge: int("menge").default(1).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PartsOrderItem = typeof partsOrderItems.$inferSelect;
export type InsertPartsOrderItem = typeof partsOrderItems.$inferInsert;

/**
 * Parts comparison searches - log of searches for analytics
 */
export const partsSearchLog = mysqlTable("parts_search_log", {
  id: int("id").autoincrement().primaryKey(),
  /** User who searched */
  userId: int("userId").notNull(),
  /** Search query */
  suchbegriff: varchar("suchbegriff", { length: 255 }).notNull(),
  /** Search type */
  suchtyp: mysqlEnum("suchtyp", ["artikelnr", "oe_nummer", "bezeichnung"]).default("artikelnr").notNull(),
  /** Number of results found */
  resultCount: int("resultCount").default(0).notNull(),
  /** Number of suppliers with results */
  supplierCount: int("supplierCount").default(0).notNull(),
  /** Cheapest price found (Rappen) */
  cheapestPrice: int("cheapestPrice").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
export type PartsSearchLogEntry = typeof partsSearchLog.$inferSelect;
export type InsertPartsSearchLogEntry = typeof partsSearchLog.$inferInsert;


/**
 * Vehicle type certificates (Typenschein) - Swiss vehicle identification
 * Used for parts lookup by Typenschein number
 */
export const vehicleTypeCerts = mysqlTable("vehicle_type_certs", {
  id: int("id").autoincrement().primaryKey(),
  /** Typenschein number (e.g. 1VD123) */
  typenscheinNr: varchar("typenscheinNr", { length: 50 }).notNull(),
  /** Vehicle make (e.g. BMW, VW, Mercedes) */
  marke: varchar("marke", { length: 100 }).notNull(),
  /** Vehicle model (e.g. 3er, Golf, C-Klasse) */
  modell: varchar("modell", { length: 200 }).notNull(),
  /** Model variant / Ausführung */
  ausfuehrung: varchar("ausfuehrung", { length: 300 }).default("").notNull(),
  /** Build year / Baujahr */
  baujahr: int("baujahr"),
  /** Build year to (range) */
  baujahrBis: int("baujahrBis"),
  /** Engine type (e.g. 2.0 TDI, 3.0 Benzin) */
  motortyp: varchar("motortyp", { length: 200 }).default("").notNull(),
  /** Engine code / Motorcode */
  motorcode: varchar("motorcode", { length: 50 }).default("").notNull(),
  /** Fuel type */
  treibstoff: mysqlEnum("treibstoff", ["benzin", "diesel", "hybrid", "elektro", "gas"]).default("benzin").notNull(),
  /** Power in kW */
  leistungKw: int("leistungKw"),
  /** Power in PS */
  leistungPs: int("leistungPs"),
  /** Displacement in ccm */
  hubraum: int("hubraum"),
  /** Vehicle type (Limousine, Kombi, SUV, etc.) */
  karosserieform: varchar("karosserieform", { length: 100 }).default("").notNull(),
  /** Number of doors */
  tueren: int("tueren"),
  /** Drive type (Vorderrad, Hinterrad, Allrad) */
  antrieb: varchar("antrieb", { length: 50 }).default("").notNull(),
  /** Transmission type */
  getriebe: varchar("getriebe", { length: 50 }).default("").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type VehicleTypeCert = typeof vehicleTypeCerts.$inferSelect;
export type InsertVehicleTypeCert = typeof vehicleTypeCerts.$inferInsert;


/**
 * Service Catalog (Stammdaten eigene Arbeitspositionen)
 * Fixed work positions maintained by the garage owner
 */
export const serviceCatalog = mysqlTable("service_catalog", {
  id: int("id").autoincrement().primaryKey(),
  /** Category of the service */
  category: mysqlEnum("category", ["reifen", "service", "bremsen", "karosserie", "elektrik", "motor", "getriebe", "fahrwerk", "klima", "inspektion", "sonstiges"]).default("sonstiges").notNull(),
  /** Service name/description */
  name: varchar("name", { length: 500 }).notNull(),
  /** Detailed description */
  description: text("description"),
  /** Item type */
  itemType: mysqlEnum("itemType", ["arbeit", "material", "fremdleistung"]).default("arbeit").notNull(),
  /** Unit (Stk., Std., Pauschale, etc.) */
  unit: varchar("unit", { length: 20 }).default("Stk.").notNull(),
  /** Default unit price in Rappen/cents */
  unitPrice: int("unitPrice").default(0).notNull(),
  /** Default labor time in minutes (for arbeit type) */
  laborMinutes: int("laborMinutes").default(0).notNull(),
  /** Whether this is a fixed price (Pauschale) or calculated by time */
  isFixedPrice: boolean("isFixedPrice").default(true).notNull(),
  /** Whether this item is active (can be deactivated instead of deleted) */
  isActive: boolean("isActive").default(true).notNull(),
  /** Sort order within category */
  sortOrder: int("sortOrder").default(0).notNull(),
  /** Article number (optional, for internal reference) */
  articleNumber: varchar("articleNumber", { length: 50 }).default("").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
export type ServiceCatalogItem = typeof serviceCatalog.$inferSelect;
export type InsertServiceCatalogItem = typeof serviceCatalog.$inferInsert;
