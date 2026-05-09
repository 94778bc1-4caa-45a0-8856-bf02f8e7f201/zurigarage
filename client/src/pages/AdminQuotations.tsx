import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";
import {
  FileSignature,
  Plus,
  Search,
  Loader2,
  Eye,
  Send,
  Copy,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  Trash2,
  Download,
  CopyPlus,
  PenLine,
  Ban,
} from "lucide-react";

const STATUS_MAP: Record<string, { key: string; color: string }> = {
  entwurf: { key: "qt.statusEntwurf", color: "bg-zinc-500/10 text-zinc-600" },
  gesendet: { key: "qt.statusGesendet", color: "bg-blue-500/10 text-blue-600" },
  akzeptiert: { key: "qt.statusAkzeptiert", color: "bg-green-500/10 text-green-600" },
  abgelehnt: { key: "qt.statusAbgelehnt", color: "bg-red-500/10 text-red-600" },
  abgelaufen: { key: "qt.statusAbgelaufen", color: "bg-amber-500/10 text-amber-600" },
  storniert: { key: "qt.statusStorniert", color: "bg-zinc-400/10 text-zinc-500 line-through" },
};

type PositionForm = {
  position: number;
  itemType: "arbeit" | "material" | "fremdleistung";
  description: string;
  quantity: string;
  unit: string;
  unitPrice: string;
  laborMinutes: string;
};

