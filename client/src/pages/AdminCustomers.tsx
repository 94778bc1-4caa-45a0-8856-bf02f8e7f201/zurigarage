import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useI18n } from "@/lib/i18n";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { useState, useMemo } from "react";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Search,
  Contact,
  Phone,
  Mail,
  Car,
  Calendar,
  MessageSquare,
  Send,
  ArrowLeft,
  Warehouse,
  Clock,
  CheckCircle2,
  XCircle,
  MessageCircle,
  FileText,
  Plus,
  Pencil,
  Trash2,
  MapPin,
  Cake,
  User,
  Hash,
  Users,
  Download,
  Upload,
  AlertTriangle,
  Paperclip,
  X,
  Truck,
  RefreshCw,
  ExternalLink,
  Loader2,
  Wrench,
  Receipt,
  ClipboardList,
  Camera,
  Eye,
} from "lucide-react";

function formatDate(ms: number | null, locale = "de-CH"): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleDateString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatDateTime(date: string | Date, locale = "de-CH"): string {
  return new Date(date).toLocaleDateString(locale, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// formatServiceType is now handled via t() in components

const workOrderStatusMap: Record<string, { label: string; color: string }> = {
  offen: { label: "Offen", color: "bg-blue-500/10 text-blue-700 border-blue-200" },
  in_arbeit: { label: "In Arbeit", color: "bg-amber-500/10 text-amber-700 border-amber-200" },
  wartet_auf_teile: { label: "Wartet auf Teile", color: "bg-purple-500/10 text-purple-700 border-purple-200" },
  fertig: { label: "Fertig", color: "bg-green-500/10 text-green-700 border-green-200" },
  abgeholt: { label: "Abgeholt", color: "bg-gray-500/10 text-gray-700 border-gray-200" },
  storniert: { label: "Storniert", color: "bg-red-500/10 text-red-700 border-red-200" },
};

const quotationStatusMap: Record<string, { label: string; color: string }> = {
  entwurf: { label: "Entwurf", color: "bg-gray-500/10 text-gray-700 border-gray-200" },
  gesendet: { label: "Gesendet", color: "bg-blue-500/10 text-blue-700 border-blue-200" },
  akzeptiert: { label: "Akzeptiert", color: "bg-green-500/10 text-green-700 border-green-200" },
  abgelehnt: { label: "Abgelehnt", color: "bg-red-500/10 text-red-700 border-red-200" },
  abgelaufen: { label: "Abgelaufen", color: "bg-amber-500/10 text-amber-700 border-amber-200" },
};

const invoiceStatusMap: Record<string, { label: string; color: string }> = {
  entwurf: { label: "Entwurf", color: "bg-gray-500/10 text-gray-700 border-gray-200" },
  versendet: { label: "Versendet", color: "bg-blue-500/10 text-blue-700 border-blue-200" },
  bezahlt: { label: "Bezahlt", color: "bg-green-500/10 text-green-700 border-green-200" },
  ueberfaellig: { label: "Überfällig", color: "bg-red-500/10 text-red-700 border-red-200" },
  teilbezahlt: { label: "Teilbezahlt", color: "bg-amber-500/10 text-amber-700 border-amber-200" },
  storniert: { label: "Storniert", color: "bg-gray-500/10 text-gray-700 border-gray-200" },
};

function CustomerVehiclesTab({ customerId }: { customerId: number }) {
  const { t, dateLocale } = useI18n();
  const { data: vehicles, isLoading } = trpc.vehicle.getByCustomer.useQuery({ customerId });
  if (isLoading) return <div className="flex justify-center py-8"><div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" /></div>;
  if (!vehicles || vehicles.length === 0) return (
    <div className="text-center py-8 text-muted-foreground">
      <Car className="h-10 w-10 mx-auto mb-2 opacity-30" />
      <p>{t("cust.noVehicles")}</p>
      <p className="text-xs mt-1">{t("cust.vehiclesHint")}</p>
    </div>
  );
  return (
    <div className="rounded-md border overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("cust.licensePlate")}</TableHead>
            <TableHead>{t("cust.makeModel")}</TableHead>
            <TableHead>{t("cust.vin")}</TableHead>
            <TableHead>{t("cust.year")}</TableHead>
            <TableHead>{t("cust.fuelType")}</TableHead>
            <TableHead>{t("cust.mfk")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {vehicles.map((v: any) => (
            <TableRow key={v.id}>
              <TableCell><Badge variant="outline" className="font-mono">{v.licensePlate}</Badge></TableCell>
              <TableCell className="font-medium">{v.make} {v.model}</TableCell>
              <TableCell className="font-mono text-xs">{v.vin || "\u2014"}</TableCell>
              <TableCell>{v.year || "\u2014"}</TableCell>
              <TableCell>{v.fuelType || "\u2014"}</TableCell>
              <TableCell className="font-mono text-sm">{v.mfkDate ? formatDate(v.mfkDate, dateLocale) : "\u2014"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function CustomerWorkOrdersTab({ customerId }: { customerId: number }) {
  const { t, dateLocale } = useI18n();
  const woStatusMap: Record<string, { key: string; color: string }> = {
    offen: { key: "cust.wo.open", color: "bg-blue-500/10 text-blue-700 border-blue-200" },
    in_arbeit: { key: "cust.wo.inProgress", color: "bg-amber-500/10 text-amber-700 border-amber-200" },
    wartet_auf_teile: { key: "cust.wo.waitingParts", color: "bg-purple-500/10 text-purple-700 border-purple-200" },
    fertig: { key: "cust.wo.done", color: "bg-green-500/10 text-green-700 border-green-200" },
    abgeholt: { key: "cust.wo.pickedUp", color: "bg-gray-500/10 text-gray-700 border-gray-200" },
    storniert: { key: "cust.wo.cancelled", color: "bg-red-500/10 text-red-700 border-red-200" },
  };
  const { data: orders, isLoading } = trpc.workOrder.list.useQuery({ customerId, limit: 50 });
  if (isLoading) return <div className="flex justify-center py-8"><div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" /></div>;
  const items = orders ?? [];
  if (items.length === 0) return (
    <div className="text-center py-8 text-muted-foreground">
      <Wrench className="h-10 w-10 mx-auto mb-2 opacity-30" />
      <p>{t("cust.noOrders")}</p>
    </div>
  );
  return (
    <div className="rounded-md border overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("cust.orderNr")}</TableHead>
            <TableHead>{t("cust.title2")}</TableHead>
            <TableHead>{t("cust.status")}</TableHead>
            <TableHead>{t("cust.priority")}</TableHead>
            <TableHead>{t("cust.created")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((wo: any) => {
            const stInfo = woStatusMap[wo.status];
            const stLabel = stInfo ? t(stInfo.key as any) : wo.status;
            const stColor = stInfo?.color ?? "";
            return (
              <TableRow key={wo.id}>
                <TableCell className="font-mono text-sm">{wo.orderNumber}</TableCell>
                <TableCell className="font-medium">{wo.title}</TableCell>
                <TableCell><Badge variant="outline" className={stColor}>{stLabel}</Badge></TableCell>
                <TableCell>
                  <Badge variant="outline" className={wo.priority === "hoch" ? "bg-red-500/10 text-red-700" : wo.priority === "dringend" ? "bg-red-600/20 text-red-800" : ""}>
                    {wo.priority === "hoch" ? t("cust.priorityHigh") : wo.priority === "dringend" ? t("cust.priorityUrgent") : wo.priority === "niedrig" ? t("cust.priorityLow") : t("cust.priorityNormal")}
                  </Badge>
                </TableCell>
                <TableCell className="font-mono text-sm">{formatDate(wo.createdAt, dateLocale)}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function CustomerQuotationsTab({ customerId }: { customerId: number }) {
  const { t, dateLocale } = useI18n();
  const qStatusMap: Record<string, { key: string; color: string }> = {
    entwurf: { key: "cust.q.draft", color: "bg-gray-500/10 text-gray-700 border-gray-200" },
    gesendet: { key: "cust.q.sent", color: "bg-blue-500/10 text-blue-700 border-blue-200" },
    akzeptiert: { key: "cust.q.accepted", color: "bg-green-500/10 text-green-700 border-green-200" },
    abgelehnt: { key: "cust.q.rejected", color: "bg-red-500/10 text-red-700 border-red-200" },
    abgelaufen: { key: "cust.q.expired", color: "bg-amber-500/10 text-amber-700 border-amber-200" },
  };
  const { data: quotations, isLoading } = trpc.quotation.list.useQuery({ customerId, limit: 50 });
  if (isLoading) return <div className="flex justify-center py-8"><div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" /></div>;
  const items = quotations ?? [];
  if (items.length === 0) return (
    <div className="text-center py-8 text-muted-foreground">
      <ClipboardList className="h-10 w-10 mx-auto mb-2 opacity-30" />
      <p>{t("cust.noQuotations")}</p>
    </div>
  );
  return (
    <div className="rounded-md border overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("cust.orderNr")}</TableHead>
            <TableHead>{t("cust.title2")}</TableHead>
            <TableHead>{t("cust.status")}</TableHead>
            <TableHead>{t("cust.total")}</TableHead>
            <TableHead>{t("cust.validUntil")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((q: any) => {
            const stInfo = qStatusMap[q.status];
            const stLabel = stInfo ? t(stInfo.key as any) : q.status;
            const stColor = stInfo?.color ?? "";
            return (
              <TableRow key={q.id}>
                <TableCell className="font-mono text-sm">{q.quotationNumber}</TableCell>
                <TableCell className="font-medium">{q.title}</TableCell>
                <TableCell><Badge variant="outline" className={stColor}>{stLabel}</Badge></TableCell>
                <TableCell className="font-mono">CHF {Number(q.totalGross || 0).toFixed(2)}</TableCell>
                <TableCell className="font-mono text-sm">{q.validUntil ? formatDate(q.validUntil, dateLocale) : "\u2014"}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function CustomerInvoicesTab({ customerId }: { customerId: number }) {
  const { t, dateLocale } = useI18n();
  const invStatusMap: Record<string, { key: string; color: string }> = {
    entwurf: { key: "cust.inv.draft", color: "bg-gray-500/10 text-gray-700 border-gray-200" },
    versendet: { key: "cust.inv.sent", color: "bg-blue-500/10 text-blue-700 border-blue-200" },
    bezahlt: { key: "cust.inv.paid", color: "bg-green-500/10 text-green-700 border-green-200" },
    ueberfaellig: { key: "cust.inv.overdue", color: "bg-red-500/10 text-red-700 border-red-200" },
    teilbezahlt: { key: "cust.inv.partial", color: "bg-amber-500/10 text-amber-700 border-amber-200" },
    storniert: { key: "cust.inv.cancelled", color: "bg-gray-500/10 text-gray-700 border-gray-200" },
  };
  const { data: invoices, isLoading } = trpc.invoice.list.useQuery({ customerId, limit: 50 });
  if (isLoading) return <div className="flex justify-center py-8"><div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" /></div>;
  const items = invoices ?? [];
  if (items.length === 0) return (
    <div className="text-center py-8 text-muted-foreground">
      <Receipt className="h-10 w-10 mx-auto mb-2 opacity-30" />
      <p>{t("cust.noInvoices")}</p>
    </div>
  );
  return (
    <div className="rounded-md border overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("cust.orderNr")}</TableHead>
            <TableHead>{t("cust.status")}</TableHead>
            <TableHead>{t("cust.total")}</TableHead>
            <TableHead>{t("cust.paid")}</TableHead>
            <TableHead>{t("cust.due")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((inv: any) => {
            const stInfo = invStatusMap[inv.status];
            const stLabel = stInfo ? t(stInfo.key as any) : inv.status;
            const stColor = stInfo?.color ?? "";
            return (
              <TableRow key={inv.id}>
                <TableCell className="font-mono text-sm">{inv.invoiceNumber}</TableCell>
                <TableCell><Badge variant="outline" className={stColor}>{stLabel}</Badge></TableCell>
                <TableCell className="font-mono">CHF {Number(inv.totalGross || 0).toFixed(2)}</TableCell>
                <TableCell className="font-mono">CHF {Number(inv.paidAmount || 0).toFixed(2)}</TableCell>
                <TableCell className="font-mono text-sm">{inv.dueDate ? formatDate(inv.dueDate, dateLocale) : "\u2014"}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function genderLabel(g: number): string {
  if (g === 1) return "Frau";
  if (g === 2) return "Herr";
  return "";
}

function getCustomerDisplayName(c: { firstName: string; lastName: string }): string {
  return [c.firstName, c.lastName].filter(Boolean).join(" ") || "(Kein Name)";
}

function getCustomerPrimaryPhone(c: { mobile: string; telHome: string; telOffice: string }): string {
  return c.mobile || c.telHome || c.telOffice || "";
}

function replacePlaceholders(
  template: string,
  customer: { name: string; licensePlate: string },
  extra?: { terminDatum?: string; terminZeit?: string; tresorCode?: string; fahrzeug?: string; service?: string }
): string {
  const now = new Date();
  return template
    .replace(/\{kundenname\}/gi, customer.name)
    .replace(/\{kontrollschild\}/gi, customer.licensePlate)
    .replace(/\{datum\}/gi, now.toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" }))
    .replace(/\{uhrzeit\}/gi, now.toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" }))
    .replace(/\{termin_datum\}/gi, extra?.terminDatum || "[Termindatum]")
    .replace(/\{termin_zeit\}/gi, extra?.terminZeit || "[Terminzeit]")
    .replace(/\{tresor_code\}/gi, extra?.tresorCode || "[Tresor-Code]")
    .replace(/\{fahrzeug\}/gi, extra?.fahrzeug || "[Fahrzeug]")
    .replace(/\{service\}/gi, extra?.service || "[Service]");
}

// Empty form state for new customer
const emptyCustomerForm = {
  firstName: "",
  lastName: "",
  gender: 0,
  address: "",
  addressExtra: "",
  zip: "",
  city: "",
  country: "CH",
  telHome: "",
  telOffice: "",
  mobile: "",
  email: "",
  birthday: "",
  customerNumber: "",
  licensePlate: "",
  vehicleInfo: "",
  notes: "",
  smsConsent: true,
  emailConsent: true,
};

/** Rela Partner - Extern eingelagerte Reifen/Räder Karte */
function RelaWheelSetCard({ licensePlate, customerId }: { licensePlate: string; customerId: number }) {
  const { t, dateLocale } = useI18n();
  const trpcUtils = trpc.useUtils();
  const relaStatus = trpc.rela.status.useQuery();
  const relaSearch = trpc.rela.search.useQuery(
    { licensePlate },
    { enabled: !!licensePlate && !!relaStatus.data?.configured, retry: false }
  );
  const relaOrders = trpc.rela.getOrders.useQuery(
    { licensePlate },
    { enabled: !!licensePlate }
  );
  const setDeliveryDate = trpc.rela.setDeliveryDate.useMutation({
    onSuccess: () => {
      toast.success(t("cust.toast.deliverySet"));
      trpcUtils.rela.search.invalidate();
      trpcUtils.rela.getOrders.invalidate();
    },
    onError: (err) => toast.error(`${t("cust.toast.errorPrefix")}: ${err.message}`),
  });

  const [showOrderDialog, setShowOrderDialog] = useState(false);
  const [selectedWheelSet, setSelectedWheelSet] = useState<any>(null);
  const [deliveryDateInput, setDeliveryDateInput] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");

  if (!relaStatus.data?.configured) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Truck className="h-4 w-4 text-orange-500" />
          {t("cust.relaPartner")}
          <Badge variant="outline" className="ml-auto text-xs font-normal">
            <ExternalLink className="h-3 w-3 mr-1" />
            {t("cust.extern")}
          </Badge>
        </CardTitle>
        <CardDescription className="text-xs">
          {t("cust.storedAt", { name: relaStatus.data?.url || "Rela" })}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {relaSearch.isLoading ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
            {t("cust.searchingRela")}
          </div>
        ) : relaSearch.error ? (
          <div className="text-sm text-destructive py-4 text-center">
            {t("cust.relaConnectionFailed")}: {relaSearch.error.message}
          </div>
        ) : !relaSearch.data || relaSearch.data.length === 0 ? (
          <p className="text-muted-foreground text-sm py-4 text-center">
            {t("cust.noWheelSets", { plate: licensePlate })}
          </p>
        ) : (
          <div className="space-y-4">
            {relaSearch.data.map((ws: any, idx: number) => (
              <div key={idx} className="border rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-orange-100 text-orange-800 border-orange-200">
                      {ws.reifenpass}
                    </Badge>
                    <span className="text-sm font-medium">
                      {ws.tireType || "Reifen"} – {ws.rimType || ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {ws.deliveryDate ? (
                      <Badge variant="outline" className="text-green-700 border-green-300">
                        <Calendar className="h-3 w-3 mr-1" />
                        {t("cust.delivery")}: {ws.deliveryDate}
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedWheelSet(ws);
                          setDeliveryDateInput("");
                          setDeliveryNote("");
                          setShowOrderDialog(true);
                        }}
                      >
                        <Truck className="h-3 w-3 mr-1" />
                        {t("cust.order")}
                      </Button>
                    )}
                  </div>
                </div>

                {/* Tire details */}
                {ws.tires && ws.tires.length > 0 && (
                  <div className="rounded-md border overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs">{t("cust.position")}</TableHead>
                          <TableHead className="text-xs">{t("cust.brand")}</TableHead>
                          <TableHead className="text-xs">{t("cust.profile")}</TableHead>
                          <TableHead className="text-xs">{t("cust.size")}</TableHead>
                          <TableHead className="text-xs">{t("cust.treadDepth")}</TableHead>
                          <TableHead className="text-xs">{t("cust.dot")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {ws.tires.map((t: any, ti: number) => (
                          <TableRow key={ti}>
                            <TableCell className="text-xs">{t.position}</TableCell>
                            <TableCell className="text-xs">{t.brand || "—"}</TableCell>
                            <TableCell className="text-xs">{t.profile || "—"}</TableCell>
                            <TableCell className="text-xs font-mono">{t.dimension || "—"}</TableCell>
                            <TableCell className="text-xs">{t.treadDepth ? `${t.treadDepth} mm` : "—"}</TableCell>
                            <TableCell className="text-xs">{t.dotNumber || "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}

                {/* Additional info */}
                <div className="flex gap-4 text-xs text-muted-foreground">
                  {ws.storedDate && <span>{t("cust.storedDate")}: {ws.storedDate}</span>}
                  {ws.orderNumber && <span>{t("cust.orderNumber")}: {ws.orderNumber}</span>}
                  {ws.brand && <span>{ws.brand} {ws.model}</span>}
                </div>
              </div>
            ))}

            {/* Rela Order History */}
            {relaOrders.data && relaOrders.data.orders && relaOrders.data.orders.length > 0 && (
              <div className="mt-4">
                <h4 className="text-sm font-medium mb-2">{t("cust.orderHistory")}</h4>
                <div className="space-y-2">
                  {relaOrders.data.orders.map((order: any) => (
                    <div key={order.id} className="flex items-center justify-between text-xs border rounded p-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant="outline"
                          className={order.status === "bestellt" ? "text-blue-700 border-blue-300" :
                            order.status === "geliefert" ? "text-green-700 border-green-300" :
                            order.status === "storniert" ? "text-gray-500" :
                            "text-red-700 border-red-300"}
                        >
                          {order.status}
                        </Badge>
                        <span>{order.reifenpass || "—"}</span>
                        <span className="text-muted-foreground">
                          {new Date(order.deliveryDate).toLocaleDateString(dateLocale)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        {order.isAutomatic && <Badge variant="secondary" className="text-[10px]">Auto</Badge>}
                        <span>{new Date(order.createdAt).toLocaleDateString(dateLocale)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Order Dialog */}
        <Dialog open={showOrderDialog} onOpenChange={setShowOrderDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("cust.orderTiresWheels")}</DialogTitle>
              <DialogDescription>
                Liefertermin für {selectedWheelSet?.reifenpass} ({licensePlate}) festlegen
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>{t("cust.deliveryDate")}</Label>
                <Input
                  type="date"
                  value={deliveryDateInput}
                  onChange={(e) => setDeliveryDateInput(e.target.value)}
                  min={new Date(Date.now() + 86400000).toISOString().split("T")[0]}
                />
              </div>
              <div>
                <Label>{t("cust.deliveryNote")}</Label>
                <Textarea
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder={t("cust.deliveryPlaceholder")}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowOrderDialog(false)}>
                {t("cust.abort")}
              </Button>
              <Button
                disabled={!deliveryDateInput || setDeliveryDate.isPending}
                onClick={() => {
                  if (!selectedWheelSet || !deliveryDateInput) return;
                  const [y, m, d] = deliveryDateInput.split("-").map(Number);
                  const deliveryMs = new Date(y, m - 1, d).getTime();
                  setDeliveryDate.mutate({
                    detailCm: selectedWheelSet.detailCm,
                    deliveryDate: deliveryMs,
                    licensePlate,
                    reifenpass: selectedWheelSet.reifenpass,
                    customerId,
                    deliveryNote: deliveryNote || undefined,
                  });
                  setShowOrderDialog(false);
                }}
              >
                {setDeliveryDate.isPending ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" />{t("cust.ordering")}</>
                ) : (
                  <><Truck className="h-4 w-4 mr-2" />{t("cust.order")}</>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

export default function AdminCustomers() {
  const { user } = useAuth();
  const { t, dateLocale } = useI18n();
  const utils = trpc.useUtils();
  const { data: myPerms } = trpc.permissions.mine.useQuery(undefined, {
    refetchInterval: 15_000,
  });
  const isAdmin = user?.role === "admin";
  const isManager = user?.role === "geschaeftsfuehrer" || user?.role === "werkstattchef";
  const isManagerOrAbove = isAdmin || isManager;
  const canSms = isManagerOrAbove || myPerms?.sms_senden === true;
  const canWhatsapp = isManagerOrAbove || myPerms?.whatsapp_senden === true;
  const canEmail = isManagerOrAbove || myPerms?.email_senden === true;
  const canCreate = isAdmin || isManager || myPerms?.kunde_anlegen === true;
  const canEdit = isAdmin || isManager || myPerms?.kunde_bearbeiten === true;
  const canDelete = isAdmin || isManager || myPerms?.kunde_loeschen === true;

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [showMessageDialog, setShowMessageDialog] = useState(false);
  const [messageChannel, setMessageChannel] = useState<"sms" | "whatsapp">("sms");
  const [messageContent, setMessageContent] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | undefined>();
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailContent, setEmailContent] = useState("");
  const [selectedEmailTemplateId, setSelectedEmailTemplateId] = useState<number | undefined>();
  const [emailAttachments, setEmailAttachments] = useState<Array<{ file: File; url?: string; uploading?: boolean }>>([]); 
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [formData, setFormData] = useState(emptyCustomerForm);
  const [exporting, setExporting] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<any[] | null>(null);
  const [importing, setImporting] = useState(false);
  const [duplicateWarnings, setDuplicateWarnings] = useState<any[]>([]);
  const [showDuplicateWarning, setShowDuplicateWarning] = useState(false);

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      const result = await utils.customers.exportCSV.fetch();
      if (!result || result.count === 0) {
        toast.info(t("cust.toast.noCustomersExport"));
        return;
      }
      const bom = "\uFEFF";
      const blob = new Blob([bom + result.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const today = new Date().toISOString().split("T")[0];
      a.download = `kundenstamm_export_${today}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(t("cust.toast.exported", { count: result.count }));
    } catch (err: any) {
      toast.error(err.message || t("cust.error"));
    } finally {
      setExporting(false);
    }
  };

  // CSV Import
  const importMutation = trpc.customers.importCSV.useMutation({
    onSuccess: (result) => {
      toast.success(t("cust.toast.imported", { count: result.imported }));
      if (result.errors.length > 0) {
        console.warn("Import errors:", result.errors);
        toast.warning(t("cust.toast.importErrors", { count: result.errors.length }));
      }
      setShowImportDialog(false);
      setImportFile(null);
      setImportPreview(null);
      utils.customers.count.invalidate();
      if (debouncedQuery) utils.customers.search.invalidate({ query: debouncedQuery });
    },
    onError: (err) => toast.error(err.message || t("cust.error")),
  });

  const parseCSV = (text: string): any[] => {
    const lines = text.split(/\r?\n/).filter(l => l.trim());
    if (lines.length < 2) return [];
    const headers = lines[0].split(",").map(h => h.replace(/^"|"$/g, "").trim());
    const rows: any[] = [];
    for (let i = 1; i < lines.length; i++) {
      const values: string[] = [];
      let current = "";
      let inQuotes = false;
      for (const ch of lines[i]) {
        if (ch === '"') { inQuotes = !inQuotes; }
        else if (ch === ',' && !inQuotes) { values.push(current.trim()); current = ""; }
        else { current += ch; }
      }
      values.push(current.trim());
      const row: any = {};
      headers.forEach((h, idx) => { row[h] = values[idx] || ""; });
      rows.push(row);
    }
    return rows;
  };

  const mapCSVRow = (row: any) => {
    const genderMap: Record<string, number> = { "Frau": 1, "Herr": 2, "frau": 1, "herr": 2 };
    return {
      firstName: row["Vorname"] || row["firstName"] || "",
      lastName: row["Nachname"] || row["lastName"] || "",
      gender: genderMap[row["Anrede"] || ""] || 0,
      address: row["Adresse"] || row["address"] || "",
      addressExtra: row["Adresszusatz"] || row["addressExtra"] || "",
      zip: row["PLZ"] || row["zip"] || "",
      city: row["Ort"] || row["city"] || "",
      country: row["Land"] || row["country"] || "CH",
      telHome: row["Tel. Privat"] || row["telHome"] || "",
      telOffice: row["Tel. Geschäft"] || row["telOffice"] || "",
      mobile: row["Mobil"] || row["mobile"] || "",
      email: row["E-Mail"] || row["email"] || "",
      birthday: row["Geburtstag"] || row["birthday"] || "",
      customerNumber: row["Kundennummer"] || row["customerNumber"] || "",
      licensePlate: row["Kontrollschild"] || row["licensePlate"] || "",
      vehicleInfo: row["Fahrzeug"] || row["vehicleInfo"] || "",
      notes: row["Notizen"] || row["notes"] || "",
      smsConsent: (row["SMS-Einwilligung"] || "Ja").toLowerCase() !== "nein",
      emailConsent: (row["E-Mail-Einwilligung"] || "Ja").toLowerCase() !== "nein",
    };
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFile(file);
    try {
      const text = await file.text();
      const rawRows = parseCSV(text);
      const mapped = rawRows.map(mapCSVRow).filter(r => r.firstName || r.lastName);
      setImportPreview(mapped);
    } catch (err) {
      toast.error(t("cust.toast.fileReadError"));
    }
  };

  const handleImport = async () => {
    if (!importPreview || importPreview.length === 0) return;
    setImporting(true);
    try {
      await importMutation.mutateAsync({ rows: importPreview });
    } finally {
      setImporting(false);
    }
  };

  // Duplicate check for create/edit
  const checkDuplicates = trpc.customers.checkDuplicates.useQuery(
    {
      firstName: formData.firstName || undefined,
      lastName: formData.lastName || undefined,
      licensePlate: formData.licensePlate || undefined,
      mobile: formData.mobile || undefined,
      email: formData.email || undefined,
      excludeId: showEditDialog && selectedCustomerId ? selectedCustomerId : undefined,
    },
    {
      enabled: (showCreateDialog || showEditDialog) && (!!formData.firstName || !!formData.lastName || !!formData.licensePlate || !!formData.mobile || !!formData.email),
    }
  );

  // Debounce search
  const [debounceTimer, setDebounceTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (debounceTimer) clearTimeout(debounceTimer);
    const timer = setTimeout(() => {
      setDebouncedQuery(value.trim());
    }, 400);
    setDebounceTimer(timer);
  };

  // Queries
  const { data: customerCount } = trpc.customers.count.useQuery();
  const { data: searchResults, isLoading: searching } = trpc.customers.search.useQuery(
    { query: debouncedQuery },
    { enabled: debouncedQuery.length >= 1 }
  );

  const { data: customerDetails, isLoading: loadingDetails } = trpc.customers.getById.useQuery(
    { id: selectedCustomerId! },
    { enabled: !!selectedCustomerId }
  );

  const { data: templates } = trpc.messageTemplates.list.useQuery();

  // Mutations
  const sendMessage = trpc.customers.sendMessage.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        toast.success(t("cust.toast.messageSent"));
      } else {
        toast.error(result.errorMessage || t("cust.toast.messageFailed"));
      }
      setShowMessageDialog(false);
      setMessageContent("");
      setSelectedTemplateId(undefined);
      if (selectedCustomerId) utils.customers.getById.invalidate({ id: selectedCustomerId });
    },
    onError: (err) => toast.error(err.message || t("cust.error")),
  });

  const sendEmailMutation = trpc.customers.sendEmail.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        toast.success(t("cust.toast.emailSent"));
      } else {
        toast.error(result.errorMessage || t("cust.toast.emailFailed"));
      }
      setShowEmailDialog(false);
      setEmailSubject("");
      setEmailContent("");
      setSelectedEmailTemplateId(undefined);
      setEmailAttachments([]);
      if (selectedCustomerId) utils.customers.getById.invalidate({ id: selectedCustomerId });
    },
    onError: (err) => toast.error(err.message || t("cust.error")),
  });

  const createCustomer = trpc.customers.create.useMutation({
    onSuccess: (result) => {
      toast.success(t("cust.toast.customerCreated"));
      setShowCreateDialog(false);
      setFormData(emptyCustomerForm);
      setSelectedCustomerId(result.id);
      utils.customers.count.invalidate();
      if (debouncedQuery) utils.customers.search.invalidate({ query: debouncedQuery });
    },
    onError: (err) => toast.error(err.message || t("cust.error")),
  });

  const updateCustomer = trpc.customers.update.useMutation({
    onSuccess: () => {
      toast.success(t("cust.toast.customerUpdated"));
      setShowEditDialog(false);
      if (selectedCustomerId) utils.customers.getById.invalidate({ id: selectedCustomerId });
      if (debouncedQuery) utils.customers.search.invalidate({ query: debouncedQuery });
    },
    onError: (err) => toast.error(err.message || t("cust.error")),
  });

  const deleteCustomer = trpc.customers.delete.useMutation({
    onSuccess: () => {
      toast.success(t("cust.toast.customerDeactivated"));
      setShowDeleteConfirm(false);
      setSelectedCustomerId(null);
      utils.customers.count.invalidate();
      if (debouncedQuery) utils.customers.search.invalidate({ query: debouncedQuery });
    },
    onError: (err) => toast.error(err.message || t("cust.error")),
  });

  const handleTemplateSelect = (templateId: string) => {
    const id = parseInt(templateId);
    const template = templates?.find((t) => t.id === id);
    if (template && customerDetails) {
      setSelectedTemplateId(id);
      setMessageContent(
        replacePlaceholders(template.content, {
          name: getCustomerDisplayName(customerDetails),
          licensePlate: customerDetails.licensePlate,
        })
      );
    }
  };

  const handleSendMessage = () => {
    if (!customerDetails || !messageContent.trim()) return;
    const phone = getCustomerPrimaryPhone(customerDetails);
    if (!phone) {
      toast.error(t("cust.toast.noPhone"));
      return;
    }
    sendMessage.mutate({
      customerPhone: phone,
      customerName: getCustomerDisplayName(customerDetails),
      licensePlate: customerDetails.licensePlate,
      channel: messageChannel,
      content: messageContent.trim(),
      templateId: selectedTemplateId,
    });
  };

  const handleEmailTemplateSelect = (templateId: string) => {
    const id = parseInt(templateId);
    const template = templates?.find((t) => t.id === id);
    if (template && customerDetails) {
      setSelectedEmailTemplateId(id);
      setEmailContent(
        replacePlaceholders(template.content, {
          name: getCustomerDisplayName(customerDetails),
          licensePlate: customerDetails.licensePlate,
        })
      );
      // Auto-fill subject from template's emailSubject or fallback to template name
      const tplSubject = (template as any).emailSubject;
      if (!emailSubject || emailSubject === (templates?.find(t => t.id === selectedEmailTemplateId) as any)?.emailSubject || emailSubject === templates?.find(t => t.id === selectedEmailTemplateId)?.name) {
        setEmailSubject(tplSubject || template.name);
      }
    }
  };

  const handleAttachmentUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    const maxSize = 10 * 1024 * 1024; // 10MB
    const newFiles = Array.from(files).map(f => ({ file: f, uploading: true } as { file: File; url?: string; uploading?: boolean }));
    
    for (const f of newFiles) {
      if (f.file.size > maxSize) {
        toast.error(t("cust.toast.fileTooLarge", { name: f.file.name }));
        return;
      }
    }
    
    setEmailAttachments(prev => [...prev, ...newFiles]);
    
    // Upload each file to S3
    for (const item of newFiles) {
      try {
        const formData = new FormData();
        formData.append("file", item.file);
        const resp = await fetch("/api/upload-attachment", {
          method: "POST",
          body: formData,
        });
        if (!resp.ok) throw new Error("Upload failed");
        const { url } = await resp.json();
        setEmailAttachments(prev => prev.map(a => a.file === item.file ? { ...a, url, uploading: false } : a));
      } catch {
        toast.error(t("cust.toast.uploadFailed", { name: item.file.name }));
        setEmailAttachments(prev => prev.filter(a => a.file !== item.file));
      }
    }
  };

  const removeAttachment = (index: number) => {
    setEmailAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const handleSendEmail = () => {
    if (!customerDetails || !emailContent.trim() || !emailSubject.trim()) return;
    if (!customerDetails.email) {
      toast.error(t("cust.toast.noEmail"));
      return;
    }
    const readyAttachments = emailAttachments.filter(a => a.url && !a.uploading);
    sendEmailMutation.mutate({
      customerEmail: customerDetails.email,
      customerName: getCustomerDisplayName(customerDetails),
      customerPhone: getCustomerPrimaryPhone(customerDetails) || "",
      licensePlate: customerDetails.licensePlate,
      subject: emailSubject.trim(),
      content: emailContent.trim(),
      templateId: selectedEmailTemplateId,
      attachments: emailAttachments.filter(a => a.url).map(a => ({
        url: a.url!,
        filename: a.file.name,
        contentType: a.file.type || "application/octet-stream",
      })),
    });
  };

  const handleCreateCustomer = () => {
    createCustomer.mutate(formData);
  };

  const handleUpdateCustomer = () => {
    if (!selectedCustomerId) return;
    updateCustomer.mutate({ id: selectedCustomerId, ...formData });
  };

  const handleDeleteCustomer = () => {
    if (!selectedCustomerId) return;
    deleteCustomer.mutate({ id: selectedCustomerId });
  };

  const openEditDialog = () => {
    if (!customerDetails) return;
    setFormData({
      firstName: customerDetails.firstName,
      lastName: customerDetails.lastName,
      gender: customerDetails.gender,
      address: customerDetails.address,
      addressExtra: customerDetails.addressExtra,
      zip: customerDetails.zip,
      city: customerDetails.city,
      country: customerDetails.country,
      telHome: customerDetails.telHome,
      telOffice: customerDetails.telOffice,
      mobile: customerDetails.mobile,
      email: customerDetails.email,
      birthday: customerDetails.birthday,
      customerNumber: customerDetails.customerNumber,
      licensePlate: customerDetails.licensePlate,
      vehicleInfo: customerDetails.vehicleInfo,
      notes: customerDetails.notes || "",
      smsConsent: customerDetails.smsConsent,
      emailConsent: customerDetails.emailConsent,
    });
    setShowEditDialog(true);
  };

  // Group templates by category
  const templatesByCategory = useMemo(() => {
    if (!templates) return {};
    return templates.reduce((acc, t) => {
      if (!acc[t.category]) acc[t.category] = [];
      acc[t.category].push(t);
      return acc;
    }, {} as Record<string, typeof templates>);
  }, [templates]);

  // Filtered templates for SMS/WhatsApp (exclude email-only)
  const smsWhatsappTemplates = useMemo(() => {
    if (!templates) return {};
    const filtered = templates.filter((t: any) => !t.channel || t.channel === "alle" || t.channel === "sms" || t.channel === "whatsapp");
    return filtered.reduce((acc, t) => {
      if (!acc[t.category]) acc[t.category] = [];
      acc[t.category].push(t);
      return acc;
    }, {} as Record<string, typeof templates>);
  }, [templates]);

  // Filtered templates for Email (exclude sms/whatsapp-only)
  const emailTemplates = useMemo(() => {
    if (!templates) return {};
    const filtered = templates.filter((t: any) => !t.channel || t.channel === "alle" || t.channel === "email");
    return filtered.reduce((acc, t) => {
      if (!acc[t.category]) acc[t.category] = [];
      acc[t.category].push(t);
      return acc;
    }, {} as Record<string, typeof templates>);
  }, [templates]);

  // ─── Customer Form Dialog ──────────────────────────────────────────────────

  const CustomerFormDialog = ({ open, onOpenChange, title, onSubmit, isPending }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    onSubmit: () => void;
    isPending: boolean;
  }) => (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t("cust.form.description")}</DialogDescription>
        </DialogHeader>
        {checkDuplicates.data && checkDuplicates.data.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-amber-800">{t("cust.form.duplicates")}</p>
              <ul className="mt-1 space-y-0.5 text-amber-700">
                {checkDuplicates.data.map((d: any) => (
                  <li key={d.id}>
                    {d.firstName} {d.lastName}
                    {d.licensePlate ? ` (${d.licensePlate})` : ""}
                    {d.mobile ? ` - ${d.mobile}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
          <div className="space-y-2">
            <Label>{t("cust.form.salutation")}</Label>
            <Select
              value={formData.gender.toString()}
              onValueChange={(v) => setFormData({ ...formData, gender: parseInt(v) })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">{t("cust.form.noSpec")}</SelectItem>
                <SelectItem value="1">{t("cust.form.mrs")}</SelectItem>
                <SelectItem value="2">{t("cust.form.mr")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>{t("cust.form.customerNr")}</Label>
            <Input
              value={formData.customerNumber}
              onChange={(e) => setFormData({ ...formData, customerNumber: e.target.value })}
              placeholder="z.B. K-12345"
            />
          </div>
          <div className="space-y-2">
            <Label>{t("cust.form.firstName")}</Label>
            <Input
              value={formData.firstName}
              onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
              placeholder={t("cust.form.firstName")}
            />
          </div>
          <div className="space-y-2">
            <Label>{t("cust.form.lastName")}</Label>
            <Input
              value={formData.lastName}
              onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
              placeholder={t("cust.form.lastName")}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>{t("cust.form.street")}</Label>
            <Input
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              placeholder={t("cust.form.streetPlaceholder")}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>{t("cust.form.addressExtra")}</Label>
            <Input
              value={formData.addressExtra}
              onChange={(e) => setFormData({ ...formData, addressExtra: e.target.value })}
              placeholder={t("cust.form.addressExtraPlaceholder")}
            />
          </div>
          <div className="space-y-2">
            <Label>{t("cust.form.zip")}</Label>
            <Input
              value={formData.zip}
              onChange={(e) => setFormData({ ...formData, zip: e.target.value })}
              placeholder="8000"
            />
          </div>
          <div className="space-y-2">
            <Label>{t("cust.form.city")}</Label>
            <Input
              value={formData.city}
              onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              placeholder="Zürich"
            />
          </div>
          <div className="space-y-2">
            <Label>{t("cust.form.mobile")}</Label>
            <Input
              value={formData.mobile}
              onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
              placeholder="+41 79 123 45 67"
            />
          </div>
          <div className="space-y-2">
            <Label>{t("cust.form.telHome")}</Label>
            <Input
              value={formData.telHome}
              onChange={(e) => setFormData({ ...formData, telHome: e.target.value })}
              placeholder="+41 44 123 45 67"
            />
          </div>
          <div className="space-y-2">
            <Label>{t("cust.form.telOffice")}</Label>
            <Input
              value={formData.telOffice}
              onChange={(e) => setFormData({ ...formData, telOffice: e.target.value })}
              placeholder="+41 44 987 65 43"
            />
          </div>
          <div className="space-y-2">
            <Label>{t("cust.form.email")}</Label>
            <Input
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="kunde@beispiel.ch"
              type="email"
            />
          </div>
          <div className="space-y-2">
            <Label>{t("cust.form.birthday")}</Label>
            <Input
              value={formData.birthday}
              onChange={(e) => setFormData({ ...formData, birthday: e.target.value })}
              placeholder="TT.MM.JJJJ"
            />
          </div>
          <div className="space-y-2">
            <Label>{t("cust.form.licensePlate")}</Label>
            <Input
              value={formData.licensePlate}
              onChange={(e) => setFormData({ ...formData, licensePlate: e.target.value.toUpperCase() })}
              placeholder="ZH 123 456"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>{t("cust.form.vehicle")}</Label>
            <Input
              value={formData.vehicleInfo}
              onChange={(e) => setFormData({ ...formData, vehicleInfo: e.target.value })}
              placeholder="z.B. BMW X3 3.0i"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>{t("cust.form.notes")}</Label>
            <Textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder={t("cust.form.notesPlaceholder")}
              rows={3}
              className="resize-none"
            />
          </div>
          <div className="flex items-center gap-6 sm:col-span-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.smsConsent}
                onChange={(e) => setFormData({ ...formData, smsConsent: e.target.checked })}
                className="rounded"
              />
              <span className="text-sm">{t("cust.form.smsConsent")}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.emailConsent}
                onChange={(e) => setFormData({ ...formData, emailConsent: e.target.checked })}
                className="rounded"
              />
              <span className="text-sm">{t("cust.form.emailConsent")}</span>
            </label>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("cust.abort")}
          </Button>
          <Button onClick={onSubmit} disabled={isPending}>
            {isPending ? t("cust.form.saving") : t("cust.form.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  // ─── Customer Detail View ─────────────────────────────────────────────────

  if (selectedCustomerId) {
    const displayName = customerDetails ? getCustomerDisplayName(customerDetails) : t("cust.loading");
    const primaryPhone = customerDetails ? getCustomerPrimaryPhone(customerDetails) : "";

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => setSelectedCustomerId(null)}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">
                {loadingDetails ? t("cust.loading") : (
                  <>
                    {genderLabel(customerDetails?.gender ?? 0)}{" "}
                    {displayName}
                  </>
                )}
              </h1>
              <div className="flex items-center gap-3 text-muted-foreground text-sm mt-0.5">
                {customerDetails?.customerNumber && (
                  <span className="flex items-center gap-1">
                    <Hash className="h-3 w-3" />
                    {customerDetails.customerNumber}
                  </span>
                )}
                {customerDetails?.licensePlate && (
                  <Badge variant="outline" className="font-mono text-xs">
                    {customerDetails.licensePlate}
                  </Badge>
                )}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            {canEdit && (
              <Button variant="outline" size="sm" onClick={openEditDialog}>
                <Pencil className="h-4 w-4 mr-1" />
                {t("cust.edit")}
              </Button>
            )}
            {canDelete && (
              <Button variant="outline" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => setShowDeleteConfirm(true)}>
                <Trash2 className="h-4 w-4 mr-1" />
                {t("cust.deactivate")}
              </Button>
            )}
          </div>
        </div>

        {loadingDetails ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
          </div>
        ) : customerDetails ? (
          <>
            {/* Contact Info Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-blue-500/10 text-blue-600">
                      <Phone className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{t("cust.phone")}</p>
                      {customerDetails.mobile && (
                        <p className="font-medium text-sm truncate">📱 {customerDetails.mobile}</p>
                      )}
                      {customerDetails.telHome && (
                        <p className="text-sm text-muted-foreground truncate">🏠 {customerDetails.telHome}</p>
                      )}
                      {customerDetails.telOffice && (
                        <p className="text-sm text-muted-foreground truncate">🏢 {customerDetails.telOffice}</p>
                      )}
                      {!customerDetails.mobile && !customerDetails.telHome && !customerDetails.telOffice && (
                        <p className="text-sm text-muted-foreground">—</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-purple-500/10 text-purple-600">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{t("cust.email")}</p>
                      <p className="font-medium text-sm truncate">{customerDetails.email || "—"}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-rose-500/10 text-rose-600">
                      <MapPin className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{t("cust.address")}</p>
                      {customerDetails.address ? (
                        <>
                          <p className="font-medium text-sm truncate">{customerDetails.address}</p>
                          <p className="text-sm text-muted-foreground truncate">
                            {customerDetails.zip} {customerDetails.city}
                          </p>
                        </>
                      ) : (
                        <p className="text-sm text-muted-foreground">—</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600">
                      <Cake className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{t("cust.birthday")}</p>
                      <p className="font-medium text-sm">{customerDetails.birthday || "—"}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Vehicle & Consent Info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-600">
                      <Car className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{t("cust.vehicle")}</p>
                      <p className="font-medium text-sm">{customerDetails.vehicleInfo || "—"}</p>
                      {customerDetails.licensePlate && (
                        <p className="text-xs text-muted-foreground font-mono">{customerDetails.licensePlate}</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-green-500/10 text-green-600">
                      <Calendar className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{t("cust.appointments")}</p>
                      <p className="font-medium text-sm">{t("cust.appointmentsCount", { count: customerDetails.appointments?.length ?? 0 })}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-amber-500/10 text-amber-600">
                      <Warehouse className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-muted-foreground">{t("cust.storage")}</p>
                      <p className="font-medium text-sm">
                        {(customerDetails.storage?.length ?? 0) > 0 ? (
                          <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-200">
                            {t("cust.storageActive", { count: customerDetails.storage.length })}
                          </Badge>
                        ) : (
                          t("cust.none")
                        )}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Notes */}
            {customerDetails.notes && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <FileText className="h-4 w-4 text-primary" />
                    {t("cust.notes")}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm whitespace-pre-wrap">{customerDetails.notes}</p>
                </CardContent>
              </Card>
            )}

            {/* Consent Badges */}
            <div className="flex gap-3 items-center">
              <span className="text-sm text-muted-foreground">{t("cust.consents")}</span>
              <Badge variant="outline" className={customerDetails.smsConsent ? "bg-green-500/10 text-green-700 border-green-200" : "bg-red-500/10 text-red-700 border-red-200"}>
                SMS: {customerDetails.smsConsent ? t("cust.yes") : t("cust.no")}
              </Badge>
              <Badge variant="outline" className={customerDetails.emailConsent ? "bg-green-500/10 text-green-700 border-green-200" : "bg-red-500/10 text-red-700 border-red-200"}>
                {t("cust.email")}: {customerDetails.emailConsent ? t("cust.yes") : t("cust.no")}
              </Badge>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-3">
              {canSms && primaryPhone && (
                <Button
                  onClick={() => {
                    setMessageChannel("sms");
                    setMessageContent("");
                    setSelectedTemplateId(undefined);
                    setShowMessageDialog(true);
                  }}
                >
                  <MessageSquare className="h-4 w-4 mr-2" />
                  {t("cust.sendSms")}
                </Button>
              )}
              {canWhatsapp && primaryPhone && (
                <Button
                  variant="outline"
                  className="border-green-300 text-green-700 hover:bg-green-50"
                  onClick={() => {
                    setMessageChannel("whatsapp");
                    setMessageContent("");
                    setSelectedTemplateId(undefined);
                    setShowMessageDialog(true);
                  }}
                >
                  <MessageCircle className="h-4 w-4 mr-2" />
                  {t("cust.sendWhatsapp")}
                </Button>
              )}
              {primaryPhone && (
                <Button
                  variant="outline"
                  onClick={() => {
                    window.location.href = `tel:${primaryPhone}`;
                  }}
                >
                  <Phone className="h-4 w-4 mr-2" />
                  {t("cust.call")}
                </Button>
              )}
              {canEmail && customerDetails?.email && (
                <Button
                  variant="outline"
                  className="border-blue-300 text-blue-700 hover:bg-blue-50"
                  onClick={() => {
                    setEmailSubject("");
                    setEmailContent("");
                    setSelectedEmailTemplateId(undefined);
                    setEmailAttachments([]);
                    setShowEmailDialog(true);
                  }}
                >
                  <Mail className="h-4 w-4 mr-2" />
                  {t("cust.sendEmail")}
                </Button>
              )}
            </div>

            {/* ─── Tabbed Content ─────────────────────────────────────── */}
            <Tabs defaultValue="uebersicht" className="w-full">
              <TabsList className="grid w-full grid-cols-6">
                <TabsTrigger value="uebersicht" className="text-xs sm:text-sm">
                  <User className="h-4 w-4 mr-1 hidden sm:inline" />
                  {t("cust.tab.overview")}
                </TabsTrigger>
                <TabsTrigger value="fahrzeuge" className="text-xs sm:text-sm">
                  <Car className="h-4 w-4 mr-1 hidden sm:inline" />
                  {t("cust.tab.vehicles")}
                </TabsTrigger>
                <TabsTrigger value="auftraege" className="text-xs sm:text-sm">
                  <Wrench className="h-4 w-4 mr-1 hidden sm:inline" />
                  {t("cust.tab.orders")}
                </TabsTrigger>
                <TabsTrigger value="offerten" className="text-xs sm:text-sm">
                  <ClipboardList className="h-4 w-4 mr-1 hidden sm:inline" />
                  {t("cust.tab.quotations")}
                </TabsTrigger>
                <TabsTrigger value="rechnungen" className="text-xs sm:text-sm">
                  <Receipt className="h-4 w-4 mr-1 hidden sm:inline" />
                  {t("cust.tab.invoices")}
                </TabsTrigger>
                <TabsTrigger value="kommunikation" className="text-xs sm:text-sm">
                  <MessageSquare className="h-4 w-4 mr-1 hidden sm:inline" />
                  {t("cust.tab.comm")}
                </TabsTrigger>
              </TabsList>

              {/* ─── Tab: Übersicht ─── */}
              <TabsContent value="uebersicht" className="space-y-4 mt-4">
                {/* Appointment History */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-primary" />
                      {t("cust.appointmentHistory")}
                    </CardTitle>
                    <CardDescription>
                      {t("cust.linkedAppointments", { count: customerDetails.appointments?.length ?? 0 })}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {!customerDetails.appointments || customerDetails.appointments.length === 0 ? (
                      <p className="text-muted-foreground text-sm py-4 text-center">{t("cust.noAppointments")}</p>
                    ) : (
                      <div className="rounded-md border overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t("cust.date")}</TableHead>
                              <TableHead>{t("cust.time")}</TableHead>
                              <TableHead>{t("cust.service")}</TableHead>
                              <TableHead>{t("cust.status")}</TableHead>
                              <TableHead>{t("cust.price")}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {customerDetails.appointments.map((apt: any) => (
                              <TableRow key={apt.id}>
                                <TableCell className="font-mono text-sm">
                                  {formatDate(apt.appointmentDate, dateLocale)}
                                </TableCell>
                                <TableCell className="font-mono text-sm">{apt.timeSlot}</TableCell>
                                <TableCell>{apt.serviceType === "reifenmontage" ? t("cust.tireMounting") : t("cust.wheelMounting")}</TableCell>
                                <TableCell>
                                  <Badge
                                    variant="outline"
                                    className={
                                      apt.status === "confirmed"
                                        ? "bg-green-500/10 text-green-700 border-green-200"
                                        : apt.status === "cancelled"
                                        ? "bg-red-500/10 text-red-700 border-red-200"
                                        : "bg-amber-500/10 text-amber-700 border-amber-200"
                                    }
                                  >
                                    {apt.status === "confirmed" ? t("cust.confirmed") : apt.status === "cancelled" ? t("cust.cancelled") : t("cust.pending")}
                                  </Badge>
                                </TableCell>
                                <TableCell className="font-mono">CHF {apt.price ?? "—"}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Storage Info */}
                {customerDetails.storage && customerDetails.storage.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Warehouse className="h-4 w-4 text-primary" />
                        {t("cust.storage")}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="rounded-md border overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>{t("cust.type")}</TableHead>
                              <TableHead>{t("cust.brand")}</TableHead>
                              <TableHead>{t("cust.size")}</TableHead>
                              <TableHead>{t("cust.rims")}</TableHead>
                              <TableHead>{t("cust.season")}</TableHead>
                              <TableHead>{t("cust.quantity")}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {customerDetails.storage.map((s: any) => (
                              <TableRow key={s.id}>
                                <TableCell>{s.storageType === "reifen" ? t("cust.tires") : t("cust.wheels")}</TableCell>
                                <TableCell>{s.tireBrand || "—"}</TableCell>
                                <TableCell className="font-mono">{s.tireSize || "—"}</TableCell>
                                <TableCell>{s.rimType === "alu" ? t("cust.alu") : s.rimType === "stahl" ? t("cust.steel") : "—"}</TableCell>
                                <TableCell>{s.season === "sommer" ? t("cust.summer") : s.season === "winter" ? t("cust.winter") : t("cust.allSeason")}</TableCell>
                                <TableCell>{s.quantity}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Rela Partner */}
                {customerDetails?.licensePlate && (
                  <RelaWheelSetCard
                    licensePlate={customerDetails.licensePlate}
                    customerId={customerDetails.id}
                  />
                )}
              </TabsContent>

              {/* ─── Tab: Fahrzeuge ─── */}
              <TabsContent value="fahrzeuge" className="space-y-4 mt-4">
                <CustomerVehiclesTab customerId={selectedCustomerId!} />
              </TabsContent>

              {/* ─── Tab: Aufträge ─── */}
              <TabsContent value="auftraege" className="space-y-4 mt-4">
                <CustomerWorkOrdersTab customerId={selectedCustomerId!} />
              </TabsContent>

              {/* ─── Tab: Offerten ─── */}
              <TabsContent value="offerten" className="space-y-4 mt-4">
                <CustomerQuotationsTab customerId={selectedCustomerId!} />
              </TabsContent>

              {/* ─── Tab: Rechnungen ─── */}
              <TabsContent value="rechnungen" className="space-y-4 mt-4">
                <CustomerInvoicesTab customerId={selectedCustomerId!} />
              </TabsContent>

              {/* ─── Tab: Kommunikation ─── */}
              <TabsContent value="kommunikation" className="space-y-4 mt-4">
                {/* Message History */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-primary" />
                      {t("cust.messageHistory")}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {!customerDetails.messages || customerDetails.messages.length === 0 ? (
                      <p className="text-muted-foreground text-sm py-4 text-center">{t("cust.noMessages")}</p>
                    ) : (
                      <div className="space-y-3">
                        {customerDetails.messages.map((msg: any) => (
                          <div
                            key={msg.id}
                            className={`p-3 rounded-lg border ${
                              msg.success ? "bg-background" : "bg-red-50 border-red-200"
                            }`}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className={`text-xs ${msg.channel === "email" ? "bg-blue-50 text-blue-700 border-blue-200" : ""}`}>
                                  {msg.channel === "sms" ? "SMS" : msg.channel === "whatsapp" ? "WhatsApp" : "E-Mail"}
                                </Badge>
                                {msg.success ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-green-600" />
                                ) : (
                                  <XCircle className="h-3.5 w-3.5 text-red-600" />
                                )}
                              </div>
                              <span className="text-xs text-muted-foreground">
                                {formatDateTime(msg.createdAt, dateLocale)}
                              </span>
                            </div>
                            {msg.channel === "email" && msg.emailSubject && (
                              <p className="text-xs font-semibold text-muted-foreground mb-1">{t("cust.subject")}: {msg.emailSubject}</p>
                            )}
                            <p className="text-sm text-foreground whitespace-pre-wrap">{msg.content}</p>
                            {msg.errorMessage && (
                              <p className="text-xs text-red-600 mt-1">{t("cust.toast.errorPrefix")}: {msg.errorMessage}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </>
        ) : (
          <p className="text-muted-foreground text-center py-12">{t("cust.notFound")}</p>
        )}

        {/* Send Message Dialog */}
        <Dialog open={showMessageDialog} onOpenChange={setShowMessageDialog}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {messageChannel === "sms" ? (
                  <MessageSquare className="h-5 w-5 text-primary" />
                ) : (
                  <MessageCircle className="h-5 w-5 text-green-600" />
                )}
                {messageChannel === "sms" ? t("cust.sendSms") : t("cust.sendWhatsapp")}
              </DialogTitle>
              <DialogDescription>
                An: <strong>{displayName}</strong> ({primaryPhone})
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {/* Template Selection */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  {t("cust.chooseTemplate")}
                </Label>
                <Select onValueChange={handleTemplateSelect} value={selectedTemplateId?.toString() ?? ""}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("cust.selectTemplate")} />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(smsWhatsappTemplates).map(([category, tmpls]) => (
                      <div key={category}>
                        <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                          {category}
                        </div>
                        {tmpls.map((t) => (
                          <SelectItem key={t.id} value={t.id.toString()}>
                            {t.name}
                          </SelectItem>
                        ))}
                      </div>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Message Content */}
              <div className="space-y-2">
                <Label>{t("cust.message")}</Label>
                <Textarea
                  placeholder={t("cust.messagePlaceholder")}
                  value={messageContent}
                  onChange={(e) => setMessageContent(e.target.value)}
                  rows={5}
                  className="resize-none"
                />
                <p className="text-xs text-muted-foreground">
                  {messageContent.length} {t("cust.characters")}
                  {messageChannel === "sms" && messageContent.length > 160 && (
                    <span className="text-amber-600 ml-2">
                      ({Math.ceil(messageContent.length / 160)} {t("cust.smsSegments")})
                    </span>
                  )}
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowMessageDialog(false)}>
                {t("cust.abort")}
              </Button>
              <Button
                onClick={handleSendMessage}
                disabled={sendMessage.isPending || !messageContent.trim()}
                className={messageChannel === "whatsapp" ? "bg-green-600 hover:bg-green-700" : ""}
              >
                {sendMessage.isPending ? (
                  t("cust.sending")
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    {messageChannel === "sms" ? t("cust.sendSms") : t("cust.sendWhatsapp")}
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Send Email Dialog */}
        <Dialog open={showEmailDialog} onOpenChange={setShowEmailDialog}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-blue-600" />
                {t("cust.sendEmail")}
              </DialogTitle>
              <DialogDescription>
                An: <strong>{displayName}</strong> ({customerDetails?.email})
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              {/* Template Selection */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  {t("cust.chooseTemplateOptional")}
                </Label>
                <Select onValueChange={handleEmailTemplateSelect} value={selectedEmailTemplateId?.toString() ?? ""}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("cust.selectTemplateOrFreetext")} />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(emailTemplates).map(([category, tmpls]) => (
                      <div key={category}>
                        <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                          {category}
                        </div>
                        {tmpls.map((t) => (
                          <SelectItem key={t.id} value={t.id.toString()}>
                            {t.name}
                          </SelectItem>
                        ))}
                      </div>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Subject */}
              <div className="space-y-2">
                <Label>{t("cust.subject")}</Label>
                <Input
                  placeholder={t("cust.subjectPlaceholder")}
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                />
              </div>

              {/* Email Content */}
              <div className="space-y-2">
                <Label>{t("cust.message")}</Label>
                <Textarea
                  placeholder={t("cust.emailPlaceholder")}
                  value={emailContent}
                  onChange={(e) => setEmailContent(e.target.value)}
                  rows={8}
                  className="resize-none"
                />
                <p className="text-xs text-muted-foreground">
                  {emailContent.length} {t("cust.characters")}
                </p>
              </div>

              {/* Attachments */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Paperclip className="h-4 w-4" />
                  {t("cust.attachments")}
                </Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const input = document.createElement("input");
                      input.type = "file";
                      input.multiple = true;
                      input.accept = ".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.gif,.zip";
                      input.onchange = (e) => handleAttachmentUpload((e.target as HTMLInputElement).files);
                      input.click();
                    }}
                  >
                    <Upload className="h-3.5 w-3.5 mr-1.5" />
                    {t("cust.addFile")}
                  </Button>
                  <span className="text-xs text-muted-foreground">{t("cust.maxFileSize")}</span>
                </div>
                {emailAttachments.length > 0 && (
                  <div className="space-y-1.5">
                    {emailAttachments.map((att, idx) => (
                      <div key={idx} className="flex items-center gap-2 p-2 rounded-md bg-muted/50 text-sm">
                        <Paperclip className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
                        <span className="truncate flex-1">{att.file.name}</span>
                        <span className="text-xs text-muted-foreground flex-shrink-0">
                          {(att.file.size / 1024).toFixed(0)} KB
                        </span>
                        {att.uploading && (
                          <div className="animate-spin h-3.5 w-3.5 border-2 border-primary border-t-transparent rounded-full flex-shrink-0" />
                        )}
                        {att.url && !att.uploading && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-green-600 flex-shrink-0" />
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 flex-shrink-0"
                          onClick={() => removeAttachment(idx)}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setShowEmailDialog(false); setEmailAttachments([]); }}>
                {t("cust.abort")}
              </Button>
              <Button
                onClick={handleSendEmail}
                disabled={sendEmailMutation.isPending || !emailContent.trim() || !emailSubject.trim() || emailAttachments.some(a => a.uploading)}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {sendEmailMutation.isPending ? (
                  t("cust.sending")
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    {t("cust.sendEmail")}
                  </>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Edit Customer Dialog */}
        <CustomerFormDialog
          open={showEditDialog}
          onOpenChange={setShowEditDialog}
          title={t("cust.editCustomer")}
          onSubmit={handleUpdateCustomer}
          isPending={updateCustomer.isPending}
        />

        {/* Delete Confirmation */}
        <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("cust.deactivateTitle")}</DialogTitle>
              <DialogDescription>
                {t("cust.deactivateDesc", { name: displayName })}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowDeleteConfirm(false)}>
                {t("cust.abort")}
              </Button>
              <Button variant="destructive" onClick={handleDeleteCustomer} disabled={deleteCustomer.isPending}>
                {deleteCustomer.isPending ? t("cust.deactivating") : t("cust.deactivate")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // ─── Customer Search View ─────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-3">
            <Contact className="h-6 w-6 text-primary" />
            {t("cust.customerBase")}
          </h1>
          <p className="text-muted-foreground mt-1">
            {customerCount !== undefined ? t("cust.activeCustomers", { count: customerCount.toLocaleString(dateLocale) }) : t("cust.searchManage")}
          </p>
        </div>
        <div className="flex gap-2">
           {isManagerOrAbove && (
            <>
              <Button variant="outline" onClick={() => setShowImportDialog(true)}>
                <Upload className="h-4 w-4 mr-2" />
                {t("cust.csvImport")}
              </Button>
              <Button variant="outline" onClick={handleExportCSV} disabled={exporting}>
                <Download className="h-4 w-4 mr-2" />
                {exporting ? t("cust.exporting") : t("cust.csvExport")}
              </Button>
            </>
          )}
          {canCreate && (
            <Button onClick={() => { setFormData(emptyCustomerForm); setShowCreateDialog(true); }}>
              <Plus className="h-4 w-4 mr-2" />
              {t("cust.newCustomer")}
            </Button>
          )}
        </div>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("cust.searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="pl-10"
              autoFocus
            />
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {searching ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
        </div>
      ) : debouncedQuery && searchResults ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              {searchResults.length === 1 ? t("cust.resultsFound", { count: 1 }) : t("cust.resultsFoundPlural", { count: searchResults.length })}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {searchResults.length === 0 ? (
              <p className="text-muted-foreground text-sm py-4 text-center">
                {t("cust.noCustomersFound", { query: debouncedQuery })}
              </p>
            ) : (
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("cust.name")}</TableHead>
                      <TableHead>{t("cust.phone")}</TableHead>
                      <TableHead>{t("cust.email")}</TableHead>
                      <TableHead>{t("cust.licensePlate")}</TableHead>
                      <TableHead>{t("cust.location")}</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {searchResults.map((customer) => (
                      <TableRow
                        key={customer.id}
                        className="cursor-pointer hover:bg-muted/50"
                        onClick={() => setSelectedCustomerId(customer.id)}
                      >
                        <TableCell className="font-medium">
                          {getCustomerDisplayName(customer)}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {getCustomerPrimaryPhone(customer) || "—"}
                        </TableCell>
                        <TableCell className="text-sm truncate max-w-[200px]">
                          {customer.email || "—"}
                        </TableCell>
                        <TableCell>
                          {customer.licensePlate ? (
                            <Badge variant="outline" className="font-mono">
                              {customer.licensePlate}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground text-sm">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">
                          {customer.city || "—"}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm">
                            {t("cust.details")}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      ) : !debouncedQuery ? (
        <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
          <Users className="h-12 w-12 mb-4 opacity-30" />
          <p className="text-lg font-medium">{t("cust.customerSearch")}</p>
          <p className="text-sm mt-1">{t("cust.searchHint")}</p>
        </div>
      ) : null}

      {/* Create Customer Dialog */}
      <CustomerFormDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
          title={t("cust.createCustomer")}
        onSubmit={handleCreateCustomer}
        isPending={createCustomer.isPending}
      />

      {/* CSV Import Dialog */}
      <Dialog open={showImportDialog} onOpenChange={(open) => { setShowImportDialog(open); if (!open) { setImportFile(null); setImportPreview(null); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              {t("cust.importCustomers")}
            </DialogTitle>
            <DialogDescription>
              {t("cust.importDesc")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="border-2 border-dashed rounded-lg p-6 text-center">
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileSelect}
                className="hidden"
                id="csv-import-input"
              />
              <label htmlFor="csv-import-input" className="cursor-pointer">
                <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="font-medium">{importFile ? importFile.name : t("cust.selectCsv")}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {importFile ? t("cust.customersDetected", { count: importPreview?.length ?? 0 }) : t("cust.clickToSelect")}
                </p>
              </label>
            </div>

            {importPreview && importPreview.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-medium">{t("cust.preview")}</p>
                <div className="rounded-md border overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("cust.form.firstName")}</TableHead>
                        <TableHead>{t("cust.form.lastName")}</TableHead>
                        <TableHead>{t("cust.form.mobile")}</TableHead>
                        <TableHead>{t("cust.form.email")}</TableHead>
                        <TableHead>{t("cust.form.licensePlate")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importPreview.slice(0, 5).map((row, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-sm">{row.firstName}</TableCell>
                          <TableCell className="text-sm">{row.lastName}</TableCell>
                          <TableCell className="text-sm">{row.mobile}</TableCell>
                          <TableCell className="text-sm">{row.email}</TableCell>
                          <TableCell className="text-sm font-mono">{row.licensePlate}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                {importPreview.length > 5 && (
                  <p className="text-xs text-muted-foreground">{t("cust.moreRows", { count: importPreview.length - 5 })}</p>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowImportDialog(false); setImportFile(null); setImportPreview(null); }}>
              {t("cust.abort")}
            </Button>
            <Button
              onClick={handleImport}
              disabled={!importPreview || importPreview.length === 0 || importing}
            >
              {importing ? (
                <span className="flex items-center gap-2">
                  <span className="animate-spin h-4 w-4 border-2 border-primary-foreground border-t-transparent rounded-full" />
                  {t("cust.importing")}
                </span>
              ) : t("cust.importCount", { count: importPreview?.length ?? 0 })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
