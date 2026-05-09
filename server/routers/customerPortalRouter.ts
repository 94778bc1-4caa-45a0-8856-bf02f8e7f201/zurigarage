/**
 * Customer Portal Router
 * Public endpoints for customers to check order status and download invoices
 * Access via email + last name lookup (no login required)
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import {
  customers,
  workOrders,
  workOrderItems,
  invoices,
  invoiceItems,
  vehicles,
} from "../../drizzle/schema";
import { eq, and, desc } from "drizzle-orm";
import { generateInvoicePdf } from "../pdfService";
import { storagePut } from "../storage";
import { getCustomerMasterById, getVehicleById, getWorkOrderById, getInvoiceItems as getInvoiceItemsDb } from "../db";

// ─── Helper: Verify customer identity ───────────────────────────────────────
async function verifyCustomer(email: string, lastName: string): Promise<number | null> {
  const db = await getDb();
  if (!db) return null;

  const rows = await db.select({ id: customers.id, lastName: customers.lastName, email: customers.email })
    .from(customers)
    .where(eq(customers.email, email.trim().toLowerCase()))
    .limit(5);

  // Match last name case-insensitive
  const match = rows.find(r => r.lastName.toLowerCase() === lastName.trim().toLowerCase());
  return match ? match.id : null;
}

export const customerPortalRouter = router({
  // Verify customer identity and get their data
  lookup: publicProcedure
    .input(z.object({
      email: z.string().email(),
      lastName: z.string().min(1),
    }))
    .query(async ({ input }) => {
      const customerId = await verifyCustomer(input.email, input.lastName);
      if (!customerId) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Kein Kunde mit dieser E-Mail und diesem Nachnamen gefunden.",
        });
      }

      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      // Get customer info
      const customer = await getCustomerMasterById(customerId);
      if (!customer) throw new TRPCError({ code: "NOT_FOUND" });

      // Get work orders
      const orders = await db.select({
        id: workOrders.id,
        orderNumber: workOrders.orderNumber,
        title: workOrders.title,
        status: workOrders.status,
        createdAt: workOrders.createdAt,
        vehicleId: workOrders.vehicleId,
        targetMinutesTotal: workOrders.targetMinutesTotal,
        actualMinutesTotal: workOrders.actualMinutesTotal,
      })
        .from(workOrders)
        .where(eq(workOrders.customerId, customerId))
        .orderBy(desc(workOrders.createdAt))
        .limit(50);

      // Get vehicles for orders
      const vehicleIds = Array.from(new Set(orders.filter(o => o.vehicleId).map(o => o.vehicleId!)));
      const vehicleMap = new Map<number, { brand: string; model: string; licensePlate: string }>();
      for (const vid of vehicleIds) {
        const v = await getVehicleById(vid);
        if (v) vehicleMap.set(vid, { brand: v.brand, model: v.model, licensePlate: v.licensePlate });
      }

      // Get invoices
      const customerInvoices = await db.select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        title: invoices.title,
        status: invoices.status,
        total: invoices.total,
        paidAmount: invoices.paidAmount,
        dueDate: invoices.dueDate,
        createdAt: invoices.createdAt,
      })
        .from(invoices)
        .where(eq(invoices.customerId, customerId))
        .orderBy(desc(invoices.createdAt))
        .limit(50);

      return {
        customer: {
          firstName: customer.firstName,
          lastName: customer.lastName,
          companyName: (customer as any).companyName || "",
        },
        orders: orders.map(o => ({
          ...o,
          vehicle: o.vehicleId ? vehicleMap.get(o.vehicleId) || null : null,
        })),
        invoices: customerInvoices,
      };
    }),

  // Get work order details
  getOrderDetails: publicProcedure
    .input(z.object({
      email: z.string().email(),
      lastName: z.string().min(1),
      orderId: z.number(),
    }))
    .query(async ({ input }) => {
      const customerId = await verifyCustomer(input.email, input.lastName);
      if (!customerId) throw new TRPCError({ code: "UNAUTHORIZED", message: "Zugriff verweigert" });

      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [order] = await db.select().from(workOrders)
        .where(and(eq(workOrders.id, input.orderId), eq(workOrders.customerId, customerId)))
        .limit(1);

      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Auftrag nicht gefunden" });

      const items = await db.select().from(workOrderItems)
        .where(eq(workOrderItems.workOrderId, order.id));

      const vehicle = order.vehicleId ? await getVehicleById(order.vehicleId) : null;

      return {
        id: order.id,
        orderNumber: order.orderNumber,
        title: order.title,
        description: order.description,
        status: order.status,
        createdAt: order.createdAt,
        items: items.map(i => ({
          description: i.description,
          itemType: i.itemType,
          quantity: i.quantity,
          unit: i.unit,
          unitPrice: i.unitPrice,
          totalPrice: i.totalPrice,
        })),
        vehicle: vehicle ? {
          brand: vehicle.brand,
          model: vehicle.model,
          licensePlate: vehicle.licensePlate,
          firstRegistration: vehicle.firstRegistration,
        } : null,
      };
    }),

  // Download invoice PDF
  downloadInvoicePdf: publicProcedure
    .input(z.object({
      email: z.string().email(),
      lastName: z.string().min(1),
      invoiceId: z.number(),
    }))
    .mutation(async ({ input }) => {
      const customerId = await verifyCustomer(input.email, input.lastName);
      if (!customerId) throw new TRPCError({ code: "UNAUTHORIZED", message: "Zugriff verweigert" });

      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });

      const [invoice] = await db.select().from(invoices)
        .where(and(eq(invoices.id, input.invoiceId), eq(invoices.customerId, customerId)))
        .limit(1);

      if (!invoice) throw new TRPCError({ code: "NOT_FOUND", message: "Rechnung nicht gefunden" });

      const items = await getInvoiceItemsDb(invoice.id);
      const customer = await getCustomerMasterById(customerId);
      if (!customer) throw new TRPCError({ code: "NOT_FOUND" });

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
        } : null,
        workOrderNumber: workOrder?.orderNumber || undefined,
        positions: items.map((item, idx) => ({
          position: idx + 1,
          description: item.description,
          type: item.itemType as "arbeit" | "material" | "fremdleistung",
          quantity: parseInt(item.quantity || "1", 10),
          unit: item.unit || "Stk.",
          unitPrice: item.unitPrice,
          total: item.totalPrice,
          laborMinutes: item.laborMinutes || undefined,
        })),
        subtotal: invoice.subtotal,
        vatRate: parseFloat(invoice.vatRate) || 8.1,
        vatAmount: invoice.vatAmount,
        total: invoice.total,
        hourlyRate: 0,
        qrReference: invoice.qrReference || null,
      });

      const fileKey = `customer-invoices/${customerId}-${invoice.invoiceNumber}-${Date.now()}.pdf`;
      const { url } = await storagePut(fileKey, pdfBuffer, "application/pdf");
      return { url, filename: `Rechnung-${invoice.invoiceNumber}.pdf` };
    }),
});
