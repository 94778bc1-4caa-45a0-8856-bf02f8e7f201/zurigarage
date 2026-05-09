import { useEffect, useState } from "react";
import { useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Printer, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";
import { useI18n } from "@/lib/i18n";

function useCompanyInfo() {
  const { data } = trpc.companyInfo.get.useQuery();
  return data || {
    companyName: "Züri Garage AG",
    street: "Huttenstrasse 63",
    zip: "8006",
    city: "Zürich",
    country: "CH",
    phone: "",
    email: "",
    website: "www.zuerigarage.ch",
    iban: "",
    qrIban: "",
    bankName: "",
    mwstNr: "",
    logoUrl: "",
  };
}

function formatDate(ts: number | string | null | undefined): string {
  if (!ts) return "—";
  const d = typeof ts === "string" ? new Date(ts) : new Date(ts);
  return d.toLocaleDateString("de-CH", { timeZone: "Europe/Zurich", day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatCHF(cents: number): string {
  return `CHF ${(cents / 100).toFixed(2)}`;
}

export default function WorkOrderSheet() {
  const { t } = useI18n();
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const workOrderId = parseInt(params.id || "0", 10);

  const orderQuery = trpc.workOrder.getById.useQuery(
    { id: workOrderId },
    { enabled: workOrderId > 0 }
  );

  // Generate QR token
  const generateQrMut = trpc.attendance.generateWorkOrderQr.useMutation();
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  const company = useCompanyInfo();

  useEffect(() => {
    if (orderQuery.data && workOrderId > 0) {
      generateQrMut.mutate(
        { workOrderId },
        {
          onSuccess: async (data) => {
            const origin = window.location.origin;
            const scanUrl = `${origin}/termine/dashboard/attendance?qr=${data.qrToken}`;
            try {
              const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(scanUrl)}`;
              setQrDataUrl(qrUrl);
            } catch {
              setQrDataUrl(null);
            }
          },
        }
      );
    }
  }, [workOrderId, orderQuery.data?.id]);

  if (orderQuery.isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>{t("wos.loading")}</p>
      </div>
    );
  }

  const order = orderQuery.data;
  if (!order) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>{t("wos.notFound")}</p>
      </div>
    );
  }

  const customer = (order as any).customer;
  const vehicle = (order as any).vehicle;
  const items = (order as any)?.items || [];
  const laborItems = items.filter((i: any) => i.itemType === "arbeit");
  const materialItems = items.filter((i: any) => i.itemType === "material");
  const fremdItems = items.filter((i: any) => i.itemType === "fremdleistung");
  const totalTargetMinutes = laborItems.reduce((sum: number, i: any) => sum + (i.targetMinutes || i.laborMinutes || 0), 0);

  // Calculate subtotals per type
  const laborTotal = laborItems.reduce((s: number, i: any) => s + (i.totalPrice || 0), 0);
  const materialTotal = materialItems.reduce((s: number, i: any) => s + (i.totalPrice || 0), 0);
  const fremdTotal = fremdItems.reduce((s: number, i: any) => s + (i.totalPrice || 0), 0);

  return (
    <div className="min-h-screen bg-white text-black">
      {/* Print controls - hidden when printing */}
      <div className="print:hidden p-4 bg-gray-100 flex items-center gap-3 sticky top-0 z-10">
        <Button variant="outline" size="sm" onClick={() => navigate("/termine/dashboard/work-orders")}>
          <ArrowLeft className="h-4 w-4 mr-1" />
          {t("wos.back")}
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="h-4 w-4 mr-2" />
          {t("wos.print")}
        </Button>
      </div>

      {/* Printable content */}
      <div className="max-w-[210mm] mx-auto p-8 print:p-6 text-sm">
        {/* ─── Header ─── */}
        <div className="flex justify-between items-start mb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t("wos.title")}</h1>
            <p className="text-sm text-gray-500 mt-0.5">{company.companyName}</p>
            <p className="text-base font-semibold text-gray-700 mt-1">
              {t("wos.orderNo")} {order.orderNumber}
            </p>
          </div>
          <div className="text-right text-sm">
            <p className="font-bold text-base">{company.companyName}</p>
            <p className="text-gray-600">{company.street}</p>
            <p className="text-gray-600">{company.zip} {company.city}</p>
            {company.phone && <p className="text-gray-600">{t("wos.tel")} {company.phone}</p>}
            <p className="text-gray-600 mt-1">{t("wos.date")} {formatDate(order.createdAt ? new Date(order.createdAt).getTime() : Date.now())}</p>
            <p className="text-gray-600">{t("wos.status")} <span className="font-medium capitalize">{order.status}</span></p>
          </div>
        </div>

        <hr className="border-2 border-black mb-5" />

        {/* ─── Kundeninformationen & Fahrzeuginformationen ─── */}
        <div className="grid grid-cols-2 gap-5 mb-5">
          {/* Kunde */}
          <div className="border-2 border-gray-400 rounded p-4">
            <h3 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-3 border-b border-gray-300 pb-1">
              {t("wos.customerInfo")}
            </h3>
            {customer ? (
              <div className="space-y-1">
                {customer.companyName && (
                  <p className="font-bold text-base">{customer.companyName}</p>
                )}
                <p className={`${customer.companyName ? "text-sm" : "font-bold text-base"}`}>
                  {customer.firstName} {customer.lastName}
                </p>
                {(customer.address || (customer as any).street) && (
                  <p className="text-gray-700">{customer.address || (customer as any).street}</p>
                )}
                {customer.addressExtra && (
                  <p className="text-gray-700">{customer.addressExtra}</p>
                )}
                {(customer.zip || customer.city) && (
                  <p className="text-gray-700">{customer.zip} {customer.city}</p>
                )}
                {customer.country && customer.country !== "CH" && (
                  <p className="text-gray-700">{customer.country}</p>
                )}
                <div className="mt-2 pt-2 border-t border-gray-200 space-y-0.5">
                  {customer.mobile && <p className="text-gray-600">{t("wos.mobile")} {customer.mobile}</p>}
                  {customer.telHome && <p className="text-gray-600">{t("wos.telHome")} {customer.telHome}</p>}
                  {customer.telOffice && <p className="text-gray-600">{t("wos.telOffice")} {customer.telOffice}</p>}
                  {customer.email && <p className="text-gray-600">{t("wos.email")} {customer.email}</p>}
                </div>
                {customer.vatNumber && (
                  <p className="text-gray-500 text-xs mt-1">{t("wos.vatId")} {customer.vatNumber}</p>
                )}
              </div>
            ) : (
              <p className="text-gray-400 italic">{t("wos.noCustomer")}</p>
            )}
          </div>

          {/* Fahrzeug */}
          <div className="border-2 border-gray-400 rounded p-4">
            <h3 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-3 border-b border-gray-300 pb-1">
              {t("wos.vehicleInfo")}
            </h3>
            {vehicle ? (
              <div className="space-y-1">
                <p className="font-bold text-base">
                  {vehicle.brand} {vehicle.model} {vehicle.variant || ""}
                </p>
                <table className="w-full text-sm">
                  <tbody>
                    <tr>
                      <td className="text-gray-600 pr-2 py-0.5 w-32">{t("wos.licensePlate")}</td>
                      <td className="font-mono font-bold">{vehicle.licensePlate}</td>
                    </tr>
                    {vehicle.vin && (
                      <tr>
                        <td className="text-gray-600 pr-2 py-0.5">{t("wos.vin")}</td>
                        <td className="font-mono">{vehicle.vin}</td>
                      </tr>
                    )}
                    {vehicle.firstRegistration && (
                      <tr>
                        <td className="text-gray-600 pr-2 py-0.5">{t("wos.firstRegistration")}</td>
                        <td>{vehicle.firstRegistration}</td>
                      </tr>
                    )}
                    {vehicle.color && (
                      <tr>
                        <td className="text-gray-600 pr-2 py-0.5">{t("wos.color")}</td>
                        <td>{vehicle.color}</td>
                      </tr>
                    )}
                    {vehicle.fuelType && (
                      <tr>
                        <td className="text-gray-600 pr-2 py-0.5">{t("wos.fuelType")}</td>
                        <td className="capitalize">{vehicle.fuelType}</td>
                      </tr>
                    )}
                    {vehicle.transmission && (
                      <tr>
                        <td className="text-gray-600 pr-2 py-0.5">{t("wos.transmission")}</td>
                        <td className="capitalize">{vehicle.transmission}</td>
                      </tr>
                    )}
                    {(vehicle.powerKw > 0 || vehicle.powerPs > 0) && (
                      <tr>
                        <td className="text-gray-600 pr-2 py-0.5">{t("wos.power")}</td>
                        <td>{vehicle.powerKw > 0 ? `${vehicle.powerKw} kW` : ""}{vehicle.powerPs > 0 ? ` / ${vehicle.powerPs} PS` : ""}</td>
                      </tr>
                    )}
                    {order.mileageIn > 0 && (
                      <tr>
                        <td className="text-gray-600 pr-2 py-0.5">{t("wos.mileageIn")}</td>
                        <td className="font-medium">{order.mileageIn.toLocaleString("de-CH")} km</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-gray-400 italic">{t("wos.noVehicle")}</p>
            )}
          </div>
        </div>

        {/* ─── Auftragsbeschreibung ─── */}
        <div className="border-2 border-gray-400 rounded p-4 mb-5">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-2 border-b border-gray-300 pb-1">
            {t("wos.orderDesc")}
          </h3>
          <p className="font-semibold text-base">{order.title}</p>
          {order.description && <p className="text-gray-700 mt-1">{order.description}</p>}
          {(order as any).internalNotes && (
            <p className="text-gray-500 mt-2 text-xs italic">{t("wos.internalNotes")} {(order as any).internalNotes}</p>
          )}
        </div>

        {/* ─── Auszuführende Arbeiten / Positionen ─── */}
        <div className="mb-5">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-2">
            {t("wos.workItems")}
          </h3>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-300 px-2 py-1.5 text-left w-10">{t("wos.pos")}</th>
                <th className="border border-gray-300 px-2 py-1.5 text-left w-16">{t("wos.type")}</th>
                <th className="border border-gray-300 px-2 py-1.5 text-left">{t("wos.desc")}</th>
                <th className="border border-gray-300 px-2 py-1.5 text-right w-16">{t("wos.qty")}</th>
                <th className="border border-gray-300 px-2 py-1.5 text-right w-20">{t("wos.unit")}</th>
                <th className="border border-gray-300 px-2 py-1.5 text-right w-20">{t("wos.target")}</th>
                <th className="border border-gray-300 px-2 py-1.5 text-right w-24">{t("wos.amount")}</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="border border-gray-300 px-2 py-4 text-center text-gray-400 italic">
                    {t("wos.noItems")}
                  </td>
                </tr>
              ) : (
                items.map((item: any, idx: number) => (
                  <tr key={item.id || idx}>
                    <td className="border border-gray-300 px-2 py-1.5">{item.position || idx + 1}</td>
                    <td className="border border-gray-300 px-2 py-1.5 capitalize text-xs">
                      {item.itemType === "arbeit" ? t("wos.labor") : item.itemType === "material" ? t("wos.material") : t("wos.externalService")}
                    </td>
                    <td className="border border-gray-300 px-2 py-1.5">
                      <div>{item.description}</div>
                      {item.supplierName && (
                        <div className="text-xs text-gray-500">{t("wos.supplier")} {item.supplierName}</div>
                      )}
                      {item.articleNumber && (
                        <div className="text-xs text-gray-500">{t("wos.articleNo")} {item.articleNumber}</div>
                      )}
                    </td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{item.quantity}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{item.unit}</td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">
                      {item.itemType === "arbeit" ? `${item.targetMinutes || item.laborMinutes || "—"} ${t("wos.minutes")}` : "—"}
                    </td>
                    <td className="border border-gray-300 px-2 py-1.5 text-right">{formatCHF(item.totalPrice)}</td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              {/* Subtotals per type */}
              {laborItems.length > 0 && (
                <tr className="bg-gray-50">
                  <td colSpan={5} className="border border-gray-300 px-2 py-1 text-right text-xs text-gray-600">{t("wos.laborTotal")}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right text-xs">{totalTargetMinutes} {t("wos.minutes")}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right">{formatCHF(laborTotal)}</td>
                </tr>
              )}
              {materialItems.length > 0 && (
                <tr className="bg-gray-50">
                  <td colSpan={6} className="border border-gray-300 px-2 py-1 text-right text-xs text-gray-600">{t("wos.materialTotal")}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right">{formatCHF(materialTotal)}</td>
                </tr>
              )}
              {fremdItems.length > 0 && (
                <tr className="bg-gray-50">
                  <td colSpan={6} className="border border-gray-300 px-2 py-1 text-right text-xs text-gray-600">{t("wos.extServTotal")}</td>
                  <td className="border border-gray-300 px-2 py-1 text-right">{formatCHF(fremdTotal)}</td>
                </tr>
              )}
              {/* Discount */}
              {order.discountAmount > 0 && (
                <tr className="bg-gray-50">
                  <td colSpan={6} className="border border-gray-300 px-2 py-1 text-right text-xs text-gray-600">
                    {t("wos.discount")} ({(order as any).discountPercent || "0"}%):
                  </td>
                  <td className="border border-gray-300 px-2 py-1 text-right text-red-600">-{formatCHF(order.discountAmount)}</td>
                </tr>
              )}
              {/* Subtotal */}
              <tr className="bg-gray-50">
                <td colSpan={6} className="border border-gray-300 px-2 py-1 text-right font-medium">{t("wos.subtotal")}</td>
                <td className="border border-gray-300 px-2 py-1 text-right font-medium">{formatCHF(order.subtotal)}</td>
              </tr>
              {/* VAT */}
              <tr className="bg-gray-50">
                <td colSpan={6} className="border border-gray-300 px-2 py-1 text-right text-xs text-gray-600">
                  {t("wos.vat")} ({(order as any).vatRate || "8.1"}%):
                </td>
                <td className="border border-gray-300 px-2 py-1 text-right">{formatCHF(order.vatAmount)}</td>
              </tr>
              {/* Total */}
              <tr className="font-bold bg-gray-200">
                <td colSpan={6} className="border border-gray-300 px-2 py-2 text-right text-base">{t("wos.total")}</td>
                <td className="border border-gray-300 px-2 py-2 text-right text-base">{formatCHF(order.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* ─── QR Code & Unterschrift ─── */}
        <div className="flex justify-between items-end mb-6">
          <div className="flex-1">
            <h3 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-2">{t("wos.qrTitle")}</h3>
            <p className="text-xs text-gray-500 mb-2">
              {t("wos.qrDesc1")}
              <br />
              {t("wos.qrDesc2")}
            </p>
            {qrDataUrl ? (
              <img src={qrDataUrl} alt="QR Code" className="w-36 h-36 border border-gray-300" />
            ) : (
              <div className="w-36 h-36 border border-gray-300 flex items-center justify-center text-gray-400 text-xs">
                {t("wos.qrGenerating")}
              </div>
            )}
          </div>

          {/* Signature area */}
          <div className="w-72">
            <div className="space-y-6">
              <div>
                <div className="border-b-2 border-black mb-1 h-12" />
                <p className="text-xs text-gray-600">{t("wos.sigCustomer")}</p>
              </div>
              <div>
                <div className="border-b-2 border-black mb-1 h-12" />
                <p className="text-xs text-gray-600">{t("wos.sigWorkshop")}</p>
              </div>
            </div>
            <div className="mt-3 flex gap-4 text-xs">
              <label className="flex items-center gap-1">
                <span className="inline-block w-4 h-4 border border-gray-400" />
                {t("wos.customerSigned")}
              </label>
              <label className="flex items-center gap-1">
                <span className="inline-block w-4 h-4 border border-gray-400" />
                {t("wos.keyDrop")}
              </label>
            </div>
          </div>
        </div>

        {/* ─── Zeitprotokoll ─── */}
        <div className="border border-gray-300 rounded p-3 mb-5">
          <h3 className="font-bold text-xs uppercase tracking-wider text-gray-500 mb-2">{t("wos.timeLog")}</h3>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-300 px-2 py-1 text-left">{t("wos.employee")}</th>
                <th className="border border-gray-300 px-2 py-1 text-center">{t("wos.start")}</th>
                <th className="border border-gray-300 px-2 py-1 text-center">{t("wos.end")}</th>
                <th className="border border-gray-300 px-2 py-1 text-right">{t("wos.duration")}</th>
              </tr>
            </thead>
            <tbody>
              {[1, 2, 3, 4].map((i) => (
                <tr key={i}>
                  <td className="border border-gray-300 px-2 py-3">&nbsp;</td>
                  <td className="border border-gray-300 px-2 py-3">&nbsp;</td>
                  <td className="border border-gray-300 px-2 py-3">&nbsp;</td>
                  <td className="border border-gray-300 px-2 py-3">&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-2 grid grid-cols-3 gap-4 text-sm">
            <div>
              <strong>{t("wos.targetTime")}</strong> {totalTargetMinutes} Min. ({Math.floor(totalTargetMinutes / 60)}h {totalTargetMinutes % 60}m)
            </div>
            <div>
              <strong>{t("wos.actualTime")}</strong> ________ Min.
            </div>
            <div>
              <strong>{t("wos.difference")}</strong> ________ Min.
            </div>
          </div>
        </div>

        {/* ─── KM-Stand Ausgang ─── */}
        <div className="border border-gray-300 rounded p-3 mb-5">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <strong>{t("wos.mileageIn")}</strong> {order.mileageIn > 0 ? `${order.mileageIn.toLocaleString("de-CH")} km` : "________"}
            </div>
            <div>
              <strong>{t("wos.mileageOut")}</strong> ________ km
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="text-center text-xs text-gray-400 mt-6 print:mt-4">
          <p>{t("wos.footerText")} {new Date().toLocaleDateString("de-CH", { timeZone: "Europe/Zurich" })} — {company.companyName} · {company.street} · {company.zip} {company.city}{company.website ? ` · ${company.website}` : ""}</p>
        </div>
      </div>
    </div>
  );
}
