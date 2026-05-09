import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  FileText, TrendingUp, TrendingDown, DollarSign, Wrench,
  Users, Banknote, AlertTriangle, Download, BarChart3
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

function chf(rappen: number) {
  return (rappen / 100).toLocaleString("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function MonthlyReportPage() {
  const { t } = useI18n();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const MONTH_NAMES = [
    t("mrp.january"), t("mrp.february"), t("mrp.march"), t("mrp.april"), t("mrp.may"), t("mrp.june"),
    t("mrp.july"), t("mrp.august"), t("mrp.september"), t("mrp.october"), t("mrp.november"), t("mrp.december"),
  ];

  const yearOptions = useMemo(() => {
    const years = [];
    for (let y = now.getFullYear() - 2; y <= now.getFullYear(); y++) years.push(y);
    return years;
  }, [now]);

  const reportQuery = trpc.dunning.getMonthlyReport.useQuery({ year, month });
  const prevReportQuery = trpc.dunning.getMonthlyReport.useQuery({
    year: month === 1 ? year - 1 : year,
    month: month === 1 ? 12 : month - 1,
  });

  const report = reportQuery.data;
  const prevReport = prevReportQuery.data;

  function trend(current: number, previous: number | undefined) {
    if (previous === undefined || previous === 0) return null;
    const diff = ((current - previous) / previous) * 100;
    if (Math.abs(diff) < 0.5) return null;
    return diff;
  }

  function TrendBadge({ current, previous, invert = false }: { current: number; previous: number | undefined; invert?: boolean }) {
    const t = trend(current, previous);
    if (t === null) return null;
    const isPositive = invert ? t < 0 : t > 0;
    return (
      <Badge variant="secondary" className={`text-xs ${isPositive ? "text-green-600" : "text-red-600"}`}>
        {isPositive ? <TrendingUp className="h-3 w-3 mr-1" /> : <TrendingDown className="h-3 w-3 mr-1" />}
        {t > 0 ? "+" : ""}{t.toFixed(1)}%
      </Badge>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-blue-500" />
            {t("mrp.title")}
          </h1>
          <p className="text-muted-foreground mt-1">{t("mrp.subtitle")}</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
            <SelectTrigger className="w-[150px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MONTH_NAMES.map((name, i) => (
                <SelectItem key={i + 1} value={String(i + 1)}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="w-[100px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map(y => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {reportQuery.isLoading ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">{t("mrp.loading")}</CardContent></Card>
      ) : !report ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">{t("mrp.noData")}</CardContent></Card>
      ) : (
        <>
          {/* Period Header */}
          <Card className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 border-blue-500/20">
            <CardContent className="p-6">
              <h2 className="text-xl font-bold">
                {t("mrp.title")} {MONTH_NAMES[month - 1]} {year}
              </h2>
              <p className="text-muted-foreground mt-1">
                {t("mrp.comparisonWith")} {MONTH_NAMES[(month === 1 ? 12 : month) - 2]} {month === 1 ? year - 1 : year}
              </p>
            </CardContent>
          </Card>

          {/* Revenue Section */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  {t("mrp.totalRevenue")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold">CHF {chf(report.revenue.totalRevenue)}</span>
                  <TrendBadge current={report.revenue.totalRevenue} previous={prevReport?.revenue.totalRevenue} />
                </div>
                <p className="text-sm text-muted-foreground mt-1">{report.revenue.invoiceCount} {t("mrp.invoices")}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-green-500" />
                  {t("mrp.paid")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold text-green-600">CHF {chf(report.revenue.paidAmount)}</span>
                </div>
                <p className="text-sm text-muted-foreground mt-1">{report.revenue.paidCount} {t("mrp.paidInvoices")}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm text-muted-foreground flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-orange-500" />
                  {t("mrp.open")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-bold text-orange-500">CHF {chf(report.revenue.openAmount)}</span>
                </div>
                <p className="text-sm text-muted-foreground mt-1">{report.revenue.openCount} {t("mrp.openInvoices")}</p>
              </CardContent>
            </Card>
          </div>

          {/* Work Orders & Efficiency */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Wrench className="h-4 w-4" />
                  {t("mrp.workOrders")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.completedWorkOrders")}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{report.workOrders.completedCount}</span>
                    <TrendBadge current={report.workOrders.completedCount} previous={prevReport?.workOrders.completedCount} />
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.targetMinutes")}</span>
                  <span className="font-medium">{report.workOrders.totalTargetMinutes}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.actualMinutes")}</span>
                  <span className="font-medium">{report.workOrders.totalActualMinutes}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.efficiency")}</span>
                  <Badge variant={report.workOrders.efficiency >= 100 ? "default" : "secondary"}>
                    {report.workOrders.efficiency}%
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Banknote className="h-4 w-4" />
                  {t("mrp.bankCashflow")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.credits")}</span>
                  <span className="font-medium text-green-600">CHF {chf(report.banking.totalCredits)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.debits")}</span>
                  <span className="font-medium text-red-500">CHF {chf(report.banking.totalDebits)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.netCashflow")}</span>
                  <span className={`font-bold ${report.banking.netCashflow >= 0 ? "text-green-600" : "text-red-500"}`}>
                    CHF {chf(report.banking.netCashflow)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.transactions")}</span>
                  <span className="font-medium">{report.banking.transactionCount}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Salary & Dunning */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  {t("mrp.salaryCosts")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.grossSalaries")}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-medium">CHF {chf(report.salary.totalGross)}</span>
                    <TrendBadge current={report.salary.totalGross} previous={prevReport?.salary.totalGross} invert />
                  </div>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.socialDeductions")}</span>
                  <span className="font-medium">CHF {chf(report.salary.totalDeductions)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.netSalaries")}</span>
                  <span className="font-bold">CHF {chf(report.salary.totalNet)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.employees")}</span>
                  <span className="font-medium">{report.salary.employeeCount}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-orange-500" />
                  {t("mrp.dunning")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.sentDunnings")}</span>
                  <span className="font-medium">{report.dunning.dunningCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("mrp.dunningFees")}</span>
                  <span className="font-medium">CHF {chf(report.dunning.totalFees)}</span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Employee Productivity */}
          {report.productivity.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  {t("mrp.employeeProductivity")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2 font-medium">{t("mrp.employees")}</th>
                        <th className="text-right py-2 font-medium">{t("mrp.workOrders")}</th>
                        <th className="text-right py-2 font-medium">{t("mrp.hours")}</th>
                        <th className="text-right py-2 font-medium">{t("mrp.avgMinPerOrder")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.productivity.map((p: any) => (
                        <tr key={p.userId} className="border-b last:border-0">
                          <td className="py-2">{p.userName}</td>
                          <td className="py-2 text-right">{p.orderCount}</td>
                          <td className="py-2 text-right">{(p.totalMinutes / 60).toFixed(1)}h</td>
                          <td className="py-2 text-right">
                            {p.orderCount > 0 ? Math.round(p.totalMinutes / p.orderCount) : 0} min
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Profit Summary */}
          <Card className="bg-gradient-to-r from-green-500/10 to-blue-500/10 border-green-500/20">
            <CardContent className="p-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <div>
                  <div className="text-sm text-muted-foreground">{t("mrp.revenue")}</div>
                  <div className="text-xl font-bold">CHF {chf(report.revenue.totalRevenue)}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">{t("mrp.salaryCosts")}</div>
                  <div className="text-xl font-bold text-red-500">- CHF {chf(report.salary.totalGross)}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">{t("mrp.dunningFees")}</div>
                  <div className="text-xl font-bold text-green-600">+ CHF {chf(report.dunning.totalFees)}</div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">{t("mrp.grossProfit")}</div>
                  <div className={`text-xl font-bold ${(report.revenue.totalRevenue - report.salary.totalGross + report.dunning.totalFees) >= 0 ? "text-green-600" : "text-red-500"}`}>
                    CHF {chf(report.revenue.totalRevenue - report.salary.totalGross + report.dunning.totalFees)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
