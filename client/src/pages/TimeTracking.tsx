import { useState, useEffect, useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Clock, Play, Square, QrCode, Coffee, Car, Wrench, Briefcase, Sparkles, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { toast } from "sonner";

const ENTRY_TYPE_LABELS: Record<string, { label: "tt.arbeit" | "tt.pause" | "tt.fahrt" | "tt.reinigung" | "tt.verwaltung"; icon: typeof Wrench; color: string }> = {
  arbeit: { label: "tt.arbeit", icon: Wrench, color: "bg-blue-500" },
  pause: { label: "tt.pause", icon: Coffee, color: "bg-amber-500" },
  fahrt: { label: "tt.fahrt", icon: Car, color: "bg-green-500" },
  reinigung: { label: "tt.reinigung", icon: Sparkles, color: "bg-purple-500" },
  verwaltung: { label: "tt.verwaltung", icon: Briefcase, color: "bg-zinc-500" },
};

function formatDuration(ms: number): string {
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}h ${m.toString().padStart(2, "0")}m`;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" });
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString("de-CH", { weekday: "short", day: "2-digit", month: "2-digit" });
}

function getWeekRange(date: Date): { start: number; end: number } {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const start = new Date(d.setDate(diff));
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start: start.getTime(), end: end.getTime() };
}

export default function TimeTracking() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [weekOffset, setWeekOffset] = useState(0);
  const [selectedType, setSelectedType] = useState<string>("arbeit");
  const [description, setDescription] = useState("");
  const [showQr, setShowQr] = useState(false);
  const [showAdmin, setShowAdmin] = useState(false);

  const now = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + weekOffset * 7);
    return d;
  }, [weekOffset]);

  const { start, end } = useMemo(() => getWeekRange(now), [now]);

  const currentEntry = trpc.timeTracking.currentEntry.useQuery();
  const entries = trpc.timeTracking.list.useQuery({ startDate: start, endDate: end });
  const summary = trpc.timeTracking.summary.useQuery({ startDate: start, endDate: end });
  const allEmployees = trpc.timeTracking.allEmployees.useQuery(
    { startDate: start, endDate: end },
    { enabled: showAdmin && (user?.role === "admin" || user?.role === "geschaeftsfuehrer" || user?.role === "werkstattchef" || user?.role === "hr") }
  );

  const clockIn = trpc.timeTracking.clockIn.useMutation({
    onSuccess: () => {
      currentEntry.refetch();
      entries.refetch();
      toast.success(t("tt.clockInSuccess"));
    },
    onError: (err) => toast.error(err.message),
  });

  const clockOut = trpc.timeTracking.clockOut.useMutation({
    onSuccess: () => {
      currentEntry.refetch();
      entries.refetch();
      summary.refetch();
      toast.success(t("tt.clockOutSuccess"));
    },
    onError: (err) => toast.error(err.message),
  });

  const switchTask = trpc.timeTracking.switchTask.useMutation({
    onSuccess: () => {
      currentEntry.refetch();
      entries.refetch();
      toast.success(t("tt.taskSwitched"));
    },
  });

  const generateQr = trpc.timeTracking.generateQrToken.useMutation({
    onSuccess: () => setShowQr(true),
  });

  const isRunning = !!currentEntry.data;
  const runningDuration = isRunning ? Date.now() - currentEntry.data!.startTime : 0;

  // Live timer
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  const liveDuration = isRunning ? Date.now() - currentEntry.data!.startTime : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("tt.title")}</h1>
          <p className="text-muted-foreground">{t("tt.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          {(user?.role === "admin" || user?.role === "geschaeftsfuehrer" || user?.role === "werkstattchef" || user?.role === "hr") && (
            <Button variant="outline" size="sm" onClick={() => setShowAdmin(!showAdmin)}>
              <Users className="h-4 w-4 mr-2" />
              {showAdmin ? t("tt.myTimes") : t("tt.allEmployeesBtn")}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => generateQr.mutate({})}>
            <QrCode className="h-4 w-4 mr-2" />
            {t("tt.qrCodeBtn")}
          </Button>
        </div>
      </div>

      {/* Clock In/Out Card */}
      <Card className={isRunning ? "border-blue-500 bg-blue-50/50 dark:bg-blue-950/20" : ""}>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            {/* Timer Display */}
            <div className="flex flex-col items-center gap-2">
              <div className={`text-5xl font-mono font-bold tabular-nums ${isRunning ? "text-blue-600" : "text-muted-foreground"}`}>
                {formatDuration(liveDuration)}
              </div>
              {isRunning && currentEntry.data && (
                <div className="flex items-center gap-2">
                  <Badge variant="secondary" className={ENTRY_TYPE_LABELS[currentEntry.data.entryType]?.color + " text-white"}>
                    {ENTRY_TYPE_LABELS[currentEntry.data.entryType] ? t(ENTRY_TYPE_LABELS[currentEntry.data.entryType].label) : ""}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    {t("tt.since")} {formatTime(currentEntry.data.startTime)}
                  </span>
                </div>
              )}
            </div>

            {/* Controls */}
            <div className="flex flex-col gap-3 flex-1">
              {!isRunning ? (
                <>
                  <div className="flex gap-2">
                    <Select value={selectedType} onValueChange={setSelectedType}>
                      <SelectTrigger className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(ENTRY_TYPE_LABELS).map(([key, { label }]) => (
                          <SelectItem key={key} value={key}>{t(label)}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Input
                      placeholder={t("tt.descriptionPlaceholder")}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="flex-1"
                    />
                  </div>
                  <Button
                    size="lg"
                    className="h-14 text-lg bg-green-600 hover:bg-green-700"
                    onClick={() => clockIn.mutate({ entryType: selectedType as any, description: description || undefined })}
                    disabled={clockIn.isPending}
                  >
                    <Play className="h-6 w-6 mr-2" />
                    {t("tt.clockInBtn")}
                  </Button>
                </>
              ) : (
                <>
                  <div className="flex gap-2 flex-wrap">
                    {Object.entries(ENTRY_TYPE_LABELS).map(([key, { label, icon: Icon, color }]) => (
                      <Button
                        key={key}
                        variant={currentEntry.data?.entryType === key ? "default" : "outline"}
                        size="sm"
                        onClick={() => {
                          if (currentEntry.data?.entryType !== key) {
                            switchTask.mutate({ entryType: key as any });
                          }
                        }}
                        disabled={switchTask.isPending}
                      >
                        <Icon className="h-4 w-4 mr-1" />
                        {t(label)}
                      </Button>
                    ))}
                  </div>
                  <Button
                    size="lg"
                    variant="destructive"
                    className="h-14 text-lg"
                    onClick={() => clockOut.mutate({})}
                    disabled={clockOut.isPending}
                  >
                    <Square className="h-6 w-6 mr-2" />
                    {t("tt.clockOutBtn")}
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Week Summary */}
      {summary.data && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold">{formatDuration(summary.data.totalMinutes * 60000)}</div>
              <div className="text-sm text-muted-foreground">{t("tt.totalTime")}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold">{formatDuration(summary.data.arbeitMinutes * 60000)}</div>
              <div className="text-sm text-muted-foreground">{t("tt.productive")}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold">{summary.data.entryCount}</div>
              <div className="text-sm text-muted-foreground">{t("tt.entries")}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold">
                {summary.data.productivity > 0 ? `${summary.data.productivity}%` : "–"}
              </div>
              <div className="text-sm text-muted-foreground">{t("tt.productivity")}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Week Navigation */}
      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" onClick={() => setWeekOffset(w => w - 1)}>
          <ChevronLeft className="h-4 w-4 mr-1" /> {t("tt.prevWeek")}
        </Button>
        <span className="text-sm font-medium">
          {new Date(start).toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit" })} – {new Date(end - 1).toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" })}
        </span>
        <Button variant="outline" size="sm" onClick={() => setWeekOffset(w => w + 1)} disabled={weekOffset >= 0}>
          {t("tt.nextWeek")} <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>

      {/* Admin: All Employees Overview */}
      {showAdmin && allEmployees.data && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t("tt.employeeOverview")}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 px-3">{t("tt.employee")}</th>
                    <th className="text-right py-2 px-3">{t("tt.totalTime")}</th>
                    <th className="text-right py-2 px-3">{t("tt.productive")}</th>
                    <th className="text-right py-2 px-3">{t("tt.entries")}</th>
                    <th className="text-center py-2 px-3">{t("tt.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {allEmployees.data.map((emp) => (
                    <tr key={emp.userId} className="border-b last:border-0">
                      <td className="py-2 px-3 font-medium">{emp.userName}</td>
                      <td className="py-2 px-3 text-right">{formatDuration(emp.totalMinutes * 60000)}</td>
                      <td className="py-2 px-3 text-right">{formatDuration(emp.arbeitMinutes * 60000)}</td>
                      <td className="py-2 px-3 text-right">{emp.entryCount}</td>
                      <td className="py-2 px-3 text-center">
                        {emp.isRunning ? (
                          <Badge className="bg-green-500 text-white">{t("tt.active")}</Badge>
                        ) : (
                          <Badge variant="secondary">{t("tt.offline")}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Time Entries List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t("tt.timeEntries")}</CardTitle>
        </CardHeader>
        <CardContent>
          {entries.isLoading ? (
            <div className="text-center py-8 text-muted-foreground">{t("tt.loading")}</div>
          ) : !entries.data?.length ? (
            <div className="text-center py-8 text-muted-foreground">{t("tt.noEntries")}</div>
          ) : (
            <div className="space-y-2">
              {entries.data.map((entry) => {
                const typeInfo = ENTRY_TYPE_LABELS[entry.entryType] || ENTRY_TYPE_LABELS.arbeit;
                const duration = entry.endTime
                  ? (entry.endTime - entry.startTime) - entry.breakMinutes * 60000
                  : Date.now() - entry.startTime;
                return (
                  <div key={entry.id} className="flex items-center gap-3 p-3 rounded-lg border bg-card">
                    <div className={`w-2 h-10 rounded-full ${typeInfo.color}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{t(typeInfo.label)}</span>
                        {entry.isQrScan && <Badge variant="outline" className="text-xs">QR</Badge>}
                        {!entry.endTime && <Badge className="bg-green-500 text-white text-xs">{t("tt.running")}</Badge>}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatDate(entry.startTime)} · {formatTime(entry.startTime)}
                        {entry.endTime ? ` – ${formatTime(entry.endTime)}` : " – ..."}
                        {entry.description && ` · ${entry.description}`}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-medium text-sm">{formatDuration(duration)}</div>
                      {entry.breakMinutes > 0 && (
                        <div className="text-xs text-muted-foreground">{t("tt.break")} {entry.breakMinutes}m</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* QR Code Dialog */}
      <Dialog open={showQr} onOpenChange={setShowQr}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("tt.qrTitle")}</DialogTitle>
          </DialogHeader>
          <div className="text-center py-4">
            {generateQr.data ? (
              <div className="space-y-4">
                <div className="p-6 bg-white rounded-xl inline-block">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(generateQr.data.token)}`}
                    alt="QR Code"
                    className="w-48 h-48"
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  {t("tt.qrScanText1")}
                  <br />{t("tt.qrScanText2")}
                </p>
                <p className="text-xs font-medium">{generateQr.data.userName}</p>
              </div>
            ) : (
              <p>{t("tt.qrGenerating")}</p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
