import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { managerProcedure, staffProcedure, publicProcedure, router } from "../_core/trpc";
import { nanoid } from "nanoid";
import {
  createInvoice,
  updateInvoice,
  getInvoiceById,
  getInvoiceByToken,
  listInvoices,
  createInvoiceItem,
  getInvoiceItems,
  deleteInvoiceItems,
  getNextDocumentNumber,
  getWorkOrderById,
  getWorkOrderItems,
  getCustomerMasterById,
  getVehicleById,
  createContactHistory,
  getConfigMap,
} from "../db";

/** Helper: get company info from config with fallbacks */
async function getCompanyConfig() {
  const c = await getConfigMap("company.");
  return {
    name: c.name || "Züri Garage AG",
    street: c.street || "Huttenstrasse 63",
    zip: c.zip || "8006",
    city: c.city || "Zürich",
    country: c.country || "CH",
    phone: c.phone || "",
    email: c.email || "",
    website: c.website || "www.zuerigarage.ch",
    iban: c.iban || "",
    qrIban: c.qr_iban || "",
    bankName: c.bank_name || "",
    mwstNr: c.mwst_nr || "",
  };
}
import { generateInvoicePdf } from "../pdfService";
import { storagePut } from "../storage";
import { sendEmail } from "../emailService";

