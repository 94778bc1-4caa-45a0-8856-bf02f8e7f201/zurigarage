import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { BarChart3, TrendingUp, TrendingDown, Calculator, FileCheck, ChevronLeft, ChevronRight, Download } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useI18n } from "@/lib/i18n";

function downloadCSV(csv: string, filename: string) {
  const BOM = "\uFEFF";
  const blob = new Blob([BOM + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function formatCHF(rappen: number) {
  return `CHF ${(rappen / 100).toFixed(2)}`;
}

const monthNames = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

function ExportDropdown({ year }: { year: number }) {
  const { t } = useI18n();
  const revenueExport = trpc.finance.exportRevenueCSV.useQuery({ year }, { enabled: false });
  const vatExport = trpc.finance.exportVatCSV.useQuery({ year }, { enabled: false });
  const paymentsExport = trpc.finance.exportPaymentsCSV.useQuery({ year }, { enabled: false });

  const handleExport = async (type: "revenue" | "vat" | "payments") => {
    try {
      let result;
      if (type === "revenue") {
        result = await revenueExport.refetch();
      } else if (type === "vat") {
        result = await vatExport.refetch();
      } else {
        result = await paymentsExport.refetch();
      }
      if (result.data) {
        downloadCSV(result.data.csv, result.data.filename);
        toast.success(t("fin.exportSuccess").replace("{count}", result.data.rowCount.toString()));
      }
    } catch {
      toast.error(t("fin.exportFailed"));
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="w-4 h-4 mr-1" /> {t("fin.csvExport")}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => handleExport("revenue")}>
          {t("fin.revenueTreuhander").replace("{year}", year.toString())}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleExport("vat")}>
          {t("fin.vatPeriodsExport").replace("{year}", year.toString())}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => handleExport("payments")}>
          {t("fin.paymentsExport").replace("{year}", year.toString())}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function Finance() {
  const { t } = useI18n();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [showCreatePeriod, setShowCreatePeriod] = useState(false);
  const [periodType, setPeriodType] = useState<string>("quartal");

  const revenue = trpc.finance.revenueOverview.useQuery({ year });
  const vatPeriods = trpc.finance.vatPeriodsList.useQuery({ year });
  const yearComparison = trpc.finance.yearComparison.useQuery({ year });

  const utils = trpc.useUtils();

  const createVatPeriod = trpc.finance.createVatPeriod.useMutation({
    onSuccess: () => {
      toast.success(t("fin.vatPeriodCreated"));
      setShowCreatePeriod(false);
      utils.finance.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const calculateVat = trpc.finance.calculateVatPeriod.useMutation({
    onSuccess: (data) => {
      toast.success(t("fin.vatCalculated").replace("{amount}", formatCHF(data.netVat)));
      utils.finance.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const submitVat = trpc.finance.submitVatPeriod.useMutation({
    onSuccess: () => {
      toast.success(t("fin.vatPeriodSubmitted"));
      utils.finance.invalidate();
    },
  });

  // Find max monthly revenue for bar chart scaling
  const maxRevenue = useMemo(() => {
    if (!revenue.data) return 1;
    return Math.max(...revenue.data.months.map(m => m.revenue), 1);
  }, [revenue.data]);

  const prevYearData = yearComparison.data?.[year - 1];
  const currYearData = yearComparison.data?.[year];
  const revenueChange = prevYearData && prevYearData.revenue > 0
    ? ((((currYearData?.revenue || 0) - prevYearData.revenue) / prevYearData.revenue) * 100)
    : null;

  const periodTypeLabels: Record<string, string> = {
    quartal: t("fin.quarter"),
    halbjahr: t("fin.halfYear"),
    jahr: t("fin.year"),
  };

  const vatStatusColors: Record<string, string> = {
    offen: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
    berechnet: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    eingereicht: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  };

  return (
    <div className="space-y-6">
      {/* Header with Year Navigation */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("fin.title")}</h1>
          <p className="text-muted-foreground">{t("fin.subtitle")}</p>
        </div>
        <div className="flex items-center gap-3">
          <ExportDropdown year={year} />
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={() => setYear(y => y - 1)}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <span className="text-xl font-bold min-w-[60px] text-center">{year}</span>
            <Button variant="outline" size="icon" onClick={() => setYear(y => y + 1)} disabled={year >= currentYear}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("fin.yearlyRevenue").replace("{year}", year.toString())}</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCHF(revenue.data?.yearlyTotal.revenue || 0)}</div>
            <p className="text-xs text-muted-foreground">{revenue.data?.yearlyTotal.invoiceCount || 0} {t("fin.invoices")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("fin.netExclVat")}</CardTitle>
            <TrendingUp className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCHF(revenue.data?.yearlyTotal.net || 0)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("fin.vatTotal")}</CardTitle>
            <Calculator className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCHF(revenue.data?.yearlyTotal.vat || 0)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("fin.openInvoices")}</CardTitle>
            <TrendingDown className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-500">{formatCHF(revenue.data?.openInvoices.amount || 0)}</div>
            <p className="text-xs text-muted-foreground">{revenue.data?.openInvoices.count || 0} {t("fin.openCount")}</p>
          </CardContent>
        </Card>
      </div>

      {/* Year Comparison */}
      {revenueChange !== null && (
        <Card>
          <CardContent className="py-3">
            <div className="flex items-center gap-3">
              {revenueChange >= 0 ? (
                <TrendingUp className="w-5 h-5 text-green-500" />
              ) : (
                <TrendingDown className="w-5 h-5 text-red-500" />
              )}
              <span className="text-sm">
                {t("fin.comparePrevYear").replace("{year}", (year - 1).toString())}
                <span className={`font-bold ml-1 ${revenueChange >= 0 ? "text-green-600" : "text-red-500"}`}>
                  {revenueChange >= 0 ? "+" : ""}{revenueChange.toFixed(1)}%
                </span>
                <span className="text-muted-foreground ml-2">
                  ({formatCHF(prevYearData?.revenue || 0)} → {formatCHF(currYearData?.revenue || 0)})
                </span>
              </span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Monthly Revenue Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">{t("fin.monthlyRevenueTitle").replace("{year}", year.toString())}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-end gap-2 h-48">
            {revenue.data?.months.map((m) => {
              const height = maxRevenue > 0 ? (m.revenue / maxRevenue) * 100 : 0;
              const isCurrentMonth = year === currentYear && m.month === new Date().getMonth() + 1;
              return (
                <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                  <div className="text-[10px] text-muted-foreground font-mono">
                    {m.revenue > 0 ? formatCHF(m.revenue) : ""}
                  </div>
                  <div
                    className={`w-full rounded-t transition-all ${isCurrentMonth ? "bg-primary" : "bg-primary/60"}`}
                    style={{ height: `${Math.max(height, 2)}%` }}
                  />
                  <div className={`text-xs ${isCurrentMonth ? "font-bold" : "text-muted-foreground"}`}>
                    {monthNames[m.month - 1]}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Monthly Detail Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium">{t("fin.monthlyDetailsTitle").replace("{year}", year.toString())}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3 font-medium">{t("fin.month")}</th>
                  <th className="text-right p-3 font-medium">{t("fin.revenue")}</th>
                  <th className="text-right p-3 font-medium">{t("fin.vat")}</th>
                  <th className="text-right p-3 font-medium">{t("fin.net")}</th>
                  <th className="text-center p-3 font-medium">{t("fin.invoices")}</th>
                </tr>
              </thead>
              <tbody>
                {revenue.data?.months.map((m) => (
                  <tr key={m.month} className="border-b hover:bg-muted/30">
                    <td className="p-3 font-medium">{monthNames[m.month - 1]} {year}</td>
                    <td className="p-3 text-right font-mono">{formatCHF(m.revenue)}</td>
                    <td className="p-3 text-right font-mono text-orange-600">{formatCHF(m.vatAmount)}</td>
                    <td className="p-3 text-right font-mono">{formatCHF(m.revenue - m.vatAmount)}</td>
                    <td className="p-3 text-center">{m.count}</td>
                  </tr>
                ))}
                {/* Total Row */}
                <tr className="bg-muted/50 font-bold">
                  <td className="p-3">{t("fin.totalYear").replace("{year}", year.toString())}</td>
                  <td className="p-3 text-right font-mono">{formatCHF(revenue.data?.yearlyTotal.revenue || 0)}</td>
                  <td className="p-3 text-right font-mono text-orange-600">{formatCHF(revenue.data?.yearlyTotal.vat || 0)}</td>
                  <td className="p-3 text-right font-mono">{formatCHF(revenue.data?.yearlyTotal.net || 0)}</td>
                  <td className="p-3 text-center">{revenue.data?.yearlyTotal.invoiceCount || 0}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* MwSt Periods */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-sm font-medium">{t("fin.vatPeriodsTitle").replace("{year}", year.toString())}</CardTitle>
          <Button size="sm" onClick={() => setShowCreatePeriod(true)}>
            {t("fin.newPeriod")}
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3 font-medium">{t("fin.period")}</th>
                  <th className="text-left p-3 font-medium">{t("fin.timeframe")}</th>
                  <th className="text-right p-3 font-medium">{t("fin.revenue")}</th>
                  <th className="text-right p-3 font-medium">{t("fin.vatRevenue")}</th>
                  <th className="text-right p-3 font-medium">{t("fin.inputVat")}</th>
                  <th className="text-right p-3 font-medium">{t("fin.netVat")}</th>
                  <th className="text-center p-3 font-medium">{t("fin.status")}</th>
                  <th className="text-right p-3 font-medium">{t("fin.actions")}</th>
                </tr>
              </thead>
              <tbody>
                {vatPeriods.data?.map((p) => (
                  <tr key={p.id} className="border-b hover:bg-muted/30">
                    <td className="p-3 font-medium">
                      {periodTypeLabels[p.periodType]} {p.periodNumber}
                    </td>
                    <td className="p-3 text-muted-foreground text-xs">
                      {new Date(p.startDate).toLocaleDateString("de-CH")} – {new Date(p.endDate).toLocaleDateString("de-CH")}
                    </td>
                    <td className="p-3 text-right font-mono">{formatCHF(p.revenue)}</td>
                    <td className="p-3 text-right font-mono text-orange-600">{formatCHF(p.vatCollected)}</td>
                    <td className="p-3 text-right font-mono text-green-600">-{formatCHF(p.inputVat)}</td>
                    <td className="p-3 text-right font-mono font-bold">{formatCHF(p.netVat)}</td>
                    <td className="p-3 text-center">
                      <Badge className={vatStatusColors[p.status] || ""}>{p.status}</Badge>
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex gap-1 justify-end">
                        {p.status === "offen" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => calculateVat.mutate({ periodId: p.id })}
                            disabled={calculateVat.isPending}
                          >
                            <Calculator className="w-3 h-3 mr-1" /> {t("fin.calculate")}
                          </Button>
                        )}
                        {p.status === "berechnet" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => calculateVat.mutate({ periodId: p.id })}
                              disabled={calculateVat.isPending}
                            >
                              {t("fin.recalculate")}
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => {
                                if (confirm(t("fin.submitConfirm"))) {
                                  submitVat.mutate({ periodId: p.id });
                                }
                              }}
                            >
                              <FileCheck className="w-3 h-3 mr-1" /> {t("fin.submit")}
                            </Button>
                          </>
                        )}
                        {p.status === "eingereicht" && (
                          <span className="text-xs text-muted-foreground">
                            {p.submittedAt ? new Date(p.submittedAt).toLocaleDateString("de-CH") : ""}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {vatPeriods.data?.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-muted-foreground">
                      {t("fin.noVatPeriods").replace("{year}", year.toString())}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Create VAT Period Dialog */}
      <Dialog open={showCreatePeriod} onOpenChange={setShowCreatePeriod}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("fin.createVatPeriodTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{t("fin.periodType")}</Label>
              <Select value={periodType} onValueChange={setPeriodType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="quartal">{t("fin.quarterOption")}</SelectItem>
                  <SelectItem value="halbjahr">{t("fin.halfYearOption")}</SelectItem>
                  <SelectItem value="jahr">{t("fin.yearOption")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-sm text-muted-foreground">
              {periodType === "quartal" && t("fin.quarterDesc")}
              {periodType === "halbjahr" && t("fin.halfYearDesc")}
              {periodType === "jahr" && t("fin.yearDesc")}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreatePeriod(false)}>{t("fin.cancel")}</Button>
            <Button
              onClick={() => {
                const count = periodType === "quartal" ? 4 : periodType === "halbjahr" ? 2 : 1;
                for (let i = 1; i <= count; i++) {
                  createVatPeriod.mutate({
                    periodType: periodType as any,
                    year,
                    periodNumber: i,
                  });
                }
              }}
              disabled={createVatPeriod.isPending}
            >
              {t("fin.createPeriods")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
