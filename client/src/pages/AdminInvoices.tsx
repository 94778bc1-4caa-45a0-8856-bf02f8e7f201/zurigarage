import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";
import {
  Receipt,
  Search,
  Loader2,
  Send,
  CheckCircle2,
  Clock,
  AlertTriangle,
  CreditCard,
  Download,
  Bell,
  Ban,
  TrendingUp,
  Plus,
  Trash2,
  Pencil,
  Link2,
  ExternalLink,
} from "lucide-react";

const STATUS_MAP: Record<string, { key: string; color: string }> = {
  entwurf: { key: "inv.statusEntwurf", color: "bg-zinc-500/10 text-zinc-600" },
  versendet: { key: "inv.statusVersendet", color: "bg-blue-500/10 text-blue-600" },
  bezahlt: { key: "inv.statusBezahlt", color: "bg-green-500/10 text-green-600" },
  teilbezahlt: { key: "inv.statusTeilbezahlt", color: "bg-amber-500/10 text-amber-600" },
  ueberfaellig: { key: "inv.statusUeberfaellig", color: "bg-red-500/10 text-red-600" },
  storniert: { key: "inv.statusStorniert", color: "bg-zinc-400/10 text-zinc-500 line-through" },
};

function getReminderLabel(count: number): string {
  if (count === 0) return "";
  if (count === 1) return "1";
  if (count === 2) return "2";
  if (count >= 3) return `${count}`;
  return "";
}

type PositionForm = {
  position: number;
  itemType: "arbeit" | "material" | "fremdleistung";
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  laborMinutes: string;
};

