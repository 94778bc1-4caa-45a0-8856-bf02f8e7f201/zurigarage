import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { router, protectedProcedure } from "../_core/trpc";
import { createScanDocument, getRevenueReport, listScanDocumentOrderDossiers, listScanDocuments, updateScanDocument } from "../db";
import { storagePut } from "../storage";
import {
  assessScanPlausibility,
  buildCanonicalFileName,
  extractFieldsFromDocument,
  normalizeDocumentType,
  normalizeIsoDate,
  normalizeLicensePlate,
  normalizePaymentStatus,
  normalizeLineItems,
  serializeLineItems,
  sumLineItemsTotal,
  verifySupplier,
  type DocumentType,
  type ExtractedScanFields,
} from "../scanDocuments";
import type { User } from "../../drizzle/schema";

const documentTypeSchema = z.enum(["auftrag", "lieferschein", "ras", "beleg", "unbekannt"]);
const editableDocumentTypeSchema = z.enum(["auftrag", "lieferschein", "ras", "beleg"]);
const statusSchema = z.enum(["archiviert", "manuelle_kontrolle"]);
const paymentStatusSchema = z.enum(["nicht_relevant", "unbekannt", "offen", "bezahlt", "ueberfaellig"]);

const acceptedMimeTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/tiff",
]);

const scanCenterRoles: Array<User["role"]> = ["admin", "mitarbeiter", "werkstatt", "werkstattchef", "buchhalter", "manager", "geschaeftsfuehrer"];
const financialRoles: Array<User["role"]> = ["admin", "buchhalter", "geschaeftsfuehrer"];

function assertCanUseScanCenter(user: User) {
  if (!scanCenterRoles.includes(user.role)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Nur berechtigte Mitarbeitende dürfen die Scan-Zentrale öffnen.",
    });
  }
}

function assertCanViewFinancials(user: User) {
  if (!financialRoles.includes(user.role)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Nur Administration und Buchhaltung dürfen Zahlungs- und Umsatzreports öffnen.",
    });
  }
}

function decodeBase64File(base64: string): Buffer {
  const clean = base64.includes(",") ? base64.split(",").pop() ?? "" : base64;
  return Buffer.from(clean, "base64");
}

function safeStorageName(fileName: string): string {
  return fileName
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 120) || "scan.pdf";
}

function cents(value: number | undefined): number {
  return Math.max(0, Math.round(value ?? 0));
}

function buildFieldsForManualUpdate(input: {
  documentType: DocumentType;
  orderNumber?: string | null;
  invoiceNumber?: string | null;
  rasNumber?: string | null;
  customerName: string;
  licensePlate: string;
  documentDate: string;
  supplierName?: string | null;
  paymentStatus?: string | null;
  paymentReference?: string | null;
  amountTotalCents?: number;
  amountPartsCents?: number;
  amountTiresCents?: number;
  amountLaborCents?: number;
  amountFluidsCents?: number;
  purchaseAmountCents?: number;
  lineItems?: unknown[];
}): ExtractedScanFields {
  const documentType = normalizeDocumentType(input.documentType);
  const supplier = documentType === "lieferschein"
    ? verifySupplier({ supplierName: input.supplierName, extractedText: input.supplierName })
    : { supplierName: null, supplierKey: null, supplierVerificationStatus: "nicht_erforderlich" as const };
  const lineItems = normalizeLineItems(input.lineItems ?? []);

  return {
    documentType,
    orderNumber: input.orderNumber?.trim() || null,
    invoiceNumber: input.invoiceNumber?.trim() || null,
    rasNumber: input.rasNumber?.trim() || null,
    customerName: input.customerName.trim() || null,
    licensePlate: normalizeLicensePlate(input.licensePlate) || null,
    documentDate: normalizeIsoDate(input.documentDate),
    supplierName: supplier.supplierName,
    supplierKey: supplier.supplierKey,
    supplierVerificationStatus: supplier.supplierVerificationStatus,
    paymentStatus: normalizePaymentStatus(input.paymentStatus, documentType),
    paymentReference: input.paymentReference?.trim() || null,
    amountTotalCents: cents(input.amountTotalCents),
    amountPartsCents: cents(input.amountPartsCents),
    amountTiresCents: cents(input.amountTiresCents),
    amountLaborCents: cents(input.amountLaborCents),
    amountFluidsCents: cents(input.amountFluidsCents),
    purchaseAmountCents: cents(input.purchaseAmountCents),
    lineItems,
    confidence: 100,
    extractedText: "Manuell geprüft und korrigiert.",
    notes: "Manuelle Kontrolle abgeschlossen.",
  };
}

