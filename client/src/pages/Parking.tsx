import { useState, useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ParkingSquare, Plus, Search, TrendingUp, Car, FileText, CreditCard, AlertTriangle, CheckCircle2, XCircle, Calendar, Download, Upload, FileSpreadsheet, Loader2 } from "lucide-react";

type Tab = "uebersicht" | "parkplaetze" | "vertraege" | "zahlungen" | "gewinn";

const STATUS_COLORS: Record<string, string> = {
  frei: "bg-green-500/10 text-green-700 border-green-200",
  vermietet: "bg-blue-500/10 text-blue-700 border-blue-200",
  reserviert: "bg-yellow-500/10 text-yellow-700 border-yellow-200",
  gesperrt: "bg-red-500/10 text-red-700 border-red-200",
};

const getTypeLabels = (t: any): Record<string, string> => ({
  mietparkplatz: t("park.type.rental"),
  depot: t("park.type.deposit"),
  kundenparkplatz: t("park.type.customer"),
});

const PAY_STATUS_COLORS: Record<string, string> = {
  offen: "bg-yellow-500/10 text-yellow-700 border-yellow-200",
  bezahlt: "bg-green-500/10 text-green-700 border-green-200",
  gemahnt: "bg-red-500/10 text-red-700 border-red-200",
};

function formatCHF(rappen: number) {
  return `CHF ${(rappen / 100).toFixed(2)}`;
}