export default function AdminQuotations() {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null);
  const [description, setDescription] = useState("");
  const [validDays, setValidDays] = useState("30");
  const [positions, setPositions] = useState<PositionForm[]>([]);
  const [notes, setNotes] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);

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

  const { data: quotations, isLoading, refetch } = trpc.quotation.list.useQuery(queryInput);
  const { data: detail, refetch: refetchDetail } = trpc.quotation.getById.useQuery(
    { id: selectedId! },
    { enabled: !!selectedId && showDetail }
  );
  const { data: customers } = trpc.customers.search.useQuery(
    { query: customerSearch || "a" },
    { enabled: (showCreate || isEditing) && customerSearch.length > 0 }
  );
  const { data: vehicles } = trpc.vehicle.getByCustomer.useQuery(
    { customerId: selectedCustomerId! },
    { enabled: !!selectedCustomerId && (showCreate || isEditing) }
  );

  const createMutation = trpc.quotation.create.useMutation({
    onSuccess: (result) => {
      toast.success(`${t("qt.toastCreated" as any)} ${result.quotationNumber}`);
      setShowCreate(false);
      resetForm();
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.quotation.update.useMutation({
    onSuccess: () => {
      toast.success(t("qt.toastUpdated" as any));
      setShowCreate(false);
      setIsEditing(false);
      setEditingId(null);
      resetForm();
      refetch();
      refetchDetail();
    },
    onError: (err) => toast.error(err.message),
  });

  const sendMutation = trpc.quotation.markSent.useMutation({
    onSuccess: () => {
      toast.success(t("qt.toastSent" as any));
      refetch();
      refetchDetail();
    },
    onError: (err) => toast.error(err.message),
  });

  const pdfMutation = trpc.quotation.generatePdf.useMutation({
    onSuccess: (data) => {
      window.open(data.url, "_blank");
      toast.success("PDF erstellt");
    },
    onError: (err) => toast.error(err.message),
  });

  const convertMutation = trpc.quotation.convertToWorkOrder.useMutation({
    onSuccess: () => {
      toast.success(t("qt.toastOrderCreated" as any));
      setShowDetail(false);
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const duplicateMutation = trpc.quotation.duplicate.useMutation({
    onSuccess: (result) => {
      toast.success(`${t("qt.toastDuplicated" as any)} ${result.quotationNumber}`);
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const cancelMutation = trpc.quotation.cancel.useMutation({
    onSuccess: () => {
      toast.success(t("qt.toastCancelled" as any));
      refetch();
      refetchDetail();
    },
    onError: (err) => toast.error(err.message),
  });

  const resetForm = () => {
    setCustomerSearch("");
    setSelectedCustomerId(null);
    setSelectedVehicleId(null);
    setDescription("");
    setValidDays("30");
    setPositions([]);
    setNotes("");
    setIsEditing(false);
    setEditingId(null);
  };

  const addPosition = () => {
    setPositions((prev) => [
      ...prev,
      {
        position: prev.length + 1,
        itemType: "arbeit",
        description: "",
        quantity: "1",
        unit: t("qt.unitHour" as any),
        unitPrice: "",
        laborMinutes: "0",
      },
    ]);
  };

  const updatePosition = (idx: number, field: keyof PositionForm, value: string) => {
    setPositions((prev) =>
      prev.map((p, i) => (i === idx ? { ...p, [field]: value } : p))
    );
  };

  const removePosition = (idx: number) => {
    setPositions((prev) => prev.filter((_, i) => i !== idx).map((p, i) => ({ ...p, position: i + 1 })));
  };

  const calcTotal = () => {
    return positions.reduce((sum, p) => {
      const qty = parseFloat(p.quantity) || 0;
      const price = parseFloat(p.unitPrice) || 0;
      return sum + qty * price;
    }, 0);
  };

  const handleCreate = () => {
    if (!selectedCustomerId) return toast.error(t("qt.errSelectCustomer" as any));
    if (positions.length === 0) return toast.error(t("qt.errAddPosition" as any));

    const items = positions.map((p) => ({
      itemType: p.itemType,
      description: p.description,
      quantity: p.quantity,
      unit: p.unit,
      unitPrice: Math.round((parseFloat(p.unitPrice) || 0) * 100),
      totalPrice: Math.round((parseFloat(p.quantity) || 1) * (parseFloat(p.unitPrice) || 0) * 100),
      laborMinutes: parseInt(p.laborMinutes) || 0,
    }));

    if (isEditing && editingId) {
      updateMutation.mutate({
        id: editingId,
        title: description || t("qt.quotation" as any),
        description: notes || undefined,
        items,
      });
    } else {
      createMutation.mutate({
        customerId: selectedCustomerId,
        vehicleId: selectedVehicleId || undefined,
        title: description || t("qt.quotation" as any),
        description: notes || undefined,
        validDays: parseInt(validDays) || 30,
        items,
      });
    }
  };

  const openEditDialog = (q: any) => {
    setIsEditing(true);
    setEditingId(q.id);
    setSelectedCustomerId(q.customerId);
    setCustomerSearch(q.customerFirstName ? `${q.customerFirstName} ${q.customerLastName || ""}`.trim() : `Kunde #${q.customerId}`);
    setSelectedVehicleId(q.vehicleId);
    setDescription(q.title || "");
    setNotes(q.description || "");
    setValidDays("30");
    // Load items from detail
    if (detail && detail.items) {
      setPositions(detail.items.map((item: any, idx: number) => ({
        position: idx + 1,
        itemType: item.itemType,
        description: item.description,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: (item.unitPrice / 100).toFixed(2),
        laborMinutes: String(item.laborMinutes || 0),
      })));
    }
    setShowDetail(false);
    setShowCreate(true);
  };

  const copyLink = (token: string) => {
    const url = `${window.location.origin}/offerte/${token}`;
    navigator.clipboard.writeText(url);
    toast.success(t("qt.toastLinkCopied" as any));
  };

  const formatCHF = (amount: number) =>
    new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" }).format(amount);

  const formatDate = (ts: number | Date | string | null | undefined) => {
    if (!ts) return "–";
    const d = ts instanceof Date ? ts : new Date(ts);
    return d.toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  const getCustomerName = (q: any) => {
    if (q.customerCompanyName) return q.customerCompanyName;
    if (q.customerFirstName || q.customerLastName) return `${q.customerFirstName || ""} ${q.customerLastName || ""}`.trim();
    return `${t("qt.customer" as any)} #${q.customerId}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("qt.title" as any)}</h1>
          <p className="text-sm text-muted-foreground">{t("qt.subtitle" as any)}</p>
        </div>
        <Button onClick={() => { resetForm(); setShowCreate(true); }}>
          <Plus className="h-4 w-4 mr-2" />
          Neue Offerte
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {["entwurf", "gesendet", "akzeptiert", "abgelehnt", "storniert"].map((s) => {
          const st = STATUS_MAP[s];
          const cnt = quotations?.filter((q: any) => q.status === s).length || 0;
          return (
            <Card key={s} className="cursor-pointer hover:ring-1 ring-primary/30" onClick={() => { setStatusFilter(s); setPage(0); }}>
              <CardContent className="pt-4 pb-3">
                <div className="flex items-center justify-between">
                  <Badge className={st.color}>{t(st.key as any)}</Badge>
                  <span className="text-xl font-bold">{cnt}</span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("qt.searchPlaceholder" as any)}
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(0); }}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder={t("qt.status" as any)} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("qt.allStatus" as any)}</SelectItem>
                <SelectItem value="entwurf">{t("qt.statusEntwurf" as any)}</SelectItem>
                <SelectItem value="gesendet">{t("qt.statusGesendet" as any)}</SelectItem>
                <SelectItem value="akzeptiert">{t("qt.statusAkzeptiert" as any)}</SelectItem>
                <SelectItem value="abgelehnt">{t("qt.statusAbgelehnt" as any)}</SelectItem>
                <SelectItem value="abgelaufen">{t("qt.statusAbgelaufen" as any)}</SelectItem>
                <SelectItem value="storniert">{t("qt.statusStorniert" as any)}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Quotation List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileSignature className="h-5 w-5" />
            Offertenliste
            {quotations && <Badge variant="secondary">{quotations.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !quotations?.length ? (
            <div className="text-center py-12 text-muted-foreground">
              <FileSignature className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>{t("qt.noQuotations" as any)}</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("qt.colNr" as any)}</TableHead>
                    <TableHead>{t("qt.colCustomer" as any)}</TableHead>
                    <TableHead>{t("qt.colDescription" as any)}</TableHead>
                    <TableHead className="text-right">{t("qt.colAmount" as any)}</TableHead>
                    <TableHead>{t("qt.colStatus" as any)}</TableHead>
                    <TableHead>{t("qt.colValidUntil" as any)}</TableHead>
                    <TableHead className="text-right">{t("qt.colActions" as any)}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {quotations.map((q: any) => {
                    const st = STATUS_MAP[q.status] || STATUS_MAP.entwurf;
                    return (
                      <TableRow key={q.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setSelectedId(q.id); setShowDetail(true); }}>
                        <TableCell className="font-mono font-bold text-xs">{q.quotationNumber}</TableCell>
                        <TableCell className="max-w-[200px]">
                          <div className="truncate">{getCustomerName(q)}</div>
                          {q.vehicleLicensePlate && (
                            <div className="text-xs text-muted-foreground truncate">{q.vehicleLicensePlate}{q.vehicleBrand ? ` · ${q.vehicleBrand}${q.vehicleModel ? ` ${q.vehicleModel}` : ""}` : ""}</div>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate">{q.title || "–"}</TableCell>
                        <TableCell className="text-right font-medium">{formatCHF(q.total / 100)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Badge className={st.color}>{t(st.key as any)}</Badge>
                            {q.signedAt && (
                              <Badge variant="outline" className="text-green-600 border-green-300 text-[10px]">
                                {t("qt.signed" as any)}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">{formatDate(q.validUntil)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                            {q.status === "entwurf" && (
                              <Button variant="ghost" size="icon" title={t("qt.send" as any)} onClick={() => sendMutation.mutate({ id: q.id, sentVia: "whatsapp" })}>
                                <Send className="h-4 w-4" />
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" title={t("qt.duplicate" as any)} onClick={() => duplicateMutation.mutate({ id: q.id })}>
                              <CopyPlus className="h-4 w-4" />
                            </Button>
                            {q.accessToken && (
                              <Button variant="ghost" size="icon" title={t("qt.copyLink" as any)} onClick={() => copyLink(q.accessToken)}>
                                <Copy className="h-4 w-4" />
                              </Button>
                            )}
                            <Button variant="ghost" size="icon" title={t("qt.details" as any)} onClick={() => { setSelectedId(q.id); setShowDetail(true); }}>
                              <Eye className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <div className="flex justify-between items-center mt-4">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("qt.prev" as any)}</Button>
                <span className="text-sm text-muted-foreground">{t("qt.page" as any)} {page + 1}</span>
                <Button variant="outline" size="sm" disabled={(quotations?.length || 0) < 20} onClick={() => setPage(page + 1)}>{t("qt.next" as any)}</Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create / Edit Dialog */}
      <Dialog open={showCreate} onOpenChange={(open) => { if (!open) resetForm(); setShowCreate(open); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSignature className="h-5 w-5" />
              {isEditing ? t("qt.editQuotation" as any) : t("qt.createQuotation" as any)}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            {/* Customer & Vehicle */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>{t("qt.customer" as any)} *</Label>
                <Input
                  placeholder={t("qt.searchCustomer" as any)}
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  disabled={isEditing}
                />
                {!isEditing && customers && customers.length > 0 && customerSearch && !selectedCustomerId && (
                  <div className="border rounded-md max-h-32 overflow-y-auto">
                    {customers.map((c: any) => (
                      <button
                        key={c.id}
                        className={`w-full text-left px-3 py-2 text-sm hover:bg-muted/50 ${selectedCustomerId === c.id ? "bg-primary/10 font-medium" : ""}`}
                        onClick={() => {
                          setSelectedCustomerId(c.id);
                          setCustomerSearch(`${c.firstName} ${c.lastName}`);
                        }}
                      >
                        {c.firstName} {c.lastName} {c.companyName ? `(${c.companyName})` : ""}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <Label>{t("qt.vehicle" as any)}</Label>
                {selectedCustomerId && vehicles && vehicles.length > 0 ? (
                  <Select value={selectedVehicleId ? String(selectedVehicleId) : ""} onValueChange={(v) => setSelectedVehicleId(parseInt(v))}>
                    <SelectTrigger><SelectValue placeholder={t("qt.selectVehicle" as any)} /></SelectTrigger>
                    <SelectContent>
                      {vehicles.map((v: any) => (
                        <SelectItem key={v.id} value={String(v.id)}>
                          {v.licensePlate} – {v.brand} {v.model}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input disabled placeholder={t("qt.selectCustomerFirst" as any)} />
                )}
              </div>
            </div>

            {/* Description & Validity */}
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 space-y-2">
                <Label>{t("qt.titleDescription" as any)}</Label>
                <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("qt.phTitle" as any)} />
              </div>
              {!isEditing && (
                <div className="space-y-2">
                  <Label>{t("qt.validDays" as any)}</Label>
                  <Input type="number" value={validDays} onChange={(e) => setValidDays(e.target.value)} />
                </div>
              )}
            </div>

            {/* Positions */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">{t("qt.positions" as any)}</Label>
                <Button variant="outline" size="sm" onClick={addPosition}>
                  <Plus className="h-4 w-4 mr-1" />
                  {t("qt.position" as any)}
                </Button>
              </div>

              {positions.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground border border-dashed rounded-lg">
                  <p className="text-sm">{t("qt.noPositions" as any)}</p>
                  <Button variant="link" size="sm" onClick={addPosition}>{t("qt.addPosition" as any)}</Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {positions.map((pos, idx) => (
                    <Card key={idx} className="p-3">
                      <div className="grid grid-cols-12 gap-2 items-end">
                        <div className="col-span-2">
                          <Label className="text-xs">{t("qt.type" as any)}</Label>
                          <Select value={pos.itemType} onValueChange={(v) => updatePosition(idx, "itemType", v)}>
                            <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="arbeit">{t("qt.typeArbeit" as any)}</SelectItem>
                              <SelectItem value="material">{t("qt.typeMaterial" as any)}</SelectItem>
                              <SelectItem value="fremdleistung">{t("qt.typeFremdleistung" as any)}</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="col-span-4">
                          <Label className="text-xs">{t("qt.description" as any)}</Label>
                          <Input className="h-9" value={pos.description} onChange={(e) => updatePosition(idx, "description", e.target.value)} placeholder={t("qt.phDescription" as any)} />
                        </div>
                        <div className="col-span-1">
                          <Label className="text-xs">{t("qt.quantity" as any)}</Label>
                          <Input className="h-9" type="number" value={pos.quantity} onChange={(e) => updatePosition(idx, "quantity", e.target.value)} />
                        </div>
                        <div className="col-span-2">
                          <Label className="text-xs">{t("qt.price" as any)}</Label>
                          <Input className="h-9" type="number" step="0.05" value={pos.unitPrice} onChange={(e) => updatePosition(idx, "unitPrice", e.target.value)} />
                        </div>
                        <div className="col-span-1">
                          <Label className="text-xs">{t("qt.unit" as any)}</Label>
                          <Input className="h-9" value={pos.unit} onChange={(e) => updatePosition(idx, "unit", e.target.value)} />
                        </div>
                        <div className="col-span-1 text-right font-medium text-sm">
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
                  <div className="flex justify-end pt-2 border-t">
                    <div className="text-right">
                      <p className="text-sm text-muted-foreground">{t("qt.totalExclVat" as any)}</p>
                      <p className="text-xl font-bold">{formatCHF(calcTotal())}</p>
                      <p className="text-sm text-muted-foreground">{t("qt.inclVat" as any)}: {formatCHF(calcTotal() * 1.081)}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label>{t("qt.notes" as any)}</Label>
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("qt.phNotes" as any)} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { resetForm(); setShowCreate(false); }}>{t("qt.cancel" as any)}</Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending || updateMutation.isPending}>
              {(createMutation.isPending || updateMutation.isPending) ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              {isEditing ? t("qt.save" as any) : t("qt.createQuotation" as any)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSignature className="h-5 w-5" />
              {detail ? `${t("qt.quotation" as any)} ${detail.quotationNumber}` : t("qt.quotation" as any)}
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
                  {(detail as any).signedAt && (
                    <Badge variant="outline" className="text-green-600 border-green-300">
                      {t("qt.signed" as any)} {(detail as any).signerName ? `${t("qt.signedBy" as any)} ${(detail as any).signerName}` : ""}
                    </Badge>
                  )}
                </div>
                <div className="flex gap-2 flex-wrap">
                  {detail.accessToken && (
                    <Button variant="outline" size="sm" onClick={() => copyLink(detail.accessToken!)}>
                      <Copy className="h-4 w-4 mr-1" />
                      Link
                    </Button>
                  )}
                  {detail.status === "entwurf" && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => openEditDialog(detail)}>
                        <PenLine className="h-4 w-4 mr-1" />
                        {t("qt.edit" as any)}
                      </Button>
                      <Button size="sm" onClick={() => sendMutation.mutate({ id: detail.id, sentVia: "whatsapp" })}>
                        <Send className="h-4 w-4 mr-1" />
                        {t("qt.send" as any)}
                      </Button>
                    </>
                  )}
                  {detail.status === "akzeptiert" && !detail.workOrderId && (
                    <Button size="sm" onClick={() => convertMutation.mutate({ quotationId: detail.id })}>
                      <ArrowRight className="h-4 w-4 mr-1" />
                      {t("qt.createOrder" as any)}
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={() => duplicateMutation.mutate({ id: detail.id })}>
                    <CopyPlus className="h-4 w-4 mr-1" />
                    {t("qt.duplicate" as any)}
                  </Button>
                  {!["storniert", "akzeptiert"].includes(detail.status) && (
                    <Button size="sm" variant="destructive" onClick={() => {
                      if (confirm(t("qt.confirmCancel" as any))) cancelMutation.mutate({ id: detail.id });
                    }}>
                      <Ban className="h-4 w-4 mr-1" />
                      {t("qt.cancel" as any)}
                    </Button>
                  )}
                  <Button variant="outline" size="sm" onClick={() => pdfMutation.mutate({ id: detail.id })} disabled={pdfMutation.isPending}>
                    <Download className="h-4 w-4 mr-1" />
                    {pdfMutation.isPending ? t("qt.generating" as any) : "PDF"}
                  </Button>
                </div>
              </div>

              {/* Details */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-muted-foreground">{t("qt.created" as any)}:</span> {formatDate(detail.createdAt)}</div>
                <div><span className="text-muted-foreground">{t("qt.colValidUntil" as any)}:</span> {formatDate(detail.validUntil)}</div>
                {detail.sentAt && <div><span className="text-muted-foreground">{t("qt.sent" as any)}:</span> {formatDate(detail.sentAt)} ({detail.sentVia || "–"})</div>}
                {detail.respondedAt && <div><span className="text-muted-foreground">{t("qt.responded" as any)}:</span> {formatDate(detail.respondedAt)}</div>}
                {detail.title && <div className="col-span-2"><span className="text-muted-foreground">{t("qt.titleLabel" as any)}:</span> {detail.title}</div>}
                {detail.description && <div className="col-span-2"><span className="text-muted-foreground">{t("qt.description" as any)}:</span> {detail.description}</div>}
              </div>

              {/* Customer response / rejection reason */}
              {detail.customerResponse && (
                <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-950/10">
                  <CardContent className="pt-4 pb-3">
                    <p className="text-sm font-medium text-amber-800 dark:text-amber-200">{t("qt.customerFeedback" as any)}:</p>
                    <p className="text-sm mt-1">{detail.customerResponse}</p>
                  </CardContent>
                </Card>
              )}

              {/* Digital Signature */}
              {(detail as any).signatureData && (
                <Card className="border-green-200 bg-green-50/50 dark:bg-green-950/10">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2 text-green-700 dark:text-green-300">
                      <CheckCircle2 className="h-4 w-4" />
                      {t("qt.digitalSignature" as any)}
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-end gap-4">
                      <div className="bg-white rounded-lg border p-2 inline-block">
                        <img src={(detail as any).signatureData} alt={t("qt.signature" as any)} className="h-16 max-w-[200px] object-contain" />
                      </div>
                      <div className="text-sm">
                        {(detail as any).signerName && <p className="font-medium">{(detail as any).signerName}</p>}
                        <p className="text-muted-foreground">{formatDate((detail as any).signedAt)}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Positions */}
              {detail.items && detail.items.length > 0 && (
                <div>
                  <Label className="text-base font-semibold mb-3 block">Positionen</Label>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("qt.colPos" as any)}</TableHead>
                        <TableHead>{t("qt.type" as any)}</TableHead>
                        <TableHead>{t("qt.description" as any)}</TableHead>
                        <TableHead className="text-right">{t("qt.quantity" as any)}</TableHead>
                        <TableHead className="text-right">{t("qt.price" as any)}</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {detail.items.map((p: any) => (
                        <TableRow key={p.id}>
                          <TableCell>{p.position}</TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {p.itemType === "arbeit" ? t("qt.typeArbeit" as any) : p.itemType === "material" ? t("qt.typeMaterial" as any) : t("qt.typeFremdleistung" as any)}
                            </Badge>
                          </TableCell>
                          <TableCell>{p.description}</TableCell>
                          <TableCell className="text-right">{p.quantity} {p.unit}</TableCell>
                          <TableCell className="text-right">{formatCHF(p.unitPrice / 100)}</TableCell>
                          <TableCell className="text-right font-medium">{formatCHF(p.totalPrice / 100)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <Card className="mt-4">
                    <CardContent className="pt-4">
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">{t("qt.subtotal" as any)}</span>
                          <span>{formatCHF(detail.subtotal / 100)}</span>
                        </div>
                        {detail.discountAmount > 0 && (
                          <div className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{t("qt.discount" as any)} ({detail.discountPercent}%)</span>
                            <span className="text-red-600">-{formatCHF(detail.discountAmount / 100)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">{t("qt.vat" as any)} ({detail.vatRate}%)</span>
                          <span>{formatCHF(detail.vatAmount / 100)}</span>
                        </div>
                        <div className="flex justify-between font-bold text-lg border-t pt-2">
                          <span>Total</span>
                          <span>{formatCHF(detail.total / 100)}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
