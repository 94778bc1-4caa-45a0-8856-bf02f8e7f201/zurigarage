import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  CalendarDays,
  Clock,
  Ban,
  CheckCircle2,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Car,
  MessageSquare,
  Phone as PhoneIcon,
  Mail,
  Bell,
  Search,
  X,
  Download,
  FileText,
  Ruler,
  Calendar,
  Lock,
  Unlock,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  ExternalLink,
  ChevronDown,
  GripVertical,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useState, useMemo, useCallback } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SERVICE_TYPES, VEHICLE_TYPES } from "@shared/booking";
import { toast } from "sonner";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { BarChart3 } from "lucide-react";

function formatDateStr(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

const LOCALE_MAP: Record<string, string> = { de: "de-CH", fr: "fr-CH", en: "en-GB", it: "it-CH" };

function formatDisplayDateLocale(dateStr: string, locale: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

function formatAppointmentDateLocale(aptDate: number, locale: string): string {
  const d = new Date(aptDate);
  return d.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export default function AdminDashboard() {
  const { t, lang } = useI18n();
  const locale = LOCALE_MAP[lang] || "de-CH";
  const DAY_NAMES = t("dash.dayNames").split(",");
  const MONTH_NAMES = t("dash.monthNames").split(",");
  const WEEK_DAY_HEADERS = t("dash.weekDayHeaders").split(",");
  const { user } = useAuth();
  const { data: myPerms } = trpc.permissions.mine.useQuery(undefined, {
    refetchInterval: 15_000, // Poll every 15s so admin permission changes propagate quickly
  });
  const isAdmin = user?.role === "admin";
  const isEmployee = user?.role === "mitarbeiter";
  const isManagerOrAbove = user?.role === "admin" || user?.role === "geschaeftsfuehrer" || user?.role === "werkstattchef";
  const isFinanceRole = user?.role === "admin" || user?.role === "buchhalter";

  // Granular permission checks (admin always has all permissions, manager gets full dashboard access)
  const canManageAppointments = isManagerOrAbove || myPerms?.termine_verwalten === true;
  const canManageStorage = isManagerOrAbove || myPerms?.einlagerung_verwalten === true;
  const canSendSms = isManagerOrAbove || myPerms?.sms_senden === true;
  const canSendWhatsapp = isManagerOrAbove || myPerms?.whatsapp_senden === true;
  const canSendReminders = canSendSms || canSendWhatsapp;
  const canExportCSV = isManagerOrAbove;
  const [view, setView] = useState<"day" | "week" | "month" | "search" | "stats">("day");
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [searchQuery, setSearchQuery] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [cancelConfirm, setCancelConfirm] = useState<{ id: number; name: string } | null>(null);
  const [showSlotManager, setShowSlotManager] = useState(false);
  const [blockReason, setBlockReason] = useState("");
  const [blockingSlot, setBlockingSlot] = useState<string | null>(null);

  // Collision detection state
  const [rescheduleDialog, setRescheduleDialog] = useState<{ id: number; name: string; date: string; timeSlot: string } | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleReason, setRescheduleReason] = useState("");
  const [collisionCancelConfirm, setCollisionCancelConfirm] = useState<{ id: number; name: string } | null>(null);
  const [collisionCancelReason, setCollisionCancelReason] = useState("");
  const [statsCollapsed, setStatsCollapsed] = useState(false);

  // Drag-and-drop state
  const [dragAppointment, setDragAppointment] = useState<{ id: number; name: string; timeSlot: string; date: string } | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [dragOverDay, setDragOverDay] = useState<string | null>(null);
  const [dropConfirm, setDropConfirm] = useState<{ id: number; name: string; oldTime: string; oldDate: string; newTime: string; newDate: string } | null>(null);
  const [dropNotify, setDropNotify] = useState(true);

  // Month view state
  const [monthYear, setMonthYear] = useState(() => new Date().getFullYear());
  const [monthMonth, setMonthMonth] = useState(() => new Date().getMonth() + 1);

  const dateStr = formatDateStr(currentDate);

  // Week range
  const weekStart = useMemo(() => {
    const d = new Date(currentDate);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
  }, [currentDate]);

  const weekEnd = useMemo(() => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + 6);
    return d;
  }, [weekStart]);

  const weekStartStr = formatDateStr(weekStart);
  const weekEndStr = formatDateStr(weekEnd);

  // Queries
  const statsQuery = trpc.admin.getStats.useQuery();
  const dashboardStatsQuery = trpc.admin.dashboardStats.useQuery();
  const appointmentsQuery = trpc.admin.getAppointments.useQuery(
    view === "day"
      ? { startDate: dateStr, endDate: dateStr }
      : { startDate: weekStartStr, endDate: weekEndStr },
    { enabled: view === "day" || view === "week" }
  );
  const blockedQuery = trpc.admin.getBlockedSlots.useQuery(
    view === "day"
      ? { startDate: dateStr, endDate: dateStr }
      : { startDate: weekStartStr, endDate: weekEndStr },
    { enabled: view === "day" || view === "week" }
  );
  const notifStatusQuery = trpc.admin.getNotificationStatus.useQuery();

  // Day slots query for slot manager
  const daySlotsQuery = trpc.admin.getDaySlots.useQuery(
    { date: dateStr },
    { enabled: showSlotManager && view === "day" }
  );

  // Month overview query
  const monthOverview = trpc.admin.getMonthOverview.useQuery(
    { year: monthYear, month: monthMonth },
    { enabled: view === "month" }
  );

  // Statistics query
  const statsChartQuery = trpc.admin.getStatistics.useQuery(
    { year: monthYear, month: monthMonth },
    { enabled: view === "stats" }
  );

  // Search query
  const searchResults = trpc.admin.searchAppointments.useQuery(
    { query: searchQuery },
    { enabled: view === "search" && searchQuery.length > 0 }
  );

  // Mutations
  const utils = trpc.useUtils();
  const updateStatus = trpc.admin.updateStatus.useMutation({
    onSuccess: () => {
      utils.admin.getAppointments.invalidate();
      utils.admin.getStats.invalidate();
      utils.admin.searchAppointments.invalidate();
      utils.admin.getMonthOverview.invalidate();
      toast.success(t("dash.statusUpdated"));
      setCancelConfirm(null);
    },
    onError: (err) => toast.error(err.message),
  });

  const blockSlot = trpc.admin.blockSlot.useMutation({
    onSuccess: () => {
      utils.admin.getBlockedSlots.invalidate();
      utils.admin.getDaySlots.invalidate();
      setBlockingSlot(null);
      setBlockReason("");
      toast.success(t("dash.slotBlocked"));
    },
    onError: (err) => toast.error(err.message),
  });

  const unblockSlot = trpc.admin.unblockSlot.useMutation({
    onSuccess: () => {
      utils.admin.getBlockedSlots.invalidate();
      utils.admin.getDaySlots.invalidate();
      toast.success(t("dash.blockRemoved"));
    },
    onError: (err) => toast.error(err.message),
  });

  const handleBlockSingleSlot = (slot: string) => {
    blockSlot.mutate({
      date: dateStr,
      timeSlot: slot,
      reason: blockReason || t("dash.phoneBooking"),
    });
  };

  const handleUnblockSingleSlot = (blockedId: number) => {
    unblockSlot.mutate({ id: blockedId });
  };

  const triggerReminders = trpc.admin.triggerReminders.useMutation({
    onSuccess: (data) => {
      toast.success(t("dash.remindersSent", { count: data.remindersSent }));
    },
    onError: (err) => toast.error(err.message),
  });

  // Collision detection query
  const collisionsQuery = trpc.admin.detectCollisions.useQuery(
    view === "day"
      ? { startDate: dateStr, endDate: dateStr }
      : { startDate: weekStartStr, endDate: weekEndStr },
    { enabled: (view === "day" || view === "week") && canManageAppointments }
  );

  // Reschedule slots query for the target date
  const rescheduleSlotsQuery = trpc.admin.getDaySlots.useQuery(
    { date: rescheduleDate },
    { enabled: !!rescheduleDate && !!rescheduleDialog }
  );

  // Reschedule mutation
  const rescheduleWithNotify = trpc.admin.rescheduleAppointment.useMutation({
    onSuccess: () => {
      utils.admin.getAppointments.invalidate();
      utils.admin.getStats.invalidate();
      utils.admin.detectCollisions.invalidate();
      utils.admin.getMonthOverview.invalidate();
      toast.success(t("dash.rescheduledAndNotified"));
      setRescheduleDialog(null);
      setRescheduleDate("");
      setRescheduleTime("");
      setRescheduleReason("");
    },
    onError: (err: any) => toast.error(err.message),
  });

  // Quick reschedule via drag-and-drop
  const quickReschedule = trpc.admin.quickReschedule.useMutation({
    onSuccess: (data) => {
      utils.admin.getAppointments.invalidate();
      utils.admin.getStats.invalidate();
      utils.admin.getDaySlots.invalidate();
      utils.admin.detectCollisions.invalidate();
      utils.admin.getMonthOverview.invalidate();
      toast.success(`${data.customerName}: ${data.oldTime} → ${data.newTime}`);
      setDropConfirm(null);
      setDropNotify(true);
    },
    onError: (err: any) => {
      toast.error(err.message);
      setDropConfirm(null);
    },
  });

  // Cancel with reason for collision
  const cancelWithReason = trpc.admin.updateStatus.useMutation({
    onSuccess: () => {
      utils.admin.getAppointments.invalidate();
      utils.admin.getStats.invalidate();
      utils.admin.detectCollisions.invalidate();
      utils.admin.getMonthOverview.invalidate();
      toast.success(t("dash.cancelledAndNotified"));
      setCollisionCancelConfirm(null);
      setCollisionCancelReason("");
    },
    onError: (err: any) => toast.error(err.message),
  });

  // CSV Export
  const [exporting, setExporting] = useState(false);
  const handleExportCSV = async () => {
    setExporting(true);
    try {
      let startDate: string, endDate: string;
      if (view === "month") {
        startDate = `${monthYear}-${String(monthMonth).padStart(2, "0")}-01`;
        const lastDay = new Date(monthYear, monthMonth, 0).getDate();
        endDate = `${monthYear}-${String(monthMonth).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
      } else if (view === "week") {
        startDate = weekStartStr;
        endDate = weekEndStr;
      } else {
        startDate = dateStr;
        endDate = dateStr;
      }
      const result = await utils.admin.exportCSV.fetch({ startDate, endDate });
      if (result.count === 0) {
        toast.info(t("dash.noBookingsInPeriod"));
        return;
      }
      const bom = "\uFEFF";
      const blob = new Blob([bom + result.csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `buchungen_${startDate}_${endDate}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(t("dash.bookingsExported", { count: result.count }));
    } catch (err: any) {
      toast.error(err.message || t("dash.exportFailed"));
    } finally {
      setExporting(false);
    }
  };

  const navigateDay = (direction: number) => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + direction);
    setCurrentDate(d);
  };

  const navigateWeek = (direction: number) => {
    const d = new Date(currentDate);
    d.setDate(d.getDate() + direction * 7);
    setCurrentDate(d);
  };

  const navigateMonth = (direction: number) => {
    let newMonth = monthMonth + direction;
    let newYear = monthYear;
    if (newMonth < 1) { newMonth = 12; newYear--; }
    if (newMonth > 12) { newMonth = 1; newYear++; }
    setMonthMonth(newMonth);
    setMonthYear(newYear);
  };

  const goToToday = () => {
    setCurrentDate(new Date());
    setMonthYear(new Date().getFullYear());
    setMonthMonth(new Date().getMonth() + 1);
  };

  const handleSearch = () => {
    if (searchInput.trim().length > 0) {
      setSearchQuery(searchInput.trim());
    }
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSearch();
  };

  const clearSearch = () => {
    setSearchInput("");
    setSearchQuery("");
    setView("day");
  };

  // Jump from month calendar to day view
  const jumpToDay = (dayNum: number) => {
    const d = new Date(monthYear, monthMonth - 1, dayNum);
    setCurrentDate(d);
    setView("day");
  };

  // Group appointments by date for week view
  const appointmentsByDate = useMemo(() => {
    if (!appointmentsQuery.data) return {};
    const grouped: Record<string, typeof appointmentsQuery.data> = {};
    for (const apt of appointmentsQuery.data) {
      const d = new Date(apt.appointmentDate);
      const key = formatDateStr(d);
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(apt);
    }
    return grouped;
  }, [appointmentsQuery.data]);

  // Week days for week view
  const weekDays = useMemo(() => {
    const days: { date: Date; dateStr: string; label: string }[] = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(weekStart);
      d.setDate(d.getDate() + i);
      days.push({
        date: d,
        dateStr: formatDateStr(d),
        label: `${DAY_NAMES[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}.`,
      });
    }
    return days;
  }, [weekStart]);

  // Month calendar grid
  const monthGrid = useMemo(() => {
    if (!monthOverview.data) return [];
    const { daysInMonth, firstDayOfWeek } = monthOverview.data;
    // Adjust: Monday = 0, Sunday = 6
    const adjustedFirst = firstDayOfWeek === 0 ? 6 : firstDayOfWeek - 1;
    const cells: { day: number | null; dateStr: string }[] = [];
    // Empty cells before first day
    for (let i = 0; i < adjustedFirst; i++) {
      cells.push({ day: null, dateStr: "" });
    }
    // Day cells
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        dateStr: `${monthYear}-${String(monthMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      });
    }
    return cells;
  }, [monthOverview.data, monthYear, monthMonth]);

  const statusBadge = (status: string) => {
    switch (status) {
      case "confirmed":
        return <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200">{t("dash.statusConfirmed")}</Badge>;
      case "cancelled":
        return <Badge className="bg-red-100 text-red-800 border-red-200">{t("dash.statusCancelled")}</Badge>;
      case "completed":
        return <Badge className="bg-blue-100 text-blue-800 border-blue-200">{t("dash.statusCompleted")}</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const handleBlockDay = (dateString: string) => {
    blockSlot.mutate({ date: dateString, timeSlot: null, reason: t("dash.manuallyBlocked") });
  };

  const handleCancelClick = (id: number, name: string) => {
    setCancelConfirm({ id, name });
  };

  const confirmCancel = () => {
    if (cancelConfirm) {
      updateStatus.mutate({ id: cancelConfirm.id, status: "cancelled" });
    }
  };

  // Shared appointment card renderer
  const renderAppointmentCard = (apt: any, showDate = false) => (
    <Card
      key={apt.id}
      className={`${apt.status === "cancelled" ? "opacity-60" : ""} ${apt.status === "confirmed" && canManageAppointments ? "cursor-grab active:cursor-grabbing" : ""}`}
      draggable={apt.status === "confirmed" && canManageAppointments}
      onDragStart={(e) => {
        if (apt.status !== "confirmed" || !canManageAppointments) return;
        const aptDate = new Date(Number(apt.appointmentDate));
        const aptDateStr = `${aptDate.getFullYear()}-${String(aptDate.getMonth() + 1).padStart(2, "0")}-${String(aptDate.getDate()).padStart(2, "0")}`;
        setDragAppointment({ id: apt.id, name: apt.customerName, timeSlot: apt.timeSlot, date: aptDateStr });
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragEnd={() => { setDragAppointment(null); setDragOverSlot(null); setDragOverDay(null); }}
    >
      <CardContent className="pt-4 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-4">
            {apt.status === "confirmed" && canManageAppointments && (
              <div className="flex items-center text-muted-foreground/50 hover:text-muted-foreground mt-1">
                <GripVertical className="h-5 w-5" />
              </div>
            )}
            <div className="text-center min-w-[60px]">
              <p className="text-lg font-bold">{apt.timeSlot}</p>
              <p className="text-xs text-muted-foreground">{t("dash.clock")}</p>
              {showDate && (
                <p className="text-xs text-muted-foreground mt-1">
                  {formatAppointmentDateLocale(apt.appointmentDate, locale)}
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <p className="font-semibold">{apt.customerName}</p>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <PhoneIcon className="h-3.5 w-3.5" />
                <span>{apt.customerPhone}</span>
                <span>·</span>
                <span>{apt.customerEmail}</span>
              </div>
              <div className="flex items-center gap-1.5 text-sm">
                <Car className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="font-mono font-semibold tracking-wider bg-muted px-2 py-0.5 rounded text-xs">
                  {apt.licensePlate || "–"}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className="text-xs">
                  {SERVICE_TYPES[apt.serviceType as keyof typeof SERVICE_TYPES]}
                </Badge>
                {apt.hasStorage && (
                  <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200">
                    {t("dash.stored")}
                  </Badge>
                )}
                {apt.vehicleType && (
                  <Badge variant="outline" className="text-xs bg-slate-50 text-slate-700 border-slate-200">
                    {VEHICLE_TYPES[apt.vehicleType as keyof typeof VEHICLE_TYPES] || apt.vehicleType}
                  </Badge>
                )}
                {apt.tireSize && (
                  <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200">
                    <Ruler className="h-3 w-3 mr-0.5" />
                    {apt.tireSize}
                  </Badge>
                )}
                {statusBadge(apt.status)}
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                <span className="flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${apt.smsConfirmationSent ? "bg-emerald-500" : "bg-gray-300"}`} />
                  SMS
                </span>
                <span className="flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${apt.whatsappConfirmationSent ? "bg-emerald-500" : "bg-gray-300"}`} />
                  WhatsApp
                </span>
                <span className="flex items-center gap-1">
                  <Mail className="h-3 w-3" />
                  E-Mail
                </span>
                <span className="flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${apt.reminderSent ? "bg-emerald-500" : "bg-gray-300"}`} />
                  {t("dash.reminder")}
                </span>
              </div>
              {apt.customerRemarks && (
                <p className="text-xs text-muted-foreground mt-1">
                  <FileText className="h-3 w-3 inline mr-1" />
                  {t("dash.remark")} {apt.customerRemarks}
                </p>
              )}
              {apt.notes && (
                <p className="text-xs text-muted-foreground italic mt-1">{t("dash.adminNote")} {apt.notes}</p>
              )}
            </div>
          </div>
          {apt.status === "confirmed" && canManageAppointments && (
            <div className="flex items-center gap-2 shrink-0">
              <Button
                size="sm"
                variant="outline"
                className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                onClick={() => updateStatus.mutate({ id: apt.id, status: "completed" })}
              >
                <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                {t("dash.done")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="text-destructive border-destructive/30 hover:bg-destructive/10"
                onClick={() => handleCancelClick(apt.id, apt.customerName)}
              >
                <XCircle className="h-3.5 w-3.5 mr-1" />
                {t("dash.cancel")}
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      {/* Cancellation Confirmation Dialog */}
      <AlertDialog open={!!cancelConfirm} onOpenChange={(open) => !open && setCancelConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("dash.cancelAppointment")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("dash.cancelConfirmText", { name: cancelConfirm?.name || "" })}
              {(notifStatusQuery.data?.smsConfigured || notifStatusQuery.data?.whatsappConfigured || notifStatusQuery.data?.emailConfigured) && (
                <span className="block mt-2 text-primary font-medium">
                  {t("dash.cancelAutoNotify", { channels: [
                    notifStatusQuery.data?.emailConfigured && "E-Mail",
                    notifStatusQuery.data?.smsConfigured && "SMS",
                    notifStatusQuery.data?.whatsappConfigured && "WhatsApp",
                  ].filter(Boolean).join(", ") })}
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("dash.abort")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmCancel}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {updateStatus.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <XCircle className="h-4 w-4 mr-1" />
              )}
              {t("dash.cancel")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Collision Cancel Dialog */}
      <AlertDialog open={!!collisionCancelConfirm} onOpenChange={(open) => !open && setCollisionCancelConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              {t("dash.collisionCancel")}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div>
                <p>{t("dash.cancelConfirmText", { name: collisionCancelConfirm?.name || "" })}</p>
                <div className="mt-3">
                  <Label className="text-sm font-medium">{t("dash.cancelReason")}</Label>
                  <Textarea
                    value={collisionCancelReason}
                    onChange={(e) => setCollisionCancelReason(e.target.value)}
                    placeholder={t("dash.cancelReasonPlaceholder")}
                    className="mt-1.5"
                    rows={2}
                  />
                </div>
                <p className="mt-3 text-primary font-medium text-sm">
                  {t("dash.autoEmailNotify")}
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("dash.abort")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (collisionCancelConfirm) {
                  cancelWithReason.mutate({ id: collisionCancelConfirm.id, status: "cancelled" });
                }
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancelWithReason.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <XCircle className="h-4 w-4 mr-1" />
              )}
              {t("dash.cancelAndNotify")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reschedule Dialog */}
      <Dialog open={!!rescheduleDialog} onOpenChange={(open) => { if (!open) { setRescheduleDialog(null); setRescheduleDate(""); setRescheduleTime(""); setRescheduleReason(""); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowRight className="h-5 w-5 text-blue-500" />
              {t("dash.reschedule")}
            </DialogTitle>
            <DialogDescription>
              {t("dash.rescheduleDesc", { name: rescheduleDialog?.name || "" })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="bg-muted/50 rounded-lg p-3 text-sm">
              <p className="font-medium">{t("dash.currentAppointment")}</p>
              <p className="text-muted-foreground">
                {rescheduleDialog?.date ? new Date(rescheduleDialog.date + "T00:00:00").toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : ""} – {rescheduleDialog?.timeSlot} {t("dash.clock")}
              </p>
            </div>
            <div>
              <Label className="text-sm font-medium">{t("dash.newDate")}</Label>
              <Input
                type="date"
                value={rescheduleDate}
                onChange={(e) => { setRescheduleDate(e.target.value); setRescheduleTime(""); }}
                min={formatDateStr(new Date())}
                className="mt-1.5"
              />
            </div>
            {rescheduleDate && rescheduleSlotsQuery.data?.available && (
              <div>
                <Label className="text-sm font-medium">{t("dash.newTime")}</Label>
                <Select value={rescheduleTime} onValueChange={setRescheduleTime}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue placeholder={t("dash.selectTime")} />
                  </SelectTrigger>
                  <SelectContent>
                    {rescheduleSlotsQuery.data.slots
                      .filter((s: any) => !s.isBlocked && !s.isLunchBreak && s.booked < s.maxPerSlot)
                      .map((s: any) => (
                        <SelectItem key={s.time} value={s.time}>
                          {`${s.time} ${t("dash.clock")} (${s.maxPerSlot - s.booked} ${t("dash.free")})`}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {rescheduleDate && rescheduleSlotsQuery.data && !rescheduleSlotsQuery.data.available && (
              <p className="text-sm text-destructive">{t("dash.dayNotAvailable")} {rescheduleSlotsQuery.data.reason}</p>
            )}
            <div>
              <Label className="text-sm font-medium">{t("dash.reason")}</Label>
              <Textarea
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                placeholder={t("dash.reasonPlaceholder")}
                className="mt-1.5"
                rows={2}
              />
            </div>
            <p className="text-sm text-primary font-medium">
              Der Kunde wird automatisch per E-Mail von Züri Garage AG benachrichtigt (noreply).
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRescheduleDialog(null); setRescheduleDate(""); setRescheduleTime(""); setRescheduleReason(""); }}>
              {t("dash.abort")}
            </Button>
            <Button
              onClick={() => {
                if (rescheduleDialog && rescheduleDate && rescheduleTime) {
                  rescheduleWithNotify.mutate({
                    id: rescheduleDialog.id,
                    newDate: rescheduleDate,
                    newTimeSlot: rescheduleTime,
                    reason: rescheduleReason || undefined,
                  });
                }
              }}
              disabled={!rescheduleDate || !rescheduleTime || rescheduleWithNotify.isPending}
            >
              {rescheduleWithNotify.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <ArrowRight className="h-4 w-4 mr-1" />
              )}
              {t("dash.rescheduleAndNotify")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Drag-and-Drop Confirmation Dialog */}
      <Dialog open={!!dropConfirm} onOpenChange={(open) => { if (!open) { setDropConfirm(null); setDropNotify(true); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GripVertical className="h-5 w-5 text-blue-500" />
              {t("dash.dropMoveQuestion")}
            </DialogTitle>
            <DialogDescription>
              {t("dash.dropWillMove", { name: dropConfirm?.name || "" })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">{t("dash.from")}</span>
                <span className="font-medium">
                  {dropConfirm?.oldDate ? new Date(dropConfirm.oldDate + "T00:00:00").toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" }) : ""} – {dropConfirm?.oldTime} {t("dash.clock")}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">{t("dash.to")}</span>
                <span className="font-medium text-primary">
                  {dropConfirm?.newDate ? new Date(dropConfirm.newDate + "T00:00:00").toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" }) : ""} – {dropConfirm?.newTime} {t("dash.clock")}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="dropNotify"
                checked={dropNotify}
                onChange={(e) => setDropNotify(e.target.checked)}
                className="rounded border-gray-300"
              />
              <label htmlFor="dropNotify" className="text-sm">{t("dash.notifyCustomer")}</label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setDropConfirm(null); setDropNotify(true); }}>
              {t("dash.abort")}
            </Button>
            <Button
              onClick={() => {
                if (dropConfirm) {
                  quickReschedule.mutate({
                    id: dropConfirm.id,
                    newDate: dropConfirm.newDate,
                    newTimeSlot: dropConfirm.newTime,
                    notify: dropNotify,
                  });
                }
              }}
              disabled={quickReschedule.isPending}
            >
              {quickReschedule.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <ArrowRight className="h-4 w-4 mr-1" />
              )}
              {t("dash.move")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Collision Warning Banner */}
      {canManageAppointments && collisionsQuery.data && collisionsQuery.data.length > 0 && (
        <Card className="border-red-300 bg-red-50">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-red-100">
                <AlertTriangle className="h-5 w-5 text-red-600" />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-red-900">
                  {t("dash.collisionsDetected", { count: collisionsQuery.data.length })}
                </p>
                <p className="text-sm text-red-700 mt-0.5">{t("dash.collisionDesc")}</p>
                <div className="mt-3 space-y-2">
                  {collisionsQuery.data.map((collision: any, idx: number) => (
                    <div key={idx} className="bg-white rounded-lg border border-red-200 p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-medium text-sm">
                            {new Date(collision.date + "T00:00:00").toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" })} – {collision.timeSlot} {t("dash.clock")}
                          </p>
                          <p className="text-xs text-red-600 mt-0.5">
                            {collision.count} {t("dash.bookings")} ({t("dash.max")} {collision.maxPerSlot})
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 space-y-1">
                        {collision.appointments.map((apt: any) => (
                          <div key={apt.id} className="flex items-center justify-between text-sm bg-red-50/50 rounded px-2 py-1.5">
                            <div>
                              <span className="font-medium">{apt.customerName}</span>
                              {apt.licensePlate && <span className="text-muted-foreground ml-2">({apt.licensePlate})</span>}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs border-blue-300 text-blue-700 hover:bg-blue-50"
                                onClick={() => {
                                  setRescheduleDialog({ id: apt.id, name: apt.customerName, date: collision.date, timeSlot: collision.timeSlot });
                                  setRescheduleDate("");
                                  setRescheduleTime("");
                                  setRescheduleReason("");
                                }}
                              >
                                <ArrowRight className="h-3 w-3 mr-1" />
                                {t("dash.move")}
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-xs border-red-300 text-red-700 hover:bg-red-50"
                                onClick={() => setCollisionCancelConfirm({ id: apt.id, name: apt.customerName })}
                              >
                                <XCircle className="h-3 w-3 mr-1" />
                                {t("dash.cancel")}
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Employee Welcome Banner */}
      {isEmployee && (
        <Card className="border-green-200 bg-green-50/50">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-100">
                <CalendarDays className="h-5 w-5 text-green-700" />
              </div>
              <div>
                <p className="font-semibold text-green-900">{t("dash.welcomeEmployee", { name: user?.name || t("dash.employees") })}</p>
                <p className="text-sm text-green-700">{t("dash.employeeDesc")}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search Bar */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("dash.searchPlaceholder")}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                onFocus={() => setView("search")}
                className="pl-10 pr-10"
              />
              {searchInput && (
                <button
                  onClick={clearSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
            <Button onClick={handleSearch} size="sm" disabled={!searchInput.trim()}>
              <Search className="h-4 w-4 mr-1.5" />
              {t("dash.search")}
            </Button>
          </div>
        </CardContent>
      </Card>


      {/* Navigation */}
      {view !== "search" && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant={view === "day" ? "default" : "outline"}
              size="sm"
              onClick={() => setView("day")}
            >
              {t("dash.dayView")}
            </Button>
            {canManageAppointments && (
              <>
                <Button
                  variant={view === "week" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setView("week")}
                >
                  {t("dash.weekView")}
                </Button>
                <Button
                  variant={view === "month" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setView("month")}
                >
                  <Calendar className="h-3.5 w-3.5 mr-1" />
                  {t("dash.monthView")}
                </Button>
                <Button
                  variant={view === "stats" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setView("stats")}
                >
                  <BarChart3 className="h-3.5 w-3.5 mr-1" />
                  {t("dash.statistics")}
                </Button>
              </>
            )}
            {canSendReminders && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => triggerReminders.mutate()}
                disabled={triggerReminders.isPending}
                className="ml-2"
              >
                {triggerReminders.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                ) : (
                  <Bell className="h-3.5 w-3.5 mr-1" />
                )}
                {t("dash.sendReminders")}
              </Button>
            )}
            {canExportCSV && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCSV}
                disabled={exporting}
                className="ml-1"
              >
                {exporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                ) : (
                  <Download className="h-3.5 w-3.5 mr-1" />
                )}
                {t("dash.csvExport")}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={goToToday}>
              {t("dash.today")}
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => {
                if (view === "day") navigateDay(-1);
                else if (view === "week") navigateWeek(-1);
                else navigateMonth(-1);
              }}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium min-w-[200px] text-center">
              {view === "day"
                ? formatDisplayDateLocale(dateStr, locale)
                : view === "week"
                  ? `${weekStart.getDate()}.${weekStart.getMonth() + 1}. – ${weekEnd.getDate()}.${weekEnd.getMonth() + 1}.${weekEnd.getFullYear()}`
                  : `${MONTH_NAMES[monthMonth - 1]} ${monthYear}`}
            </span>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8"
              onClick={() => {
                if (view === "day") navigateDay(1);
                else if (view === "week") navigateWeek(1);
                else navigateMonth(1);
              }}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Search Results */}
      {view === "search" && (
        <div className="space-y-4">
          {searchQuery ? (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <Search className="h-5 w-5" />
                  {t("dash.searchResults")} &ldquo;{searchQuery}&rdquo;
                  {searchResults.data && (
                    <Badge variant="outline">{searchResults.data.length} {t("dash.hits")}</Badge>
                  )}
                </h2>
                <Button variant="outline" size="sm" onClick={clearSearch}>
                  <X className="h-3.5 w-3.5 mr-1" />
                  {t("dash.endSearch")}
                </Button>
              </div>

              {searchResults.isLoading ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : searchResults.data && searchResults.data.length > 0 ? (
                <div className="space-y-3">
                  {searchResults.data.map((apt) => renderAppointmentCard(apt, true))}
                </div>
              ) : (
                <Card>
                  <CardContent className="pt-8 pb-8">
                    <div className="text-center text-muted-foreground">
                      <Search className="h-10 w-10 mx-auto mb-3 opacity-40" />
                      <p className="font-medium">{t("dash.noResults")}</p>
                      <p className="text-sm mt-1">{t("dash.noResultsFor", { query: searchQuery })}</p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <Card>
              <CardContent className="pt-8 pb-8">
                <div className="text-center text-muted-foreground">
                  <Search className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p className="font-medium">{t("dash.customerSearch")}</p>
                  <p className="text-sm mt-1">{t("dash.enterSearchTerm")}</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Statistics View */}
      {view === "stats" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              {t("dash.statistics")} – {MONTH_NAMES[monthMonth - 1]} {monthYear}
            </h2>
            {statsChartQuery.data && (
              <div className="flex items-center gap-3 text-sm">
                <span className="text-muted-foreground">
                  {t("dash.total")} <strong>{statsChartQuery.data.totalBookings}</strong>
                </span>
                <span className="text-emerald-600">
                  {t("dash.active")} <strong>{statsChartQuery.data.totalActive}</strong>
                </span>
                <span className="text-red-500">
                  {t("dash.cancelled")} <strong>{statsChartQuery.data.totalCancelled}</strong>
                </span>
              </div>
            )}
          </div>

          {statsChartQuery.isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : statsChartQuery.data ? (
            <>
              {/* Daily bookings chart */}
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">{t("dash.bookingsPerDay")}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={statsChartQuery.data.daily.map(d => ({
                        ...d,
                        label: d.date.split("-")[2]
                      }))} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                        <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip
                          contentStyle={{ borderRadius: "8px", border: "1px solid hsl(var(--border))", fontSize: "12px" }}
                          formatter={(value: number, name: string) => [
                            value,
                            name === "confirmed" ? t("dash.statusConfirmed") : name === "cancelled" ? t("dash.statusCancelled") : t("dash.statusCompleted")
                          ]}
                        />
                        <Bar dataKey="confirmed" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} name="confirmed" />
                        <Bar dataKey="completed" stackId="a" fill="#3b82f6" radius={[0, 0, 0, 0]} name="completed" />
                        <Bar dataKey="cancelled" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} name="cancelled" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex items-center justify-center gap-4 mt-2 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-500" /> {t("dash.statusConfirmed")}</span>
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-blue-500" /> {t("dash.statusCompleted")}</span>
                    <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-500" /> {t("dash.statusCancelled")}</span>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Service breakdown pie */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">{t("dash.serviceBreakdown")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[
                              { name: t("dash.tireMounting"), value: statsChartQuery.data.serviceBreakdown.reifenmontage },
                              { name: t("dash.wheelMounting"), value: statsChartQuery.data.serviceBreakdown.raedermontage },
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={70}
                            paddingAngle={4}
                            dataKey="value"
                          >
                            <Cell fill="#1c1c1e" />
                            <Cell fill="#6b7280" />
                          </Pie>
                          <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid hsl(var(--border))", fontSize: "12px" }} />
                          <Legend iconSize={10} wrapperStyle={{ fontSize: "11px" }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                {/* Storage breakdown pie */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">{t("dash.storageBreakdown")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[
                              { name: t("dash.storedTires"), value: statsChartQuery.data.storageBreakdown.stored },
                              { name: t("dash.broughtIn"), value: statsChartQuery.data.storageBreakdown.notStored },
                            ]}
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={70}
                            paddingAngle={4}
                            dataKey="value"
                          >
                            <Cell fill="#3b82f6" />
                            <Cell fill="#d1d5db" />
                          </Pie>
                          <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid hsl(var(--border))", fontSize: "12px" }} />
                          <Legend iconSize={10} wrapperStyle={{ fontSize: "11px" }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                {/* Popular time slots */}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">{t("dash.popularSlots")}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={statsChartQuery.data.popularSlots} layout="vertical" margin={{ top: 5, right: 15, left: 5, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" horizontal={false} />
                          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10 }} />
                          <YAxis type="category" dataKey="slot" tick={{ fontSize: 10 }} width={40} />
                          <Tooltip contentStyle={{ borderRadius: "8px", border: "1px solid hsl(var(--border))", fontSize: "12px" }} />
                          <Bar dataKey="count" fill="#1c1c1e" radius={[0, 4, 4, 0]} name={t("dash.bookings")} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* Month View */}
      {view === "month" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Monatsübersicht – {MONTH_NAMES[monthMonth - 1]} {monthYear}
            </h2>
            {monthOverview.data && (
              <div className="flex items-center gap-3 text-sm">
                <span className="text-muted-foreground">
                  Total: <strong>{monthOverview.data.totalAppointments}</strong> Termine
                </span>
                <span className="text-emerald-600">
                  <strong>{monthOverview.data.totalConfirmed}</strong> bestätigt
                </span>
              </div>
            )}
          </div>

          {monthOverview.isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : monthOverview.data ? (
            <Card>
              <CardContent className="pt-4 pb-4">
                {/* Calendar header */}
                <div className="grid grid-cols-7 gap-1 mb-2">
                  {["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((d) => (
                    <div key={d} className={`text-center text-xs font-semibold py-1 ${d === "Sa" || d === "So" ? "text-muted-foreground/60" : "text-muted-foreground"}`}>
                      {d}
                    </div>
                  ))}
                </div>
                {/* Calendar grid */}
                <div className="grid grid-cols-7 gap-1">
                  {monthGrid.map((cell, idx) => {
                    if (cell.day === null) {
                      return <div key={`empty-${idx}`} className="aspect-square" />;
                    }

                    const counts = monthOverview.data!.dayCounts[cell.dateStr];
                    const isToday = cell.dateStr === formatDateStr(new Date());
                    const dayDate = new Date(monthYear, monthMonth - 1, cell.day);
                    const isWeekendDay = dayDate.getDay() === 0 || dayDate.getDay() === 6;
                    const holiday = monthOverview.data!.holidays.find((h) => h.date === cell.dateStr);
                    const hasAppointments = counts && counts.total > 0;

                    // Auslastung color
                    let bgColor = "";
                    if (isWeekendDay || holiday) {
                      bgColor = "bg-muted/40";
                    } else if (counts && counts.confirmed >= 8) {
                      bgColor = "bg-red-50 border-red-200";
                    } else if (counts && counts.confirmed >= 4) {
                      bgColor = "bg-amber-50 border-amber-200";
                    } else if (counts && counts.confirmed > 0) {
                      bgColor = "bg-emerald-50 border-emerald-200";
                    }

                    return (
                      <button
                        key={cell.dateStr}
                        onClick={() => jumpToDay(cell.day!)}
                        disabled={isWeekendDay}
                        className={`
                          relative aspect-square rounded-lg border p-1 text-left transition-all
                          ${isToday ? "ring-2 ring-primary/40 border-primary/30" : "border-border/50"}
                          ${isWeekendDay ? "opacity-40 cursor-not-allowed" : "hover:border-primary/40 hover:shadow-sm cursor-pointer"}
                          ${bgColor}
                        `}
                      >
                        <span className={`text-xs font-medium ${isToday ? "text-primary font-bold" : ""}`}>
                          {cell.day}
                        </span>
                        {holiday && (
                          <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-orange-400" title={holiday.name} />
                        )}
                        {hasAppointments && !isWeekendDay && (
                          <div className="mt-0.5">
                            <span className="text-[10px] font-bold leading-none block">
                              {counts!.confirmed}
                            </span>
                            <span className="text-[9px] text-muted-foreground leading-none">
                              Termine
                            </span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Legend */}
                <div className="flex items-center gap-4 mt-4 pt-3 border-t text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-emerald-50 border border-emerald-200" />
                    1–3 Termine
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-amber-50 border border-amber-200" />
                    4–7 Termine
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-red-50 border border-red-200" />
                    8+ Termine
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                    Feiertag
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-muted/40 border" />
                    Wochenende
                  </span>
                </div>

                {/* Holiday list */}
                {monthOverview.data.holidays.length > 0 && (
                  <div className="mt-3 pt-3 border-t">
                    <p className="text-xs font-medium text-muted-foreground mb-1.5">Feiertage in diesem Monat:</p>
                    <div className="flex flex-wrap gap-2">
                      {monthOverview.data.holidays.map((h) => (
                        <Badge key={h.date} variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-200">
                          {h.name} ({h.date.split("-").reverse().join(".")})
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}

      {/* Slot Manager Dialog */}
      <Dialog open={showSlotManager} onOpenChange={setShowSlotManager}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Zeitslots verwalten
            </DialogTitle>
            <DialogDescription>
              {formatDisplayDateLocale(dateStr, locale)} – Klicken Sie auf einen Slot, um ihn zu blockieren oder freizugeben.
            </DialogDescription>
          </DialogHeader>

          {/* Reason input */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Grund (optional)</label>
            <Input
              placeholder="z.B. Telefonische Buchung, Mittagspause..."
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
            />
          </div>

          {/* Slots grid */}
          {daySlotsQuery.isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : daySlotsQuery.data?.available === false ? (
            <div className="text-center py-8 text-muted-foreground">
              <Ban className="h-8 w-8 mx-auto mb-2 opacity-40" />
              <p className="font-medium">{daySlotsQuery.data.reason}</p>
            </div>
          ) : daySlotsQuery.data?.slots ? (
            <div className="grid grid-cols-2 gap-2">
              {daySlotsQuery.data.slots.map((slot) => {
                const isBusy = slot.booked > 0;
                const isBlocked = slot.isBlocked;
                const isLunch = (slot as any).isLunchBreak;
                const isConfirming = blockingSlot === slot.time;

                const isDropTarget = dragOverSlot === slot.time && !isBlocked && !isLunch && slot.booked < slot.maxPerSlot;
                return (
                  <div
                    key={slot.time}
                    className={`
                      relative flex items-center justify-between p-3 rounded-lg border transition-all
                      ${isDropTarget ? "ring-2 ring-primary bg-primary/10 border-primary" : ""}
                      ${isLunch
                        ? "bg-amber-50 border-amber-200 text-amber-800"
                        : isBlocked
                          ? "bg-red-50 border-red-200 text-red-800"
                          : isBusy
                            ? "bg-blue-50 border-blue-200 text-blue-800"
                            : "bg-emerald-50 border-emerald-200 text-emerald-800"
                      }
                    `}
                    onDragOver={(e) => {
                      if (!dragAppointment || isBlocked || isLunch || slot.booked >= slot.maxPerSlot) return;
                      e.preventDefault();
                      setDragOverSlot(slot.time);
                    }}
                    onDragLeave={() => setDragOverSlot(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverSlot(null);
                      if (!dragAppointment || isBlocked || isLunch || slot.booked >= slot.maxPerSlot) return;
                      if (dragAppointment.timeSlot === slot.time && dragAppointment.date === dateStr) return;
                      setDropConfirm({
                        id: dragAppointment.id,
                        name: dragAppointment.name,
                        oldTime: dragAppointment.timeSlot,
                        oldDate: dragAppointment.date,
                        newTime: slot.time,
                        newDate: dateStr,
                      });
                      setDragAppointment(null);
                    }}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm">{slot.time}</span>
                      <span className="text-xs">
                        {isLunch
                          ? "Mittagspause"
                          : isBlocked
                            ? "Blockiert"
                            : `${slot.booked}/${slot.maxPerSlot} gebucht`}
                      </span>
                      {isBlocked && slot.blockedReason && (
                        <span className="text-xs opacity-70">({slot.blockedReason})</span>
                      )}
                    </div>
                    <div>
                      {isLunch ? (
                        <span className="text-xs text-amber-500 font-medium">☕</span>
                      ) : isBlocked && slot.blockedId ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-100"
                          onClick={() => handleUnblockSingleSlot(slot.blockedId!)}
                          disabled={unblockSlot.isPending}
                        >
                          <Unlock className="h-3.5 w-3.5 mr-1" />
                          Freigeben
                        </Button>
                      ) : isConfirming ? (
                        <div className="flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="destructive"
                            className="h-7 px-2 text-xs"
                            onClick={() => handleBlockSingleSlot(slot.time)}
                            disabled={blockSlot.isPending}
                          >
                            {blockSlot.isPending ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              "Ja, blockieren"
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 px-2 text-xs"
                            onClick={() => setBlockingSlot(null)}
                          >
                            {t("dash.no")}
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2 text-red-600 hover:text-red-700 hover:bg-red-100"
                          onClick={() => setBlockingSlot(slot.time)}
                        >
                          <Lock className="h-3.5 w-3.5 mr-1" />
                          Blockieren
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          <DialogFooter className="flex-col sm:flex-row gap-2">
            <Button
              variant="outline"
              className="text-destructive border-destructive/30 hover:bg-destructive/10"
              onClick={() => handleBlockDay(dateStr)}
              disabled={blockSlot.isPending}
            >
              <Ban className="h-4 w-4 mr-1.5" />
              Ganzen Tag blockieren
            </Button>
            <Button variant="outline" onClick={() => setShowSlotManager(false)}>
              Schliessen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Day View */}
      {view === "day" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">{t("dash.appointmentsOn")} {formatDisplayDateLocale(dateStr, locale)}</h2>
            {canManageAppointments && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSlotManager(true)}
                  className="border-primary/30 hover:bg-primary/10"
                >
                  <Clock className="h-4 w-4 mr-1.5" />
                  {t("dash.manageSlots")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleBlockDay(dateStr)}
                  className="text-destructive border-destructive/30 hover:bg-destructive/10"
                >
                  <Ban className="h-4 w-4 mr-1.5" />
                  {t("dash.blockDay")}
                </Button>
              </div>
            )}
          </div>

          {/* Blocked slots info */}
          {blockedQuery.data && blockedQuery.data.length > 0 && (
            <Card className="border-amber-200 bg-amber-50">
              <CardContent className="pt-4 pb-3">
                <p className="text-sm font-medium text-amber-800 mb-2">{t("dash.blockedSlots")}</p>
                <div className="flex flex-wrap gap-2">
                  {blockedQuery.data.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center gap-1.5 bg-white rounded-md px-2.5 py-1 text-sm border border-amber-200"
                    >
                      <Ban className="h-3.5 w-3.5 text-amber-600" />
                      <span>{b.timeSlot ?? t("dash.fullDay")}</span>
                      {b.reason && <span className="text-muted-foreground">({b.reason})</span>}
                      <button
                        onClick={() => unblockSlot.mutate({ id: b.id })}
                        className="ml-1 text-red-500 hover:text-red-700"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Appointments list */}
          {appointmentsQuery.isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : appointmentsQuery.data && appointmentsQuery.data.length > 0 ? (
            <div className="space-y-3">
              {appointmentsQuery.data.map((apt) => renderAppointmentCard(apt))}
            </div>
          ) : (
            <Card>
              <CardContent className="pt-8 pb-8">
                <div className="text-center text-muted-foreground">
                  <CalendarDays className="h-10 w-10 mx-auto mb-3 opacity-40" />
                  <p className="font-medium">{t("dash.noAppointments")}</p>
                  <p className="text-sm mt-1">{t("dash.noAppointmentsDesc")}</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Week View */}
      {view === "week" && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold">
            {t("dash.weekOverview")} {weekStart.getDate()}.{weekStart.getMonth() + 1}. – {weekEnd.getDate()}.{weekEnd.getMonth() + 1}.{weekEnd.getFullYear()}
          </h2>
          {appointmentsQuery.isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-7 gap-3">
              {weekDays.map((day) => {
                const dayApts = appointmentsByDate[day.dateStr] || [];
                const isToday = day.dateStr === formatDateStr(new Date());
                const isWeekendDay = day.date.getDay() === 0 || day.date.getDay() === 6;
                return (
                  <Card
                    key={day.dateStr}
                    className={`${isToday ? "ring-2 ring-primary/30" : ""} ${isWeekendDay ? "opacity-50" : ""} ${dragOverDay === day.dateStr ? "ring-2 ring-primary bg-primary/5" : ""}`}
                    onDragOver={(e) => {
                      if (!dragAppointment || isWeekendDay) return;
                      e.preventDefault();
                      setDragOverDay(day.dateStr);
                    }}
                    onDragLeave={() => setDragOverDay(null)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOverDay(null);
                      if (!dragAppointment || isWeekendDay) return;
                      if (dragAppointment.date === day.dateStr) return;
                      setDropConfirm({
                        id: dragAppointment.id,
                        name: dragAppointment.name,
                        oldTime: dragAppointment.timeSlot,
                        oldDate: dragAppointment.date,
                        newTime: dragAppointment.timeSlot,
                        newDate: day.dateStr,
                      });
                      setDragAppointment(null);
                    }}
                  >
                    <CardHeader className="pb-2 pt-3 px-3">
                      <CardTitle className="text-sm font-medium flex items-center justify-between">
                        <span className={isToday ? "text-primary font-bold" : ""}>{day.label}</span>
                        <Badge variant="outline" className="text-xs">
                          {dayApts.filter((a) => a.status === "confirmed").length}
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="px-3 pb-3">
                      {dayApts.length > 0 ? (
                        <div className="space-y-1.5">
                          {dayApts
                            .filter((a) => a.status !== "cancelled")
                            .map((apt) => (
                              <div
                                key={apt.id}
                                className={`text-xs p-1.5 rounded bg-secondary/80 border ${apt.status === "confirmed" && canManageAppointments ? "cursor-grab active:cursor-grabbing" : ""}`}
                                draggable={apt.status === "confirmed" && canManageAppointments}
                                onDragStart={(e) => {
                                  if (apt.status !== "confirmed" || !canManageAppointments) return;
                                  setDragAppointment({ id: apt.id, name: apt.customerName, timeSlot: apt.timeSlot, date: day.dateStr });
                                  e.dataTransfer.effectAllowed = "move";
                                }}
                                onDragEnd={() => { setDragAppointment(null); setDragOverSlot(null); setDragOverDay(null); }}
                              >
                                <div className="font-medium">{apt.timeSlot} – {apt.customerName}</div>
                                <div className="text-muted-foreground flex items-center gap-1">
                                  <Car className="h-3 w-3" />
                                  {apt.licensePlate || "–"}
                                </div>
                                <div className="text-muted-foreground">
                                  {SERVICE_TYPES[apt.serviceType as keyof typeof SERVICE_TYPES]}
                                </div>
                              </div>
                            ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground text-center py-2">–</p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Collapsible Stats Section */}
      <div>
        <button
          onClick={() => setStatsCollapsed(!statsCollapsed)}
          className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors mb-3"
        >
          <ChevronDown className={`h-4 w-4 transition-transform ${statsCollapsed ? '-rotate-90' : ''}`} />
          {t("dash.statsOverview")}
        </button>
        {!statsCollapsed && (
        <div className="space-y-3">
      {dashboardStatsQuery.isError && (
        <div className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {t("dash.statsError")}
        </div>
      )}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <CalendarDays className="h-4 w-4 text-blue-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.statToday")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.todayAppointments ?? statsQuery.data?.todayCount ?? "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-indigo-500/10">
                <Clock className="h-4 w-4 text-indigo-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.statWeek")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.weekAppointments ?? statsQuery.data?.weekCount ?? "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-violet-500/10">
                <Calendar className="h-4 w-4 text-violet-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.statMonth")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.monthAppointments ?? "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.statPending")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.pendingAppointments ?? "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <Car className="h-4 w-4 text-amber-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.statStorage")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.activeStorage ?? "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-cyan-500/10">
                <PhoneIcon className="h-4 w-4 text-cyan-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.statCustomers")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.totalCustomers?.toLocaleString(locale) ?? "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-rose-500/10">
                <MessageSquare className="h-4 w-4 text-rose-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.statMessages")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.messagesSentThisMonth ?? "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* DMS KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = "/termine/dashboard/auftraege"}>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-orange-500/10">
                <FileText className="h-4 w-4 text-orange-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.openOrders")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.openWorkOrders ?? "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = "/termine/dashboard/offerten"}>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-sky-500/10">
                <FileText className="h-4 w-4 text-sky-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.openQuotations")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.openQuotations ?? "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        {isFinanceRole && (
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = "/termine/dashboard/rechnungen"}>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-red-500/10">
                <FileText className="h-4 w-4 text-red-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.unpaid")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.unpaidInvoices ?? "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        )}
        {isFinanceRole && (
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-green-500/10">
                <ArrowRight className="h-4 w-4 text-green-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.revenueMonth")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.monthRevenue != null ? `${(dashboardStatsQuery.data.monthRevenue / 100).toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        )}
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = "/termine/dashboard/fahrzeuge"}>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-teal-500/10">
                <Car className="h-4 w-4 text-teal-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.vehicles")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.totalVehicles ?? "–"}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Phase 11: Extended KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {isFinanceRole && (
        <Card className="border-red-200 bg-red-50/50 cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = "/termine/dashboard/rechnungen"}>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-red-500/10">
                <AlertTriangle className="h-4 w-4 text-red-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.overdue")}</p>
                <p className="text-xl font-bold text-red-700">{dashboardStatsQuery.data?.overdueInvoices ?? "–"}</p>
                <p className="text-[10px] text-red-500">
                  {dashboardStatsQuery.data?.overdueTotal != null
                    ? `CHF ${(dashboardStatsQuery.data.overdueTotal / 100).toLocaleString(locale, { minimumFractionDigits: 0 })}`
                    : ""}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        )}
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.location.href = "/termine/dashboard/anwesenheit"}>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.todayPresent")}</p>
                <p className="text-xl font-bold">{dashboardStatsQuery.data?.todayAttendance ?? "–"}</p>
                <p className="text-[10px] text-muted-foreground">{t("dash.employees")}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        {isFinanceRole && (
        <Card>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-green-500/10">
                <ArrowRight className="h-4 w-4 text-green-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.revenueMonth")}</p>
                <p className="text-xl font-bold">
                  CHF {dashboardStatsQuery.data?.monthRevenue != null
                    ? (dashboardStatsQuery.data.monthRevenue / 100).toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: 0 })
                    : "–"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        )}
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => window.open("/kunden-portal", "_blank")}>
          <CardContent className="pt-5 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-violet-500/10">
                <ExternalLink className="h-4 w-4 text-violet-600" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t("dash.customerPortal")}</p>
                <p className="text-sm font-medium text-violet-700">{t("dash.open")}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
        </div>
        )}
      </div>

    </div>
  );
}
