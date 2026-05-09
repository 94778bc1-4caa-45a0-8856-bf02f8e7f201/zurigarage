import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Truck,
  Search,
  Filter,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Clock,
  XCircle,
  Bot,
  User,
  ChevronLeft,
  ChevronRight,
  Package,
} from "lucide-react";

export default function AdminRelaOrders() {
  const { t } = useI18n();
  const [searchPlate, setSearchPlate] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [page, setPage] = useState(0);
  const pageSize = 20;

  const STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof CheckCircle2 }> = {
    bestellt: { label: t("rela.status.bestellt"), color: "bg-blue-100 text-blue-800 border-blue-200", icon: Clock },
    geliefert: { label: t("rela.status.geliefert"), color: "bg-green-100 text-green-800 border-green-200", icon: CheckCircle2 },
    fehler: { label: t("rela.status.fehler"), color: "bg-red-100 text-red-800 border-red-200", icon: AlertCircle },
    storniert: { label: t("rela.status.storniert"), color: "bg-gray-100 text-gray-600 border-gray-200", icon: XCircle },
  };

  const queryInput = useMemo(() => ({
    licensePlate: searchPlate || undefined,
    status: filterStatus !== "all" ? (filterStatus as any) : undefined,
    isAutomatic: filterType === "auto" ? true : filterType === "manual" ? false : undefined,
    limit: pageSize,
    offset: page * pageSize,
  }), [searchPlate, filterStatus, filterType, page]);

  const { data, isLoading, refetch } = trpc.rela.getOrders.useQuery(queryInput);
  const relaStatus = trpc.rela.status.useQuery();
  const triggerAutoOrder = trpc.rela.triggerAutoOrder.useMutation({
    onSuccess: (result) => {
      refetch();
      alert(t("rela.alert.autoOrderSuccess").replace("{count}", result.orderedCount.toString()));
    },
  });

  const orders = data?.orders || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / pageSize);

  // Stats
  const stats = useMemo(() => {
    if (!orders.length) return { bestellt: 0, geliefert: 0, fehler: 0, auto: 0 };
    return {
      bestellt: orders.filter((o: any) => o.status === "bestellt").length,
      geliefert: orders.filter((o: any) => o.status === "geliefert").length,
      fehler: orders.filter((o: any) => o.status === "fehler").length,
      auto: orders.filter((o: any) => o.isAutomatic).length,
    };
  }, [orders]);

  const formatDate = (ts: any) => {
    if (!ts) return "—";
    const d = new Date(typeof ts === "number" ? ts : ts);
    return d.toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  const formatDateTime = (ts: any) => {
    if (!ts) return "—";
    const d = new Date(typeof ts === "number" ? ts : ts);
    return d.toLocaleDateString("de-CH", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Truck className="h-6 w-6" />
            {t("rela.title")}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {t("rela.description")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {relaStatus.data?.configured && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => triggerAutoOrder.mutate()}
              disabled={triggerAutoOrder.isPending}
            >
              {triggerAutoOrder.isPending ? (
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Bot className="h-4 w-4 mr-2" />
              )}
              {t("rela.button.checkAutoOrder")}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            {t("rela.button.refresh")}
          </Button>
        </div>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-100">
                <Clock className="h-5 w-5 text-blue-700" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.bestellt}</p>
                <p className="text-xs text-muted-foreground">{t("rela.stats.bestellt")}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-100">
                <CheckCircle2 className="h-5 w-5 text-green-700" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.geliefert}</p>
                <p className="text-xs text-muted-foreground">{t("rela.stats.geliefert")}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-red-100">
                <AlertCircle className="h-5 w-5 text-red-700" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.fehler}</p>
                <p className="text-xs text-muted-foreground">{t("rela.stats.fehler")}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-100">
                <Bot className="h-5 w-5 text-purple-700" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.auto}</p>
                <p className="text-xs text-muted-foreground">{t("rela.stats.automatisch")}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-4 pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
              <Search className="h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("rela.filter.searchPlaceholder")}
                value={searchPlate}
                onChange={(e) => { setSearchPlate(e.target.value); setPage(0); }}
                className="h-9"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(0); }}>
                <SelectTrigger className="w-[140px] h-9">
                  <SelectValue placeholder={t("rela.filter.statusAll")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("rela.filter.statusAll")}</SelectItem>
                  <SelectItem value="bestellt">{t("rela.status.bestellt")}</SelectItem>
                  <SelectItem value="geliefert">{t("rela.status.geliefert")}</SelectItem>
                  <SelectItem value="fehler">{t("rela.status.fehler")}</SelectItem>
                  <SelectItem value="storniert">{t("rela.status.storniert")}</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterType} onValueChange={(v) => { setFilterType(v); setPage(0); }}>
                <SelectTrigger className="w-[150px] h-9">
                  <SelectValue placeholder={t("rela.filter.typeAll")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("rela.filter.typeAll")}</SelectItem>
                  <SelectItem value="auto">{t("rela.filter.typeAuto")}</SelectItem>
                  <SelectItem value="manual">{t("rela.filter.typeManual")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Orders Table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              {t("rela.table.title").replace("{total}", total.toString())}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : orders.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Truck className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>{t("rela.table.empty.title")}</p>
              <p className="text-xs mt-1">{t("rela.table.empty.description")}</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[100px]">{t("rela.table.header.date")}</TableHead>
                      <TableHead>{t("rela.table.header.plate")}</TableHead>
                      <TableHead>{t("rela.table.header.tirePass")}</TableHead>
                      <TableHead>{t("rela.table.header.deliveryDate")}</TableHead>
                      <TableHead>{t("rela.table.header.status")}</TableHead>
                      <TableHead>{t("rela.table.header.type")}</TableHead>
                      <TableHead>{t("rela.table.header.details")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order: any) => {
                      const statusConfig = STATUS_CONFIG[order.status] || STATUS_CONFIG.fehler;
                      const StatusIcon = statusConfig.icon;
                      let tireDetails: any = null;
                      try {
                        if (order.tireDetails) tireDetails = JSON.parse(order.tireDetails);
                      } catch {}

                      return (
                        <TableRow key={order.id}>
                          <TableCell className="text-xs whitespace-nowrap">
                            {formatDateTime(order.createdAt)}
                          </TableCell>
                          <TableCell>
                            <span className="font-mono font-medium">{order.licensePlate}</span>
                          </TableCell>
                          <TableCell>
                            {order.reifenpass ? (
                              <Badge variant="outline" className="font-mono">{order.reifenpass}</Badge>
                            ) : "—"}
                          </TableCell>
                          <TableCell className="text-sm">
                            {formatDate(order.deliveryDate)}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={`${statusConfig.color} flex items-center gap-1 w-fit`}>
                              <StatusIcon className="h-3 w-3" />
                              {statusConfig.label}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {order.isAutomatic ? (
                              <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 flex items-center gap-1 w-fit">
                                <Bot className="h-3 w-3" />
                                {t("rela.table.badge.auto")}
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="flex items-center gap-1 w-fit">
                                <User className="h-3 w-3" />
                                {t("rela.table.badge.manual")}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-xs max-w-[200px]">
                            {order.status === "fehler" && order.errorMessage ? (
                              <span className="text-red-600" title={order.errorMessage}>
                                {order.errorMessage.length > 50
                                  ? order.errorMessage.substring(0, 50) + "..."
                                  : order.errorMessage}
                              </span>
                            ) : tireDetails ? (
                              <span className="text-muted-foreground">
                                {tireDetails.tireType} {tireDetails.rimType} {tireDetails.dimension || ""}
                              </span>
                            ) : order.orderNumber ? (
                              <span className="text-muted-foreground">{t("rela.table.details.nr").replace("{number}", order.orderNumber)}</span>
                            ) : "—"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    {t("rela.pagination.info")
                      .replace("{current}", (page + 1).toString())
                      .replace("{total}", totalPages.toString())
                      .replace("{count}", total.toString())}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(Math.max(0, page - 1))}
                      disabled={page === 0}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
                      disabled={page >= totalPages - 1}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Connection Status */}
      {relaStatus.data && !relaStatus.data.configured && (
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="pt-4 pb-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-orange-600 mt-0.5" />
              <div>
                <p className="font-medium text-orange-800">{t("rela.error.notConfigured.title")}</p>
                <p className="text-sm text-orange-700 mt-1">
                  {t("rela.error.notConfigured.description")}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
