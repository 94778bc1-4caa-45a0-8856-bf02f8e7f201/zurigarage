import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n";
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import {
  ClipboardList, ChevronLeft, ChevronRight, Filter, RefreshCw,
  Activity, Users, Calendar, Download, TrendingUp, Clock, User,
  BarChart3, ArrowUpRight, ArrowDownRight, Minus
} from "lucide-react";

// ─── Action Labels ──────────────────────────────────────────────────────
const ACTION_LABELS: Record<string, { label: string; color: string; icon?: string }> = {
  buchung_erstellt: { label: "aal.action_buchung_erstellt", color: "bg-green-500/10 text-green-700" },
  buchung_storniert_kunde: { label: "aal.action_buchung_storniert_kunde", color: "bg-red-500/10 text-red-700" },
  buchung_storniert_admin: { label: "aal.action_buchung_storniert_admin", color: "bg-red-500/10 text-red-700" },
  buchung_storniert_kollision: { label: "aal.action_buchung_storniert_kollision", color: "bg-red-500/10 text-red-700" },
  buchung_verschoben: { label: "aal.action_buchung_verschoben", color: "bg-amber-500/10 text-amber-700" },
  buchung_status_completed: { label: "aal.action_buchung_status_completed", color: "bg-blue-500/10 text-blue-700" },
  buchung_status_confirmed: { label: "aal.action_buchung_status_confirmed", color: "bg-green-500/10 text-green-700" },
  rolle_geaendert: { label: "aal.action_rolle_geaendert", color: "bg-purple-500/10 text-purple-700" },
  benutzer_entfernt: { label: "aal.action_benutzer_entfernt", color: "bg-red-500/10 text-red-700" },
  berechtigungen_geaendert: { label: "aal.action_berechtigungen_geaendert", color: "bg-purple-500/10 text-purple-700" },
  einladung_widerrufen: { label: "aal.action_einladung_widerrufen", color: "bg-orange-500/10 text-orange-700" },
  einladung_angenommen: { label: "aal.action_einladung_angenommen", color: "bg-green-500/10 text-green-700" },
  staff_registriert: { label: "aal.action_staff_registriert", color: "bg-green-500/10 text-green-700" },
  nachricht_gesendet: { label: "aal.action_nachricht_gesendet", color: "bg-blue-500/10 text-blue-700" },
  email_gesendet: { label: "aal.action_email_gesendet", color: "bg-blue-500/10 text-blue-700" },
  kampagne_erstellt: { label: "aal.action_kampagne_erstellt", color: "bg-indigo-500/10 text-indigo-700" },
  kampagne_gesendet: { label: "aal.action_kampagne_gesendet", color: "bg-indigo-500/10 text-indigo-700" },
  kampagne_abgebrochen: { label: "aal.action_kampagne_abgebrochen", color: "bg-orange-500/10 text-orange-700" },
  kunde_angelegt: { label: "aal.action_kunde_angelegt", color: "bg-green-500/10 text-green-700" },
  kunde_bearbeitet: { label: "aal.action_kunde_bearbeitet", color: "bg-amber-500/10 text-amber-700" },
  kunde_geloescht: { label: "aal.action_kunde_geloescht", color: "bg-red-500/10 text-red-700" },
  kunden_importiert: { label: "aal.action_kunden_importiert", color: "bg-blue-500/10 text-blue-700" },
  clockIn: { label: "aal.action_clockIn", color: "bg-green-500/10 text-green-700" },
  clockOut: { label: "aal.action_clockOut", color: "bg-orange-500/10 text-orange-700" },
  rela_bestellung: { label: "aal.action_rela_bestellung", color: "bg-blue-500/10 text-blue-700" },
  rela_order: { label: "aal.action_rela_order", color: "bg-blue-500/10 text-blue-700" },
  rela_auto_order: { label: "aal.action_rela_auto_order", color: "bg-cyan-500/10 text-cyan-700" },
  rela_search: { label: "aal.action_rela_search", color: "bg-zinc-500/10 text-zinc-700" },
  rela_details: { label: "aal.action_rela_details", color: "bg-zinc-500/10 text-zinc-700" },
  rela_test: { label: "aal.action_rela_test", color: "bg-zinc-500/10 text-zinc-700" },
  rela_trigger: { label: "aal.action_rela_trigger", color: "bg-cyan-500/10 text-cyan-700" },
  rela_password_change: { label: "aal.action_rela_password_change", color: "bg-amber-500/10 text-amber-700" },
  rela_public_lookup: { label: "aal.action_rela_public_lookup", color: "bg-zinc-500/10 text-zinc-700" },
  social_post_erstellt: { label: "aal.action_social_post_erstellt", color: "bg-pink-500/10 text-pink-700" },
  social_post_veroeffentlicht: { label: "aal.action_social_post_veroeffentlicht", color: "bg-pink-500/10 text-pink-700" },
  social_post_api_veroeffentlicht: { label: "aal.action_social_post_api_veroeffentlicht", color: "bg-pink-500/10 text-pink-700" },
  social_post_plattform_veroeffentlicht: { label: "aal.action_social_post_plattform_veroeffentlicht", color: "bg-pink-500/10 text-pink-700" },
  social_post_aktualisiert: { label: "aal.action_social_post_aktualisiert", color: "bg-pink-500/10 text-pink-700" },
  social_post_geloescht: { label: "aal.action_social_post_geloescht", color: "bg-red-500/10 text-red-700" },
  create_bank_account: { label: "aal.action_create_bank_account", color: "bg-emerald-500/10 text-emerald-700" },
  update_bank_account: { label: "aal.action_update_bank_account", color: "bg-amber-500/10 text-amber-700" },
  delete_bank_account: { label: "aal.action_delete_bank_account", color: "bg-red-500/10 text-red-700" },
  force_password_reset: { label: "aal.action_force_password_reset", color: "bg-red-500/10 text-red-700" },
  unlock_account: { label: "aal.action_unlock_account", color: "bg-green-500/10 text-green-700" },
  neu: { label: "aal.action_neu", color: "bg-green-500/10 text-green-700" },
  start: { label: "aal.action_start", color: "bg-blue-500/10 text-blue-700" },
  stop: { label: "aal.action_stop", color: "bg-orange-500/10 text-orange-700" },
};

