import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { managerProcedure, staffProcedure, publicProcedure, router } from "../_core/trpc";
import { nanoid } from "nanoid";
import {
  createQuotation,
  updateQuotation,
  getQuotationById,
  getQuotationByToken,
  listQuotations,
  createQuotationItem,
  getQuotationItems,
  deleteQuotationItems,
  getNextDocumentNumber,
  getCustomerMasterById,
  getVehicleById,
  createContactHistory,
  createWorkOrder,
  createWorkOrderItem,
  getWorkOrderItems,
} from "../db";
import { generateQuotationPdf } from "../pdfService";
import { storagePut } from "../storage";

const quotationItemSchema = z.object({
  itemType: z.enum(["arbeit", "material", "fremdleistung"]),
  description: z.string().min(1),
  quantity: z.string().default("1"),
  unit: z.string().default("Stk."),
  unitPrice: z.number().int(), // in Rappen
  totalPrice: z.number().int(), // in Rappen
  laborMinutes: z.number().int().optional(),
});

/** Calculate totals from items */
function calculateTotals(items: { totalPrice: number }[], vatRate: string, discountPercent: string) {
  const subtotal = items.reduce((sum, item) => sum + item.totalPrice, 0);
  const discountPct = parseFloat(discountPercent) || 0;
  const discountAmount = Math.round(subtotal * discountPct / 100);
  const afterDiscount = subtotal - discountAmount;
  const vat = parseFloat(vatRate) || 8.1;
  const vatAmount = Math.round(afterDiscount * vat / 100);
  const total = afterDiscount + vatAmount;
  return { subtotal, discountAmount, vatAmount, total };
}

