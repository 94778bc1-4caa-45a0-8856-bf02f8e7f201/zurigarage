import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { managerProcedure, staffProcedure, router } from "../_core/trpc";
import {
  createWorkOrder,
  updateWorkOrder,
  getWorkOrderById,
  listWorkOrders,
  createWorkOrderItem,
  getWorkOrderItems,
  deleteWorkOrderItems,
  createWorkOrderPhoto,
  getWorkOrderPhotos,
  deleteWorkOrderPhoto,
  getNextDocumentNumber,
  createContactHistory,
  getCustomerMasterById,
  getVehicleById,
  saveWorkOrderSignature,
} from "../db";
import { storagePut } from "../storage";
import { sendEmail, isEmailConfiguredAsync } from "../emailService";

const workOrderItemSchema = z.object({
  itemType: z.enum(["arbeit", "material", "fremdleistung"]),
  source: z.enum(["stammdaten", "freiposition", "lieferant", "werkstattdb"]).default("freiposition"),
  catalogItemId: z.number().nullable().optional(),
  supplierName: z.string().optional(),
  articleNumber: z.string().optional(),
  description: z.string().min(1),
  quantity: z.string().default("1"),
  unit: z.string().default("Stk."),
  unitPrice: z.number().int(),
  totalPrice: z.number().int(),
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

export const workOrderRouter = router({
  /** List work orders with optional filters */
  list: staffProcedure
    .input(z.object({
      customerId: z.number().optional(),
      vehicleId: z.number().optional(),
      status: z.string().optional(),
      limit: z.number().optional(),
      offset: z.number().optional(),
    }).optional())
    .query(async ({ input }) => {
      return listWorkOrders(input || {});
    }),

  /** Get a single work order with items and photos */
  getById: staffProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const workOrder = await getWorkOrderById(input.id);
      if (!workOrder) throw new TRPCError({ code: "NOT_FOUND", message: "Auftrag nicht gefunden" });
      const items = await getWorkOrderItems(input.id);
      const photos = await getWorkOrderPhotos(input.id);
      const customer = await getCustomerMasterById(workOrder.customerId);
      const vehicle = workOrder.vehicleId ? await getVehicleById(workOrder.vehicleId) : null;
      return { ...workOrder, items, photos, customer, vehicle };
    }),

  /** Create a new work order */
  create: managerProcedure
    .input(z.object({
      customerId: z.number(),
      vehicleId: z.number().optional(),
      appointmentId: z.number().optional(),
      title: z.string().min(1),
      description: z.string().optional(),
      internalNotes: z.string().optional(),
      priority: z.enum(["normal", "hoch", "dringend"]).optional(),
      assignedTo: z.number().optional(),
      mileageIn: z.number().optional(),
      plannedStart: z.number().optional(),
      plannedEnd: z.number().optional(),
      vatRate: z.string().optional(),
      discountPercent: z.string().optional(),
      hourlyRate: z.number().int().optional(),
      items: z.array(workOrderItemSchema),
    }))
    .mutation(async ({ input, ctx }) => {
      const orderNumber = await getNextDocumentNumber("workorder");
      const totals = calculateTotals(input.items, input.vatRate || "8.1", input.discountPercent || "0");

      const id = await createWorkOrder({
        orderNumber,
        customerId: input.customerId,
        vehicleId: input.vehicleId || null,
        appointmentId: input.appointmentId || null,
        title: input.title,
        description: input.description || null,
        internalNotes: input.internalNotes || null,
        status: "offen",
        priority: input.priority || "normal",
        assignedTo: input.assignedTo || null,
        mileageIn: input.mileageIn || 0,
        plannedStart: input.plannedStart || null,
        plannedEnd: input.plannedEnd || null,
        subtotal: totals.subtotal,
        vatRate: input.vatRate || "8.1",
        vatAmount: totals.vatAmount,
        discountPercent: input.discountPercent || "0",
        discountAmount: totals.discountAmount,
        total: totals.total,
        hourlyRate: input.hourlyRate || 18964,
        createdBy: ctx.user.id,
      });

      // Create items
      for (let i = 0; i < input.items.length; i++) {
        const item = input.items[i];
        await createWorkOrderItem({
          workOrderId: id,
          position: i + 1,
          itemType: item.itemType,
          source: item.source || "freiposition",
          catalogItemId: item.catalogItemId || null,
          supplierName: item.supplierName || "",
          articleNumber: item.articleNumber || "",
          description: item.description,
          quantity: item.quantity,
          unit: item.unit,
          unitPrice: item.unitPrice,
          totalPrice: item.totalPrice,
          laborMinutes: item.laborMinutes || 0,
        });
      }

      // Log contact
      await createContactHistory({
        customerId: input.customerId,
        contactType: "notiz",
        direction: "ausgehend",
        subject: `Auftrag ${orderNumber} erstellt`,
        content: `Neuer Auftrag: ${input.title}`,
        userId: ctx.user.id,
        userName: ctx.user.name || "",
      });

      return { id, orderNumber };
    }),

  /** Update work order details */
  update: managerProcedure
    .input(z.object({
      id: z.number(),
      title: z.string().optional(),
      description: z.string().optional(),
      internalNotes: z.string().optional(),
      priority: z.enum(["normal", "hoch", "dringend"]).optional(),
      assignedTo: z.number().nullable().optional(),
      mileageIn: z.number().optional(),
      mileageOut: z.number().optional(),
      plannedStart: z.number().nullable().optional(),
      plannedEnd: z.number().nullable().optional(),
      vatRate: z.string().optional(),
      discountPercent: z.string().optional(),
      hourlyRate: z.number().int().optional(),
      items: z.array(workOrderItemSchema).optional(),
    }))
    .mutation(async ({ input }) => {
      const existing = await getWorkOrderById(input.id);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

      const { id, items, ...updateData } = input;

      // Update items if provided
      if (items) {
        await deleteWorkOrderItems(id);
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          await createWorkOrderItem({
            workOrderId: id,
            position: i + 1,
            itemType: item.itemType,
            source: item.source || "freiposition",
            catalogItemId: item.catalogItemId || null,
            supplierName: item.supplierName || "",
            articleNumber: item.articleNumber || "",
            description: item.description,
            quantity: item.quantity,
            unit: item.unit,
            unitPrice: item.unitPrice,
            totalPrice: item.totalPrice,
            laborMinutes: item.laborMinutes || 0,
          });
        }
        const totals = calculateTotals(
          items,
          input.vatRate || existing.vatRate,
          input.discountPercent || existing.discountPercent,
        );
        Object.assign(updateData, totals);
      }

      await updateWorkOrder(id, updateData as any);
      return { success: true };
    }),

  /** Update work order status */
  updateStatus: staffProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["offen", "in_arbeit", "wartet_auf_teile", "fertig", "abgeholt", "storniert"]),
    }))
    .mutation(async ({ input, ctx }) => {
      const existing = await getWorkOrderById(input.id);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });

      const updateData: Record<string, any> = { status: input.status };

      // Auto-set timestamps
      if (input.status === "in_arbeit" && !existing.actualStart) {
        updateData.actualStart = Date.now();
      }
      if (input.status === "fertig" || input.status === "abgeholt") {
        if (!existing.actualEnd) updateData.actualEnd = Date.now();
      }

      await updateWorkOrder(input.id, updateData);

      // Log status change
      await createContactHistory({
        customerId: existing.customerId,
        contactType: "notiz",
        direction: "ausgehend",
        subject: `Auftrag ${existing.orderNumber} Status: ${input.status}`,
        content: `Auftragsstatus geändert zu: ${input.status}`,
        userId: ctx.user.id,
        userName: ctx.user.name || "",
      });

      return { success: true };
    }),

  // ─── Photo Documentation (Annahme-App) ──────────────────────────────────

  /** Upload a photo to a work order */
  uploadPhoto: staffProcedure
    .input(z.object({
      workOrderId: z.number(),
      category: z.enum(["annahme", "befund", "erledigt"]),
      caption: z.string().optional(),
      /** Base64 encoded image data */
      imageData: z.string(),
      /** MIME type */
      mimeType: z.string().default("image/jpeg"),
    }))
    .mutation(async ({ input, ctx }) => {
      const workOrder = await getWorkOrderById(input.workOrderId);
      if (!workOrder) throw new TRPCError({ code: "NOT_FOUND", message: "Auftrag nicht gefunden" });

      // Decode base64 and upload to S3
      const buffer = Buffer.from(input.imageData, "base64");
      const ext = input.mimeType === "image/png" ? "png" : "jpg";
      const fileKey = `work-orders/${input.workOrderId}/${input.category}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

      const { url, key } = await storagePut(fileKey, buffer, input.mimeType);

      const photoId = await createWorkOrderPhoto({
        workOrderId: input.workOrderId,
        category: input.category,
        photoUrl: url,
        storageKey: key,
        caption: input.caption || "",
        takenBy: ctx.user.id,
        takenByName: ctx.user.name || "",
      });

      return { id: photoId, url };
    }),

  /** Get photos for a work order */
  getPhotos: staffProcedure
    .input(z.object({
      workOrderId: z.number(),
      category: z.string().optional(),
    }))
    .query(async ({ input }) => {
      return getWorkOrderPhotos(input.workOrderId, input.category);
    }),

  /** Delete a photo */
  deletePhoto: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await deleteWorkOrderPhoto(input.id);
      return { success: true };
    }),

  /** Save customer signature on work order */
  saveSignature: staffProcedure
    .input(z.object({
      id: z.number(),
      signatureData: z.string().min(1, "Unterschrift ist erforderlich"),
    }))
    .mutation(async ({ input, ctx }) => {
      const order = await getWorkOrderById(input.id);
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Auftrag nicht gefunden" });
      await saveWorkOrderSignature(input.id, input.signatureData);
      await createContactHistory({
        customerId: order.customerId,
        contactType: "notiz",
        direction: "ausgehend",
        subject: `Auftrag ${order.orderNumber} digital unterschrieben`,
        content: `Kunde hat Auftrag digital unterschrieben`,
        userId: ctx.user.id,
        userName: ctx.user.name || "",
      });
      return { success: true };
    }),

  /** Send work order confirmation email to customer */
  sendConfirmationEmail: staffProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const order = await getWorkOrderById(input.id);
      if (!order) throw new TRPCError({ code: "NOT_FOUND" });
      const customer = await getCustomerMasterById(order.customerId);
      if (!customer) throw new TRPCError({ code: "NOT_FOUND", message: "Kunde nicht gefunden" });
      if (!customer.email) throw new TRPCError({ code: "BAD_REQUEST", message: "Kunde hat keine E-Mail-Adresse" });
      const isConfigured = await isEmailConfiguredAsync();
      if (!isConfigured) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "E-Mail ist nicht konfiguriert. Bitte SMTP-Einstellungen prüfen." });
      const items = await getWorkOrderItems(order.id);
      const vehicle = order.vehicleId ? await getVehicleById(order.vehicleId) : null;
      // Build HTML email
      const itemRows = items.map(i => `<tr><td style="padding:8px;border-bottom:1px solid #eee">${i.description}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${i.quantity} ${i.unit}</td><td style="padding:8px;border-bottom:1px solid #eee;text-align:right">CHF ${(i.totalPrice / 100).toFixed(2)}</td></tr>`).join("");
      const html = `
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
          <div style="background:#1a1a1a;color:white;padding:24px;text-align:center">
            <h1 style="margin:0;font-size:20px">Auftragsbestätigung</h1>
          </div>
          <div style="padding:24px;background:#f9f9f9">
            <p>Guten Tag ${customer.firstName} ${customer.lastName},</p>
            <p>Vielen Dank für Ihren Auftrag. Hier die Details:</p>
            <table style="width:100%;margin:16px 0;background:white;border-radius:8px;overflow:hidden">
              <tr style="background:#f0f0f0"><td style="padding:8px"><strong>Auftragsnummer</strong></td><td style="padding:8px">${order.orderNumber}</td></tr>
              <tr><td style="padding:8px"><strong>Betreff</strong></td><td style="padding:8px">${order.title}</td></tr>
              ${vehicle ? `<tr style="background:#f0f0f0"><td style="padding:8px"><strong>Fahrzeug</strong></td><td style="padding:8px">${vehicle.brand} ${vehicle.model} (${vehicle.licensePlate})</td></tr>` : ""}
              <tr><td style="padding:8px"><strong>Status</strong></td><td style="padding:8px">${order.status}</td></tr>
            </table>
            ${items.length > 0 ? `
            <h3 style="margin:16px 0 8px">Positionen</h3>
            <table style="width:100%;background:white;border-radius:8px;overflow:hidden">
              <thead><tr style="background:#f0f0f0"><th style="padding:8px;text-align:left">Beschreibung</th><th style="padding:8px;text-align:right">Menge</th><th style="padding:8px;text-align:right">Betrag</th></tr></thead>
              <tbody>${itemRows}</tbody>
              <tfoot><tr style="background:#f0f0f0;font-weight:bold"><td style="padding:8px" colspan="2">Total (inkl. MwSt)</td><td style="padding:8px;text-align:right">CHF ${(order.total / 100).toFixed(2)}</td></tr></tfoot>
            </table>` : ""}
            <p style="margin-top:24px;color:#666;font-size:12px">Bei Fragen stehen wir Ihnen gerne zur Verfügung.</p>
          </div>
          <div style="background:#1a1a1a;color:#999;padding:16px;text-align:center;font-size:12px">
            Züri Garage &bull; Ihr Vertrauen, unsere Leidenschaft
          </div>
        </div>`;
      const sent = await sendEmail(customer.email, `Auftragsbestätigung ${order.orderNumber}`, html);
      if (!sent) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "E-Mail konnte nicht gesendet werden" });
      // Log the email
      await createContactHistory({
        customerId: order.customerId,
        contactType: "email",
        direction: "ausgehend",
        subject: `Auftragsbestätigung ${order.orderNumber}`,
        content: `Auftragsbestätigung per E-Mail gesendet an ${customer.email}`,
        userId: ctx.user.id,
        userName: ctx.user.name || "",
      });
      return { success: true, email: customer.email };
    }),
});
