import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  RefreshCw,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Server,
  Activity,
  RotateCcw,
  Clock,
  ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { useI18n } from "@/lib/i18n";

export default function AdminIncaStatus() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const { t } = useI18n();

  const { data: stats, isLoading: statsLoading, refetch: refetchStats } =
    trpc.inca.stats.useQuery();
  const { data: logs, isLoading: logsLoading, refetch: refetchLogs } =
    trpc.inca.logs.useQuery({ limit: 50 });
  const { data: services } = trpc.inca.services.useQuery();

  const retryMutation = trpc.inca.retryPush.useMutation({
    onSuccess: (result) => {
      if (result.success) {
        toast.success(t("inca.pushSuccess"));
      } else {
        toast.error(`${t("inca.pushFailed")}: ${result.error}`);
      }
      refetchStats();
      refetchLogs();
    },
    onError: (err) => {
      toast.error(`${t("inca.error")}: ${err.message}`);
    },
  });

  const [retryingId, setRetryingId] = useState<number | null>(null);

  const handleRetry = (appointmentId: number) => {
    setRetryingId(appointmentId);
    retryMutation.mutate(
      { appointmentId },
      { onSettled: () => setRetryingId(null) }
    );
  };

  const handleRefresh = () => {
    refetchStats();
    refetchLogs();
    toast.info(t("inca.dataUpdated"));
  };

  const formatDate = (dateStr: string) => {
    const [y, m, d] = dateStr.split("-");
    return `${d}.${m}.${y}`;
  };

  const formatTimestamp = (ts: string | Date) => {
    const d = new Date(ts);
    return d.toLocaleString("de-CH", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t("inca.title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t("inca.subtitle")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            className="gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            {t("inca.refresh")}
          </Button>
          <a
            href="http://kalender.swissgarage.ch/portal/index.php?uid=zuri"
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="outline" size="sm" className="gap-2">
              <ExternalLink className="h-4 w-4" />
              {t("inca.portal")}
            </Button>
          </a>
        </div>
      </div>

      {/* Known Issue Banner */}
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <h3 className="font-medium text-amber-900">
              {t("inca.issueTitle")}
            </h3>
            <p className="text-sm text-amber-800 mt-1">
              {t("inca.issueDescription")}
            </p>
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("inca.totalPushes")}
            </CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {statsLoading ? "–" : stats?.total ?? 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("inca.success")}
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {statsLoading ? "–" : stats?.success ?? 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("inca.failed")}
            </CardTitle>
            <XCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {statsLoading ? "–" : stats?.failed ?? 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t("inca.lastPush")}
            </CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-sm font-medium">
              {statsLoading
                ? "–"
                : stats?.lastPush
                  ? formatTimestamp(stats.lastPush.createdAt)
                  : t("inca.noPushYet")}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Services Info */}
      {services && services.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Server className="h-4 w-4" />
              {t("inca.serviceMapping")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("inca.ourService")}</TableHead>
                  <TableHead>{t("inca.incaName")}</TableHead>
                  <TableHead>{t("inca.incaId")}</TableHead>
                  <TableHead>{t("inca.duration")}</TableHead>
                  <TableHead>{t("inca.price")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {services.map((svc) => (
                  <TableRow key={svc.key}>
                    <TableCell className="font-medium capitalize">
                      {svc.key === "raedermontage"
                        ? t("inca.wheelMounting")
                        : t("inca.tireMounting")}
                    </TableCell>
                    <TableCell>{svc.name}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{svc.id}</Badge>
                    </TableCell>
                    <TableCell>{svc.duration} {t("inca.min")}</TableCell>
                    <TableCell>CHF {svc.price.toFixed(2)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Push Log Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Activity className="h-4 w-4" />
            {t("inca.pushLog")}
            {logs && (
              <Badge variant="secondary" className="ml-2">
                {logs.length} {t("inca.entries")}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {logsLoading ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <RefreshCw className="h-5 w-5 animate-spin mr-2" />
              {t("inca.loadingLog")}
            </div>
          ) : !logs || logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Server className="h-10 w-10 mb-3 opacity-40" />
              <p className="text-sm">{t("inca.noPushesYet")}</p>
              <p className="text-xs mt-1">
                {t("inca.pushesAutoCreated")}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[60px]">{t("inca.status")}</TableHead>
                    <TableHead>{t("inca.customer")}</TableHead>
                    <TableHead>{t("inca.licensePlate")}</TableHead>
                    <TableHead>{t("inca.service")}</TableHead>
                    <TableHead>{t("inca.appointment")}</TableHead>
                    <TableHead>{t("inca.http")}</TableHead>
                    <TableHead>{t("inca.response")}</TableHead>
                    <TableHead>{t("inca.time")}</TableHead>
                    {isAdmin && <TableHead className="w-[80px]">{t("inca.action")}</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>
                        {log.success ? (
                          <Tooltip>
                            <TooltipTrigger>
                              <CheckCircle2 className="h-5 w-5 text-green-600" />
                            </TooltipTrigger>
                            <TooltipContent>{t("inca.success")}</TooltipContent>
                          </Tooltip>
                        ) : (
                          <Tooltip>
                            <TooltipTrigger>
                              <XCircle className="h-5 w-5 text-red-600" />
                            </TooltipTrigger>
                            <TooltipContent>
                              {log.errorMessage || t("inca.failed")}
                            </TooltipContent>
                          </Tooltip>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">
                        {log.customerName}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono">
                          {log.licensePlate}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">
                        {log.serviceType === "raedermontage"
                          ? t("inca.wheelMounting")
                          : t("inca.tireMounting")}
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {formatDate(log.appointmentDate)} {log.timeSlot}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            log.httpStatus === 200
                              ? "default"
                              : log.httpStatus >= 500
                                ? "destructive"
                                : "secondary"
                          }
                          className="text-xs"
                        >
                          {log.httpStatus || "–"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[120px] truncate">
                        {log.incaResponse || "–"}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                        {formatTimestamp(log.createdAt)}
                      </TableCell>
                      {isAdmin && (
                        <TableCell>
                          {!log.success && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleRetry(log.appointmentId)}
                              disabled={retryingId === log.appointmentId}
                              className="h-8 w-8 p-0"
                            >
                              <RotateCcw
                                className={`h-4 w-4 ${retryingId === log.appointmentId ? "animate-spin" : ""}`}
                              />
                            </Button>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