export const quotationRouter = router({
  /** List quotations with optional filters and search */
  list: staffProcedure
    .input(z.object({
      customerId: z.number().optional(),
      status: z.string().optional(),
      search: z.string().optional(),
      limit: z.number().optional(),
      offset: z.number().optional(),
    }).optional())
    .query(async ({ input }) => {
      return listQuotations(input || {});
    }),

  /** Get a single quotation with items */
  getById: staffProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const quotation = await getQuotationById(input.id);
      if (!quotation) throw new TRPCError({ code: "NOT_FOUND", message: "Offerte nicht gefunden" });
      const items = await getQuotationItems(input.id);
      return { ...quotation, items };
    }),

  /** Create a new quotation */
  create: managerProcedure
    .input(z.object({
      customerId: z.number(),
      vehicleId: z.number().optional(),
      title: z.string().min(1),
      description: z.string().optional(),
      internalNotes: z.string().optional(),
      vatRate: z.string().optional(),
      discountPercent: z.string().optional(),
      hourlyRate: z.number().int().optional(),
      validDays: z.number().optional(),
      items: z.array(quotationItemSchema),
    }))
    .mutation(async ({ input, ctx }) => {
      const quotationNumber = await getNextDocumentNumber("quotation");
      const accessToken = nanoid(32);
      const totals = calculateTotals(input.items, input.vatRate || "8.1", input.discountPercent || "0");

      const validUntil = input.validDays
        ? new Date(Date.now() + input.validDays * 24 * 60 * 60 * 1000)
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // Default: 30 Tage

      const id = await createQuotation({
        quotationNumber,
        customerId: input.customerId,
        vehicleId: input.vehicleId || null,
        title: input.title,
        description: input.description || null,
        internalNotes: input.internalNotes || null,
        status: "entwurf",
        accessToken,
        subtotal: totals.subtotal,
        vatRate: input.vatRate || "8.1",
        vatAmount: totals.vatAmount,
        discountPercent: input.discountPercent || "0",
        discountAmount: totals.discountAmount,
        total: totals.total,
        hourlyRate: input.hourlyRate || 18964,
        validUntil,
        createdBy: ctx.user.id,
      });

      // Create items
      for (let i = 0; i < input.items.length; i++) {
        const item = input.items[i];
        await createQuotationItem({
          quotationId: id,
          position: i + 1,
          itemType: item.itemType,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
          laborMinutes: item.laborMinutes || 0,
        });
      }

      return { id, quotationNumber, accessToken };
    }),

  /** Update a quotation (only if status is entwurf) */
  update: managerProcedure
    .input(z.object({
      id: z.number(),
      title: z.string().optional(),
      description: z.string().optional(),
      internalNotes: z.string().optional(),
      vatRate: z.string().optional(),
      discountPercent: z.string().optional(),
      hourlyRate: z.number().int().optional(),
      validDays: z.number().optional(),
      items: z.array(quotationItemSchema).optional(),
    }))
    .mutation(async ({ input }) => {
      const existing = await getQuotationById(input.id);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Offerte nicht gefunden" });
      if (existing.status !== "entwurf") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Nur Entwürfe können bearbeitet werden" });
      }

      const updateData: Record<string, any> = {};
      if (input.title !== undefined) updateData.title = input.title;
      if (input.description !== undefined) updateData.description = input.description;
      if (input.internalNotes !== undefined) updateData.internalNotes = input.internalNotes;
      if (input.vatRate !== undefined) updateData.vatRate = input.vatRate;
      if (input.discountPercent !== undefined) updateData.discountPercent = input.discountPercent;
      if (input.hourlyRate !== undefined) updateData.hourlyRate = input.hourlyRate;
      if (input.validDays !== undefined) {
        updateData.validUntil = new Date(Date.now() + input.validDays * 24 * 60 * 60 * 1000);
      }

      // Update items if provided
      if (input.items) {
        await deleteQuotationItems(input.id);
        for (let i = 0; i < input.items.length; i++) {
          const item = input.items[i];
          await createQuotationItem({
            quotationId: input.id,
            position: i + 1,
            itemType: item.itemType,
            description: item.description,
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice,
            totalPrice: item.totalPrice,
            laborMinutes: item.laborMinutes || 0,
          });
        }
        const totals = calculateTotals(
          input.items,
          input.vatRate || existing.vatRate,
          input.discountPercent || existing.discountPercent,
        );
        Object.assign(updateData, totals);
      }

      if (Object.keys(updateData).length > 0) {
        await updateQuotation(input.id, updateData);
      }

      return { success: true };
    }),

  /** Mark quotation as sent */
  markSent: managerProcedure
    .input(z.object({
      id: z.number(),
      sentVia: z.enum(["email", "whatsapp", "sms", "link"]),
    }))
    .mutation(async ({ input, ctx }) => {
      const quotation = await getQuotationById(input.id);
      if (!quotation) throw new TRPCError({ code: "NOT_FOUND" });

      await updateQuotation(input.id, {
        status: "gesendet",
        sentAt: new Date(),
        sentVia: input.sentVia,
      });

      // Log contact
      await createContactHistory({
        customerId: quotation.customerId,
        contactType: input.sentVia === "whatsapp" ? "whatsapp" : input.sentVia === "sms" ? "sms" : "email",
        direction: "ausgehend",
        subject: `Offerte ${quotation.quotationNumber} gesendet`,
        content: `Offerte "${quotation.title}" per ${input.sentVia} gesendet`,
        userId: ctx.user.id,
        userName: ctx.user.name || "",
      });

      return { success: true };
    }),

  /** Cancel a quotation */
  cancel: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await updateQuotation(input.id, { status: "storniert" });
      return { success: true };
    }),

  /** Duplicate a quotation as a new draft */
  duplicate: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const original = await getQuotationById(input.id);
      if (!original) throw new TRPCError({ code: "NOT_FOUND" });
      const items = await getQuotationItems(input.id);
      const quotationNumber = await getNextDocumentNumber("quotation");
      const accessToken = nanoid(32);
      const validUntil = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      const id = await createQuotation({
        quotationNumber,
        customerId: original.customerId,
        vehicleId: original.vehicleId,
        title: `${original.title} (Kopie)`,
        description: original.description,
        internalNotes: original.internalNotes,
        status: "entwurf",
        accessToken,
        subtotal: original.subtotal,
        vatRate: original.vatRate,
        vatAmount: original.vatAmount,
        discountPercent: original.discountPercent,
        discountAmount: original.discountAmount,
        total: original.total,
        hourlyRate: original.hourlyRate,
        validUntil,
        createdBy: ctx.user.id,
      });

      for (const item of items) {
        await createQuotationItem({
          quotationId: id,
          position: item.position,
          itemType: item.itemType,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
          laborMinutes: item.laborMinutes,
        });
      }

      return { id, quotationNumber, accessToken };
    }),

  /** Convert accepted quotation to work order */
  convertToWorkOrder: managerProcedure
    .input(z.object({ quotationId: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const quotation = await getQuotationById(input.quotationId);
      if (!quotation) throw new TRPCError({ code: "NOT_FOUND" });
      if (quotation.status !== "akzeptiert") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Nur akzeptierte Offerten können in Aufträge umgewandelt werden" });
      }

      const orderNumber = await getNextDocumentNumber("workorder");
      const items = await getQuotationItems(input.quotationId);

      const workOrderId = await createWorkOrder({
        orderNumber,
        customerId: quotation.customerId,
        vehicleId: quotation.vehicleId,
        quotationId: quotation.id,
        title: quotation.title,
        description: quotation.description,
        status: "offen",
        priority: "normal",
        subtotal: quotation.subtotal,
        vatRate: quotation.vatRate,
        vatAmount: quotation.vatAmount,
        discountPercent: quotation.discountPercent,
        discountAmount: quotation.discountAmount,
        total: quotation.total,
        hourlyRate: quotation.hourlyRate,
        createdBy: ctx.user.id,
      });

      // Copy items
      for (const item of items) {
        await createWorkOrderItem({
          workOrderId: workOrderId,
          position: item.position,
          itemType: item.itemType,
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
          laborMinutes: item.laborMinutes,
        });
      }

      // Link quotation to work order
      await updateQuotation(input.quotationId, { workOrderId: workOrderId });

      return { workOrderId, orderNumber };
    }),

  // ─── Public endpoints for customer acceptance ────────────────────────────

  /** Get quotation by access token (public - for customer view) */
  getByToken: publicProcedure
    .input(z.object({ token: z.string().min(1) }))
    .query(async ({ input }) => {
      const quotation = await getQuotationByToken(input.token);
      if (!quotation) throw new TRPCError({ code: "NOT_FOUND", message: "Offerte nicht gefunden" });

      // Check if expired
      if (quotation.validUntil && new Date(quotation.validUntil) < new Date() && quotation.status === "gesendet") {
        await updateQuotation(quotation.id, { status: "abgelaufen" });
        quotation.status = "abgelaufen";
      }

      const items = await getQuotationItems(quotation.id);
      const customer = await getCustomerMasterById(quotation.customerId);
      const vehicle = quotation.vehicleId ? await getVehicleById(quotation.vehicleId) : null;

      // Return only safe fields (no internal notes)
      return {
        id: quotation.id,
        quotationNumber: quotation.quotationNumber,
        title: quotation.title,
        description: quotation.description,
        status: quotation.status,
        subtotal: quotation.subtotal,
        vatRate: quotation.vatRate,
        vatAmount: quotation.vatAmount,
        discountPercent: quotation.discountPercent,
        discountAmount: quotation.discountAmount,
        total: quotation.total,
        validUntil: quotation.validUntil,
        createdAt: quotation.createdAt,
        items,
        customer: customer ? { firstName: customer.firstName, lastName: customer.lastName, companyName: (customer as any).companyName || "" } : null,
        vehicle: vehicle ? { brand: vehicle.brand, model: vehicle.model, licensePlate: vehicle.licensePlate } : null,
      };
    }),

  /** Generate PDF for a quotation */
  generatePdf: staffProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const quotation = await getQuotationById(input.id);
      if (!quotation) throw new TRPCError({ code: "NOT_FOUND", message: "Offerte nicht gefunden" });

      const items = await getQuotationItems(input.id);
      const customer = await getCustomerMasterById(quotation.customerId);
      if (!customer) throw new TRPCError({ code: "NOT_FOUND", message: "Kunde nicht gefunden" });

      const vehicle = quotation.vehicleId ? await getVehicleById(quotation.vehicleId) : null;

      const pdfBuffer = await generateQuotationPdf({
        quotationNumber: quotation.quotationNumber,
        date: quotation.createdAt ? new Date(quotation.createdAt).getTime() : Date.now(),
        validUntil: quotation.validUntil ? new Date(quotation.validUntil).getTime() : Date.now() + 30 * 86400000,
        customer: {
          name: `${customer.firstName} ${customer.lastName}`,
          company: (customer as any).companyName || null,
          address: customer.address || null,
          zip: customer.zip || null,
          city: customer.city || null,
          email: customer.email || null,
        },
        vehicle: vehicle ? {
          brand: vehicle.brand,
          model: vehicle.model,
          licensePlate: vehicle.licensePlate,
          year: vehicle.firstRegistration ? parseInt(vehicle.firstRegistration.substring(0, 4)) || null : null,
        } : null,
        positions: items.map((item, idx) => ({
          position: item.position || idx + 1,
          description: item.description,
          type: item.itemType as "arbeit" | "material" | "fremdleistung",
          quantity: parseFloat(item.quantity) || 1,
          unit: item.unit,
          unitPrice: item.unitPrice,
          total: item.totalPrice,
          laborMinutes: item.laborMinutes || undefined,
        })),
        subtotal: quotation.subtotal,
        vatRate: parseFloat(quotation.vatRate) || 8.1,
        vatAmount: quotation.vatAmount,
        total: quotation.total,
        notes: quotation.description || null,
        hourlyRate: quotation.hourlyRate || 18964,
      });

      // Upload to S3
      const fileKey = `documents/offerten/${quotation.quotationNumber}-${Date.now()}.pdf`;
      const { url } = await storagePut(fileKey, pdfBuffer, "application/pdf");

      return { url, filename: `Offerte-${quotation.quotationNumber}.pdf` };
    }),

  /** Customer accepts or rejects a quotation (public) */
  respond: publicProcedure
    .input(z.object({
      token: z.string().min(1),
      accepted: z.boolean(),
      response: z.string().optional(),
      signatureData: z.string().optional(),
      signerName: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const quotation = await getQuotationByToken(input.token);
      if (!quotation) throw new TRPCError({ code: "NOT_FOUND", message: "Offerte nicht gefunden" });

      if (quotation.status !== "gesendet") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: quotation.status === "akzeptiert"
            ? "Diese Offerte wurde bereits akzeptiert"
            : quotation.status === "abgelehnt"
            ? "Diese Offerte wurde bereits abgelehnt"
            : "Diese Offerte kann nicht mehr beantwortet werden",
        });
      }

      // Check expiry
      if (quotation.validUntil && new Date(quotation.validUntil) < new Date()) {
        await updateQuotation(quotation.id, { status: "abgelaufen" });
        throw new TRPCError({ code: "BAD_REQUEST", message: "Diese Offerte ist abgelaufen" });
      }

      // Require signature for acceptance
      if (input.accepted && !input.signatureData) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Bitte unterschreiben Sie die Offerte" });
      }

      const updateData: Record<string, any> = {
        status: input.accepted ? "akzeptiert" : "abgelehnt",
        respondedAt: new Date(),
        customerResponse: input.response || null,
      };

      if (input.accepted && input.signatureData) {
        updateData.signatureData = input.signatureData;
        updateData.signerName = input.signerName || null;
        updateData.signedAt = new Date();
      }

      await updateQuotation(quotation.id, updateData);

      // Log contact
      const contactContent = input.accepted
        ? `Kunde hat die Offerte akzeptiert und digital unterschrieben${input.signerName ? ` (${input.signerName})` : ""}`
        : `Kunde hat die Offerte abgelehnt${input.response ? `: ${input.response}` : ""}`;

      await createContactHistory({
        customerId: quotation.customerId,
        contactType: "notiz",
        direction: "eingehend",
        subject: `Offerte ${quotation.quotationNumber} ${input.accepted ? "akzeptiert" : "abgelehnt"}`,
        content: contactContent,
      });

      return { success: true, status: input.accepted ? "akzeptiert" : "abgelehnt" };
    }),
});