export default function AdminInvoices() {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(0);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("ueberweisung");
  const [paymentInvoiceId, setPaymentInvoiceId] = useState<number | null>(null);

  // Create/Edit state
  const [showCreate, setShowCreate] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null);
  const [invoiceTitle, setInvoiceTitle] = useState("");
  const [invoiceDescription, setInvoiceDescription] = useState("");
  const [paymentTermDays, setPaymentTermDays] = useState("30");
  const [vatRate, setVatRate] = useState("8.1");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [positions, setPositions] = useState<PositionForm[]>([]);

  // Debounce search
  const [searchTimer, setSearchTimer] = useState<ReturnType<typeof setTimeout> | null>(null);
  const handleSearchChange = (val: string) => {
    setSearch(val);
    if (searchTimer) clearTimeout(searchTimer);
    const timer = setTimeout(() => {
      setDebouncedSearch(val);
      setPage(0);
    }, 400);
    setSearchTimer(timer);
  };

  const queryInput = useMemo(
    () => ({
      status: statusFilter !== "all" ? statusFilter : undefined,
      search: debouncedSearch || undefined,
      limit: 20,
      offset: page * 20,
    }),
    [statusFilter, debouncedSearch, page]
  );

  const { data: invoices, isLoading, refetch } = trpc.invoice.list.useQuery(queryInput);
  const { data: stats } = trpc.invoice.stats.useQuery();
  const { data: detail, refetch: refetchDetail } = trpc.invoice.getById.useQuery(
    { id: selectedId! },
    { enabled: !!selectedId && showDetail }
  );

  // Customer & vehicle search for create/edit
  const { data: customers } = trpc.customers.search.useQuery(
    { query: customerSearch || "a" },
    { enabled: (showCreate) && customerSearch.length > 0 }
  );
  const { data: vehicles } = trpc.vehicle.getByCustomer.useQuery(
    { customerId: selectedCustomerId! },
    { enabled: !!selectedCustomerId && showCreate }
  );

  const markSentMutation = trpc.invoice.markSent.useMutation({
    onSuccess: () => { toast.success(t("inv.toastSent" as any)); refetch(); refetchDetail(); },
    onError: (err: any) => toast.error(err.message),
  });

  const pdfMutation = trpc.invoice.generatePdf.useMutation({
    onSuccess: (data) => { window.open(data.url, "_blank"); toast.success("PDF erstellt"); },
    onError: (err: any) => toast.error(err.message),
  });

  const recordPaymentMutation = trpc.invoice.recordPayment.useMutation({
    onSuccess: (data) => {
      toast.success(data.fullyPaid ? t("inv.toastFullyPaid" as any) : t("inv.toastPartialPaid" as any));
      setShowPaymentDialog(false);
      setPaymentAmount("");
      refetch(); refetchDetail();
    },
    onError: (err: any) => toast.error(err.message),
  });

  const sendReminderMutation = trpc.invoice.sendReminder.useMutation({
    onSuccess: (data) => { toast.success(`${data.reminderCount}. ${t("inv.reminder" as any)}`); refetch(); refetchDetail(); },
    onError: (err: any) => toast.error(err.message),
  });

  const cancelMutation = trpc.invoice.cancel.useMutation({
    onSuccess: () => { toast.success(t("inv.toastCancelled" as any)); refetch(); refetchDetail(); },
    onError: (err: any) => toast.error(err.message),
  });

  const sendPaymentLinkMutation = trpc.invoice.sendPaymentLink.useMutation({
    onSuccess: (data) => {
      toast.success(t("inv.toastPaymentLinkSent" as any));
      if (data.paymentUrl) {
        navigator.clipboard.writeText(data.paymentUrl).then(() => {
          toast.info(t("inv.toastLinkCopied" as any));
        }).catch(() => {});
      }
      refetch();
      refetchDetail();
    },
    onError: (err: any) => toast.error(err.message),
  });

  const createMutation = trpc.invoice.create.useMutation({
    onSuccess: (data) => {
      toast.success(`${t("inv.invoice" as any)} ${data.invoiceNumber} ${t("inv.toastCreatedSuffix" as any)}`);
      resetForm();
      setShowCreate(false);
      refetch();
    },
    onError: (err: any) => toast.error(err.message),
  });

  const updateMutation = trpc.invoice.update.useMutation({
    onSuccess: () => {
      toast.success(t("inv.toastUpdated" as any));
      resetForm();
      setShowCreate(false);
      refetch();
      refetchDetail();
    },
    onError: (err: any) => toast.error(err.message),
  });

  const formatCHF = (amount: number) =>
    new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" }).format(amount);

  const formatDate = (ts: number | Date | string | null | undefined) => {
    if (!ts) return "–";
    const d = ts instanceof Date ? ts : new Date(ts);
    return d.toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  const getCustomerName = (inv: any) => {
    if (inv.customerCompanyName) return inv.customerCompanyName;
    if (inv.customerFirstName || inv.customerLastName) return `${inv.customerFirstName || ""} ${inv.customerLastName || ""}`.trim();
    return `${t("inv.customer" as any)} #${inv.customerId}`;
  };

  const openPaymentDialog = (invoiceId: number, openAmount: number) => {
    setPaymentInvoiceId(invoiceId);
    setPaymentAmount((openAmount / 100).toFixed(2));
    setPaymentMethod("ueberweisung");
    setShowPaymentDialog(true);
  };

  const handleRecordPayment = () => {
    if (!paymentInvoiceId) return;
    const amountRappen = Math.round(parseFloat(paymentAmount) * 100);
    if (isNaN(amountRappen) || amountRappen <= 0) {
      toast.error(t("inv.errValidAmount" as any));
      return;
    }
    recordPaymentMutation.mutate({ id: paymentInvoiceId, paidAmount: amountRappen, paymentMethod });
  };

  // Create/Edit helpers
  const resetForm = () => {
    setCustomerSearch("");
    setSelectedCustomerId(null);
    setSelectedVehicleId(null);
    setInvoiceTitle("");
    setInvoiceDescription("");
    setPaymentTermDays("30");
    setVatRate("8.1");
    setDiscountPercent("0");
    setPositions([]);
    setIsEditing(false);
    setEditingId(null);
  };

  const addPosition = () => {
    setPositions([...positions, {
      position: positions.length + 1,
      itemType: "arbeit",
      description: "",
      quantity: "1",
      unit: "Stk.",
      unitPrice: "",
      laborMinutes: "0",
    }]);
  };

  const updatePosition = (idx: number, field: keyof PositionForm, value: string) => {
    const updated = [...positions];
    (updated[idx] as any)[field] = value;
    setPositions(updated);
  };

  const removePosition = (idx: number) => {
    setPositions(positions.filter((_, i) => i !== idx));
  };

  const calcSubtotal = () => {
    return positions.reduce((sum, p) => sum + (parseFloat(p.quantity) || 0) * (parseFloat(p.unitPrice) || 0), 0);
  };

  const calcTotals = () => {
    const subtotal = calcSubtotal();
    const discountAmt = subtotal * (parseFloat(discountPercent) || 0) / 100;
    const afterDiscount = subtotal - discountAmt;
    const vatAmt = afterDiscount * (parseFloat(vatRate) || 0) / 100;
    const total = afterDiscount + vatAmt;
    return { subtotal, discountAmt, vatAmt, total };
  };

  const handleCreateInvoice = () => {
    if (!selectedCustomerId) return toast.error(t("inv.errSelectCustomer" as any));
    if (!invoiceTitle) return toast.error(t("inv.errEnterTitle" as any));
    if (positions.length === 0) return toast.error(t("inv.errAddPosition" as any));
    for (const p of positions) {
      if (!p.description) return toast.error(t("inv.errDescription" as any));
      if (!p.unitPrice || parseFloat(p.unitPrice) <= 0) return toast.error(t("inv.errPrice" as any));
    }

    const items = positions.map((p, i) => ({
      itemType: p.itemType,
      description: p.description,
      quantity: p.quantity || "1",
      unit: p.unit || "Stk.",
      unitPrice: Math.round((parseFloat(p.unitPrice) || 0) * 100),
      totalPrice: Math.round((parseFloat(p.quantity) || 1) * (parseFloat(p.unitPrice) || 0) * 100),
      laborMinutes: parseInt(p.laborMinutes) || 0,
    }));

    if (isEditing && editingId) {
      updateMutation.mutate({
        id: editingId,
        title: invoiceTitle,
        description: invoiceDescription || undefined,
        paymentTermDays: parseInt(paymentTermDays) || 30,
        vatRate,
        discountPercent,
        items,
      });
    } else {
      createMutation.mutate({
        customerId: selectedCustomerId,
        vehicleId: selectedVehicleId || undefined,
        title: invoiceTitle,
        description: invoiceDescription || undefined,
        paymentTermDays: parseInt(paymentTermDays) || 30,
        vatRate,
        discountPercent,
        items,
      });
    }
  };

  const startEdit = (inv: any) => {
    setIsEditing(true);
    setEditingId(inv.id);
    setSelectedCustomerId(inv.customerId);
    setCustomerSearch(inv.customer ? `${inv.customer.firstName || ""} ${inv.customer.lastName || ""}`.trim() : `${t("inv.customer" as any)} #${inv.customerId}`);
    setSelectedVehicleId(inv.vehicleId || null);
    setInvoiceTitle(inv.title || "");
    setInvoiceDescription(inv.description || "");
    setPaymentTermDays("30");
    setVatRate(inv.vatRate || "8.1");
    setDiscountPercent(inv.discountPercent || "0");
    if (inv.items && inv.items.length > 0) {
      setPositions(inv.items.map((item: any) => ({
        position: item.position,
        itemType: item.itemType,
        description: item.description,
        quantity: item.quantity || "1",
        unit: item.unit || "Stk.",
        unitPrice: (item.unitPrice / 100).toFixed(2),
        laborMinutes: String(item.laborMinutes || 0),
      })));
    } else {
      setPositions([]);
    }
    setShowCreate(true);
  };

  const totals = calcTotals();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("inv.title" as any)}</h1>
          <p className="text-sm text-muted-foreground">{t("inv.subtitle" as any)}</p>
        </div>
        <Button onClick={() => { resetForm(); setShowCreate(true); }}>
          <Plus className="h-4 w-4 mr-2" />
          {t("inv.createInvoice" as any)}
        </Button>
      </div>

      {/* Stats Dashboard */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-blue-500/10 flex items-center justify-center">
                <Receipt className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Gesamt</p>
                <p className="text-xl font-bold">{stats?.count || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <Clock className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t("inv.open" as any)}</p>
                <p className="text-xl font-bold">{stats ? formatCHF(stats.totalOpen / 100) : "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-red-500/10 flex items-center justify-center">
                <AlertTriangle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Überfällig</p>
                <p className="text-xl font-bold text-red-600">{stats ? formatCHF(stats.totalOverdue / 100) : "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-green-500/10 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Umsatz (Monat)</p>
                <p className="text-xl font-bold text-green-600">{stats ? formatCHF(stats.monthRevenue / 100) : "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("inv.searchPlaceholder" as any)}
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(0); }}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder={t("inv.status" as any)} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("inv.allStatus" as any)}</SelectItem>
                <SelectItem value="entwurf">{t("inv.statusEntwurf" as any)}</SelectItem>
                <SelectItem value="versendet">{t("inv.statusVersendet" as any)}</SelectItem>
                <SelectItem value="bezahlt">{t("inv.statusBezahlt" as any)}</SelectItem>
                <SelectItem value="teilbezahlt">{t("inv.statusTeilbezahlt" as any)}</SelectItem>
                <SelectItem value="ueberfaellig">{t("inv.statusUeberfaellig" as any)}</SelectItem>
                <SelectItem value="storniert">{t("inv.statusStorniert" as any)}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Invoice List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5" />
            Rechnungsliste
            {invoices && <Badge variant="secondary">{invoices.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !invoices?.length ? (
            <div className="text-center py-12 text-muted-foreground">
              <Receipt className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>{t("inv.noInvoices" as any)}</p>
              <p className="text-xs mt-1">Erstellen Sie eine neue Rechnung oder generieren Sie eine aus einem Auftrag</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("inv.colNr" as any)}</TableHead>
                    <TableHead>{t("inv.colCustomer" as any)}</TableHead>
                    <TableHead>{t("inv.colDate" as any)}</TableHead>
                    <TableHead>{t("inv.colDue" as any)}</TableHead>
                    <TableHead className="text-right">{t("inv.colAmount" as any)}</TableHead>
                    <TableHead className="text-right">{t("inv.colPaid" as any)}</TableHead>
                    <TableHead>{t("inv.status" as any)}</TableHead>
                    <TableHead className="text-right">{t("inv.colActions" as any)}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((inv: any) => {
                    const st = STATUS_MAP[inv.status] || STATUS_MAP.entwurf;
                    const openAmount = inv.total - (inv.paidAmount || 0);
                    const isOverdue = inv.dueDate && new Date(inv.dueDate) < new Date() && !["bezahlt", "storniert"].includes(inv.status);
                    return (
                      <TableRow
                        key={inv.id}
                        className={`cursor-pointer hover:bg-muted/50 ${isOverdue ? "bg-red-50/50 dark:bg-red-950/10" : ""}`}
                        onClick={() => { setSelectedId(inv.id); setShowDetail(true); }}
                      >
                        <TableCell className="font-mono font-bold text-xs">{inv.invoiceNumber}</TableCell>
                        <TableCell className="max-w-[200px]">
                          <div className="truncate">{getCustomerName(inv)}</div>
                          {inv.vehicleLicensePlate && (
                            <div className="text-xs text-muted-foreground truncate">{inv.vehicleLicensePlate}{inv.vehicleBrand ? ` · ${inv.vehicleBrand}${inv.vehicleModel ? ` ${inv.vehicleModel}` : ""}` : ""}</div>
                          )}
                        </TableCell>
                        <TableCell className="text-sm">{formatDate(inv.createdAt)}</TableCell>
                        <TableCell className={`text-sm ${isOverdue ? "text-red-600 font-medium" : ""}`}>
                          {formatDate(inv.dueDate)}
                        </TableCell>
                        <TableCell className="text-right font-medium">{formatCHF(inv.total / 100)}</TableCell>
                        <TableCell className="text-right text-sm">
                          {inv.paidAmount > 0 ? (
                            <span className="text-green-600">{formatCHF(inv.paidAmount / 100)}</span>
                          ) : "–"}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Badge className={st.color}>{t(st.key as any)}</Badge>
                            {inv.reminderCount > 0 && (
                              <Badge variant="outline" className="text-orange-600 border-orange-300 text-[10px]">
                                {getReminderLabel(inv.reminderCount)}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                            {inv.status === "entwurf" && (
                              <Button variant="ghost" size="icon" title={t("inv.send" as any)} onClick={() => markSentMutation.mutate({ id: inv.id, sentVia: "email" })}>
                                <Send className="h-4 w-4" />
                              </Button>
                            )}
                            {!['bezahlt', 'storniert'].includes(inv.status) && (
                              <Button variant="ghost" size="icon" title={t("inv.sendPaymentLink" as any)} onClick={() => sendPaymentLinkMutation.mutate({ id: inv.id, via: 'email', origin: window.location.origin })} disabled={sendPaymentLinkMutation.isPending}>
                                <Link2 className="h-4 w-4 text-indigo-500" />
                              </Button>
                            )}
                            {["versendet", "teilbezahlt", "ueberfaellig"].includes(inv.status) && (
                              <>
                                <Button variant="ghost" size="icon" title={t("inv.recordPayment" as any)} onClick={() => openPaymentDialog(inv.id, openAmount)}>
                                  <CreditCard className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" title={t("inv.sendReminder" as any)} onClick={() => sendReminderMutation.mutate({ id: inv.id })}>
                                  <Bell className="h-4 w-4 text-orange-500" />
                                </Button>
                              </>
                            )}
                            {!["bezahlt", "storniert"].includes(inv.status) && (
                              <Button variant="ghost" size="icon" title={t("inv.cancel" as any)} onClick={() => {
                                if (confirm(t("inv.confirmCancel" as any))) cancelMutation.mutate({ id: inv.id });
                              }}>
                                <Ban className="h-4 w-4 text-destructive" />
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" title="PDF" onClick={() => pdfMutation.mutate({ id: inv.id })}>
                              <Download className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <div className="flex justify-between items-center mt-4">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("inv.prev" as any)}</Button>
                <span className="text-sm text-muted-foreground">{t("inv.page" as any)} {page + 1}</span>
                <Button variant="outline" size="sm" disabled={(invoices?.length || 0) < 20} onClick={() => setPage(page + 1)}>{t("inv.next" as any)}</Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Invoice Dialog */}
      <Dialog open={showCreate} onOpenChange={(open) => { if (!open) resetForm(); setShowCreate(open); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              {isEditing ? t("inv.editInvoice" as any) : t("inv.createInvoice" as any)}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            {/* Customer & Vehicle */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t("inv.customer" as any)} *</Label>
                <Input
                  placeholder={t("inv.searchCustomer" as any)}
                  value={customerSearch}
                  onChange={(e) => { setCustomerSearch(e.target.value); if (selectedCustomerId) { setSelectedCustomerId(null); setSelectedVehicleId(null); } }}
                  disabled={isEditing}
                />
                {!isEditing && customers && customers.length > 0 && customerSearch && !selectedCustomerId && (
                  <div className="border rounded-md max-h-32 overflow-y-auto">
                    {customers.map((c: any) => (
                      <button
                        key={c.id}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50"
                        onClick={() => {
                          setSelectedCustomerId(c.id);
                          setCustomerSearch(`${c.firstName} ${c.lastName}${c.companyName ? ` (${c.companyName})` : ""}`);
                        }}
                      >
                        {c.firstName} {c.lastName} {c.companyName ? `(${c.companyName})` : ""}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <Label>{t("inv.vehicle" as any)}</Label>
                {selectedCustomerId && vehicles && vehicles.length > 0 ? (
                  <Select value={selectedVehicleId ? String(selectedVehicleId) : ""} onValueChange={(v) => setSelectedVehicleId(parseInt(v))}>
                    <SelectTrigger><SelectValue placeholder={t("inv.selectVehicle" as any)} /></SelectTrigger>
                    <SelectContent>
                      {vehicles.map((v: any) => (
                        <SelectItem key={v.id} value={String(v.id)}>
                          {v.licensePlate} – {v.brand} {v.model}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input disabled placeholder={t("inv.selectCustomerFirst" as any)} />
                )}
              </div>
            </div>

            {/* Title & Description */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t("inv.titleLabel" as any)} *</Label>
                <Input value={invoiceTitle} onChange={(e) => setInvoiceTitle(e.target.value)} placeholder="z.B. Grosser Service BMW 320d" />
              </div>
              <div className="space-y-2">
                <Label>{t("inv.description" as any)}</Label>
                <Input value={invoiceDescription} onChange={(e) => setInvoiceDescription(e.target.value)} placeholder={t("inv.phDescription" as any)} />
              </div>
            </div>

            {/* Payment Terms, VAT, Discount */}
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>{t("inv.paymentTermDays" as any)}</Label>
                <Input type="number" value={paymentTermDays} onChange={(e) => setPaymentTermDays(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>{t("inv.vatRate" as any)}</Label>
                <Select value={vatRate} onValueChange={setVatRate}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="8.1">8.1% (Normal)</SelectItem>
                    <SelectItem value="2.6">2.6% (Reduziert)</SelectItem>
                    <SelectItem value="3.8">3.8% (Beherbergung)</SelectItem>
                    <SelectItem value="0">0% (Befreit)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("inv.discountPercent" as any)}</Label>
                <Input type="number" step="0.1" min="0" max="100" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} />
              </div>
            </div>

            {/* Positions */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">{t("inv.positions" as any)}</Label>
                <Button variant="outline" size="sm" onClick={addPosition}>
                  <Plus className="h-4 w-4 mr-1" />
                  Position
                </Button>
              </div>

              {positions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground border border-dashed rounded-lg">
                  <p className="text-sm">{t("inv.noPositions" as any)}</p>
                  <Button variant="link" size="sm" onClick={addPosition}>{t("inv.addPosition" as any)}</Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {positions.map((pos, idx) => (
                    <Card key={idx} className="p-3">
                      <div className="grid grid-cols-12 gap-2 items-end">
                        <div className="col-span-2">
                          <Label className="text-xs">{t("inv.type" as any)}</Label>
                          <Select value={pos.itemType} onValueChange={(v) => updatePosition(idx, "itemType", v)}>
                            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="arbeit">{t("inv.typeArbeit" as any)}</SelectItem>
                              <SelectItem value="material">{t("inv.typeMaterial" as any)}</SelectItem>
                              <SelectItem value="fremdleistung">{t("inv.typeFremdleistung" as any)}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-4">
                          <Label className="text-xs">{t("inv.description" as any)}</Label>
                          <Input className="h-9" value={pos.description} onChange={(e) => updatePosition(idx, "description", e.target.value)} placeholder="Ölwechsel inkl. Filter" />
                        </div>
                        <div className="col-span-1">
                          <Label className="text-xs">{t("inv.quantity" as any)}</Label>
                          <Input className="h-9" type="number" value={pos.quantity} onChange={(e) => updatePosition(idx, "quantity", e.target.value)} />
                        </div>
                        <div className="col-span-2">
                          <Label className="text-xs">{t("inv.price" as any)}</Label>
                          <Input className="h-9" type="number" step="0.05" value={pos.unitPrice} onChange={(e) => updatePosition(idx, "unitPrice", e.target.value)} />
                        </div>
                        <div className="col-span-1">
                          <Label className="text-xs">{t("inv.unit" as any)}</Label>
                          <Input className="h-9" value={pos.unit} onChange={(e) => updatePosition(idx, "unit", e.target.value)} />
                        </div>
                        <div className="col-span-1 text-right font-medium text-sm pt-5">
                          {formatCHF((parseFloat(pos.quantity) || 0) * (parseFloat(pos.unitPrice) || 0))}
                        </div>
                        <div className="col-span-1">
                          <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => removePosition(idx)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}

                  {/* Totals */}
                  <div className="flex justify-end pt-2 border-t">
                    <div className="text-right space-y-1">
                      <div className="flex justify-between gap-8 text-sm">
                        <span className="text-muted-foreground">{t("inv.subtotal" as any)}</span>
                        <span>{formatCHF(totals.subtotal)}</span>
                      </div>
                      {parseFloat(discountPercent) > 0 && (
                        <div className="flex justify-between gap-8 text-sm">
                          <span className="text-muted-foreground">{t("inv.discount" as any)} ({discountPercent}%)</span>
                          <span className="text-red-600">-{formatCHF(totals.discountAmt)}</span>
                        </div>
                      )}
                      <div className="flex justify-between gap-8 text-sm">
                        <span className="text-muted-foreground">{t("inv.vat" as any)} ({vatRate}%)</span>
                        <span>{formatCHF(totals.vatAmt)}</span>
                      </div>
                      <div className="flex justify-between gap-8 font-bold text-lg border-t pt-1">
                        <span>Total</span>
                        <span>{formatCHF(totals.total)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { resetForm(); setShowCreate(false); }}>{t("inv.cancelBtn" as any)}</Button>
            <Button onClick={handleCreateInvoice} disabled={createMutation.isPending || updateMutation.isPending}>
              {(createMutation.isPending || updateMutation.isPending) ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              {isEditing ? t("inv.save" as any) : t("inv.createInvoice" as any)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              {detail ? `${t("inv.invoice" as any)} ${detail.invoiceNumber}` : t("inv.invoice" as any)}
            </DialogTitle>
          </DialogHeader>

          {detail && (
            <div className="space-y-6">
              {/* Status & Actions */}
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <Badge className={STATUS_MAP[detail.status]?.color || ""}>
                    {t(STATUS_MAP[detail.status]?.key as any) || detail.status}
                  </Badge>
                  {detail.reminderCount > 0 && (
                    <Badge variant="outline" className="text-orange-600 border-orange-300">
                      {getReminderLabel(detail.reminderCount)}
                      {detail.lastReminderAt && ` (${formatDate(detail.lastReminderAt)})`}
                    </Badge>
                  )}
                </div>
                <div className="flex gap-2 flex-wrap">
                  {detail.status === "entwurf" && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => { setShowDetail(false); startEdit(detail); }}>
                        <Pencil className="h-4 w-4 mr-1" />
                        {t("inv.edit" as any)}
                      </Button>
                      <Button size="sm" onClick={() => markSentMutation.mutate({ id: detail.id, sentVia: "email" })}>
                        <Send className="h-4 w-4 mr-1" />
                        {t("inv.send" as any)}
                      </Button>
                    </>
                  )}
                  {["versendet", "teilbezahlt", "ueberfaellig"].includes(detail.status) && (
                    <>
                      <Button size="sm" onClick={() => openPaymentDialog(detail.id, detail.total - (detail.paidAmount || 0))}>
                        <CreditCard className="h-4 w-4 mr-1" />
                        {t("inv.recordPayment" as any)}
                      </Button>
                      <Button size="sm" variant="outline" className="text-orange-600" onClick={() => sendReminderMutation.mutate({ id: detail.id })}>
                        <Bell className="h-4 w-4 mr-1" />
                        {t("inv.reminder" as any)}
                      </Button>
                    </>
                  )}
                  {!["bezahlt", "storniert"].includes(detail.status) && (
                    <Button size="sm" variant="destructive" onClick={() => {
                      if (confirm(t("inv.confirmCancel" as any))) cancelMutation.mutate({ id: detail.id });
                    }}>
                      <Ban className="h-4 w-4 mr-1" />
                      {t("inv.cancel" as any)}
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={() => pdfMutation.mutate({ id: detail.id })} disabled={pdfMutation.isPending}>
                    <Download className="h-4 w-4 mr-1" />
                    {pdfMutation.isPending ? t("inv.generating" as any) : t("inv.pdfQrBill" as any)}
                  </Button>
                  {!['bezahlt', 'storniert'].includes(detail.status) && (
                    <Button size="sm" variant="outline" className="text-indigo-600" onClick={() => sendPaymentLinkMutation.mutate({ id: detail.id, via: 'email', origin: window.location.origin })} disabled={sendPaymentLinkMutation.isPending}>
                      <Link2 className="h-4 w-4 mr-1" />
                      {sendPaymentLinkMutation.isPending ? t("inv.sending" as any) : t("inv.sendPaymentLink" as any)}
                    </Button>
                  )}
                </div>
              </div>

              {/* Customer & Vehicle Info */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Kunde:</span>{" "}
                  {detail.customer ? `${detail.customer.firstName || ""} ${detail.customer.lastName || ""}`.trim() : `#${detail.customerId}`}
                  {detail.customer?.companyName && <span className="text-muted-foreground"> ({detail.customer.companyName})</span>}
                </div>
                {detail.vehicle && (
                  <div>
                    <span className="text-muted-foreground">Fahrzeug:</span>{" "}
                    {detail.vehicle.licensePlate} – {detail.vehicle.brand} {detail.vehicle.model}
                  </div>
                )}
                <div><span className="text-muted-foreground">{t("inv.created" as any)}:</span> {formatDate(detail.createdAt)}</div>
                <div><span className="text-muted-foreground">{t("inv.due" as any)}:</span> {formatDate(detail.dueDate)}</div>
                <div><span className="text-muted-foreground">Zahlungsbedingungen:</span> {detail.paymentTerms || "30 Tage netto"}</div>
                <div><span className="text-muted-foreground">Gesendet:</span> {detail.sentAt ? `${formatDate(detail.sentAt)} (${detail.sentVia || "–"})` : "Noch nicht"}</div>
              </div>

              {/* Amounts */}
              <Card>
                <CardContent className="pt-6">
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{t("inv.subtotal" as any)}</span>
                      <span>{formatCHF(detail.subtotal / 100)}</span>
                    </div>
                    {detail.discountAmount > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">{t("inv.discount" as any)} ({detail.discountPercent}%)</span>
                        <span className="text-red-600">-{formatCHF(detail.discountAmount / 100)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{t("inv.vat" as any)} ({detail.vatRate}%)</span>
                      <span>{formatCHF(detail.vatAmount / 100)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-lg border-t pt-2">
                      <span>Total</span>
                      <span>{formatCHF(detail.total / 100)}</span>
                    </div>
                    {detail.paidAmount > 0 && (
                      <>
                        <div className="flex justify-between text-sm text-green-600">
                          <span>{t("inv.paid" as any)}</span>
                          <span>{formatCHF(detail.paidAmount / 100)}</span>
                        </div>
                        <div className="flex justify-between font-bold text-red-600">
                          <span>{t("inv.open" as any)}</span>
                          <span>{formatCHF((detail.total - detail.paidAmount) / 100)}</span>
                        </div>
                      </>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Positions */}
              {detail.items && detail.items.length > 0 && (
                <div>
                  <h3 className="font-semibold mb-3">Positionen</h3>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("inv.colPos" as any)}</TableHead>
                        <TableHead>{t("inv.type" as any)}</TableHead>
                        <TableHead>{t("inv.description" as any)}</TableHead>
                        <TableHead className="text-right">Menge</TableHead>
                        <TableHead className="text-right">Preis</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detail.items.map((item: any) => (
                        <TableRow key={item.id}>
                          <TableCell>{item.position}</TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {item.itemType === "arbeit" ? t("inv.typeArbeit" as any) : item.itemType === "material" ? t("inv.typeMaterial" as any) : t("inv.typeFremdleistung" as any)}
                            </Badge>
                          </TableCell>
                          <TableCell>{item.description}</TableCell>
                          <TableCell className="text-right">{item.quantity} {item.unit}</TableCell>
                          <TableCell className="text-right">{formatCHF(item.unitPrice / 100)}</TableCell>
                          <TableCell className="text-right font-medium">{formatCHF(item.totalPrice / 100)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* QR-Bill Section */}
              {detail.qrReference && (
                <Card className="border-2 border-dashed">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <CreditCard className="h-4 w-4" />
                      Swiss QR-Bill Referenz
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div><span className="text-muted-foreground">QR-Referenz:</span> <span className="font-mono">{detail.qrReference}</span></div>
                      <div><span className="text-muted-foreground">IBAN:</span> <span className="font-mono">{detail.iban || "–"}</span></div>
                      <div><span className="text-muted-foreground">Betrag:</span> {formatCHF(detail.total / 100)}</div>
                    </div>
                    <p className="text-xs text-muted-foreground mt-3">Die QR-Referenz wird automatisch auf der gedruckten Rechnung als QR-Code angezeigt.</p>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Payment Dialog */}
      <Dialog open={showPaymentDialog} onOpenChange={setShowPaymentDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5" />
              {t("inv.recordPayment" as any)}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{t("inv.amountChf" as any)}</Label>
              <Input
                type="number"
                step="0.05"
                min="0.05"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder="0.00"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Für Teilzahlung einen kleineren Betrag eingeben
              </p>
            </div>
            <div>
              <Label>{t("inv.paymentMethod" as any)}</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ueberweisung">{t("inv.methodTransfer" as any)}</SelectItem>
                  <SelectItem value="bar">{t("inv.methodCash" as any)}</SelectItem>
                  <SelectItem value="karte">{t("inv.methodCard" as any)}</SelectItem>
                  <SelectItem value="twint">TWINT</SelectItem>
                  <SelectItem value="sonstige">{t("inv.methodOther" as any)}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPaymentDialog(false)}>{t("inv.cancelBtn" as any)}</Button>
            <Button onClick={handleRecordPayment} disabled={recordPaymentMutation.isPending}>
              {recordPaymentMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <CheckCircle2 className="h-4 w-4 mr-1" />
              )}
              Zahlung buchen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
