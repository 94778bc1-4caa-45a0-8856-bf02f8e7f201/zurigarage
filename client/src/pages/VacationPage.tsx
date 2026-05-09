import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Palmtree, Plus, Settings, RefreshCw, Users, Calendar } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function VacationPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [editUserId, setEditUserId] = useState<number | null>(null);
  const [editEntitlement, setEditEntitlement] = useState("20");
  const [editCarryOver, setEditCarryOver] = useState("0");
  const [editAdditional, setEditAdditional] = useState("0");
  const [editAdjustment, setEditAdjustment] = useState("0");
  const [editAdjustmentNote, setEditAdjustmentNote] = useState("");

  const balancesQuery = trpc.dunning.listVacationBalances.useQuery({ year });

  const upsertBalance = trpc.dunning.upsertVacationBalance.useMutation({
    onSuccess: () => {
      toast.success(t("vac.balanceUpdated"));
      balancesQuery.refetch();
      setShowEditDialog(false);
    },
    onError: (err: any) => toast.error(err.message),
  });

  const initBalances = trpc.dunning.initVacationBalancesForYear.useMutation({
    onSuccess: (data: any) => {
      toast.success(t("vac.balancesInitialized").replace("{year}", String(year)));
      balancesQuery.refetch();
    },
    onError: (err: any) => toast.error(err.message),
  });

  const yearOptions = useMemo(() => {
    const years = [];
    for (let y = currentYear - 2; y <= currentYear + 1; y++) years.push(y);
    return years;
  }, [currentYear]);

  const openEdit = (item: any) => {
    setEditUserId(item.balance.userId);
    setEditEntitlement(String(item.balance.entitlement));
    setEditCarryOver(String(item.balance.carryOver));
    setEditAdditional(String(item.balance.additionalDays));
    setEditAdjustment(String(item.balance.adjustment));
    setEditAdjustmentNote("");
    setShowEditDialog(true);
  };

  const isHR = user?.role === "hr" || user?.role === "admin" || user?.role === "geschaeftsfuehrer";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Palmtree className="h-6 w-6 text-green-500" />
            {t("vac.title")}
          </h1>
          <p className="text-muted-foreground mt-1">{t("vac.subtitle")}</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
            <SelectTrigger className="w-[120px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map(y => (
                <SelectItem key={y} value={String(y)}>{y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {isHR && (
            <Button
              variant="outline"
              onClick={() => initBalances.mutate({ year, defaultEntitlement: 20 })}
              disabled={initBalances.isPending}
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              {t("vac.initBalances")}
            </Button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      {balancesQuery.data && balancesQuery.data.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground">{t("vac.employees")}</div>
              <div className="text-2xl font-bold">{balancesQuery.data.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground">{t("vac.totalEntitlement")}</div>
              <div className="text-2xl font-bold">
                {balancesQuery.data.reduce((sum: number, b: any) => sum + b.totalEntitlement, 0)} {t("vac.days")}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground">{t("vac.totalUsed")}</div>
              <div className="text-2xl font-bold">
                {balancesQuery.data.reduce((sum: number, b: any) => sum + b.usedDays, 0)} {t("vac.days")}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="text-sm text-muted-foreground">{t("vac.totalRemaining")}</div>
              <div className="text-2xl font-bold text-green-600">
                {balancesQuery.data.reduce((sum: number, b: any) => sum + b.remainingDays, 0)} {t("vac.days")}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Employee Vacation Balances */}
      {balancesQuery.isLoading ? (
        <Card><CardContent className="p-8 text-center text-muted-foreground">{t("vac.loading")}</CardContent></Card>
      ) : !balancesQuery.data?.length ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Users className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
            <div className="text-lg font-medium">{t("vac.noBalances")} {year}</div>
            <p className="text-muted-foreground mt-1">
              {t("vac.noBalancesDesc")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {balancesQuery.data.map((item: any) => {
            const percentage = item.totalEntitlement > 0
              ? Math.min(100, Math.round((item.usedDays / item.totalEntitlement) * 100))
              : 0;
            const isOverused = item.remainingDays < 0;

            return (
              <Card key={item.balance.id} className={isOverused ? "border-red-500/50" : ""}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-green-500/10 flex items-center justify-center">
                        <span className="text-sm font-bold text-green-600">
                          {item.user.name?.charAt(0)?.toUpperCase() || "?"}
                        </span>
                      </div>
                      <div>
                        <div className="font-medium">{item.user.name}</div>
                        <div className="text-xs text-muted-foreground capitalize">{item.user.role}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="text-right">
                        <div className="text-sm text-muted-foreground">{t("vac.remaining")}</div>
                        <div className={`text-xl font-bold ${isOverused ? "text-red-500" : "text-green-600"}`}>
                          {item.remainingDays} {t("vac.days")}
                        </div>
                      </div>
                      {isHR && (
                        <Button size="sm" variant="outline" onClick={() => openEdit(item)}>
                          <Settings className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <Progress value={percentage} className="h-2 mb-2" />

                  <div className="flex items-center gap-6 text-sm text-muted-foreground">
                    <span>{t("vac.entitlement")} <strong className="text-foreground">{item.balance.entitlement}</strong></span>
                    {item.balance.carryOver > 0 && (
                      <span>{t("vac.carryOver")} <strong className="text-foreground">+{item.balance.carryOver}</strong></span>
                    )}
                    {item.balance.additionalDays > 0 && (
                      <span>{t("vac.additional")} <strong className="text-foreground">+{item.balance.additionalDays}</strong></span>
                    )}
                    {item.balance.adjustment !== 0 && (
                      <span>{t("vac.adjustment")} <strong className="text-foreground">{item.balance.adjustment > 0 ? "+" : ""}{item.balance.adjustment}</strong></span>
                    )}
                    <span>{t("vac.total")} <strong className="text-foreground">{item.totalEntitlement}</strong></span>
                    <span>{t("vac.used")} <strong className="text-foreground">{item.usedDays}</strong></span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Vacation Balance Dialog */}
      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("vac.editBalance")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium">{t("vac.entitlementDays")}</label>
                <Input type="number" value={editEntitlement} onChange={e => setEditEntitlement(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">{t("vac.carryOverPrevYear")}</label>
                <Input type="number" value={editCarryOver} onChange={e => setEditCarryOver(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">{t("vac.additionalDays")}</label>
                <Input type="number" value={editAdditional} onChange={e => setEditAdditional(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">{t("vac.adjustmentPlusMinus")}</label>
                <Input type="number" value={editAdjustment} onChange={e => setEditAdjustment(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">{t("vac.adjustmentNote")}</label>
              <Input value={editAdjustmentNote} onChange={e => setEditAdjustmentNote(e.target.value)} placeholder={t("vac.adjustmentReason")} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditDialog(false)}>{t("vac.cancel")}</Button>
            <Button
              onClick={() => {
                if (editUserId) {
                  upsertBalance.mutate({
                    userId: editUserId,
                    year,
                    entitlement: Number(editEntitlement),
                    carryOver: Number(editCarryOver),
                    additionalDays: Number(editAdditional),
                    adjustment: Number(editAdjustment),
                    adjustmentNote: editAdjustmentNote || undefined,
                  });
                }
              }}
              disabled={upsertBalance.isPending}
            >
              {upsertBalance.isPending ? t("vac.saving") : t("vac.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
