import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useRoute } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Receipt,
  Loader2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Download,
  CreditCard,
  Building2,
  Car,
  CalendarDays,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function InvoicePayment() {
  const { t } = useI18n();
  const [, params] = useRoute("/rechnung/:token");
  const token = params?.token || "";

  const STATUS_MAP: Record<string, { label: string; color: string; icon: typeof CheckCircle2 }> = {
    entwurf: { label: t("ipay.status.entwurf"), color: "bg-zinc-100 text-zinc-600", icon: Clock },
    versendet: { label: t("ipay.status.offen"), color: "bg-blue-100 text-blue-700", icon: Receipt },
    bezahlt: { label: t("ipay.status.bezahlt"), color: "bg-green-100 text-green-700", icon: CheckCircle2 },
    teilbezahlt: { label: t("ipay.status.teilbezahlt"), color: "bg-amber-100 text-amber-700", icon: CreditCard },
    ueberfaellig: { label: t("ipay.status.ueberfaellig"), color: "bg-red-100 text-red-700", icon: AlertTriangle },
    storniert: { label: t("ipay.status.storniert"), color: "bg-zinc-100 text-zinc-500", icon: Clock },
  };

  const { data: companyData } = trpc.companyInfo.get.useQuery();
  const company = companyData || {
    companyName: "Züri Garage AG",
    street: "Huttenstrasse 63",
    zip: "8006",
    city: "Zürich",
    phone: "",
    email: "",
    website: "www.zuerigarage.ch",
  };

  const { data: invoice, isLoading, error } = trpc.invoice.getByToken.useQuery(
    { token },
    { enabled: !!token, retry: false }
  );

  const formatCHF = (amount: number) =>
    new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" }).format(amount / 100);

  const formatDate = (ts: number | Date | string | null | undefined) => {
    if (!ts) return "–";
    const d = ts instanceof Date ? ts : new Date(ts);
    return d.toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-zinc-400 mb-3" />
          <p className="text-zinc-500">{t("ipay.loading")}</p>
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-zinc-50 flex items-center justify-center">
        <Card className="max-w-md w-full mx-4">
          <CardContent className="pt-8 text-center">
            <AlertTriangle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">{t("ipay.notFound.title")}</h2>
            <p className="text-zinc-500">
              {t("ipay.notFound.desc")}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const statusInfo = STATUS_MAP[invoice.status] || STATUS_MAP.entwurf;
  const StatusIcon = statusInfo.icon;
  const openAmount = invoice.total - (invoice.paidAmount || 0);
  const isPaid = invoice.status === "bezahlt";
  const isCancelled = invoice.status === "storniert";
  const customerName = invoice.customer
    ? `${invoice.customer.firstName || ""} ${invoice.customer.lastName || ""}`.trim()
    : "";

  // Build Swiss QR-Bill data string for display
  const qrDataString = useMemo(() => {
    if (!invoice.qrBill) return null;
    const qr = invoice.qrBill;
    const lines = [
      qr.header?.qrType || "SPC",
      qr.header?.version || "0200",
      qr.header?.coding || "1",
      qr.creditor?.iban || "",
      "K", // Address type
      qr.creditor?.name || "",
      qr.creditor?.street || "",
      qr.creditor?.houseNumber || "",
      qr.creditor?.zip || "",
      qr.creditor?.city || "",
      qr.creditor?.country || "",
      "", "", "", "", "", "", "", // 7 empty fields
      qr.amount || "",
      qr.currency || "CHF",
      "K",
      qr.debtor?.name || "",
      qr.debtor?.street || "",
      qr.debtor?.houseNumber || "",
      qr.debtor?.zip || "",
      qr.debtor?.city || "",
      qr.debtor?.country || "",
      qr.reference?.type || "NON",
      qr.reference?.reference || "",
      qr.additionalInfo?.message || "",
      "EPD",
    ];
    return lines.join("\n");
  }, [invoice.qrBill]);

  return (
    <div className="min-h-screen bg-zinc-50">
      {/* Header */}
      <div className="bg-[#1a1a2e] text-white">
        <div className="max-w-3xl mx-auto px-4 py-8">
          <div className="flex items-center gap-3 mb-4">
            <Building2 className="h-6 w-6 opacity-80" />
            <div>
              <h1 className="text-lg font-semibold">{company.companyName}</h1>
              <p className="text-sm opacity-70">{company.street} · {company.zip} {company.city}</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm opacity-70 mb-1">{t("ipay.header.invoice")}</p>
              <h2 className="text-2xl font-bold">{invoice.invoiceNumber}</h2>
            </div>
            <Badge className={`${statusInfo.color} text-sm px-3 py-1`}>
              <StatusIcon className="h-4 w-4 mr-1.5" />
              {statusInfo.label}
            </Badge>
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* Amount summary */}
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              {isPaid ? (
                <div className="space-y-2">
                  <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto" />
                  <h3 className="text-xl font-semibold text-green-700">{t("ipay.paid.title")}</h3>
                  <p className="text-zinc-500">{t("ipay.paid.desc")}</p>
                </div>
              ) : isCancelled ? (
                <div className="space-y-2">
                  <AlertTriangle className="h-12 w-12 text-zinc-400 mx-auto" />
                  <h3 className="text-xl font-semibold text-zinc-500">{t("ipay.cancelled.title")}</h3>
                  <p className="text-zinc-400">{t("ipay.cancelled.desc")}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm text-zinc-500">{t("ipay.openAmount")}</p>
                  <p className="text-4xl font-bold">{formatCHF(openAmount)}</p>
                  {invoice.dueDate && (
                    <p className="text-sm text-zinc-500 flex items-center justify-center gap-1">
                      <CalendarDays className="h-4 w-4" />
                      {t("ipay.dueDate")} {formatDate(invoice.dueDate)}
                    </p>
                  )}
                  {invoice.paidAmount > 0 && (
                    <p className="text-sm text-green-600">
                      {t("ipay.alreadyPaid")} {formatCHF(invoice.paidAmount)}
                    </p>
                  )}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Customer & Vehicle info */}
        {(invoice.customer || invoice.vehicle) && (
          <Card>
            <CardContent className="pt-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                {invoice.customer && (
                  <div>
                    <p className="text-zinc-500 font-medium mb-1">{t("ipay.recipient")}</p>
                    <p className="font-semibold">{customerName}</p>
                    {invoice.customer.companyName && (
                      <p className="text-zinc-600">{invoice.customer.companyName}</p>
                    )}
                  </div>
                )}
                {invoice.vehicle && (
                  <div>
                    <p className="text-zinc-500 font-medium mb-1">{t("ipay.vehicle")}</p>
                    <div className="flex items-center gap-2">
                      <Car className="h-4 w-4 text-zinc-400" />
                      <span className="font-semibold">{invoice.vehicle.licensePlate}</span>
                    </div>
                    <p className="text-zinc-600">{invoice.vehicle.brand} {invoice.vehicle.model}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Invoice title & description */}
        {(invoice.title || invoice.description) && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{invoice.title}</CardTitle>
            </CardHeader>
            {invoice.description && (
              <CardContent>
                <p className="text-sm text-zinc-600 whitespace-pre-wrap">{invoice.description}</p>
              </CardContent>
            )}
          </Card>
        )}

        {/* Line items */}
        {invoice.items && invoice.items.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{t("ipay.items.title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>{t("ipay.items.desc")}</TableHead>
                    <TableHead className="text-right w-20">{t("ipay.items.quantity")}</TableHead>
                    <TableHead className="text-right w-28">{t("ipay.items.price")}</TableHead>
                    <TableHead className="text-right w-28">{t("ipay.items.total")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoice.items.map((item: any, idx: number) => (
                    <TableRow key={idx}>
                      <TableCell className="text-zinc-400">{idx + 1}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium">{item.description}</p>
                          <p className="text-xs text-zinc-400 capitalize">{item.itemType}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">{item.quantity} {item.unit}</TableCell>
                      <TableCell className="text-right">{formatCHF(item.unitPrice)}</TableCell>
                      <TableCell className="text-right font-medium">{formatCHF(item.totalPrice)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Totals */}
              <div className="border-t mt-4 pt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-zinc-500">{t("ipay.subtotal")}</span>
                  <span>{formatCHF(invoice.subtotal)}</span>
                </div>
                {invoice.discountAmount > 0 && (
                  <div className="flex justify-between text-green-600">
                    <span>{t("ipay.discount")} ({invoice.discountPercent}%)</span>
                    <span>-{formatCHF(invoice.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-zinc-500">{t("ipay.vat")} ({invoice.vatRate}%)</span>
                  <span>{formatCHF(invoice.vatAmount)}</span>
                </div>
                <div className="flex justify-between font-bold text-base border-t pt-2">
                  <span>{t("ipay.items.total")}</span>
                  <span>{formatCHF(invoice.total)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* QR-Bill Payment Info */}
        {!isPaid && !isCancelled && invoice.qrBill && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                {t("ipay.paymentInfo.title")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                {invoice.qrBill.creditor?.iban && (
                  <div className="flex justify-between">
                    <span className="text-zinc-500">{t("ipay.paymentInfo.iban")}</span>
                    <span className="font-mono">{invoice.qrBill.creditor.iban}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-zinc-500">{t("ipay.paymentInfo.recipient")}</span>
                  <span>{invoice.qrBill.creditor?.name || company.companyName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">{t("ipay.paymentInfo.amount")}</span>
                  <span className="font-bold">CHF {invoice.qrBill.amount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">{t("ipay.paymentInfo.reference")}</span>
                  <span>{invoice.qrBill.additionalInfo?.message || invoice.invoiceNumber}</span>
                </div>
                <p className="text-xs text-zinc-400 mt-4">
                  {t("ipay.paymentInfo.note")}
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Footer */}
        <div className="text-center text-xs text-zinc-400 py-6 space-y-1">
          <p>{company.companyName} · {company.street} · {company.zip} {company.city}</p>
          <p>{company.phone ? `${t("ipay.tel")} ${company.phone} · ` : ""}{company.email ? `${company.email} · ` : ""}{company.website}</p>
        </div>
      </div>
    </div>
  );
}