const invoiceItemSchema = z.object({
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

/** Generate Swiss QR-Bill payload */
function generateQrBillPayload(invoice: any, customer: any, companyConfig?: Awaited<ReturnType<typeof getCompanyConfig>>) {
  // Swiss QR-Bill standard format (SPC)
  const amount = (invoice.total / 100).toFixed(2);
  const co = companyConfig || { name: "Züri Garage AG", street: "Huttenstrasse 63", zip: "8006", city: "Zürich", country: "CH", iban: "", qrIban: "" };
  const qrData = {
    header: {
      qrType: "SPC",
      version: "0200",
      coding: "1",
    },
    creditor: {
      iban: co.qrIban || co.iban || "",
      name: co.name,
      street: co.street,
      houseNumber: "",
      zip: co.zip,
      city: co.city,
      country: co.country || "CH",
    },
    amount: amount,
    currency: "CHF",
    debtor: {
      name: customer ? `${customer.firstName || ""} ${customer.lastName || ""}`.trim() : "",
      street: customer?.street || "",
      houseNumber: "",
      zip: customer?.zip || "",
      city: customer?.city || "",
      country: "CH",
    },
    reference: {
      type: "NON", // No reference (can be QRR or SCOR)
      reference: "",
    },
    additionalInfo: {
      message: `Rechnung ${invoice.invoiceNumber}`,
    },
  };
  return qrData;
}

export const invoiceRouter = router({
  /** List invoices with optional filters and search */
  list: staffProcedure
    .input(z.object({
      customerId: z.number().optional(),
      status: z.string().optional(),
      search: z.string().optional(),
      limit: z.number().optional(),
      offset: z.number().optional(),
    }).optional())
    .query(async ({ input }) => {
      return listInvoices(input || {});
    }),

  /** Get a single invoice with items */
  getById: staffProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const invoice = await getInvoiceById(input.id);
      if (!invoice) throw new TRPCError({ code: "NOT_FOUND", message: "Rechnung nicht gefunden" });
      const items = await getInvoiceItems(input.id);
      const customer = await getCustomerMasterById(invoice.customerId);
      const vehicle = invoice.vehicleId ? await getVehicleById(invoice.vehicleId) : null;
      const cc = await getCompanyConfig();
      const qrBill = generateQrBillPayload(invoice, customer, cc);
      return { ...invoice, items, customer, vehicle, qrBill };
    }),

  /** Create invoice from work order */
  createFromWorkOrder: managerProcedure
    .input(z.object({
      workOrderId: z.number(),
      paymentTermDays: z.number().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const workOrder = await getWorkOrderById(input.workOrderId);
      if (!workOrder) throw new TRPCError({ code: "NOT_FOUND", message: "Auftrag nicht gefunden" });

      const invoiceNumber = await getNextDocumentNumber("invoice");
      const totals = calculateTotals(
        (await getWorkOrderItems(input.workOrderId)),
        workOrder.vatRate,
        workOrder.discountPercent,
      );
      const dueDate = new Date(Date.now() + (input.paymentTermDays || 30) * 24 * 60 * 60 * 1000);

      const id = await createInvoice({
        invoiceNumber,
        customerId: workOrder.customerId,
        vehicleId: workOrder.vehicleId,
        workOrderId: input.workOrderId,
        title: workOrder.title,
        description: workOrder.description,
        status: "entwurf",
        subtotal: workOrder.subtotal,
        vatRate: workOrder.vatRate,
        vatAmount: workOrder.vatAmount,
        discountPercent: workOrder.discountPercent,
        discountAmount: workOrder.discountAmount,
        total: workOrder.total,
        dueDate,
        paymentTerms: `${input.paymentTermDays || 30} Tage netto`,
        createdBy: ctx.user.id,
      });

      // Copy items from work order
      const items = await getWorkOrderItems(input.workOrderId);
      for (const item of items) {
        await createInvoiceItem({
          invoiceId: id,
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

      return { id, invoiceNumber };
    }),

  /** Create a standalone invoice (not from work order) */
  create: managerProcedure
    .input(z.object({
      customerId: z.number(),
      vehicleId: z.number().optional(),
      title: z.string().min(1),
      description: z.string().optional(),
      paymentTermDays: z.number().optional(),
      vatRate: z.string().optional(),
      discountPercent: z.string().optional(),
      items: z.array(invoiceItemSchema),
    }))
    .mutation(async ({ input, ctx }) => {
      const invoiceNumber = await getNextDocumentNumber("invoice");
      const totals = calculateTotals(input.items, input.vatRate || "8.1", input.discountPercent || "0");
      const dueDate = new Date(Date.now() + (input.paymentTermDays || 30) * 24 * 60 * 60 * 1000);

      const id = await createInvoice({
        invoiceNumber,
        customerId: input.customerId,
        vehicleId: input.vehicleId || null,
        workOrderId: null,
        title: input.title,
        description: input.description || null,
        status: "entwurf",
        subtotal: totals.subtotal,
        vatRate: input.vatRate || "8.1",
        vatAmount: totals.vatAmount,
        discountPercent: input.discountPercent || "0",
        discountAmount: totals.discountAmount,
        total: totals.total,
        dueDate,
        paymentTerms: `${input.paymentTermDays || 30} Tage netto`,
        createdBy: ctx.user.id,
      });

      for (let i = 0; i < input.items.length; i++) {
        const item = input.items[i];
        await createInvoiceItem({
          invoiceId: id,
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

      return { id, invoiceNumber };
    }),

  /** Update invoice (only if draft) */
  update: managerProcedure
    .input(z.object({
      id: z.number(),
      title: z.string().optional(),
      description: z.string().optional(),
      paymentTermDays: z.number().optional(),
      vatRate: z.string().optional(),
      discountPercent: z.string().optional(),
      items: z.array(invoiceItemSchema).optional(),
    }))
    .mutation(async ({ input }) => {
      const existing = await getInvoiceById(input.id);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND" });
      if (existing.status !== "entwurf") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Nur Entwürfe können bearbeitet werden" });
      }

      const { id, items, ...updateData } = input;

      if (items) {
        await deleteInvoiceItems(id);
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          await createInvoiceItem({
            invoiceId: id,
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
          items,
          input.vatRate || existing.vatRate,
          input.discountPercent || existing.discountPercent,
        );
        Object.assign(updateData, totals);
      }

      if (input.paymentTermDays) {
        (updateData as any).dueDate = new Date(Date.now() + input.paymentTermDays * 24 * 60 * 60 * 1000);
      }

      await updateInvoice(id, updateData as any);
      return { success: true };
    }),

  /** Mark invoice as sent */
  markSent: managerProcedure
    .input(z.object({
      id: z.number(),
      sentVia: z.enum(["email", "whatsapp", "post", "hand"]),
    }))
    .mutation(async ({ input, ctx }) => {
      const invoice = await getInvoiceById(input.id);
      if (!invoice) throw new TRPCError({ code: "NOT_FOUND" });

      await updateInvoice(input.id, {
        status: "versendet",
        sentAt: new Date(),
        sentVia: input.sentVia,
      });

      await createContactHistory({
        customerId: invoice.customerId,
        contactType: input.sentVia === "whatsapp" ? "whatsapp" : "email",
        direction: "ausgehend",
        subject: `Rechnung ${invoice.invoiceNumber} gesendet`,
        content: `Rechnung "${invoice.title}" per ${input.sentVia} gesendet. Betrag: CHF ${(invoice.total / 100).toFixed(2)}`,
        userId: ctx.user.id,
        userName: ctx.user.name || "",
      });

      return { success: true };
    }),

  /** Record a payment */
  recordPayment: managerProcedure
    .input(z.object({
      id: z.number(),
      paidAmount: z.number().int(),
      paymentMethod: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const invoice = await getInvoiceById(input.id);
      if (!invoice) throw new TRPCError({ code: "NOT_FOUND" });

      const totalPaid = (invoice.paidAmount || 0) + input.paidAmount;
      const isFullyPaid = totalPaid >= invoice.total;

      await updateInvoice(input.id, {
        paidAmount: totalPaid,
        paidAt: isFullyPaid ? new Date() : undefined,
        paymentMethod: input.paymentMethod || "",
        status: isFullyPaid ? "bezahlt" : "teilbezahlt",
      });

      await createContactHistory({
        customerId: invoice.customerId,
        contactType: "notiz",
        direction: "eingehend",
        subject: `Zahlung für Rechnung ${invoice.invoiceNumber}`,
        content: `Zahlung erhalten: CHF ${(input.paidAmount / 100).toFixed(2)}${input.paymentMethod ? ` (${input.paymentMethod})` : ""}`,
        userId: ctx.user.id,
        userName: ctx.user.name || "",
      });

      return { success: true, fullyPaid: isFullyPaid };
    }),

  /** Mark invoice as overdue */
  markOverdue: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await updateInvoice(input.id, { status: "ueberfaellig" });
      return { success: true };
    }),

  /** Send a reminder/Mahnung */
  sendReminder: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input, ctx }) => {
      const invoice = await getInvoiceById(input.id);
      if (!invoice) throw new TRPCError({ code: "NOT_FOUND" });
      if (["bezahlt", "storniert", "entwurf"].includes(invoice.status)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Für diese Rechnung kann keine Mahnung erstellt werden" });
      }
      const newCount = (invoice.reminderCount || 0) + 1;
      await updateInvoice(input.id, {
        reminderCount: newCount,
        lastReminderAt: new Date(),
        status: "ueberfaellig",
      });
      await createContactHistory({
        customerId: invoice.customerId,
        contactType: "notiz",
        direction: "ausgehend",
        subject: `${newCount}. Mahnung für Rechnung ${invoice.invoiceNumber}`,
        content: `Mahnung Nr. ${newCount} erstellt. Offener Betrag: CHF ${((invoice.total - (invoice.paidAmount || 0)) / 100).toFixed(2)}`,
        userId: ctx.user.id,
        userName: ctx.user.name || "",
      });
      return { success: true, reminderCount: newCount };
    }),

  /** Get invoice statistics / dashboard data */
  stats: staffProcedure
    .query(async () => {
      const all = await listInvoices({ limit: 1000 });
      const now = Date.now();
      let totalOpen = 0;
      let totalOverdue = 0;
      let totalPaid = 0;
      let monthRevenue = 0;
      const thisMonth = new Date();
      thisMonth.setDate(1);
      thisMonth.setHours(0, 0, 0, 0);
      const monthStart = thisMonth.getTime();
      
      for (const inv of all) {
        if (inv.status === "bezahlt") {
          totalPaid += inv.total;
          if (inv.paidAt && new Date(inv.paidAt).getTime() >= monthStart) {
            monthRevenue += inv.total;
          }
        } else if (inv.status === "storniert") {
          // skip
        } else {
          const openAmount = inv.total - (inv.paidAmount || 0);
          totalOpen += openAmount;
          if (inv.dueDate && new Date(inv.dueDate).getTime() < now) {
            totalOverdue += openAmount;
          }
        }
      }
      return { totalOpen, totalOverdue, totalPaid, monthRevenue, count: all.length };
    }),

  /** Cancel/storno an invoice */
  cancel: managerProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const invoice = await getInvoiceById(input.id);
      if (!invoice) throw new TRPCError({ code: "NOT_FOUND" });
      if (invoice.status === "storniert") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Rechnung ist bereits storniert" });
      }
      await updateInvoice(input.id, { status: "storniert" });
      return { success: true };
    }),

  /** Send payment link to customer via email */
  sendPaymentLink: managerProcedure
    .input(z.object({
      id: z.number(),
      via: z.enum(["email", "whatsapp"]).default("email"),
      origin: z.string().url(),
    }))
    .mutation(async ({ input, ctx }) => {
      const invoice = await getInvoiceById(input.id);
      if (!invoice) throw new TRPCError({ code: "NOT_FOUND", message: "Rechnung nicht gefunden" });
      const customer = await getCustomerMasterById(invoice.customerId);
      if (!customer) throw new TRPCError({ code: "NOT_FOUND", message: "Kunde nicht gefunden" });

      // Generate or reuse payment link token
      let token = (invoice as any).paymentLinkToken;
      if (!token) {
        token = nanoid(32);
        await updateInvoice(input.id, { paymentLinkToken: token } as any);
      }

      const paymentUrl = `${input.origin}/rechnung/${token}`;
      const amount = (invoice.total / 100).toFixed(2);
      const customerName = `${customer.firstName} ${customer.lastName}`.trim();
      const co = await getCompanyConfig();

      if (input.via === "email" && customer.email) {
        const html = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: #1a1a2e; color: white; padding: 24px; border-radius: 8px 8px 0 0;">
              <h2 style="margin: 0;">Rechnung ${invoice.invoiceNumber}</h2>
              <p style="margin: 4px 0 0; opacity: 0.9;">${co.name}</p>
            </div>
            <div style="border: 1px solid #e4e4e7; border-top: none; padding: 24px; border-radius: 0 0 8px 8px;">
              <p>Guten Tag ${customerName},</p>
              <p>Anbei finden Sie Ihre Rechnung <strong>${invoice.invoiceNumber}</strong> über <strong>CHF ${amount}</strong>.</p>
              <p>Sie können die Rechnung bequem online einsehen und bezahlen:</p>
              <div style="text-align: center; margin: 24px 0;">
                <a href="${paymentUrl}" style="display: inline-block; background: #1a1a2e; color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: bold;">Rechnung anzeigen & bezahlen</a>
              </div>
              <p style="color: #71717a; font-size: 13px;">Oder kopieren Sie diesen Link: ${paymentUrl}</p>
              <hr style="border: none; border-top: 1px solid #e4e4e7; margin: 20px 0;" />
              <table style="width: 100%; font-size: 14px;">
                <tr><td style="color: #71717a;">Rechnungsnummer</td><td style="text-align: right; font-weight: bold;">${invoice.invoiceNumber}</td></tr>
                <tr><td style="color: #71717a;">Betrag</td><td style="text-align: right; font-weight: bold;">CHF ${amount}</td></tr>
                <tr><td style="color: #71717a;">Zahlungsfrist</td><td style="text-align: right;">${invoice.paymentTerms || "30 Tage netto"}</td></tr>
              </table>
            </div>
            <p style="color: #a1a1aa; font-size: 12px; margin-top: 16px; text-align: center;">${co.name} · ${co.street} · ${co.zip} ${co.city}${co.website ? ` · ${co.website}` : ""}</p>
          </div>`;
        await sendEmail(customer.email, `Rechnung ${invoice.invoiceNumber} – CHF ${amount}`, html);
      }

      await updateInvoice(input.id, { status: "versendet", sentAt: new Date(), sentVia: input.via } as any);

      await createContactHistory({
        customerId: invoice.customerId,
        contactType: input.via === "whatsapp" ? "whatsapp" : "email",
        direction: "ausgehend",
        subject: `Zahlungslink für Rechnung ${invoice.invoiceNumber} gesendet`,
        content: `Zahlungslink per ${input.via} gesendet: ${paymentUrl}`,
        userId: ctx.user.id,
        userName: ctx.user.name || "",
      });

      return { success: true, paymentUrl, token };
    }),

  /** Generate PDF for an invoice with Swiss QR-Bill */
  generatePdf: staffProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      const invoice = await getInvoiceById(input.id);
      if (!invoice) throw new TRPCError({ code: "NOT_FOUND", message: "Rechnung nicht gefunden" });

      const items = await getInvoiceItems(input.id);
      const customer = await getCustomerMasterById(invoice.customerId);
      if (!customer) throw new TRPCError({ code: "NOT_FOUND", message: "Kunde nicht gefunden" });

      const vehicle = invoice.vehicleId ? await getVehicleById(invoice.vehicleId) : null;
      const workOrder = invoice.workOrderId ? await getWorkOrderById(invoice.workOrderId) : null;

      const pdfBuffer = await generateInvoicePdf({
        invoiceNumber: invoice.invoiceNumber,
        date: invoice.createdAt ? new Date(invoice.createdAt).getTime() : Date.now(),
        dueDate: invoice.dueDate ? new Date(invoice.dueDate).getTime() : Date.now() + 30 * 86400000,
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
        workOrderNumber: workOrder?.orderNumber || null,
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
        subtotal: invoice.subtotal,
        vatRate: parseFloat(invoice.vatRate) || 8.1,
        vatAmount: invoice.vatAmount,
        total: invoice.total,
        notes: invoice.description || null,
        hourlyRate: 18964,
        paymentTerms: invoice.paymentTerms || null,
        qrReference: invoice.invoiceNumber,
      });

      // Upload to S3
      const fileKey = `documents/rechnungen/${invoice.invoiceNumber}-${Date.now()}.pdf`;
      const { url } = await storagePut(fileKey, pdfBuffer, "application/pdf");

      return { url, filename: `Rechnung-${invoice.invoiceNumber}.pdf` };
    }),

  // ─── Public endpoints for customer view ──────────────────────────────────

  /** Get invoice by access token (public - for customer view) */
  getByToken: publicProcedure
    .input(z.object({ token: z.string().min(1) }))
    .query(async ({ input }) => {
      const invoice = await getInvoiceByToken(input.token);
      if (!invoice) throw new TRPCError({ code: "NOT_FOUND", message: "Rechnung nicht gefunden" });

      const items = await getInvoiceItems(invoice.id);
      const customer = await getCustomerMasterById(invoice.customerId);
      const vehicle = invoice.vehicleId ? await getVehicleById(invoice.vehicleId) : null;
      const cc = await getCompanyConfig();
      const qrBill = generateQrBillPayload(invoice, customer, cc);

      return {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        title: invoice.title,
        description: invoice.description,
        status: invoice.status,
        subtotal: invoice.subtotal,
        vatRate: invoice.vatRate,
        vatAmount: invoice.vatAmount,
        discountPercent: invoice.discountPercent,
        discountAmount: invoice.discountAmount,
        total: invoice.total,
        paidAmount: invoice.paidAmount,
        dueDate: invoice.dueDate,
        createdAt: invoice.createdAt,
        items,
        customer: customer ? { firstName: customer.firstName, lastName: customer.lastName, companyName: (customer as any).companyName || "" } : null,
        vehicle: vehicle ? { brand: vehicle.brand, model: vehicle.model, licensePlate: vehicle.licensePlate } : null,
        qrBill,
      };
    }),
});