const documentFiltersSchema = z
  .object({
    status: statusSchema.optional(),
    documentType: documentTypeSchema.optional(),
    paymentStatus: paymentStatusSchema.optional(),
    orderNumber: z.string().optional(),
    invoiceNumber: z.string().optional(),
    rasNumber: z.string().optional(),
    licensePlate: z.string().optional(),
    supplierName: z.string().optional(),
    dateFrom: z.string().optional(),
    dateTo: z.string().optional(),
    search: z.string().optional(),
  })
  .optional();

export const documentsRouter = router({
  list: protectedProcedure
    .input(documentFiltersSchema)
    .query(({ ctx, input }) => {
      assertCanUseScanCenter(ctx.user);
      return listScanDocuments(ctx.user.id, input ?? {});
    }),

  listByOrder: protectedProcedure
    .input(documentFiltersSchema)
    .query(({ ctx, input }) => {
      assertCanUseScanCenter(ctx.user);
      return listScanDocumentOrderDossiers(ctx.user.id, input ?? {});
    }),

  reportingSummary: protectedProcedure
    .input(documentFiltersSchema)
    .query(({ ctx, input }) => {
      assertCanUseScanCenter(ctx.user);
      assertCanViewFinancials(ctx.user);
      return getRevenueReport(ctx.user.id, input ?? {});
    }),

  upload: protectedProcedure
    .input(
      z.object({
        fileName: z.string().min(1),
        mimeType: z.string().min(1),
        size: z.number().int().min(1).max(16 * 1024 * 1024),
        base64: z.string().min(1),
        origin: z.string().url(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      assertCanUseScanCenter(ctx.user);
      if (!acceptedMimeTypes.has(input.mimeType)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Bitte nur PDF-, JPG-, PNG-, WEBP- oder TIFF-Dateien hochladen.",
        });
      }

      const fileBuffer = decodeBase64File(input.base64);
      const originalFileName = safeStorageName(input.fileName);
      const stored = await storagePut(
        `scanncenter-zg/${ctx.user.id}/${Date.now()}-${originalFileName}`,
        fileBuffer,
        input.mimeType,
      );

      const absoluteFileUrl = new URL(stored.url, input.origin).toString();
      const extracted = await extractFieldsFromDocument({
        fileUrl: absoluteFileUrl,
        mimeType: input.mimeType,
        originalFileName,
      });
      const plausibility = assessScanPlausibility(extracted);
      const downloadFileName = buildCanonicalFileName(extracted);

      const document = await createScanDocument({
        ownerId: ctx.user.id,
        documentType: extracted.documentType,
        status: plausibility.status,
        originalFileName: input.fileName,
        storedFileKey: stored.key,
        storedFileUrl: stored.url,
        downloadFileName,
        mimeType: input.mimeType,
        fileSize: input.size,
        orderNumber: extracted.orderNumber,
        invoiceNumber: extracted.invoiceNumber,
        rasNumber: extracted.rasNumber,
        customerName: extracted.customerName,
        licensePlate: extracted.licensePlate,
        documentDate: extracted.documentDate,
        supplierName: extracted.supplierName,
        supplierKey: extracted.supplierKey,
        supplierVerificationStatus: extracted.documentType === "lieferschein" ? extracted.supplierVerificationStatus : "nicht_erforderlich",
        paymentStatus: extracted.paymentStatus,
        paymentReference: extracted.paymentReference,
        amountTotalCents: extracted.amountTotalCents,
        amountPartsCents: extracted.amountPartsCents,
        amountTiresCents: extracted.amountTiresCents,
        amountLaborCents: extracted.amountLaborCents,
        amountFluidsCents: extracted.amountFluidsCents,
        purchaseAmountCents: extracted.purchaseAmountCents,
        lineItemsJson: serializeLineItems(extracted.lineItems),
        lineItemsTotalCents: sumLineItemsTotal(extracted.lineItems),
        confidence: extracted.confidence,
        extractedText: extracted.extractedText,
        notes: plausibility.missingFields.length > 0
          ? `Manuelle Kontrolle erforderlich. Fehlende/unsichere Felder: ${plausibility.missingFields.join(", ")}. ${extracted.notes ?? ""}`.trim()
          : extracted.notes,
      });

      return { document, plausibility };
    }),

  updateManualReview: protectedProcedure
    .input(
      z.object({
        id: z.number().int().positive(),
        documentType: editableDocumentTypeSchema,
        orderNumber: z.string().optional(),
        invoiceNumber: z.string().optional(),
        rasNumber: z.string().optional(),
        customerName: z.string().min(1),
        licensePlate: z.string().min(1),
        documentDate: z.string().min(1),
        supplierName: z.string().optional(),
        paymentStatus: paymentStatusSchema.optional(),
        paymentReference: z.string().optional(),
        amountTotalCents: z.number().int().min(0).optional(),
        amountPartsCents: z.number().int().min(0).optional(),
        amountTiresCents: z.number().int().min(0).optional(),
        amountLaborCents: z.number().int().min(0).optional(),
        amountFluidsCents: z.number().int().min(0).optional(),
        purchaseAmountCents: z.number().int().min(0).optional(),
        lineItems: z.array(z.object({
          description: z.string().min(1),
          quantity: z.number().min(0).optional(),
          unit: z.string().nullable().optional(),
          unitPriceCents: z.number().int().min(0).optional(),
          totalCents: z.number().int().min(0),
          category: z.enum(["parts", "tires", "labor", "fluids", "other"]).optional(),
          supplierArticleNumber: z.string().nullable().optional(),
          oeNumber: z.string().nullable().optional(),
        })).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      assertCanUseScanCenter(ctx.user);
      const fields = buildFieldsForManualUpdate(input);
      const plausibility = assessScanPlausibility(fields);
      const downloadFileName = buildCanonicalFileName(fields);

      const document = await updateScanDocument(ctx.user.id, input.id, {
        documentType: fields.documentType,
        status: plausibility.status,
        orderNumber: fields.orderNumber,
        invoiceNumber: fields.invoiceNumber,
        rasNumber: fields.rasNumber,
        customerName: fields.customerName,
        licensePlate: fields.licensePlate,
        documentDate: fields.documentDate,
        supplierName: fields.supplierName,
        supplierKey: fields.supplierKey,
        supplierVerificationStatus: fields.documentType === "lieferschein" ? fields.supplierVerificationStatus : "nicht_erforderlich",
        paymentStatus: fields.paymentStatus,
        paymentReference: fields.paymentReference,
        amountTotalCents: fields.amountTotalCents,
        amountPartsCents: fields.amountPartsCents,
        amountTiresCents: fields.amountTiresCents,
        amountLaborCents: fields.amountLaborCents,
        amountFluidsCents: fields.amountFluidsCents,
        purchaseAmountCents: fields.purchaseAmountCents,
        lineItemsJson: serializeLineItems(fields.lineItems),
        lineItemsTotalCents: sumLineItemsTotal(fields.lineItems),
        confidence: fields.confidence,
        downloadFileName,
        notes: plausibility.isReliable
          ? "Manuelle Kontrolle abgeschlossen. Dokument wurde archiviert."
          : `Manuelle Kontrolle weiterhin erforderlich: ${plausibility.missingFields.join(", ")}`,
      });

      if (!document) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Dokument wurde nicht gefunden." });
      }

      return { document, plausibility };
    }),
});