export default function Parking() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("uebersicht");
  const [search, setSearch] = useState("");
  const [showCreateSpace, setShowCreateSpace] = useState(false);
  const [showCreateContract, setShowCreateContract] = useState(false);
  const [showGeneratePayments, setShowGeneratePayments] = useState(false);
  const [selectedSpaceId, setSelectedSpaceId] = useState<number | null>(null);
  const [editSpace, setEditSpace] = useState<any>(null);

  // Queries
  const statsQ = trpc.parking.stats.useQuery();
  const spacesQ = trpc.parking.listSpaces.useQuery({ search: search || undefined });
  const contractsQ = trpc.parking.listContracts.useQuery();
  const paymentsQ = trpc.parking.listPayments.useQuery();
  const currentYear = new Date().getFullYear();
  const profitQ = trpc.parking.profitOverview.useQuery({ year: currentYear });

  // Mutations
  const createSpaceMut = trpc.parking.createSpace.useMutation({
    onSuccess: () => { spacesQ.refetch(); statsQ.refetch(); toast.success(t("park.toast.spaceCreated")); setShowCreateSpace(false); },
    onError: (e) => toast.error(e.message),
  });
  const updateSpaceMut = trpc.parking.updateSpace.useMutation({
    onSuccess: () => { spacesQ.refetch(); statsQ.refetch(); toast.success(t("park.toast.spaceUpdated")); setEditSpace(null); },
    onError: (e) => toast.error(e.message),
  });
  const deleteSpaceMut = trpc.parking.deleteSpace.useMutation({
    onSuccess: () => { spacesQ.refetch(); statsQ.refetch(); toast.success(t("park.toast.spaceDeleted")); },
    onError: (e) => toast.error(e.message),
  });
  const createContractMut = trpc.parking.createContract.useMutation({
    onSuccess: () => { contractsQ.refetch(); spacesQ.refetch(); statsQ.refetch(); toast.success(t("park.toast.contractCreated")); setShowCreateContract(false); },
    onError: (e) => toast.error(e.message),
  });
  const terminateContractMut = trpc.parking.terminateContract.useMutation({
    onSuccess: () => { contractsQ.refetch(); spacesQ.refetch(); statsQ.refetch(); toast.success(t("park.toast.contractTerminated")); },
    onError: (e) => toast.error(e.message),
  });
  const markDepositMut = trpc.parking.markDepositPaid.useMutation({
    onSuccess: () => { contractsQ.refetch(); toast.success(t("park.toast.depositPaid")); },
    onError: (e) => toast.error(e.message),
  });
  const generatePaymentsMut = trpc.parking.generateMonthlyPayments.useMutation({
    onSuccess: (data) => { paymentsQ.refetch(); toast.success(`${data.created} Zahlungen generiert, ${data.skipped} übersprungen`); setShowGeneratePayments(false); },
    onError: (e) => toast.error(e.message),
  });
  const markPaidMut = trpc.parking.markPaymentPaid.useMutation({
    onSuccess: () => { paymentsQ.refetch(); statsQ.refetch(); toast.success(t("park.toast.paymentPaid")); },
    onError: (e) => toast.error(e.message),
  });

  // Import/Export state
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<any>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const importMut = trpc.parking.importExcel.useMutation({
    onError: (e) => toast.error(e.message),
  });
  const exportQ = trpc.parking.exportExcel.useQuery(undefined, { enabled: false });

  const handleImportFileSelect = async (file: File) => {
    setImportFile(file);
    setImportPreview(null);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const arrayBuffer = e.target?.result as ArrayBuffer;
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      const base64 = btoa(binary);
      try {
        const result = await importMut.mutateAsync({ base64, mode: "preview" });
        setImportPreview(result);
      } catch { /* error handled by mutation */ }
    };
    reader.readAsArrayBuffer(file);
  };

  const handleImportConfirm = async () => {
    if (!importFile) return;
    setIsImporting(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const arrayBuffer = e.target?.result as ArrayBuffer;
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
      const base64 = btoa(binary);
      try {
        const result = await importMut.mutateAsync({ base64, mode: "import" });
        toast.success(`${result.imported} Parkpl\u00e4tze importiert${result.contractsCreated ? `, ${result.contractsCreated} Vertr\u00e4ge erstellt` : ""}`);
        spacesQ.refetch(); contractsQ.refetch(); statsQ.refetch();
        setShowImportDialog(false); setImportFile(null); setImportPreview(null);
      } catch { /* error handled */ }
      setIsImporting(false);
    };
    reader.readAsArrayBuffer(importFile);
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const result = await exportQ.refetch();
      if (result.data) {
        const byteString = atob(result.data.base64);
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) ia[i] = byteString.charCodeAt(i);
        const blob = new Blob([ab], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = result.data.filename; a.click();
        URL.revokeObjectURL(url);
        toast.success(t("park.toast.excelExported"));
      }
    } catch { toast.error(t("park.toast.exportFailed")); }
    setIsExporting(false);
  };

  const stats = statsQ.data;
  const tabs: { key: Tab; label: string; icon: any }[] = [
    { key: "uebersicht", label: t("park.tab.overview"), icon: ParkingSquare },
    { key: "parkplaetze", label: t("park.tab.spaces"), icon: Car },
    { key: "vertraege", label: t("park.tab.contracts"), icon: FileText },
    { key: "zahlungen", label: t("park.tab.payments"), icon: CreditCard },
    { key: "gewinn", label: t("park.tab.profit"), icon: TrendingUp },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("park.title")}</h1>
          <p className="text-muted-foreground text-sm">{t("park.subtitle")}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b pb-0">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === t.key
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Übersicht */}
      {tab === "uebersicht" && stats && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{stats.totalSpaces}</div>
              <p className="text-xs text-muted-foreground">{t("park.stats.totalSpaces")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-green-600">{stats.freeSpaces}</div>
              <p className="text-xs text-muted-foreground">{t("park.stats.free")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-blue-600">{stats.rentedSpaces}</div>
              <p className="text-xs text-muted-foreground">{t("park.stats.rented")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold">{stats.activeContracts}</div>
              <p className="text-xs text-muted-foreground">{t("park.stats.activeContracts")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-yellow-600">{stats.openPayments}</div>
              <p className="text-xs text-muted-foreground">{t("park.stats.openPayments")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="text-2xl font-bold text-red-600">{formatCHF(stats.totalOpenAmount)}</div>
              <p className="text-xs text-muted-foreground">{t("park.stats.openAmount")}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Parkplätze */}
      {tab === "parkplaetze" && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder={t("park.spaces.search")} value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Button variant="outline" onClick={handleExport} disabled={isExporting}>
              {isExporting ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Download className="h-4 w-4 mr-2" />}
              Excel Export
            </Button>
            <Button variant="outline" onClick={() => setShowImportDialog(true)}>
              <Upload className="h-4 w-4 mr-2" />Excel Import
            </Button>
            <Button onClick={() => setShowCreateSpace(true)}><Plus className="h-4 w-4 mr-2" />{t("park.spaces.newSpace")}</Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {spacesQ.data?.map((space) => (
              <Card key={space.id} className="hover:shadow-md transition-shadow">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-lg font-bold">{space.number}</span>
                    <Badge variant="outline" className={STATUS_COLORS[space.status] || ""}>{space.status}</Badge>
                  </div>
                  <div className="space-y-1 text-sm text-muted-foreground">
                    <p>{t("park.spaces.type")}: {getTypeLabels(t)[space.type] || space.type}</p>
                    {space.location && <p>{t("park.spaces.location")}: {space.location}</p>}
                    {(space.monthlyBaseCost ?? 0) > 0 && <p>{t("park.spaces.baseCost")}: {formatCHF(space.monthlyBaseCost!)}/Mt.</p>}
                  </div>
                  <div className="flex gap-2 mt-4">
                    <Button size="sm" variant="outline" onClick={() => setEditSpace(space)}>{t("park.spaces.edit")}</Button>
                    {space.status === "frei" && (
                      <Button size="sm" variant="outline" onClick={() => { setSelectedSpaceId(space.id); setShowCreateContract(true); }}>
                        Vermieten
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => {
                      if (confirm(t("park.spaces.confirmDelete"))) deleteSpaceMut.mutate({ id: space.id });
                    }}>{t("park.spaces.delete")}</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          {spacesQ.data?.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <ParkingSquare className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>{t("park.spaces.noSpaces")}</p>
              <Button variant="outline" className="mt-4" onClick={() => setShowCreateSpace(true)}>{t("park.spaces.createFirst")}</Button>
            </div>
          )}
        </div>
      )}

      {/* Verträge */}
      {tab === "vertraege" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => { setSelectedSpaceId(null); setShowCreateContract(true); }}><Plus className="h-4 w-4 mr-2" />{t("park.contracts.newContract")}</Button>
          </div>
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-3 font-medium">{t("park.contracts.space")}</th>
                  <th className="text-left p-3 font-medium">{t("park.contracts.tenant")}</th>
                  <th className="text-left p-3 font-medium">{t("park.contracts.rentPerMonth")}</th>
                  <th className="text-left p-3 font-medium">{t("park.contracts.nkAndCleaning")}</th>
                  <th className="text-left p-3 font-medium">{t("park.contracts.deposit")}</th>
                  <th className="text-left p-3 font-medium">{t("park.contracts.status")}</th>
                  <th className="text-left p-3 font-medium">{t("park.contracts.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {contractsQ.data?.map((row) => {
                  const c = row.contract;
                  return (
                    <tr key={c.id} className="border-t hover:bg-muted/30">
                      <td className="p-3 font-medium">{row.spaceNumber || `#${c.parkingSpaceId}`}</td>
                      <td className="p-3">
                        <div>{c.tenantName}</div>
                        {c.tenantPhone && <div className="text-xs text-muted-foreground">{c.tenantPhone}</div>}
                      </td>
                      <td className="p-3">{formatCHF(c.monthlyRent)}</td>
                      <td className="p-3">
                        {formatCHF((c.nebenkosten || 0) + (c.reinigungskosten || 0))}
                        <div className="text-xs text-muted-foreground">
                          NK: {formatCHF(c.nebenkosten || 0)} / R: {formatCHF(c.reinigungskosten || 0)}
                        </div>
                      </td>
                      <td className="p-3">
                        {c.deposit ? (
                          <div className="flex items-center gap-1">
                            {formatCHF(c.deposit)}
                            {c.depositPaid ? (
                              <CheckCircle2 className="h-4 w-4 text-green-600" />
                            ) : (
                              <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => markDepositMut.mutate({ id: c.id })}>
                                Bezahlt
                              </Button>
                            )}
                          </div>
                        ) : "–"}
                      </td>
                      <td className="p-3">
                        <Badge variant="outline" className={c.status === "aktiv" ? "bg-green-500/10 text-green-700" : c.status === "gekuendigt" ? "bg-yellow-500/10 text-yellow-700" : "bg-zinc-500/10"}>
                          {c.status}
                        </Badge>
                      </td>
                      <td className="p-3">
                        {c.status === "aktiv" && (
                          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => {
                            const datum = prompt(t("park.contracts.terminationDatePrompt"));
                            if (datum) terminateContractMut.mutate({ id: c.id, kuendigungsDatum: datum });
                          }}>{t("park.contracts.terminate")}</Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {contractsQ.data?.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">{t("park.contracts.noContracts")}</div>
            )}
          </div>
        </div>
      )}

      {/* Zahlungen */}
      {tab === "zahlungen" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button onClick={() => setShowGeneratePayments(true)}>
              <Calendar className="h-4 w-4 mr-2" />Monatszahlungen generieren
            </Button>
          </div>
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-3 font-medium">{t("park.contracts.space")}</th>
                  <th className="text-left p-3 font-medium">{t("park.contracts.tenant")}</th>
                  <th className="text-left p-3 font-medium">{t("park.payments.month")}</th>
                  <th className="text-left p-3 font-medium">{t("park.payments.rent")}</th>
                  <th className="text-left p-3 font-medium">{t("park.payments.nk")}</th>
                  <th className="text-left p-3 font-medium">{t("park.payments.total")}</th>
                  <th className="text-left p-3 font-medium">{t("park.contracts.status")}</th>
                  <th className="text-left p-3 font-medium">{t("park.contracts.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {paymentsQ.data?.map((row) => {
                  const p = row.payment;
                  return (
                    <tr key={p.id} className="border-t hover:bg-muted/30">
                      <td className="p-3 font-medium">{row.spaceNumber || `#${p.parkingSpaceId}`}</td>
                      <td className="p-3">{row.tenantName || "–"}</td>
                      <td className="p-3">{String(p.month).padStart(2, "0")}/{p.year}</td>
                      <td className="p-3">{formatCHF(p.rentAmount)}</td>
                      <td className="p-3">{formatCHF((p.nebenkostenAmount || 0) + (p.reinigungAmount || 0))}</td>
                      <td className="p-3 font-medium">{formatCHF(p.totalAmount)}</td>
                      <td className="p-3">
                        <Badge variant="outline" className={PAY_STATUS_COLORS[p.status] || ""}>{p.status}</Badge>
                      </td>
                      <td className="p-3">
                        {p.status === "offen" && (
                          <Button size="sm" variant="outline" onClick={() => markPaidMut.mutate({ id: p.id, paymentMethod: "ueberweisung" })}>
                            Bezahlt
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {paymentsQ.data?.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                <CreditCard className="h-10 w-10 mx-auto mb-2 opacity-30" />
                <p>{t("park.payments.noPayments")}</p>
                <p className="text-xs mt-1">{t("park.payments.generatePrompt")}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Gewinn */}
      {tab === "gewinn" && profitQ.data && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold text-green-600">{formatCHF(profitQ.data.totalIncome)}</div>
                <p className="text-xs text-muted-foreground">{t("park.profit.totalIncome")} {currentYear}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="text-2xl font-bold">{formatCHF(profitQ.data.spaces.reduce((s, r) => s + r.totalBaseCost, 0))}</div>
                <p className="text-xs text-muted-foreground">{t("park.profit.baseCosts")} {currentYear}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className={`text-2xl font-bold ${profitQ.data.totalProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {formatCHF(profitQ.data.totalProfit)}
                </div>
                <p className="text-xs text-muted-foreground">{t("park.profit.profit")} {currentYear}</p>
              </CardContent>
            </Card>
          </div>

          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-3 font-medium">{t("park.contracts.space")}</th>
                  <th className="text-left p-3 font-medium">Typ</th>
                  <th className="text-left p-3 font-medium">{t("park.contracts.status")}</th>
                  <th className="text-right p-3 font-medium">{t("park.profit.income")}</th>
                  <th className="text-right p-3 font-medium">Grundkosten</th>
                  <th className="text-right p-3 font-medium">Gewinn</th>
                  <th className="text-right p-3 font-medium">{t("park.profit.paidMonths")}</th>
                </tr>
              </thead>
              <tbody>
                {profitQ.data.spaces.map((r) => (
                  <tr key={r.spaceId} className="border-t hover:bg-muted/30">
                    <td className="p-3 font-medium">{r.spaceNumber}</td>
                    <td className="p-3">{getTypeLabels(t)[r.type] || r.type}</td>
                    <td className="p-3"><Badge variant="outline" className={STATUS_COLORS[r.status] || ""}>{r.status}</Badge></td>
                    <td className="p-3 text-right">{formatCHF(r.totalIncome)}</td>
                    <td className="p-3 text-right">{formatCHF(r.totalBaseCost)}</td>
                    <td className={`p-3 text-right font-medium ${r.profit >= 0 ? "text-green-600" : "text-red-600"}`}>{formatCHF(r.profit)}</td>
                    <td className="p-3 text-right">{r.paidMonths}/12</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Space Dialog */}
      <CreateSpaceDialog open={showCreateSpace} onClose={() => setShowCreateSpace(false)} onSubmit={(data) => createSpaceMut.mutate(data)} loading={createSpaceMut.isPending} />

      {/* Edit Space Dialog */}
      {editSpace && (
        <EditSpaceDialog space={editSpace} onClose={() => setEditSpace(null)} onSubmit={(data) => updateSpaceMut.mutate({ id: editSpace.id, ...data })} loading={updateSpaceMut.isPending} />
      )}

      {/* Create Contract Dialog */}
      <CreateContractDialog
        open={showCreateContract}
        onClose={() => setShowCreateContract(false)}
        onSubmit={(data) => createContractMut.mutate(data)}
        loading={createContractMut.isPending}
        spaces={spacesQ.data?.filter(s => s.status === "frei") || []}
        preselectedSpaceId={selectedSpaceId}
      />

      {/* Generate Payments Dialog */}
      <GeneratePaymentsDialog
        open={showGeneratePayments}
        onClose={() => setShowGeneratePayments(false)}
        onSubmit={(data) => generatePaymentsMut.mutate(data)}
        loading={generatePaymentsMut.isPending}
      />

      {/* Excel Import Dialog */}
      <Dialog open={showImportDialog} onOpenChange={(open) => { if (!open) { setShowImportDialog(false); setImportFile(null); setImportPreview(null); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              Excel Import
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* File upload */}
            <div className="border-2 border-dashed rounded-lg p-6 text-center">
              <input
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                id="parking-import-file"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImportFileSelect(file);
                  e.target.value = "";
                }}
              />
              <label htmlFor="parking-import-file" className="cursor-pointer">
                <Upload className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm font-medium">{importFile ? importFile.name : t("park.dialog.import.chooseFile")}</p>
                <p className="text-xs text-muted-foreground mt-1">{t("park.dialog.import.columns")}</p>
              </label>
            </div>

            {/* Loading */}
            {importMut.isPending && !importPreview && (
              <div className="flex items-center justify-center gap-2 py-4">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm text-muted-foreground">{t("park.dialog.import.analyzing")}</span>
              </div>
            )}

            {/* Preview */}
            {importPreview && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Card>
                    <CardContent className="pt-4 pb-3">
                      <div className="text-lg font-bold">{importPreview.totalRows}</div>
                      <p className="text-xs text-muted-foreground">{t("park.dialog.import.totalRows")}</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-4 pb-3">
                      <div className="text-lg font-bold text-green-600">{importPreview.newSpaces}</div>
                      <p className="text-xs text-muted-foreground">{t("park.dialog.import.newSpaces")}</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-4 pb-3">
                      <div className="text-lg font-bold text-blue-600">{importPreview.updatedSpaces}</div>
                      <p className="text-xs text-muted-foreground">{t("park.dialog.import.updates")}</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-4 pb-3">
                      <div className="text-lg font-bold text-red-600">{importPreview.errorRows}</div>
                      <p className="text-xs text-muted-foreground">{t("park.dialog.import.errors")}</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Preview table */}
                {importPreview.preview?.length > 0 && (
                  <div className="border rounded-lg overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left p-2 font-medium">{t("park.dialog.import.row")}</th>
                          <th className="text-left p-2 font-medium">Nr.</th>
                          <th className="text-left p-2 font-medium">Typ</th>
                          <th className="text-left p-2 font-medium">{t("park.contracts.status")}</th>
                          <th className="text-left p-2 font-medium">Standort</th>
                          <th className="text-left p-2 font-medium">{t("park.contracts.tenant")}</th>
                          <th className="text-left p-2 font-medium">{t("park.dialog.import.action")}</th>
                          <th className="text-left p-2 font-medium">{t("park.dialog.import.errors")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importPreview.preview.map((row: any) => (
                          <tr key={row.rowIndex} className={row.errors?.length > 0 ? "bg-red-50 dark:bg-red-950/20" : ""}>
                            <td className="p-2">{row.rowIndex}</td>
                            <td className="p-2 font-medium">{row.number}</td>
                            <td className="p-2">{getTypeLabels(t)[row.type] || row.type}</td>
                            <td className="p-2">
                              <Badge variant="outline" className={`text-[10px] ${STATUS_COLORS[row.status] || ""}`}>{row.status}</Badge>
                            </td>
                            <td className="p-2">{row.location || "-"}</td>
                            <td className="p-2">{row.tenantName || "-"}</td>
                            <td className="p-2">
                              <Badge variant="outline" className={row.action === "neu" ? "bg-green-500/10 text-green-700" : "bg-blue-500/10 text-blue-700"}>
                                {row.action}
                              </Badge>
                            </td>
                            <td className="p-2 text-red-600">{row.errors?.join(", ") || "-"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowImportDialog(false); setImportFile(null); setImportPreview(null); }}>{t("park.dialog.newSpace.cancel")}</Button>
            <Button
              disabled={!importPreview || importPreview.validRows === 0 || isImporting}
              onClick={handleImportConfirm}
            >
              {isImporting ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />{t("park.dialog.import.importing")}</> : `${importPreview?.validRows || 0} {t("park.dialog.import.importSpaces")}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Sub-Dialogs ────────────────────────────────────────────────────

function CreateSpaceDialog({ open, onClose, onSubmit, loading }: { open: boolean; onClose: () => void; onSubmit: (data: any) => void; loading: boolean }) {
  const { t } = useI18n();
  const [number, setNumber] = useState("");
  const [type, setType] = useState<string>("mietparkplatz");
  const [location, setLocation] = useState("");
  const [baseCost, setBaseCost] = useState("");

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("park.spaces.newSpace")}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div><Label>{t("park.dialog.newSpace.number")}</Label><Input value={number} onChange={(e) => setNumber(e.target.value)} placeholder={t("park.dialog.newSpace.numberPlaceholder")} /></div>
          <div>
            <Label>{t("park.spaces.type")}</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mietparkplatz">{t("park.type.rental")}</SelectItem>
                <SelectItem value="depot">{t("park.contracts.deposit")}</SelectItem>
                <SelectItem value="kundenparkplatz">{t("park.type.customer")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>{t("park.spaces.location")}</Label><Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder={t("park.dialog.newSpace.locationPlaceholder")} /></div>
          <div><Label>{t("park.dialog.newSpace.monthlyBaseCost")}</Label><Input type="number" step="0.01" value={baseCost} onChange={(e) => setBaseCost(e.target.value)} placeholder="0.00" /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("park.dialog.newSpace.cancel")}</Button>
          <Button disabled={!number || loading} onClick={() => onSubmit({
            number, type, location: location || undefined,
            monthlyBaseCost: baseCost ? Math.round(parseFloat(baseCost) * 100) : 0,
          })}>
            {loading ? t("park.dialog.newSpace.creating") : "Erstellen"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditSpaceDialog({ space, onClose, onSubmit, loading }: { space: any; onClose: () => void; onSubmit: (data: any) => void; loading: boolean }) {
  const { t } = useI18n();
  const [number, setNumber] = useState(space.number);
  const [type, setType] = useState(space.type);
  const [status, setStatus] = useState(space.status);
  const [location, setLocation] = useState(space.location || "");
  const [baseCost, setBaseCost] = useState(((space.monthlyBaseCost || 0) / 100).toFixed(2));
  const [notes, setNotes] = useState(space.notes || "");

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("park.dialog.editSpace.title")}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div><Label>{t("park.dialog.editSpace.number")}</Label><Input value={number} onChange={(e) => setNumber(e.target.value)} /></div>
          <div>
            <Label>{t("park.spaces.type")}</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mietparkplatz">{t("park.type.rental")}</SelectItem>
                <SelectItem value="depot">{t("park.contracts.deposit")}</SelectItem>
                <SelectItem value="kundenparkplatz">{t("park.type.customer")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("park.contracts.status")}</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="frei">{t("park.stats.free")}</SelectItem>
                <SelectItem value="vermietet">{t("park.stats.rented")}</SelectItem>
                <SelectItem value="reserviert">{t("park.status.reserved")}</SelectItem>
                <SelectItem value="gesperrt">{t("park.status.blocked")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div><Label>{t("park.spaces.location")}</Label><Input value={location} onChange={(e) => setLocation(e.target.value)} /></div>
          <div><Label>{t("park.dialog.newSpace.monthlyBaseCost")}</Label><Input type="number" step="0.01" value={baseCost} onChange={(e) => setBaseCost(e.target.value)} /></div>
          <div><Label>{t("park.dialog.editSpace.notes")}</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("park.dialog.newSpace.cancel")}</Button>
          <Button disabled={loading} onClick={() => onSubmit({
            number, type, status, location: location || undefined, notes: notes || undefined,
            monthlyBaseCost: baseCost ? Math.round(parseFloat(baseCost) * 100) : 0,
          })}>
            {loading ? t("park.dialog.editSpace.saving") : "Speichern"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CreateContractDialog({ open, onClose, onSubmit, loading, spaces, preselectedSpaceId }: {
  open: boolean; onClose: () => void; onSubmit: (data: any) => void; loading: boolean; spaces: any[]; preselectedSpaceId: number | null;
}) {
  const { t } = useI18n();
  const [spaceId, setSpaceId] = useState<string>(preselectedSpaceId ? String(preselectedSpaceId) : "");
  const [tenantName, setTenantName] = useState("");
  const [tenantPhone, setTenantPhone] = useState("");
  const [tenantEmail, setTenantEmail] = useState("");
  const [startDate, setStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [endDate, setEndDate] = useState("");
  const [monthlyRent, setMonthlyRent] = useState("");
  const [deposit, setDeposit] = useState("");
  const [nebenkosten, setNebenkosten] = useState("");
  const [reinigungskosten, setReinigungskosten] = useState("");

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{t("park.dialog.newContract.title")}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>{t("park.contracts.space")} *</Label>
            <Select value={spaceId} onValueChange={setSpaceId}>
              <SelectTrigger><SelectValue placeholder={t("park.dialog.newContract.spacePlaceholder")} /></SelectTrigger>
              <SelectContent>
                {spaces.map((s) => (
                  <SelectItem key={s.id} value={String(s.id)}>{s.number} ({getTypeLabels(t)[s.type]})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div><Label>{t("park.dialog.newContract.tenantName")}</Label><Input value={tenantName} onChange={(e) => setTenantName(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t("park.dialog.newContract.phone")}</Label><Input value={tenantPhone} onChange={(e) => setTenantPhone(e.target.value)} /></div>
            <div><Label>{t("park.dialog.newContract.email")}</Label><Input value={tenantEmail} onChange={(e) => setTenantEmail(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t("park.dialog.newContract.startDate")}</Label><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
            <div><Label>{t("park.dialog.newContract.endDate")}</Label><Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
          </div>
          <div><Label>{t("park.dialog.newContract.monthlyRent")}</Label><Input type="number" step="0.01" value={monthlyRent} onChange={(e) => setMonthlyRent(e.target.value)} placeholder="z.B. 150.00" /></div>
          <div><Label>{t("park.dialog.newContract.deposit")}</Label><Input type="number" step="0.01" value={deposit} onChange={(e) => setDeposit(e.target.value)} placeholder="0.00" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>{t("park.dialog.newContract.nkPerMonth")}</Label><Input type="number" step="0.01" value={nebenkosten} onChange={(e) => setNebenkosten(e.target.value)} placeholder="0.00" /></div>
            <div><Label>{t("park.dialog.newContract.cleaningPerMonth")}</Label><Input type="number" step="0.01" value={reinigungskosten} onChange={(e) => setReinigungskosten(e.target.value)} placeholder="0.00" /></div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("park.dialog.newSpace.cancel")}</Button>
          <Button disabled={!spaceId || !tenantName || !monthlyRent || loading} onClick={() => onSubmit({
            parkingSpaceId: parseInt(spaceId),
            tenantName, tenantPhone: tenantPhone || undefined, tenantEmail: tenantEmail || undefined,
            startDate, endDate: endDate || undefined,
            monthlyRent: Math.round(parseFloat(monthlyRent) * 100),
            deposit: deposit ? Math.round(parseFloat(deposit) * 100) : 0,
            nebenkosten: nebenkosten ? Math.round(parseFloat(nebenkosten) * 100) : 0,
            reinigungskosten: reinigungskosten ? Math.round(parseFloat(reinigungskosten) * 100) : 0,
          })}>
            {loading ? t("park.dialog.newSpace.creating") : "Vertrag erstellen"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function GeneratePaymentsDialog({ open, onClose, onSubmit, loading }: {
  open: boolean; onClose: () => void; onSubmit: (data: any) => void; loading: boolean;
}) {
  const { t } = useI18n();
  const now = new Date();
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [year, setYear] = useState(String(now.getFullYear()));

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t("park.payments.generateMonthly")}</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">{t("park.dialog.genPayments.desc")}</p>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>{t("park.payments.month")}</Label>
            <Select value={month} onValueChange={setMonth}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Array.from({ length: 12 }, (_, i) => (
                  <SelectItem key={i + 1} value={String(i + 1)}>
                    {new Date(2024, i).toLocaleString("de-CH", { month: "long" })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("park.dialog.genPayments.year")}</Label>
            <Input type="number" value={year} onChange={(e) => setYear(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>{t("park.dialog.newSpace.cancel")}</Button>
          <Button disabled={loading} onClick={() => onSubmit({ month: parseInt(month), year: parseInt(year) })}>
            {loading ? t("park.dialog.genPayments.generating") : "Generieren"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
