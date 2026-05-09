import { useState, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DollarSign, Calculator, Save, Users, Clock, TrendingUp, Loader2
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function SalaryPage() {
  const { t } = useI18n();
  const MONTHS = [
    t("sal.months.jan"), t("sal.months.feb"), t("sal.months.mar"), t("sal.months.apr"), t("sal.months.may"), t("sal.months.jun"),
    t("sal.months.jul"), t("sal.months.aug"), t("sal.months.sep"), t("sal.months.oct"), t("sal.months.nov"), t("sal.months.dec")
  ];

  const now = new Date();
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1));
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  // Form state for salary settings
  const [formEmploymentType, setFormEmploymentType] = useState<string>("stundenlohn");
  const [formHourlyRate, setFormHourlyRate] = useState("");
  const [formMonthlySalary, setFormMonthlySalary] = useState("");
  const [formOvertimeMultiplier, setFormOvertimeMultiplier] = useState("1.25");
  const [formTargetHours, setFormTargetHours] = useState("173.33");
  const [formAhvRate, setFormAhvRate] = useState("5.300");
  const [formAlvRate, setFormAlvRate] = useState("1.100");
  const [formBvgDeduction, setFormBvgDeduction] = useState("0");
  const [formNbuDeduction, setFormNbuDeduction] = useState("0");
  const [formKtgDeduction, setFormKtgDeduction] = useState("0");

  // Queries
  const allSettingsQuery = trpc.bank.listAllSalarySettings.useQuery();
  const staffQuery = trpc.bank.getStaffList.useQuery();

  const monthStr = `${selectedYear}-${selectedMonth.padStart(2, "0")}`;
  const salaryRecordsQuery = trpc.bank.listSalaryRecords.useQuery({ month: monthStr });

  // Mutations
  const saveSettingsMutation = trpc.bank.saveSalarySettings.useMutation();
  const calculateMutation = trpc.bank.calculateSalary.useMutation();

  const staff = staffQuery.data || [];
  const allSettings = allSettingsQuery.data || [];
  const salaryRecords = salaryRecordsQuery.data || [];

  const handleOpenSettings = useCallback((userId: number) => {
    setSelectedUserId(userId);
    const existing = allSettings.find((s: any) => s.settings?.userId === userId);
    const es = existing?.settings;
    if (es) {
      setFormEmploymentType(es.employmentType || "stundenlohn");
      setFormHourlyRate(es.hourlyRate || "");
      setFormMonthlySalary(es.monthlySalary || "");
      setFormOvertimeMultiplier(es.overtimeMultiplier || "1.25");
      setFormTargetHours(es.targetHoursPerMonth || "173.33");
      setFormAhvRate(es.ahvRate || "5.300");
      setFormAlvRate(es.alvRate || "1.100");
      setFormBvgDeduction(es.bvgDeduction || "0");
      setFormNbuDeduction(es.nbuDeduction || "0");
      setFormKtgDeduction(es.ktgDeduction || "0");
    } else {
      setFormEmploymentType("stundenlohn");
      setFormHourlyRate("");
      setFormMonthlySalary("");
      setFormOvertimeMultiplier("1.25");
      setFormTargetHours("173.33");
      setFormAhvRate("5.300");
      setFormAlvRate("1.100");
      setFormBvgDeduction("0");
      setFormNbuDeduction("0");
      setFormKtgDeduction("0");
    }
    setSettingsDialogOpen(true);
  }, [allSettings]);

  const handleSaveSettings = useCallback(async () => {
    if (!selectedUserId) return;
    const today = new Date().toISOString().split("T")[0];
    try {
      await saveSettingsMutation.mutateAsync({
        userId: selectedUserId,
        employmentType: formEmploymentType as "stundenlohn" | "monatslohn",
        hourlyRate: formHourlyRate || undefined,
        monthlySalary: formMonthlySalary || undefined,
        targetHoursPerMonth: formTargetHours,
        overtimeMultiplier: formOvertimeMultiplier,
        ahvRate: formAhvRate,
        alvRate: formAlvRate,
        bvgDeduction: formBvgDeduction,
        nbuDeduction: formNbuDeduction,
        ktgDeduction: formKtgDeduction,
        validFrom: today,
      });
      toast.success(t("sal.toast.settingsSaved"));
      setSettingsDialogOpen(false);
      allSettingsQuery.refetch();
    } catch (err: any) {
      toast.error(t("sal.toast.error") + err.message);
    }
  }, [selectedUserId, formEmploymentType, formHourlyRate, formMonthlySalary, formOvertimeMultiplier, formTargetHours, formAhvRate, formAlvRate, formBvgDeduction, formNbuDeduction, formKtgDeduction, saveSettingsMutation, allSettingsQuery, t]);

  const handleCalculate = useCallback(async (userId: number) => {
    try {
      await calculateMutation.mutateAsync({
        userId,
        month: monthStr,
      });
      toast.success(t("sal.toast.salaryCalculated"));
      salaryRecordsQuery.refetch();
    } catch (err: any) {
      toast.error(t("sal.toast.error") + err.message);
    }
  }, [monthStr, calculateMutation, salaryRecordsQuery, t]);

  const handleCalculateAll = useCallback(async () => {
    let success = 0;
    let errors = 0;
    for (const s of staff) {
      try {
        await calculateMutation.mutateAsync({
          userId: s.id,
          month: monthStr,
        });
        success++;
      } catch {
        errors++;
      }
    }
    toast.success(`${success}${t("sal.toast.salariesCalculated")}${errors > 0 ? `, ${errors}${t("sal.toast.errors")}` : ""}`);
    salaryRecordsQuery.refetch();
  }, [staff, monthStr, calculateMutation, salaryRecordsQuery, t]);

  const formatCHF = (val: string | number | null | undefined) => {
    if (!val) return "CHF 0.00";
    const num = typeof val === "string" ? parseFloat(val) : val;
    return new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" }).format(num);
  };

  const getStaffName = (userId: number) => {
    const s = staff.find((u: any) => u.id === userId);
    return s?.name || `${t("sal.staff.fallbackName")}${userId}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("sal.title")}</h1>
          <p className="text-muted-foreground">{t("sal.subtitle")}</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview">{t("sal.tabs.overview")}</TabsTrigger>
          <TabsTrigger value="settings">{t("sal.tabs.settings")}</TabsTrigger>
        </TabsList>

        {/* Monthly Overview */}
        <TabsContent value="overview" className="space-y-4">
          <div className="flex gap-3 items-end">
            <div>
              <Label>{t("sal.overview.month")}</Label>
              <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m, i) => (
                    <SelectItem key={i} value={String(i + 1)}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t("sal.overview.year")}</Label>
              <Select value={selectedYear} onValueChange={setSelectedYear}>
                <SelectTrigger className="w-[120px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[2024, 2025, 2026, 2027].map(y => (
                    <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleCalculateAll} disabled={calculateMutation.isPending}>
              {calculateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Calculator className="h-4 w-4 mr-2" />}
              {t("sal.overview.calculateAll")}
            </Button>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Users className="h-4 w-4" />
                  <span className="text-sm">{t("sal.cards.staff")}</span>
                </div>
                <p className="text-2xl font-bold">{salaryRecords.length}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <Clock className="h-4 w-4" />
                  <span className="text-sm">{t("sal.cards.totalHours")}</span>
                </div>
                <p className="text-2xl font-bold">
                  {salaryRecords.reduce((sum: number, r: any) => sum + parseFloat(r.workedHours || "0"), 0).toFixed(1)}h
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <DollarSign className="h-4 w-4" />
                  <span className="text-sm">{t("sal.cards.grossSalaries")}</span>
                </div>
                <p className="text-2xl font-bold">
                  {formatCHF(salaryRecords.reduce((sum: number, r: any) => sum + parseFloat(r.grossSalary || "0"), 0))}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                  <TrendingUp className="h-4 w-4" />
                  <span className="text-sm">{t("sal.cards.netSalaries")}</span>
                </div>
                <p className="text-2xl font-bold">
                  {formatCHF(salaryRecords.reduce((sum: number, r: any) => sum + parseFloat(r.netSalary || "0"), 0))}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Salary Table */}
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/50">
                    <tr>
                      <th className="text-left p-3">{t("sal.table.staff")}</th>
                      <th className="text-right p-3">{t("sal.table.hours")}</th>
                      <th className="text-right p-3">{t("sal.table.overtime")}</th>
                      <th className="text-right p-3">{t("sal.table.gross")}</th>
                      <th className="text-right p-3">{t("sal.table.deductions")}</th>
                      <th className="text-right p-3">{t("sal.table.net")}</th>
                      <th className="text-center p-3">{t("sal.table.status")}</th>
                      <th className="text-right p-3">{t("sal.table.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {salaryRecords.length === 0 ? (
                      <tr><td colSpan={8} className="text-center p-8 text-muted-foreground">
                        {t("sal.table.noRecords1")}{MONTHS[parseInt(selectedMonth) - 1]} {selectedYear}{t("sal.table.noRecords2")}
                      </td></tr>
                    ) : salaryRecords.map((rec: any) => (
                      <tr key={rec.id} className="border-b hover:bg-muted/30">
                        <td className="p-3 font-medium">{getStaffName(rec.userId)}</td>
                        <td className="p-3 text-right">{parseFloat(rec.workedHours || "0").toFixed(1)}h</td>
                        <td className="p-3 text-right">
                          {parseFloat(rec.overtimeHours || "0") > 0 ? (
                            <span className="text-orange-600">{parseFloat(rec.overtimeHours).toFixed(1)}h</span>
                          ) : "-"}
                        </td>
                        <td className="p-3 text-right font-mono">{formatCHF(rec.grossSalary)}</td>
                        <td className="p-3 text-right font-mono text-red-600">-{formatCHF(rec.totalDeductions)}</td>
                        <td className="p-3 text-right font-mono font-bold">{formatCHF(rec.netSalary)}</td>
                        <td className="p-3 text-center">
                          {rec.status === "draft" && <Badge variant="outline">{t("sal.status.draft")}</Badge>}
                          {rec.status === "approved" && <Badge className="bg-green-100 text-green-700">{t("sal.status.approved")}</Badge>}
                          {rec.status === "paid" && <Badge className="bg-blue-100 text-blue-700">{t("sal.status.paid")}</Badge>}
                        </td>
                        <td className="p-3 text-right">
                          <Button size="sm" variant="ghost" onClick={() => handleCalculate(rec.userId)} title={t("sal.action.recalculate")}>
                            <Calculator className="h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Salary Settings */}
        <TabsContent value="settings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("sal.settings.title")}</CardTitle>
              <CardDescription>{t("sal.settings.desc")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/50">
                    <tr>
                      <th className="text-left p-3">{t("sal.settingsTable.staff")}</th>
                      <th className="text-left p-3">{t("sal.settingsTable.role")}</th>
                      <th className="text-left p-3">{t("sal.settingsTable.type")}</th>
                      <th className="text-right p-3">{t("sal.settingsTable.hourlyRate")}</th>
                      <th className="text-right p-3">{t("sal.settingsTable.monthlySalary")}</th>
                      <th className="text-right p-3">{t("sal.settingsTable.targetHours")}</th>
                      <th className="text-right p-3">{t("sal.settingsTable.actions")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staff.length === 0 ? (
                      <tr><td colSpan={7} className="text-center p-8 text-muted-foreground">{t("sal.settingsTable.noStaff")}</td></tr>
                    ) : staff.map((s: any) => {
                      const settingsRow = allSettings.find((ss: any) => ss.settings?.userId === s.id);
                      const es = settingsRow?.settings;
                      return (
                        <tr key={s.id} className="border-b hover:bg-muted/30">
                          <td className="p-3 font-medium">{s.name}</td>
                          <td className="p-3"><Badge variant="outline">{s.role}</Badge></td>
                          <td className="p-3">{es?.employmentType === "monatslohn" ? t("sal.settingsTable.typeMonthly") : es?.employmentType === "stundenlohn" ? t("sal.settingsTable.typeHourly") : "-"}</td>
                          <td className="p-3 text-right font-mono">{es?.hourlyRate ? formatCHF(es.hourlyRate) : "-"}</td>
                          <td className="p-3 text-right font-mono">{es?.monthlySalary ? formatCHF(es.monthlySalary) : "-"}</td>
                          <td className="p-3 text-right">{es?.targetHoursPerMonth || "-"}h</td>
                          <td className="p-3 text-right">
                            <Button size="sm" variant="outline" onClick={() => handleOpenSettings(s.id)}>
                              {t("sal.action.edit")}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Settings Dialog */}
      <Dialog open={settingsDialogOpen} onOpenChange={setSettingsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("sal.dialog.title")}</DialogTitle>
            <DialogDescription>
              {selectedUserId ? getStaffName(selectedUserId) : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{t("sal.dialog.employmentType")}</Label>
              <Select value={formEmploymentType} onValueChange={setFormEmploymentType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="stundenlohn">{t("sal.dialog.typeHourly")}</SelectItem>
                  <SelectItem value="monatslohn">{t("sal.dialog.typeMonthly")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t("sal.dialog.hourlyRate")}</Label>
                <Input type="number" step="0.05" value={formHourlyRate} onChange={e => setFormHourlyRate(e.target.value)} placeholder={t("sal.dialog.hourlyRatePlaceholder")} />
              </div>
              <div>
                <Label>{t("sal.dialog.monthlySalary")}</Label>
                <Input type="number" step="0.05" value={formMonthlySalary} onChange={e => setFormMonthlySalary(e.target.value)} placeholder={t("sal.dialog.monthlySalaryPlaceholder")} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t("sal.dialog.targetHours")}</Label>
                <Input type="number" step="0.5" value={formTargetHours} onChange={e => setFormTargetHours(e.target.value)} />
              </div>
              <div>
                <Label>{t("sal.dialog.overtimeMultiplier")}</Label>
                <Input type="number" step="0.05" value={formOvertimeMultiplier} onChange={e => setFormOvertimeMultiplier(e.target.value)} placeholder={t("sal.dialog.overtimeMultiplierPlaceholder")} />
              </div>
            </div>
            <hr />
            <p className="text-sm font-medium">{t("sal.dialog.socialSecurity")}</p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t("sal.dialog.ahv")}</Label>
                <Input type="number" step="0.001" value={formAhvRate} onChange={e => setFormAhvRate(e.target.value)} />
              </div>
              <div>
                <Label>{t("sal.dialog.alv")}</Label>
                <Input type="number" step="0.001" value={formAlvRate} onChange={e => setFormAlvRate(e.target.value)} />
              </div>
              <div>
                <Label>{t("sal.dialog.bvg")}</Label>
                <Input type="number" step="1" value={formBvgDeduction} onChange={e => setFormBvgDeduction(e.target.value)} />
              </div>
              <div>
                <Label>{t("sal.dialog.nbu")}</Label>
                <Input type="number" step="0.01" value={formNbuDeduction} onChange={e => setFormNbuDeduction(e.target.value)} />
              </div>
              <div>
                <Label>{t("sal.dialog.ktg")}</Label>
                <Input type="number" step="0.01" value={formKtgDeduction} onChange={e => setFormKtgDeduction(e.target.value)} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSettingsDialogOpen(false)}>{t("sal.dialog.cancel")}</Button>
            <Button onClick={handleSaveSettings} disabled={saveSettingsMutation.isPending}>
              {saveSettingsMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              {t("sal.dialog.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
