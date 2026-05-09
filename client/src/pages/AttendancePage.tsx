import { useState, useEffect, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useI18n } from "@/lib/i18n";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  Clock,
  LogIn,
  LogOut,
  Coffee,
  Play,
  Square,
  QrCode,
  ScanLine,
  Users,
  Timer,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Wrench,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString("de-CH", {
    timeZone: "Europe/Zurich",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(minutes: number, t: any): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} ${t("att.min")}`;
  return `${h}h ${m}m`;
}

export default function AttendancePage() {
  const { user } = useAuth();
  const { t } = useI18n();
  // Using sonner toast
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanResult, setScanResult] = useState<{
    action: string;
    orderNumber: string;
    title: string;
    durationMinutes?: number;
  } | null>(null);
  const scannerRef = useRef<any>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Queries
  const todayQuery = trpc.attendance.today.useQuery(undefined, {
    refetchInterval: 30000,
  });
  const activeWorkOrderQuery = trpc.attendance.activeWorkOrder.useQuery(undefined, {
    refetchInterval: 10000,
  });
  const allTodayQuery = trpc.attendance.allToday.useQuery(undefined, {
    enabled: !!user && ["admin", "geschaeftsfuehrer", "werkstattchef", "hr"].includes(user.role),
    refetchInterval: 30000,
  });

  // Mutations
  const clockInMut = trpc.attendance.clockIn.useMutation({
    onSuccess: () => {
      todayQuery.refetch();
      allTodayQuery.refetch();
      toast.success(t("att.clockedIn"));
    },
    onError: (err) => toast.error(err.message),
  });
  const clockOutMut = trpc.attendance.clockOut.useMutation({
    onSuccess: () => {
      todayQuery.refetch();
      allTodayQuery.refetch();
      toast.success(t("att.clockedOut"));
    },
    onError: (err) => toast.error(err.message),
  });
  const breakStartMut = trpc.attendance.breakStart.useMutation({
    onSuccess: () => {
      todayQuery.refetch();
      toast.success(t("att.breakStarted"));
    },
    onError: (err) => toast.error(err.message),
  });
  const breakEndMut = trpc.attendance.breakEnd.useMutation({
    onSuccess: () => {
      todayQuery.refetch();
      toast.success(t("att.breakEnded"));
    },
    onError: (err) => toast.error(err.message),
  });
  const scanQrMut = trpc.attendance.scanQr.useMutation({
    onSuccess: (data) => {
      activeWorkOrderQuery.refetch();
      if (data.action === "start") {
        setScanResult({
          action: "start",
          orderNumber: data.orderNumber,
          title: data.title,
        });
        toast.success(`${t("att.orderStarted")}: ${data.orderNumber} — ${data.title}`);
      } else {
        setScanResult({
          action: "stop",
          orderNumber: data.orderNumber,
          title: data.title,
          durationMinutes: data.durationMinutes,
        });
        toast.success(`${t("att.orderEnded")}: ${data.orderNumber} — ${t("att.duration" as any)}: ${formatDuration(data.durationMinutes || 0, t)}`);
      }
    },
    onError: (err) => {
      toast.error(`${t("att.qrScanError")}: ${err.message}`);
    },
  });

  // Update current time every second
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  // QR Scanner using camera
  const startScanner = useCallback(async () => {
    setScannerOpen(true);
    setScanResult(null);

    // Use a timeout to wait for dialog to render
    setTimeout(async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
        }
      } catch (err) {
        toast.error(t("att.cameraError"));
      }
    }, 300);
  }, [t]);

  const stopScanner = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setScannerOpen(false);
  }, []);

  // Manual QR code input fallback
  const [manualQr, setManualQr] = useState("");

  const handleManualScan = () => {
    if (manualQr.trim()) {
      // Extract token from URL if full URL was pasted
      let token = manualQr.trim();
      const match = token.match(/qr=([a-f0-9]+)/);
      if (match) token = match[1];
      scanQrMut.mutate({ qrToken: token });
      setManualQr("");
    }
  };

  const session = todayQuery.data;
  const isActive = session?.status === "active";
  const isOnBreak = session?.status === "on_break";
  const isCompleted = session?.status === "completed";
  const isNotStarted = !session;

  const activeWork = activeWorkOrderQuery.data;

  // Calculate working time
  let workingMinutes = 0;
  if (session) {
    const end = session.clockOut || currentTime;
    workingMinutes = Math.round((end - session.clockIn) / 60000) - (session.breakMinutes || 0);
    if (isOnBreak && session.breakStart) {
      workingMinutes -= Math.round((currentTime - session.breakStart) / 60000);
    }
  }

  const isManager = user && ["admin", "geschaeftsfuehrer", "werkstattchef", "hr"].includes(user.role);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("att.title")}</h1>
          <p className="text-muted-foreground">
            {new Date().toLocaleDateString("de-CH", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
              timeZone: "Europe/Zurich",
            })}
          </p>
        </div>
        <div className="text-right">
          <div className="text-3xl font-mono font-bold tabular-nums">
            {new Date(currentTime).toLocaleTimeString("de-CH", {
              timeZone: "Europe/Zurich",
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </div>
        </div>
      </div>

      {/* Attendance Card */}
      <Card className={`border-2 ${isActive ? "border-green-500" : isOnBreak ? "border-yellow-500" : isCompleted ? "border-gray-400" : "border-red-500"}`}>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5" />
            {t("att.attendanceTime")}
            {isActive && <Badge className="bg-green-500 text-white">{t("att.statusActive")}</Badge>}
            {isOnBreak && <Badge className="bg-yellow-500 text-white">{t("att.statusBreak")}</Badge>}
            {isCompleted && <Badge variant="secondary">{t("att.statusCompleted")}</Badge>}
            {isNotStarted && <Badge variant="destructive">{t("att.statusNotStarted")}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isNotStarted ? (
            <div className="text-center py-8">
              <AlertTriangle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <p className="text-lg font-medium mb-2">{t("att.notLoggedInMsg")}</p>
              <p className="text-muted-foreground mb-6">
                {t("att.notLoggedInDesc")}
              </p>
              <Button
                size="lg"
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={() => clockInMut.mutate()}
                disabled={clockInMut.isPending}
              >
                <LogIn className="h-5 w-5 mr-2" />
                {clockInMut.isPending ? t("att.clockingIn") : t("att.clockIn")}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">{t("att.startTime")}</p>
                  <p className="text-xl font-bold">{formatTime(session!.clockIn)}</p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">{t("att.workingTime")}</p>
                  <p className="text-xl font-bold">{formatDuration(Math.max(0, workingMinutes), t)}</p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">{t("att.breaks")}</p>
                  <p className="text-xl font-bold">{formatDuration(session!.breakMinutes || 0, t)}</p>
                </div>
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">{t("att.endTime")}</p>
                  <p className="text-xl font-bold">{session!.clockOut ? formatTime(session!.clockOut) : "—"}</p>
                </div>
              </div>

              {!isCompleted && (
                <div className="flex gap-3 justify-center pt-2">
                  {isActive && (
                    <>
                      <Button
                        variant="outline"
                        className="border-yellow-500 text-yellow-600 hover:bg-yellow-50"
                        onClick={() => breakStartMut.mutate()}
                        disabled={breakStartMut.isPending}
                      >
                        <Coffee className="h-4 w-4 mr-2" />
                        {t("att.startBreak")}
                      </Button>
                      <Button
                        variant="outline"
                        className="border-red-500 text-red-600 hover:bg-red-50"
                        onClick={() => clockOutMut.mutate()}
                        disabled={clockOutMut.isPending}
                      >
                        <LogOut className="h-4 w-4 mr-2" />
                        {t("att.clockOut")}
                      </Button>
                    </>
                  )}
                  {isOnBreak && (
                    <Button
                      className="bg-green-600 hover:bg-green-700 text-white"
                      onClick={() => breakEndMut.mutate()}
                      disabled={breakEndMut.isPending}
                    >
                      <Play className="h-4 w-4 mr-2" />
                      {t("att.endBreak")}
                    </Button>
                  )}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Active Work Order */}
      {activeWork && (
        <Card className="border-2 border-blue-500">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5 text-blue-500" />
              {t("att.activeOrder")}
              <Badge className="bg-blue-500 text-white">{t("att.inProgress")}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-lg">{activeWork.workOrder?.orderNumber}</p>
                <p className="text-muted-foreground">{activeWork.workOrder?.title}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {t("att.startedAt")}: {formatTime(activeWork.log.startTime)}
                  {" • "}
                  {t("att.runningTime" as any)}: {formatDuration(Math.round((currentTime - activeWork.log.startTime) / 60000), t)}
                </p>
              </div>
              <Button
                variant="destructive"
                onClick={() => scanQrMut.mutate({ qrToken: "" })}
                disabled
              >
                <Square className="h-4 w-4 mr-2" />
                {t("att.scanQrToStop")}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* QR Scanner Section */}
      {isActive && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5" />
              {t("att.scanOrderQr")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground mb-4">
              {t("att.scanOrderQrDesc")}
            </p>
            <div className="flex gap-3">
              <Button onClick={startScanner} className="flex-1">
                <ScanLine className="h-4 w-4 mr-2" />
                {t("att.openCameraScanner")}
              </Button>
            </div>
            <div className="mt-4">
              <p className="text-sm text-muted-foreground mb-2">{t("att.manualQrInput")}</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualQr}
                  onChange={(e) => setManualQr(e.target.value)}
                  placeholder={t("att.enterQrToken")}
                  className="flex-1 px-3 py-2 border rounded-md text-sm"
                  onKeyDown={(e) => e.key === "Enter" && handleManualScan()}
                />
                <Button
                  onClick={handleManualScan}
                  disabled={!manualQr.trim() || scanQrMut.isPending}
                >
                  {scanQrMut.isPending ? t("att.scanning") : t("att.scan")}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Scan Result */}
      {scanResult && (
        <Card className={`border-2 ${scanResult.action === "start" ? "border-green-500" : "border-orange-500"}`}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              {scanResult.action === "start" ? (
                <CheckCircle2 className="h-8 w-8 text-green-500" />
              ) : (
                <XCircle className="h-8 w-8 text-orange-500" />
              )}
              <div>
                <p className="font-bold text-lg">
                  {scanResult.action === "start" ? t("att.orderStarted") : t("att.orderEnded")}
                </p>
                <p className="text-muted-foreground">
                  {scanResult.orderNumber} — {scanResult.title}
                </p>
                {scanResult.durationMinutes !== undefined && (
                  <p className="text-sm mt-1">
                    {t("att.workingTime" as any)}: <strong>{formatDuration(scanResult.durationMinutes, t)}</strong>
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Manager: All employees today */}
      {isManager && allTodayQuery.data && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              {t("att.attendanceTodayAll")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {allTodayQuery.data.length === 0 ? (
              <p className="text-muted-foreground text-center py-4">
                {t("att.nobodyLoggedIn")}
              </p>
            ) : (
              <div className="space-y-2">
                {allTodayQuery.data.map((entry) => (
                  <div
                    key={entry.session.id}
                    className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-3 h-3 rounded-full ${
                          entry.session.status === "active"
                            ? "bg-green-500"
                            : entry.session.status === "on_break"
                            ? "bg-yellow-500"
                            : "bg-gray-400"
                        }`}
                      />
                      <div>
                        <p className="font-medium">{entry.userName || t("att.unknown")}</p>
                        <p className="text-xs text-muted-foreground capitalize">{entry.userRole}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4 text-sm">
                      <span>
                        <Clock className="h-3 w-3 inline mr-1" />
                        {formatTime(entry.session.clockIn)}
                      </span>
                      {entry.session.status === "active" && (
                        <Badge className="bg-green-500 text-white text-xs">{t("att.statusActive")}</Badge>
                      )}
                      {entry.session.status === "on_break" && (
                        <Badge className="bg-yellow-500 text-white text-xs">{t("att.statusBreak")}</Badge>
                      )}
                      {entry.session.status === "completed" && (
                        <span>
                          {t("att.until")} {entry.session.clockOut ? formatTime(entry.session.clockOut) : "—"}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* QR Scanner Dialog */}
      <Dialog open={scannerOpen} onOpenChange={(open) => !open && stopScanner()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ScanLine className="h-5 w-5" />
              {t("att.scanQr")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="relative aspect-square bg-black rounded-lg overflow-hidden">
              <video
                ref={videoRef}
                className="w-full h-full object-cover"
                playsInline
                muted
              />
              <div className="absolute inset-0 border-2 border-white/30 rounded-lg">
                <div className="absolute top-1/4 left-1/4 w-1/2 h-1/2 border-2 border-green-400 rounded-lg" />
              </div>
            </div>
            <p className="text-sm text-muted-foreground text-center">
              {t("att.holdQrToCamera")}
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={manualQr}
                onChange={(e) => setManualQr(e.target.value)}
                placeholder={t("att.orEnterTokenManually")}
                className="flex-1 px-3 py-2 border rounded-md text-sm"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleManualScan();
                    stopScanner();
                  }
                }}
              />
              <Button
                size="sm"
                onClick={() => {
                  handleManualScan();
                  stopScanner();
                }}
                disabled={!manualQr.trim()}
              >
                {t("att.ok")}
              </Button>
            </div>
            <Button variant="outline" className="w-full" onClick={stopScanner}>
              {t("att.cancel")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