const ENTITY_LABELS: Record<string, string> = {
  appointment: "aal.entity_appointment",
  user: "aal.entity_user",
  invitation: "aal.entity_invitation",
  message: "aal.entity_message",
  campaign: "aal.entity_campaign",
  customer: "aal.entity_customer",
  rela: "aal.entity_rela",
  social: "aal.entity_social",
  bank: "aal.entity_bank",
  security: "aal.entity_security",
};

const PAGE_SIZE = 30;

function formatDate(d: string | Date) {
  const date = new Date(d);
  return date.toLocaleDateString("de-CH", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateShort(d: string | Date) {
  const date = new Date(d);
  return date.toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function getActionBadge(action: string, t: any) {
  const info = ACTION_LABELS[action];
  if (info) {
    return <Badge variant="outline" className={info.color}>{t(info.label)}</Badge>;
  }
  return <Badge variant="outline">{action}</Badge>;
}

function getRelativeTime(d: string | Date, t: any): string {
  const now = new Date();
  const date = new Date(d);
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return t("aal.time_just_now");
  if (diffMin < 60) return t("aal.time_mins_ago").replace("{mins}", diffMin.toString());
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return t("aal.time_hours_ago").replace("{hours}", diffH.toString());
  const diffD = Math.floor(diffH / 24);
  if (diffD < 7) return t("aal.time_days_ago").replace("{days}", diffD.toString()).replace("{suffix}", diffD > 1 ? "en" : "");
  return formatDateShort(d);
}

// ─── Stats Cards ──────────────────────────────────────────────────────
function StatsOverview() {
  const { t } = useI18n();
  const { data: stats, isLoading } = trpc.activityLog.stats.useQuery();

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}><CardContent className="pt-4 pb-4"><div className="h-16 bg-muted animate-pulse rounded" /></CardContent></Card>
        ))}
      </div>
    );
  }

  const statCards = [
    { label: t("aal.stats_today"), value: stats?.today ?? 0, icon: Clock, color: "text-blue-600" },
    { label: t("aal.stats_this_week"), value: stats?.thisWeek ?? 0, icon: Calendar, color: "text-green-600" },
    { label: t("aal.stats_this_month"), value: stats?.thisMonth ?? 0, icon: TrendingUp, color: "text-amber-600" },
    { label: t("aal.stats_total"), value: stats?.total ?? 0, icon: Activity, color: "text-purple-600" },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground font-medium">{s.label}</p>
                  <p className="text-2xl font-bold mt-1">{s.value.toLocaleString("de-CH")}</p>
                </div>
                <div className={`p-2 rounded-lg bg-muted ${s.color}`}>
                  <s.icon className="h-5 w-5" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Top Users & Top Actions this week */}
      {(stats?.topUsers?.length || stats?.recentActions?.length) ? (
        <div className="grid md:grid-cols-2 gap-4">
          {stats?.topUsers && stats.topUsers.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  {t("aal.top_users")}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="space-y-2">
                  {stats.topUsers.slice(0, 5).map((u, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                          {i + 1}
                        </div>
                        <span className="truncate">{u.userName || t("aal.system")}</span>
                      </div>
                      <Badge variant="secondary" className="text-xs">{u.count}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
          {stats?.recentActions && stats.recentActions.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <BarChart3 className="h-4 w-4" />
                  {t("aal.top_actions")}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <div className="space-y-2">
                  {stats.recentActions.slice(0, 5).map((a, i) => (
                    <div key={i} className="flex items-center justify-between text-sm">
                      <span className="truncate">{ACTION_LABELS[a.action] ? t(ACTION_LABELS[a.action].label as any) : a.action}</span>
                      <Badge variant="secondary" className="text-xs">{a.count}</Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      ) : null}
    </div>
  );
}

// ─── Log List (shared between tabs) ──────────────────────────────────
function LogList({ logs, isLoading, page, totalPages, onPageChange }: {
  logs: any[];
  isLoading: boolean;
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
}) {
  const { t } = useI18n();
  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
        ))}
      </div>
    );
  }

  if (!logs.length) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <ClipboardList className="h-12 w-12 mx-auto mb-4 opacity-30" />
        <p>{t("aal.no_activities")}</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-2">
        {logs.map((log: any) => (
          <div
            key={log.id}
            className="flex items-start gap-4 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                {getActionBadge(log.action, t)}
                {log.entityType && (
                  <Badge variant="secondary" className="text-xs">
                    {ENTITY_LABELS[log.entityType] ? t(ENTITY_LABELS[log.entityType] as any) : log.entityType}
                    {log.entityId ? ` #${log.entityId}` : ""}
                  </Badge>
                )}
              </div>
              <p className="text-sm">{log.description}</p>
              <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                <span title={formatDate(log.createdAt)}>{getRelativeTime(log.createdAt, t)}</span>
                {log.userName && (
                  <span className="flex items-center gap-1">
                    <User className="h-3 w-3" />
                    {log.userName}
                  </span>
                )}
                {log.ipAddress && <span>{t("aal.ip_label")}{log.ipAddress}</span>}
              </div>
            </div>
          </div>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6 pt-4 border-t">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(Math.max(0, page - 1))}
            disabled={page === 0}
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            {t("aal.btn_back")}
          </Button>
          <span className="text-sm text-muted-foreground">
            {t("aal.page_info").replace("{page}", String(page + 1)).replace("{total}", String(totalPages))}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(Math.min(totalPages - 1, page + 1))}
            disabled={page >= totalPages - 1}
          >
            {t("aal.btn_next")}
            <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      )}
    </>
  );
}

