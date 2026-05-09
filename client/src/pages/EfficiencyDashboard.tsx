import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus, Users, Clock, Target, Activity } from "lucide-react";
import { useI18n } from "@/lib/i18n";

function getDateRange(period: string) {
  const now = new Date();
  const end = now.toISOString().slice(0, 10);
  let start: string;
  switch (period) {
    case "week": {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      start = d.toISOString().slice(0, 10);
      break;
    }
    case "month": {
      const d = new Date(now);
      d.setMonth(d.getMonth() - 1);
      start = d.toISOString().slice(0, 10);
      break;
    }
    case "quarter": {
      const d = new Date(now);
      d.setMonth(d.getMonth() - 3);
      start = d.toISOString().slice(0, 10);
      break;
    }
    default:
      start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
  }
  return { startDate: start, endDate: end };
}

function formatMinutes(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function EfficiencyDashboard() {
  const { t } = useI18n();
  const [period, setPeriod] = useState("month");
  const range = useMemo(() => getDateRange(period), [period]);

  const { data: stats, isLoading } = trpc.efficiency.stats.useQuery(range);

  const roleLabels: Record<string, string> = {
    mitarbeiter: t("eff.role.employee"),
    werkstatt: t("eff.role.workshop"),
    werkstattchef: t("eff.role.workshopManager"),
    hr: t("eff.role.hr"),
    buchhalter: t("eff.role.accountant"),
    admin: t("eff.role.admin"),
    geschaeftsfuehrer: t("eff.role.ceo"),
  };

  // Summary stats
  const summary = useMemo(() => {
    if (!stats || stats.length === 0) return null;
    const withEfficiency = stats.filter(s => s.efficiency !== null);
    const avgEfficiency = withEfficiency.length > 0
      ? Math.round(withEfficiency.reduce((sum, s) => sum + (s.efficiency || 0), 0) / withEfficiency.length)
      : null;
    const withProductivity = stats.filter(s => s.productivity !== null);
    const avgProductivity = withProductivity.length > 0
      ? Math.round(withProductivity.reduce((sum, s) => sum + (s.productivity || 0), 0) / withProductivity.length)
      : null;
    const totalOrders = stats.reduce((sum, s) => sum + s.orderCount, 0);
    const totalCompleted = stats.reduce((sum, s) => sum + s.completedCount, 0);
    return { avgEfficiency, avgProductivity, totalOrders, totalCompleted, employeeCount: stats.length };
  }, [stats]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("eff.title")}</h1>
          <p className="text-muted-foreground">{t("eff.subtitle")}</p>
        </div>
        <Select value={period} onValueChange={setPeriod}>
          <SelectTrigger className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="week">{t("eff.period.lastWeek")}</SelectItem>
            <SelectItem value="month">{t("eff.period.lastMonth")}</SelectItem>
            <SelectItem value="quarter">{t("eff.period.lastQuarter")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                <Target className="h-4 w-4" />
                {t("eff.summary.avgEfficiency")}
              </div>
              <div className="text-3xl font-bold mt-1">
                {summary.avgEfficiency !== null ? `${summary.avgEfficiency}%` : "–"}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{t("eff.summary.targetVsActual")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                <Activity className="h-4 w-4" />
                {t("eff.summary.avgProductivity")}
              </div>
              <div className="text-3xl font-bold mt-1">
                {summary.avgProductivity !== null ? `${summary.avgProductivity}%` : "–"}
              </div>
              <p className="text-xs text-muted-foreground mt-1">{t("eff.summary.orderTimeVsAttendance")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                <Users className="h-4 w-4" />
                {t("eff.summary.employees")}
              </div>
              <div className="text-3xl font-bold mt-1">{summary.employeeCount}</div>
              <p className="text-xs text-muted-foreground mt-1">{t("eff.summary.withOrders")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-muted-foreground text-sm">
                <Clock className="h-4 w-4" />
                {t("eff.summary.orders")}
              </div>
              <div className="text-3xl font-bold mt-1">{summary.totalCompleted}/{summary.totalOrders}</div>
              <p className="text-xs text-muted-foreground mt-1">{t("eff.summary.completedVsTotal")}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Employee Efficiency Table */}
      <Card>
        <CardHeader>
          <CardTitle>{t("eff.ranking.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">{t("eff.ranking.loading")}</div>
          ) : !stats || stats.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {t("eff.ranking.noData")}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-2">#</th>
                    <th className="text-left py-3 px-2">{t("eff.table.employee")}</th>
                    <th className="text-left py-3 px-2">{t("eff.table.role")}</th>
                    <th className="text-right py-3 px-2">{t("eff.table.orders")}</th>
                    <th className="text-right py-3 px-2">{t("eff.table.target")}</th>
                    <th className="text-right py-3 px-2">{t("eff.table.actualTime")}</th>
                    <th className="text-right py-3 px-2">{t("eff.table.efficiency")}</th>
                    <th className="text-right py-3 px-2">{t("eff.table.attendance")}</th>
                    <th className="text-right py-3 px-2">{t("eff.table.productivity")}</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.map((emp, idx) => (
                    <tr key={emp.userId} className="border-b hover:bg-muted/50">
                      <td className="py-3 px-2 font-medium">{idx + 1}</td>
                      <td className="py-3 px-2 font-medium">{emp.userName}</td>
                      <td className="py-3 px-2">
                        <Badge variant="outline" className="text-xs">
                          {roleLabels[emp.role] || emp.role}
                        </Badge>
                      </td>
                      <td className="py-3 px-2 text-right">
                        {emp.completedCount}/{emp.orderCount}
                      </td>
                      <td className="py-3 px-2 text-right">
                        {emp.targetMinutes > 0 ? formatMinutes(emp.targetMinutes) : "–"}
                      </td>
                      <td className="py-3 px-2 text-right">
                        {emp.actualMinutes > 0 ? formatMinutes(emp.actualMinutes) : "–"}
                      </td>
                      <td className="py-3 px-2 text-right">
                        {emp.efficiency !== null ? (
                          <span className={`inline-flex items-center gap-1 font-semibold ${
                            emp.efficiency >= 100 ? "text-green-600" :
                            emp.efficiency >= 80 ? "text-yellow-600" : "text-red-600"
                          }`}>
                            {emp.efficiency >= 100 ? <TrendingUp className="h-3 w-3" /> :
                             emp.efficiency >= 80 ? <Minus className="h-3 w-3" /> :
                             <TrendingDown className="h-3 w-3" />}
                            {emp.efficiency}%
                          </span>
                        ) : "–"}
                      </td>
                      <td className="py-3 px-2 text-right">
                        {emp.attendanceMinutes > 0 ? formatMinutes(emp.attendanceMinutes) : "–"}
                      </td>
                      <td className="py-3 px-2 text-right">
                        {emp.productivity !== null ? (
                          <span className={`font-semibold ${
                            emp.productivity >= 70 ? "text-green-600" :
                            emp.productivity >= 50 ? "text-yellow-600" : "text-red-600"
                          }`}>
                            {emp.productivity}%
                          </span>
                        ) : "–"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Visual Efficiency Bars */}
      {stats && stats.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("eff.comparison.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {stats.filter(s => s.efficiency !== null).map(emp => (
                <div key={emp.userId} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">{emp.userName}</span>
                    <span className={`font-semibold ${
                      (emp.efficiency || 0) >= 100 ? "text-green-600" :
                      (emp.efficiency || 0) >= 80 ? "text-yellow-600" : "text-red-600"
                    }`}>{emp.efficiency}%</span>
                  </div>
                  <div className="h-3 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        (emp.efficiency || 0) >= 100 ? "bg-green-500" :
                        (emp.efficiency || 0) >= 80 ? "bg-yellow-500" : "bg-red-500"
                      }`}
                      style={{ width: `${Math.min(emp.efficiency || 0, 150)}%`, maxWidth: "100%" }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
