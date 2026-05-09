import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Landmark, AlertTriangle, TrendingUp, FileWarning, Search, CreditCard, Upload } from "lucide-react";

function formatCHF(rappen: number) {
  return `CHF ${(rappen / 100).toFixed(2)}`;
}

export default function Debtors() {
  const { t } = useI18n();

  const [search, setSearch] = useState("");
  const [ageFilter, setAgeFilter] = useState<string>("all");
  const [paymentDialog, setPaymentDialog] = useState<number | null>(null);
  const [dunningDialog, setDunningDialog] = useState<number | null>(null);
  const [historyDialog, setHistoryDialog] = useState<number | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("ueberweisung");
  const [paymentRef, setPaymentRef] = useState("");
  const [dunningNotes, setDunningNotes] = useState("");

  const dashboard = trpc.debtor.dashboard.useQuery();
  const ageStructure = trpc.debtor.ageStructure.useQuery();
  const openInvoices = trpc.debtor.openInvoices.useQuery({ search, ageFilter: ageFilter as any });
  const paymentHistory = trpc.debtor.paymentHistory.useQuery(
    { invoiceId: historyDialog || 0 },
    { enabled: !!historyDialog }
  );
  const dunningHistory = trpc.debtor.dunningHistory.useQuery(
    { invoiceId: historyDialog || 0 },
    { enabled: !!historyDialog }
  );

  const utils = trpc.useUtils();

  const recordPayment = trpc.debtor.recordPayment.useMutation({
    onSuccess: () => {
      toast.success(t("dbt.Zahlungerfasst"));
      setPaymentDialog(null);
      setPaymentAmount("");
      setPaymentRef("");
      utils.debtor.invalidate();
    },
  });

  const createDunning = trpc.debtor.createDunning.useMutation({
    onSuccess: (data) => {
      toast.success(t("dbt.Mahnunglevelerstellt").replace("{level}", data.level.toString()).replace("{fee}", formatCHF(data.fee)));
      setDunningDialog(null);
      setDunningNotes("");
      utils.debtor.invalidate();
    },
  });

  const batchDunning = trpc.debtor.batchDunningRun.useMutation({
    onSuccess: (data) => {
      toast.success(t("dbt.Mahnlaufabgeschlosse").replace("{message}", data.message));
      utils.debtor.invalidate();
    },
  });

  const ageLabels: Record<string, string> = {
    nicht_faellig: t("dbt.Nichtfllig"),
    "0_30": t("dbt.030Tage"),
    "30_60": t("dbt.3060Tage"),
    "60_90": t("dbt.6090Tage"),
    "90_120": t("dbt.90120Tage"),
    "120_plus": t("dbt.120Tage"),
  };

  const ageColors: Record<string, string> = {
    nicht_faellig: "bg-green-500",
    "0_30": "bg-yellow-500",
    "30_60": "bg-orange-400",
    "60_90": "bg-orange-600",
    "90_120": "bg-red-500",
    "120_plus": "bg-red-700",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("dbt.DebitorenManagement")}</h1>
          <p className="text-muted-foreground">{t("dbt.OffenePostenZahlunge")}</p>
        </div>
        <Button
          variant="destructive"
          onClick={() => {
            if (confirm(t("dbt.Mahnlauffralleberfll"))) {
              batchDunning.mutate();
            }
          }}
          disabled={batchDunning.isPending}
        >
          <FileWarning className="w-4 h-4 mr-2" />
          {t("dbt.Mahnlaufstarten")}
        </Button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dbt.OffenePosten")}</CardTitle>
            <Landmark className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCHF(dashboard.data?.openAmount || 0)}</div>
            <p className="text-xs text-muted-foreground">{dashboard.data?.openCount || 0} {t("dbt.Rechnungen")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dbt.berfllig")}</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{formatCHF(dashboard.data?.overdueAmount || 0)}</div>
            <p className="text-xs text-muted-foreground">{dashboard.data?.overdueCount || 0} {t("dbt.Rechnungen")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dbt.ZahlungenMonat")}</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{formatCHF(dashboard.data?.monthPaymentAmount || 0)}</div>
            <p className="text-xs text-muted-foreground">{dashboard.data?.monthPaymentCount || 0} {t("dbt.Zahlungen")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("dbt.AktiveMahnungen")}</CardTitle>
            <FileWarning className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{dashboard.data?.activeDunningCount || 0}</div>
            <p className="text-xs text-muted-foreground">{t("dbt.OffeneMahnungen")}</p>
          </CardContent>
        </Card>
      </div>

      {/* Age Structure */}
      {ageStructure.data && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">{t("dbt.Altersstruktuorffene")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              {Object.entries(ageStructure.data).map(([key, val]) => (
                <div key={key} className="text-center p-3 rounded-lg bg-muted/50">
                  <div className={`w-3 h-3 rounded-full ${ageColors[key]} mx-auto mb-1`} />
                  <div className="text-xs text-muted-foreground">{ageLabels[key]}</div>
                  <div className="font-bold text-sm">{formatCHF(val.amount)}</div>
                  <div className="text-xs text-muted-foreground">{val.count} {t("dbt.Stk")}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search & Filter */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("dbt.SuchenachRechnungsnr")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={ageFilter} onValueChange={setAgeFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder={t("dbt.Alter")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("dbt.Alle")}</SelectItem>
            <SelectItem value="30">30+ {t("dbt.Tage")}</SelectItem>
            <SelectItem value="60">60+ {t("dbt.Tage")}</SelectItem>
            <SelectItem value="90">90+ {t("dbt.Tage")}</SelectItem>
            <SelectItem value="120">120+ {t("dbt.Tage")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Open Invoices Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3 font-medium">{t("dbt.Rechnung")}</th>
                  <th className="text-left p-3 font-medium">{t("dbt.Kunde")}</th>
                  <th className="text-right p-3 font-medium">{t("dbt.Total")}</th>
                  <th className="text-right p-3 font-medium">{t("dbt.Bezahlt")}</th>
                  <th className="text-right p-3 font-medium">{t("dbt.Offen")}</th>
                  <th className="text-center p-3 font-medium">{t("dbt.Tage")}</th>
                  <th className="text-center p-3 font-medium">{t("dbt.Mahnung")}</th>
                  <th className="text-right p-3 font-medium">{t("dbt.Aktionen")}</th>
                </tr>
              </thead>
              <tbody>
                {openInvoices.data?.map((inv) => (
                  <tr key={inv.id} className="border-b hover:bg-muted/30">
                    <td className="p-3">
                      <span className="font-mono text-xs">{inv.invoiceNumber}</span>
                    </td>
                    <td className="p-3">
                      <div className="font-medium">{inv.customerName}</div>
                      {inv.customerCompany && (
                        <div className="text-xs text-muted-foreground">{inv.customerCompany}</div>
                      )}
                    </td>
                    <td className="p-3 text-right font-mono">{formatCHF(inv.total)}</td>
                    <td className="p-3 text-right font-mono text-green-600">{formatCHF(inv.paidAmount)}</td>
                    <td className="p-3 text-right font-mono font-bold">{formatCHF(inv.openAmount)}</td>
                    <td className="p-3 text-center">
                      <Badge variant={inv.daysOverdue > 60 ? "destructive" : inv.daysOverdue > 30 ? "secondary" : "outline"}>
                        {inv.daysOverdue > 0 ? `${inv.daysOverdue}d` : "—"}
                      </Badge>
                    </td>
                    <td className="p-3 text-center">
                      {inv.reminderCount > 0 ? (
                        <Badge variant="destructive">{inv.reminderCount}. {t("dbt.Mahnung")}</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex gap-1 justify-end">
                        <Button size="sm" variant="outline" onClick={() => setPaymentDialog(inv.id)}>
                          <CreditCard className="w-3 h-3 mr-1" /> {t("dbt.Zahlung")}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setDunningDialog(inv.id)}>
                          <FileWarning className="w-3 h-3 mr-1" /> {t("dbt.Mahnen")}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setHistoryDialog(inv.id)}>
                          Historie
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
                {openInvoices.data?.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-muted-foreground">
                      {t("dbt.KeineoffenenPostenge")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Payment Dialog */}
      <Dialog open={!!paymentDialog} onOpenChange={() => setPaymentDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("dbt.Zahlungerfassen")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{t("dbt.BetragCHF")}</Label>
              <Input
                type="number"
                step="0.01"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>
            <div>
              <Label>{t("dbt.Zahlungsart")}</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ueberweisung">{t("dbt.berweisung")}</SelectItem>
                  <SelectItem value="bar">{t("dbt.Bar")}</SelectItem>
                  <SelectItem value="karte">{t("dbt.Karte")}</SelectItem>
                  <SelectItem value="twint">{t("dbt.TWINT")}</SelectItem>
                  <SelectItem value="lsv">{t("dbt.LSV")}</SelectItem>
                  <SelectItem value="sonstige">{t("dbt.Sonstige")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t("dbt.Bankreferenz")}</Label>
              <Input
                value={paymentRef}
                onChange={(e) => setPaymentRef(e.target.value)}
                placeholder={t("dbt.Referenznummer")}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPaymentDialog(null)}>{t("dbt.Abbrechen")}</Button>
            <Button
              onClick={() => {
                if (!paymentDialog || !paymentAmount) return;
                recordPayment.mutate({
                  invoiceId: paymentDialog,
                  amount: Math.round(parseFloat(paymentAmount) * 100),
                  paymentMethod: paymentMethod as any,
                  bankReference: paymentRef,
                });
              }}
              disabled={recordPayment.isPending}
            >
              {t("dbt.Zahlungbuchen")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dunning Dialog */}
      <Dialog open={!!dunningDialog} onOpenChange={() => setDunningDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("dbt.Mahnungerstellen")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {t("dbt.DienchsteMahnstufewi")}
            </p>
            <div>
              <Label>{t("dbt.Bemerkungoptional")}</Label>
              <Textarea
                value={dunningNotes}
                onChange={(e) => setDunningNotes(e.target.value)}
                placeholder={t("dbt.ZustzlicheBemerkung")}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDunningDialog(null)}>{t("dbt.Abbrechen")}</Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (!dunningDialog) return;
                createDunning.mutate({
                  invoiceId: dunningDialog,
                  notes: dunningNotes || undefined,
                });
              }}
              disabled={createDunning.isPending}
            >
              {t("dbt.Mahnungerstellen")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* History Dialog */}
      <Dialog open={!!historyDialog} onOpenChange={() => setHistoryDialog(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("dbt.ZahlungsMahnhistorie")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 max-h-[60vh] overflow-y-auto">
            <h4 className="font-semibold text-sm">{t("dbt.Zahlungen")}</h4>
            {paymentHistory.data?.length === 0 && (
              <p className="text-sm text-muted-foreground">Keine {t("dbt.Zahlungen")} vorhanden</p>
            )}
            {paymentHistory.data?.map((p) => (
              <div key={p.id} className="flex justify-between items-center p-2 rounded bg-muted/50">
                <div>
                  <div className="text-sm font-medium text-green-600">+ {formatCHF(p.amount)}</div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(p.paymentDate).toLocaleDateString("de-CH")} · {p.paymentMethod} · {p.source}
                  </div>
                  {p.bankReference && <div className="text-xs text-muted-foreground">Ref: {p.bankReference}</div>}
                </div>
              </div>
            ))}

            <h4 className="font-semibold text-sm mt-4">{t("dbt.Mahnungen")}</h4>
            {dunningHistory.data?.length === 0 && (
              <p className="text-sm text-muted-foreground">{t("dbt.KeineMahnungenvorhan")}</p>
            )}
            {dunningHistory.data?.map((d) => (
              <div key={d.id} className="flex justify-between items-center p-2 rounded bg-muted/50">
                <div>
                  <div className="text-sm font-medium">{t("dbt.levelMahnung").replace("{level}", d.level.toString())}</div>
                  <div className="text-xs text-muted-foreground">
                    {new Date(d.createdAt).toLocaleDateString("de-CH")} · {t("dbt.Fllig")} {new Date(d.dueDate).toLocaleDateString("de-CH")}
                  </div>
                  {d.notes && <div className="text-xs">{d.notes}</div>}
                </div>
                <div className="text-right">
                  <Badge variant={d.status === "bezahlt" ? "default" : "secondary"}>{d.status}</Badge>
                  {d.fee > 0 && <div className="text-xs text-muted-foreground mt-1">{t("dbt.Gebhrfee").replace("{fee}", formatCHF(d.fee))}</div>}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