// ─── User Activity Detail ────────────────────────────────────────────
function UserActivityDetail({ userId }: { userId: number }) {
  const { t } = useI18n();
  const { data, isLoading } = trpc.activityLog.userSummary.useQuery({ userId });

  if (isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
        ))}
      </div>
    );
  }

  if (!data) return <p className="text-muted-foreground text-center py-8">{t("aal.no_data")}</p>;

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground">{t("aal.summary_total_actions")}</p>
            <p className="text-2xl font-bold">{data.totalActions}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-4">
            <p className="text-xs text-muted-foreground">{t("aal.summary_last_active")}</p>
            <p className="text-lg font-semibold">
              {data.lastActive ? getRelativeTime(data.lastActive, t) : t("aal.summary_never")}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Daily Activity (last 30 days) */}
      {data.dailyActivity.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">{t("aal.daily_activity_title")}</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex items-end gap-1 h-20">
              {data.dailyActivity.slice().reverse().map((d, i) => {
                const maxCount = Math.max(...data.dailyActivity.map((x) => x.count), 1);
                const height = Math.max(4, (d.count / maxCount) * 100);
                return (
                  <div
                    key={i}
                    className="flex-1 bg-primary/60 rounded-t hover:bg-primary transition-colors"
                    style={{ height: `${height}%` }}
                    title={`${d.date}: ${d.count} ${t("aal.actions_count")}`}
                  />
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Action Breakdown */}
      {data.actionBreakdown.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">{t("aal.action_breakdown_title")}</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2">
              {data.actionBreakdown.map((a, i) => {
                const maxCount = data.actionBreakdown[0]?.count || 1;
                const pct = Math.round((a.count / maxCount) * 100);
                return (
                  <div key={i} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span>{ACTION_LABELS[a.action] ? t(ACTION_LABELS[a.action].label as any) : a.action}</span>
                      <span className="text-muted-foreground">{a.count}</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary/60 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Logs */}
      {data.recentLogs.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">{t("aal.recent_logs_title")}</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2">
              {data.recentLogs.map((log: any) => (
                <div key={log.id} className="flex items-start gap-3 p-2 rounded border bg-card">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      {getActionBadge(log.action, t)}
                    </div>
                    <p className="text-xs text-muted-foreground">{log.description}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{formatDate(log.createdAt)}</p>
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

// ─── Main Component ──────────────────────────────────────────────────
export default function AdminActivityLog() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState("protokoll");
  const [page, setPage] = useState(0);
  const [actionFilter, setActionFilter] = useState<string>("all");
  const [entityFilter, setEntityFilter] = useState<string>("all");
  const [userFilter, setUserFilter] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  const { data: users } = trpc.users.list.useQuery();
  const { data: actions } = trpc.activityLog.actions.useQuery();

  const queryInput = useMemo(() => ({
    limit: PAGE_SIZE,
    offset: page * PAGE_SIZE,
    ...(actionFilter !== "all" ? { action: actionFilter } : {}),
    ...(entityFilter !== "all" ? { entityType: entityFilter } : {}),
    ...(userFilter !== "all" ? { userId: Number(userFilter) } : {}),
    ...(dateFrom ? { dateFrom: new Date(dateFrom + "T00:00:00") } : {}),
    ...(dateTo ? { dateTo: new Date(dateTo + "T23:59:59") } : {}),
  }), [page, actionFilter, entityFilter, userFilter, dateFrom, dateTo]);

  const { data, isLoading, refetch } = trpc.activityLog.list.useQuery(queryInput);
  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 0;

  const handleExportCSV = () => {
    if (!data?.logs.length) return;
    const headers = t("aal.export_headers").split(", ");
    const rows = data.logs.map((log: any) => [
      formatDate(log.createdAt),
      log.userName || t("aal.system"),
      ACTION_LABELS[log.action] ? t(ACTION_LABELS[log.action].label as any) : log.action,
      `"${(log.description || "").replace(/"/g, '""')}"`,
      ENTITY_LABELS[log.entityType] ? t(ENTITY_LABELS[log.entityType] as any) : log.entityType || "",
      log.entityId || "",
      log.ipAddress || "",
    ]);
    const csv = [headers.join(";"), ...rows.map((r) => r.join(";"))].join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${t("aal.export_filename")}${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setActionFilter("all");
    setEntityFilter("all");
    setUserFilter("all");
    setDateFrom("");
    setDateTo("");
    setPage(0);
  };

  const hasActiveFilters = actionFilter !== "all" || entityFilter !== "all" || userFilter !== "all" || dateFrom || dateTo;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <ClipboardList className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t("aal.title")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("aal.subtitle")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCSV} disabled={!data?.logs.length}>
            <Download className="h-4 w-4 mr-2" />
            {t("aal.btn_export_csv")}
          </Button>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            {t("aal.btn_refresh")}
          </Button>
        </div>
      </div>

      {/* Stats Overview */}
      <StatsOverview />

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="protokoll" className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4" />
            {t("aal.tab_log")}
          </TabsTrigger>
          <TabsTrigger value="benutzer" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            {t("aal.tab_users")}
          </TabsTrigger>
        </TabsList>

        {/* ─── Tab 1: Gesamtprotokoll ─────────────────────────────── */}
        <TabsContent value="protokoll" className="space-y-4 mt-4">
          {/* Filters */}
          <Card>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <Filter className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">{t("aal.filter_label")}</span>
                </div>
                <Select value={userFilter} onValueChange={(v) => { setUserFilter(v); setPage(0); }}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder={t("aal.filter_all_users")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("aal.filter_all_users")}</SelectItem>
                    {users?.map((u: any) => (
                      <SelectItem key={u.id} value={String(u.id)}>
                        {u.name || t("aal.filter_user_fallback").replace("{id}", String(u.id))}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={actionFilter} onValueChange={(v) => { setActionFilter(v); setPage(0); }}>
                  <SelectTrigger className="w-[220px]">
                    <SelectValue placeholder={t("aal.filter_all_actions")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("aal.filter_all_actions")}</SelectItem>
                    {actions?.map((a) => (
                      <SelectItem key={a} value={a}>
                        {ACTION_LABELS[a]?.label || a}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={entityFilter} onValueChange={(v) => { setEntityFilter(v); setPage(0); }}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder={t("aal.filter_all_entities")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t("aal.filter_all_entities")}</SelectItem>
                    <SelectItem value="appointment">{t("aal.filter_entity_appointments")}</SelectItem>
                    <SelectItem value="user">{t("aal.filter_entity_users")}</SelectItem>
                    <SelectItem value="invitation">{t("aal.filter_entity_invitations")}</SelectItem>
                    <SelectItem value="message">{t("aal.filter_entity_messages")}</SelectItem>
                    <SelectItem value="campaign">{t("aal.filter_entity_campaigns")}</SelectItem>
                    <SelectItem value="customer">{t("aal.filter_entity_customers")}</SelectItem>
                    <SelectItem value="rela">{t("aal.filter_entity_rela")}</SelectItem>
                    <SelectItem value="social">{t("aal.filter_entity_social")}</SelectItem>
                    <SelectItem value="bank">{t("aal.filter_entity_bank")}</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex items-center gap-2">
                  <Input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => { setDateFrom(e.target.value); setPage(0); }}
                    className="w-[150px]"
                    placeholder={t("aal.filter_from")}
                  />
                  <span className="text-muted-foreground">–</span>
                  <Input
                    type="date"
                    value={dateTo}
                    onChange={(e) => { setDateTo(e.target.value); setPage(0); }}
                    className="w-[150px]"
                    placeholder={t("aal.filter_to")}
                  />
                </div>
                {hasActiveFilters && (
                  <Button variant="ghost" size="sm" onClick={resetFilters}>
                    {t("aal.btn_reset_filters")}
                  </Button>
                )}
                <span className="text-sm text-muted-foreground ml-auto">
                  {t("aal.entries_count").replace("{count}", String(data?.total ?? 0))}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Activity List */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t("aal.log_title")}</CardTitle>
            </CardHeader>
            <CardContent>
              <LogList
                logs={data?.logs || []}
                isLoading={isLoading}
                page={page}
                totalPages={totalPages}
                onPageChange={setPage}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ─── Tab 2: Benutzer-Aktivitäten ────────────────────────── */}
        <TabsContent value="benutzer" className="mt-4">
          <div className="grid md:grid-cols-3 gap-4">
            {/* User List */}
            <Card className="md:col-span-1">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  {t("aal.users_title")}
                </CardTitle>
                <CardDescription>{t("aal.users_desc")}</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                {!users?.length ? (
                  <p className="text-sm text-muted-foreground text-center py-4">{t("aal.no_users")}</p>
                ) : (
                  <div className="space-y-1 max-h-[600px] overflow-y-auto">
                    {users.map((u: any) => (
                      <button
                        key={u.id}
                        onClick={() => setSelectedUserId(u.id)}
                        className={`w-full text-left p-3 rounded-lg border transition-colors ${
                          selectedUserId === u.id
                            ? "bg-primary/10 border-primary/30"
                            : "hover:bg-muted border-transparent"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                            {(u.name || "?")[0].toUpperCase()}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{u.name || t("aal.unknown_user")}</p>
                            <p className="text-xs text-muted-foreground">{u.role}</p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* User Detail */}
            <div className="md:col-span-2">
              {selectedUserId ? (
                <UserActivityDetail userId={selectedUserId} />
              ) : (
                <Card>
                  <CardContent className="py-16">
                    <div className="text-center text-muted-foreground">
                      <User className="h-12 w-12 mx-auto mb-3 opacity-30" />
                      <p>{t("aal.select_user_prompt")}</p>
                      <p className="text-xs mt-1">{t("aal.select_user_subprompt")}</p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
