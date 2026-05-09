import { useState, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Warehouse,
  Search,
  Plus,
  Edit2,
  Trash2,
  Package,
  Car,
  Phone,
  Mail,
  Loader2,
  Snowflake,
  Sun,
  CircleDot,
  RefreshCw,
  Truck,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Bot,
  User,
  ExternalLink,
  Eye,
  ArrowLeftRight,
  Link2,
  Gauge,
  Info,
  CalendarDays,
  ShoppingCart,
} from "lucide-react";
import { toast } from "sonner";
import { COMMON_TIRE_SIZES } from "@shared/booking";
import { useI18n } from "@/lib/i18n";

const STORAGE_TYPES = {
  reifen: "Reifen (ohne Felgen)",
  raeder: "Kompletträder (mit Felgen)",
} as const;

const SEASONS = {
  sommer: "Sommerreifen",
  winter: "Winterreifen",
  ganzjahr: "Ganzjahresreifen",
} as const;

const SEASON_ICONS: Record<string, React.ReactNode> = {
  sommer: <Sun className="h-3.5 w-3.5" />,
  winter: <Snowflake className="h-3.5 w-3.5" />,
  ganzjahr: <CircleDot className="h-3.5 w-3.5" />,
};

const ORDER_STATUS_CONFIG: Record<string, { label: string; color: string; icon: typeof CheckCircle2 }> = {
  bestellt: { label: "Bestellt", color: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800", icon: Clock },
  geliefert: { label: "Geliefert", color: "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800", icon: CheckCircle2 },
  fehler: { label: "Fehler", color: "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800", icon: AlertCircle },
  storniert: { label: "Storniert", color: "bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:border-gray-700", icon: XCircle },
};

// ---- Storage Form (for local entries) ----

function StorageForm({
  onSubmit,
  initialData,
  isLoading,
}: {
  onSubmit: (data: any) => void;
  initialData?: any;
  isLoading: boolean;
}) {
  const { t, dateLocale } = useI18n();
  const [form, setForm] = useState({
    customerName: initialData?.customerName ?? "",
    customerPhone: initialData?.customerPhone ?? "",
    customerEmail: initialData?.customerEmail ?? "",
    licensePlate: initialData?.licensePlate ?? "",
    storageType: initialData?.storageType ?? "raeder",
    tireBrand: initialData?.tireBrand ?? "",
    tireSize: initialData?.tireSize ?? "",
    rimType: initialData?.rimType ?? "",
    season: initialData?.season ?? "",
    quantity: initialData?.quantity ?? 4,
    storageLocation: initialData?.storageLocation ?? "",
    conditionNotes: initialData?.conditionNotes ?? "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      ...form,
      customerEmail: form.customerEmail || undefined,
      tireBrand: form.tireBrand || undefined,
      tireSize: form.tireSize || undefined,
      rimType: form.rimType || undefined,
      season: form.season || undefined,
      storageLocation: form.storageLocation || undefined,
      conditionNotes: form.conditionNotes || undefined,
      quantity: Number(form.quantity),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>{t("stor.customerName")}</Label>
          <Input
            value={form.customerName}
            onChange={(e) => setForm({ ...form, customerName: e.target.value })}
            placeholder="Max Mustermann"
            required
          />
        </div>
        <div className="space-y-2">
          <Label>{t("stor.phone")}</Label>
          <Input
            value={form.customerPhone}
            onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
            placeholder="+41 79 123 45 67"
            required
          />
        </div>
        <div className="space-y-2">
          <Label>{t("stor.email")}</Label>
          <Input
            type="email"
            value={form.customerEmail}
            onChange={(e) => setForm({ ...form, customerEmail: e.target.value })}
            placeholder="max@beispiel.ch"
          />
        </div>
        <div className="space-y-2">
          <Label>{t("stor.licensePlate")}</Label>
          <Input
            value={form.licensePlate}
            onChange={(e) => setForm({ ...form, licensePlate: e.target.value.toUpperCase() })}
            placeholder="ZH 123456"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>{t("stor.storageType")}</Label>
          <Select
            value={form.storageType}
            onValueChange={(v) => setForm({ ...form, storageType: v })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="reifen">{t("stor.typeReifen")}</SelectItem>
              <SelectItem value="raeder">{t("stor.typeRaeder")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>{t("stor.season")}</Label>
          <Select
            value={form.season}
            onValueChange={(v) => setForm({ ...form, season: v })}
          >
            <SelectTrigger>
              <SelectValue placeholder={t("stor.selectSeason")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="sommer">{t("stor.seasonSommer")}</SelectItem>
              <SelectItem value="winter">{t("stor.seasonWinter")}</SelectItem>
              <SelectItem value="ganzjahr">{t("stor.seasonAllYear")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label>{t("stor.tireBrand")}</Label>
          <Input
            value={form.tireBrand}
            onChange={(e) => setForm({ ...form, tireBrand: e.target.value })}
            placeholder="z.B. Michelin, Continental"
          />
        </div>
        <div className="space-y-2">
          <Label>{t("stor.tireSize")}</Label>
          <Select
            value={form.tireSize}
            onValueChange={(v) => setForm({ ...form, tireSize: v })}
          >
            <SelectTrigger>
              <SelectValue placeholder={t("stor.selectSize")} />
            </SelectTrigger>
            <SelectContent>
              {COMMON_TIRE_SIZES.map((size) => (
                <SelectItem key={size} value={size}>{size}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>{t("stor.rimType")}</Label>
          <Select
            value={form.rimType}
            onValueChange={(v) => setForm({ ...form, rimType: v })}
          >
            <SelectTrigger>
              <SelectValue placeholder={t("stor.rimType")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="stahlfelgen">{t("stor.rimTypeSteel")}</SelectItem>
              <SelectItem value="alufelgen">{t("stor.rimTypeAlu")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>{t("stor.quantity")}</Label>
          <Input
            type="number"
            min={1}
            max={20}
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: parseInt(e.target.value) || 4 })}
          />
        </div>
        <div className="space-y-2">
          <Label>{t("stor.storageLocation")}</Label>
          <Input
            value={form.storageLocation}
            onChange={(e) => setForm({ ...form, storageLocation: e.target.value })}
            placeholder={t("stor.storageLocationPlaceholder")}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label>{t("stor.conditionNotes")}</Label>
        <Textarea
          value={form.conditionNotes}
          onChange={(e) => setForm({ ...form, conditionNotes: e.target.value })}
          placeholder={t("stor.conditionPlaceholder")}
          rows={3}
        />
      </div>

      <Button type="submit" disabled={isLoading} className="w-full">
        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {initialData ? t("stor.update") : t("stor.store")}
      </Button>
    </form>
  );
}

// ---- Tab Buttons ----

type TabType = "rela" | "orders" | "local";

function TabBar({ activeTab, onTabChange, relaCounts, orderCounts, localCount }: {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  relaCounts: { total: number; loading: boolean };
  orderCounts: { bestellt: number; loading: boolean };
  localCount: number;
}) {
  const { t } = useI18n();
  return (
    <div className="flex gap-2 flex-wrap">
      <button
        onClick={() => onTabChange("rela")}
        className={`flex items-center gap-2 px-4 py-3 rounded-lg border-2 transition-all text-left ${
          activeTab === "rela"
            ? "border-primary bg-primary/5 shadow-sm"
            : "border-border hover:border-primary/40 hover:bg-muted/50"
        }`}
      >
        <Warehouse className={`h-5 w-5 ${activeTab === "rela" ? "text-primary" : "text-muted-foreground"}`} />
        <div>
          <div className="font-semibold text-sm">{t("stor.tabActiveStorage")}</div>
          <div className="text-xs text-muted-foreground">
            {relaCounts.loading ? (
              <Loader2 className="h-3 w-3 animate-spin inline" />
            ) : (
              <span className="font-bold text-foreground">{relaCounts.total}</span>
            )}
            {" "}{t("stor.tabAtRela")}
          </div>
        </div>
      </button>

      <button
        onClick={() => onTabChange("orders")}
        className={`flex items-center gap-2 px-4 py-3 rounded-lg border-2 transition-all text-left ${
          activeTab === "orders"
            ? "border-primary bg-primary/5 shadow-sm"
            : "border-border hover:border-primary/40 hover:bg-muted/50"
        }`}
      >
        <Truck className={`h-5 w-5 ${activeTab === "orders" ? "text-primary" : "text-muted-foreground"}`} />
        <div>
          <div className="font-semibold text-sm">{t("stor.tabOrderedWheels")}</div>
          <div className="text-xs text-muted-foreground">
            {orderCounts.loading ? (
              <Loader2 className="h-3 w-3 animate-spin inline" />
            ) : (
              <>
                <span className="font-bold text-blue-600 dark:text-blue-400">{orderCounts.bestellt}</span> {t("stor.tabOrderedAtRela")}
              </>
            )}
          </div>
        </div>
      </button>

      <button
        onClick={() => onTabChange("local")}
        className={`flex items-center gap-2 px-4 py-3 rounded-lg border-2 transition-all text-left ${
          activeTab === "local"
            ? "border-primary bg-primary/5 shadow-sm"
            : "border-border hover:border-primary/40 hover:bg-muted/50"
        }`}
      >
        <Package className={`h-5 w-5 ${activeTab === "local" ? "text-primary" : "text-muted-foreground"}`} />
        <div>
          <div className="font-semibold text-sm">{t("stor.tabLocalStorage")}</div>
          <div className="text-xs text-muted-foreground">
            <span className="font-bold text-foreground">{localCount}</span> {t("stor.tabManuallyRecorded")}
          </div>
        </div>
      </button>
    </div>
  );
}

// ---- Rela Active Storage Tab ----

// ---- Rela Detail Dialog ----

function RelaDetailDialog({ detailId, licensePlate, onClose }: {
  detailId: string;
  licensePlate: string;
  onClose: () => void;
}) {
  const { t, dateLocale } = useI18n();
  const detailQuery = trpc.rela.getDetails.useQuery(
    { detailCm: detailId },
    { enabled: !!detailId }
  );

  const detail = detailQuery.data;

  return (
    <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <Warehouse className="h-5 w-5" />
          {t("stor.wheelSetDetails")}
          <Badge variant="outline" className="font-mono ml-2">{licensePlate}</Badge>
        </DialogTitle>
        <DialogDescription>
          {t("stor.fullDetailsFromRela")}
        </DialogDescription>
      </DialogHeader>

      {detailQuery.isLoading && (
        <div className="py-12 text-center">
          <Loader2 className="h-8 w-8 mx-auto mb-4 animate-spin text-muted-foreground" />
          <p className="text-muted-foreground">{t("stor.loadingDetailsFromRela")}</p>
        </div>
      )}

      {detailQuery.error && (
        <div className="py-8 text-center text-red-500">
          <AlertCircle className="h-8 w-8 mx-auto mb-2" />
          <p>{t("stor.loadError", { msg: detailQuery.error.message })}</p>
        </div>
      )}

      {detail && (
        <div className="space-y-6">
          {/* General Info */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("stor.reifenpass")}</p>
              <p className="font-mono font-bold text-lg">{detail.reifenpass}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("stor.orderNumber")}</p>
              <p className="font-medium">{detail.orderNumber || "-"}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("stor.kontrollschild")}</p>
              <p className="font-mono font-semibold">{detail.licensePlate}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("stor.vehicle")}</p>
              <p className="font-medium">{detail.brand} {detail.model}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("stor.rimTypeLabel")}</p>
              <p>{detail.rimType || "-"}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("stor.tireType")}</p>
              <p className="flex items-center gap-1">
                {detail.tireType?.toLowerCase().includes("winter") ? (
                  <><Snowflake className="h-4 w-4 text-blue-500" /> {detail.tireType}</>
                ) : detail.tireType?.toLowerCase().includes("sommer") ? (
                  <><Sun className="h-4 w-4 text-amber-500" /> {detail.tireType}</>
                ) : (
                  detail.tireType || "-"
                )}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("stor.tireCount")}</p>
              <p>{detail.tireCount ?? "-"}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("stor.customerNumber")}</p>
              <p>{detail.customerNumber || "-"}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t("stor.storedDate")}</p>
              <p>{detail.storedDate || "-"}</p>
            </div>
          </div>

          {detail.note && (
            <div className="p-3 bg-muted/50 rounded-lg">
              <p className="text-xs text-muted-foreground mb-1">{t("stor.note")}</p>
              <p className="text-sm">{detail.note}</p>
            </div>
          )}

          {/* Tire Details Table */}
          {detail.tires && detail.tires.length > 0 && (
            <div>
              <h4 className="font-semibold mb-3 flex items-center gap-2">
                <Gauge className="h-4 w-4" />
                {t("stor.tireDetails", { count: detail.tires.length })}
              </h4>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("stor.position")}</TableHead>
                      <TableHead>{t("stor.brand")}</TableHead>
                      <TableHead>{t("stor.profile")}</TableHead>
                      <TableHead>{t("stor.dimension")}</TableHead>
                      <TableHead>{t("stor.dotNumber")}</TableHead>
                      <TableHead>{t("stor.treadDepth")}</TableHead>
                      <TableHead>{t("stor.winterMarking")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.tires.map((tire: any, idx: number) => {
                      const positions = [t("stor.posFL"), t("stor.posFR"), t("stor.posRL"), t("stor.posRR")];
                      const treadDepth = tire.treadDepth ? parseFloat(tire.treadDepth) : null;
                      let treadColor = "text-green-600 dark:text-green-400";
                      if (treadDepth !== null) {
                        if (treadDepth < 3) treadColor = "text-red-600 dark:text-red-400";
                        else if (treadDepth < 4.5) treadColor = "text-amber-600 dark:text-amber-400";
                      }

                      return (
                        <TableRow key={idx}>
                          <TableCell className="font-medium text-sm">
                            {positions[idx] || t("stor.tireN", { n: idx + 1 })}
                          </TableCell>
                          <TableCell className="text-sm">{tire.brand || "-"}</TableCell>
                          <TableCell className="text-sm">{tire.profile || "-"}</TableCell>
                          <TableCell className="text-sm font-mono">{tire.dimension || "-"}</TableCell>
                          <TableCell className="text-sm font-mono">{tire.dotNumber || "-"}</TableCell>
                          <TableCell>
                            {treadDepth !== null ? (
                              <span className={`font-bold ${treadColor}`}>
                                {treadDepth.toFixed(1)} mm
                              </span>
                            ) : "-"}
                          </TableCell>
                          <TableCell>
                            {tire.winterMarking ? (
                              <Badge variant="outline" className="gap-1 text-xs bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300">
                                <Snowflake className="h-3 w-3" />
                                Alpine
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground text-sm">-</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </div>
      )}
    </DialogContent>
  );
}

// ---- Sync Status Card ----

function SyncStatusCard() {
  const { t, dateLocale } = useI18n();
  const lastSync = trpc.rela.lastSyncResult.useQuery(undefined, {
    staleTime: 60_000,
  });
  const syncMutation = trpc.rela.syncCustomers.useMutation({
    onSuccess: (data) => {
      toast.success(t("stor.syncDone", { matched: data.matched, unmatched: data.unmatched }));
      lastSync.refetch();
    },
    onError: (err) => toast.error(t("stor.syncError", { msg: err.message })),
  });

  const syncData = lastSync.data;

  return (
    <Card className="border-dashed">
      <CardContent className="py-3 px-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <ArrowLeftRight className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="text-sm">
              <span className="font-medium">{t("stor.syncTitle")}</span>
              {syncData ? (
                <span className="text-muted-foreground ml-2">
                  {t("stor.lastSync", { date: new Date(syncData.syncedAt!).toLocaleString(dateLocale) })}
                  {" \u00b7 "}
                  <span className="text-green-600 dark:text-green-400 font-medium">{t("stor.matched", { count: syncData.matched })}</span>,{" "}
                  <span className="text-amber-600 dark:text-amber-400 font-medium">{t("stor.open", { count: syncData.unmatched })}</span>
                </span>
              ) : (
                <span className="text-muted-foreground ml-2">{t("stor.noSyncYet")}</span>
              )}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
          >
            {syncMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
            ) : (
              <ArrowLeftRight className="h-3.5 w-3.5 mr-1" />
            )}
            {t("stor.syncNow")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ---- Season Helpers ----

/** Calculate Easter Sunday for a given year using the Anonymous Gregorian algorithm */
function getEasterDate(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/** Determine current season: Winter = Oct 1 to Easter, Sommer = Easter to Oct 1 */
function getCurrentSeason(): "winter" | "sommer" {
  const now = new Date();
  const year = now.getFullYear();
  const easter = getEasterDate(year);
  const oct1 = new Date(year, 9, 1); // October 1
  if (now < easter) return "winter";
  if (now < oct1) return "sommer";
  return "winter";
}

/** Map Rela tireType string to season */
function getTireSeason(tireType: string): "sommer" | "winter" | "ganzjahres" {
  const t = (tireType || "").toLowerCase();
  if (t.includes("winter") || t.includes("schnee")) return "winter";
  if (t.includes("sommer") || t.includes("summer")) return "sommer";
  if (t.includes("ganzjahr") || t.includes("allwetter") || t.includes("all season") || t.includes("4 season")) return "ganzjahres";
  return "ganzjahres"; // default if unknown
}

const SEASON_CONFIG = {
  sommer: {
    icon: Sun,
    label: "stor.seasonSommerShort",
    color: "text-amber-500",
    bgColor: "bg-amber-50 dark:bg-amber-900/20",
    borderColor: "border-amber-200 dark:border-amber-800",
    textColor: "text-amber-700 dark:text-amber-300",
  },
  winter: {
    icon: Snowflake,
    label: "stor.seasonWinterShort",
    color: "text-blue-500",
    bgColor: "bg-blue-50 dark:bg-blue-900/20",
    borderColor: "border-blue-200 dark:border-blue-800",
    textColor: "text-blue-700 dark:text-blue-300",
  },
  ganzjahres: {
    icon: CircleDot,
    label: "stor.seasonAllYearShort",
    color: "text-emerald-500",
    bgColor: "bg-emerald-50 dark:bg-emerald-900/20",
    borderColor: "border-emerald-200 dark:border-emerald-800",
    textColor: "text-emerald-700 dark:text-emerald-300",
  },
} as const;

function SeasonBadge({ tireType }: { tireType: string }) {
  const { t } = useI18n();
  const season = getTireSeason(tireType);
  const config = SEASON_CONFIG[season];
  const Icon = config.icon;

  return (
    <Badge
      variant="outline"
      className={`gap-1 ${config.bgColor} ${config.textColor} ${config.borderColor}`}
    >
      <Icon className="h-3 w-3" />
      {t(config.label as any)}
    </Badge>
  );
}

// ---- Rela Active Storage Tab ----

function RelaStorageTab() {
  const { t, dateLocale } = useI18n();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDetail, setSelectedDetail] = useState<{ detailId: string; licensePlate: string } | null>(null);
  const [orderDialogItem, setOrderDialogItem] = useState<any>(null);
  const [deliveryDateInput, setDeliveryDateInput] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");
  const utils = trpc.useUtils();

  const relaData = trpc.rela.getAllStored.useQuery(undefined, {
    staleTime: 2 * 60 * 1000, // Cache for 2 minutes
    refetchOnWindowFocus: false,
  });

  // Poll tireType enrichment status - when enrichment finishes, refetch the list
  const enrichmentStatus = trpc.rela.tireTypeStatus.useQuery(undefined, {
    refetchInterval: relaData.data?.enriching ? 3000 : false, // Poll every 3s while enriching
    enabled: !!relaData.data?.enriching,
  });

  // Auto-refetch when enrichment completes
  useEffect(() => {
    if (enrichmentStatus.data && !enrichmentStatus.data.enriching && relaData.data?.enriching) {
      // Enrichment just finished - refetch the main data to get updated tireTypes
      relaData.refetch();
    }
  }, [enrichmentStatus.data?.enriching]);

  const setDeliveryDateMutation = trpc.rela.setDeliveryDate.useMutation({
    onSuccess: () => {
      toast.success(t("stor.orderSuccess", { plate: orderDialogItem?.licensePlate || "" }));
      setOrderDialogItem(null);
      setDeliveryDateInput("");
      setDeliveryNote("");
      utils.rela.getAllStored.invalidate();
      utils.rela.getAllOrdered.invalidate();
    },
    onError: (err) => {
      toast.error(t("stor.orderFailed", { msg: err.message }));
    },
  });

  const handleOrder = () => {
    if (!orderDialogItem || !deliveryDateInput) return;
    const deliveryDate = new Date(deliveryDateInput).getTime();
    if (isNaN(deliveryDate)) {
      toast.error(t("stor.invalidDate"));
      return;
    }
    setDeliveryDateMutation.mutate({
      detailCm: orderDialogItem.detailCm,
      deliveryDate,
      licensePlate: orderDialogItem.licensePlate,
      reifenpass: orderDialogItem.reifenpass,
      deliveryNote: deliveryNote || undefined,
    });
  };

  const filteredItems = useMemo(() => {
    if (!relaData.data?.items) return [];
    if (!searchQuery) return relaData.data.items;
    const q = searchQuery.toLowerCase();
    return relaData.data.items.filter((item: any) =>
      item.licensePlate?.toLowerCase().includes(q) ||
      item.reifenpass?.toLowerCase().includes(q) ||
      item.brand?.toLowerCase().includes(q) ||
      item.model?.toLowerCase().includes(q) ||
      item.customerNumber?.includes(q)
    );
  }, [relaData.data?.items, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Search + Refresh */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-10"
            placeholder={t("stor.searchRelaPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={() => relaData.refetch()}
          disabled={relaData.isFetching}
        >
          <RefreshCw className={`h-4 w-4 ${relaData.isFetching ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {/* Season Summary */}
      {!relaData.isLoading && filteredItems.length > 0 && (() => {
        const currentSeason = getCurrentSeason();
        const seasonCounts = filteredItems.reduce((acc: Record<string, number>, item: any) => {
          const s = getTireSeason(item.tireType);
          acc[s] = (acc[s] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);
        const easterDate = getEasterDate(new Date().getFullYear());
        const easterStr = easterDate.toLocaleDateString("de-CH", { day: "2-digit", month: "long" });

        return (
          <div className="flex flex-wrap items-center gap-3 px-1">
            <div className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
              {currentSeason === "sommer" ? (
                <><Sun className="h-4 w-4 text-amber-500" /> {t("stor.summerSeason")}</>
              ) : (
                <><Snowflake className="h-4 w-4 text-blue-500" /> {t("stor.winterSeason")}</>
              )}
              <span className="text-xs">({t("stor.easter", { date: easterStr })})</span>
            </div>
            <div className="h-4 w-px bg-border" />
            {seasonCounts.winter ? (
              <div className="flex items-center gap-1 text-xs">
                <Snowflake className="h-3.5 w-3.5 text-blue-500" />
                <span className="font-semibold">{seasonCounts.winter}</span>
                <span className="text-muted-foreground">{t("stor.seasonWinterShort")}</span>
              </div>
            ) : null}
            {seasonCounts.sommer ? (
              <div className="flex items-center gap-1 text-xs">
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                <span className="font-semibold">{seasonCounts.sommer}</span>
                <span className="text-muted-foreground">{t("stor.seasonSommerShort")}</span>
              </div>
            ) : null}
            {seasonCounts.ganzjahres ? (
              <div className="flex items-center gap-1 text-xs">
                <CircleDot className="h-3.5 w-3.5 text-emerald-500" />
                <span className="font-semibold">{seasonCounts.ganzjahres}</span>
                <span className="text-muted-foreground">{t("stor.seasonAllYearShort")}</span>
              </div>
            ) : null}
            {relaData.data?.enriching && (
              <>
                <div className="h-4 w-px bg-border" />
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  <span>{t("stor.tireTypeLoading")}</span>
                </div>
              </>
            )}
          </div>
        );
      })()}

      {/* Error */}
      {relaData.data?.error && (
        <Card className="border-red-200 dark:border-red-800">
          <CardContent className="py-4 flex items-center gap-3 text-red-600 dark:text-red-400">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <div>
              <p className="font-medium">{t("stor.relaConnectionError")}</p>
              <p className="text-sm text-muted-foreground">{relaData.data.error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Loading */}
      {relaData.isLoading && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Loader2 className="h-8 w-8 mx-auto mb-4 animate-spin" />
            <p className="text-lg font-medium">{t("stor.loadingRelaData")}</p>
            <p className="text-sm mt-1">{t("stor.connectingToRela")}</p>
          </CardContent>
        </Card>
      )}

      {/* Table */}
      {!relaData.isLoading && filteredItems.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("stor.reifenpass")}</TableHead>
                    <TableHead>{t("stor.kontrollschild")}</TableHead>
                    <TableHead>{t("stor.vehicle")}</TableHead>
                    <TableHead className="text-center">{t("stor.season")}</TableHead>
                    <TableHead>{t("stor.customerNrShort")}</TableHead>
                    <TableHead>{t("stor.storedDate")}</TableHead>
                    <TableHead>{t("stor.deliveryDate")}</TableHead>
                    <TableHead>{t("stor.status")}</TableHead>
                    <TableHead>{t("stor.action")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item: any, idx: number) => (
                    <TableRow
                      key={`${item.reifenpass}-${idx}`}
                      className={`cursor-pointer hover:bg-muted/60 transition-colors ${item.detailId ? '' : 'cursor-default'}`}
                      onClick={() => {
                        if (item.detailId) {
                          setSelectedDetail({ detailId: item.detailId, licensePlate: item.licensePlate || item.reifenpass });
                        } else {
                          toast.info(t("stor.noDetailId"));
                        }
                      }}
                    >
                      <TableCell>
                        <Badge variant="outline" className="font-mono font-bold">
                          {item.reifenpass}
                        </Badge>
                        {item.orderNumber && (
                          <div className="text-xs text-muted-foreground mt-0.5">{item.orderNumber}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="font-mono font-semibold">{item.licensePlate}</span>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{item.brand} {item.model}</div>
                        {item.vehicleIdNr && (
                          <div className="text-xs text-muted-foreground">{item.vehicleIdNr}</div>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <SeasonBadge tireType={item.tireType} />
                      </TableCell>
                      <TableCell>
                        <span className="text-muted-foreground">{item.customerNumber || "-"}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{item.storedDate || "-"}</span>
                      </TableCell>
                      <TableCell>
                        {item.deliveryDate ? (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800">
                            <Truck className="h-3 w-3 mr-1" />
                            {item.deliveryDate}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Badge className="bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800">
                            <Warehouse className="h-3 w-3 mr-1" />
                            {t("stor.statusEingelagert")}
                          </Badge>
                          {item.detailId && (
                            <Eye className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {!item.deliveryDate && item.detailCm ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1 text-xs"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOrderDialogItem(item);
                              // Set default delivery date to tomorrow
                              const tomorrow = new Date();
                              tomorrow.setDate(tomorrow.getDate() + 1);
                              setDeliveryDateInput(tomorrow.toISOString().split("T")[0]);
                              setDeliveryNote("");
                            }}
                          >
                            <ShoppingCart className="h-3 w-3" />
                            {t("stor.order")}
                          </Button>
                        ) : item.deliveryDate ? (
                          <Badge variant="outline" className="text-xs bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300">
                            <Clock className="h-3 w-3 mr-1" />
                            {t("stor.statusBestellt")}
                          </Badge>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty */}
      {!relaData.isLoading && filteredItems.length === 0 && !relaData.data?.error && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Warehouse className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium">
              {searchQuery ? t("stor.noHits") : t("stor.noRelaStorage")}
            </p>
            <p className="text-sm mt-1">
              {searchQuery ? t("stor.tryOtherSearch") : t("stor.noWheelSetsStored")}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Summary */}
      {!relaData.isLoading && filteredItems.length > 0 && (
        <p className="text-xs text-muted-foreground text-right">
          {searchQuery ? t("stor.entriesOfTotal", { shown: filteredItems.length, total: relaData.data?.items?.length ?? 0 }) : t("stor.entries", { count: filteredItems.length })}
          {" \u00b7 "}{t("stor.lastUpdated", { time: relaData.dataUpdatedAt ? new Date(relaData.dataUpdatedAt).toLocaleTimeString(dateLocale) : "-" })}
          {" \u00b7 "}<span className="italic">{t("stor.clickRowForDetails")}</span>
        </p>
      )}

      {/* Detail Dialog */}
      <Dialog
        open={!!selectedDetail}
        onOpenChange={(open) => { if (!open) setSelectedDetail(null); }}
      >
        {selectedDetail && (
          <RelaDetailDialog
            detailId={selectedDetail.detailId}
            licensePlate={selectedDetail.licensePlate}
            onClose={() => setSelectedDetail(null)}
          />
        )}
      </Dialog>

      {/* Order Dialog */}
      <Dialog
        open={!!orderDialogItem}
        onOpenChange={(open) => { if (!open) { setOrderDialogItem(null); setDeliveryDateInput(""); setDeliveryNote(""); } }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShoppingCart className="h-5 w-5" />
              {t("stor.orderWheelSet")}
            </DialogTitle>
            <DialogDescription>
              {t("stor.orderDialogDesc")}
            </DialogDescription>
          </DialogHeader>

          {orderDialogItem && (
            <div className="space-y-4">
              {/* Wheel set info */}
              <div className="bg-muted/50 rounded-lg p-3 space-y-1">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="font-mono font-bold">{orderDialogItem.reifenpass}</Badge>
                  <span className="font-mono font-semibold">{orderDialogItem.licensePlate}</span>
                </div>
                <div className="text-sm text-muted-foreground">
                  {orderDialogItem.brand} {orderDialogItem.model}
                </div>
              </div>

              {/* Delivery date */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4" />
                  {t("stor.deliveryDateRequired")}
                </Label>
                <Input
                  type="date"
                  value={deliveryDateInput}
                  onChange={(e) => setDeliveryDateInput(e.target.value)}
                  min={new Date().toISOString().split("T")[0]}
                  required
                />
              </div>

              {/* Note */}
              <div className="space-y-2">
                <Label>{t("stor.noteOptional")}</Label>
                <Textarea
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder={t("stor.notePlaceholder")}
                  rows={2}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => { setOrderDialogItem(null); setDeliveryDateInput(""); setDeliveryNote(""); }}
            >
              {t("stor.cancel")}
            </Button>
            <Button
              onClick={handleOrder}
              disabled={!deliveryDateInput || setDeliveryDateMutation.isPending}
            >
              {setDeliveryDateMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <ShoppingCart className="h-4 w-4 mr-2" />
              )}
              {t("stor.order")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---- Orders Tab (Live Rela Data) ----

function OrdersTab() {
  const { t, dateLocale } = useI18n();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDetail, setSelectedDetail] = useState<{ detailId: string; licensePlate: string } | null>(null);

  const orderedData = trpc.rela.getAllOrdered.useQuery(undefined, {
    staleTime: 2 * 60 * 1000, // Cache for 2 minutes
    refetchOnWindowFocus: false,
  });

  const filteredItems = useMemo(() => {
    if (!orderedData.data?.items) return [];
    if (!searchQuery) return orderedData.data.items;
    const q = searchQuery.toLowerCase();
    return orderedData.data.items.filter((item: any) =>
      item.licensePlate?.toLowerCase().includes(q) ||
      item.reifenpass?.toLowerCase().includes(q) ||
      item.vehicle?.toLowerCase().includes(q) ||
      item.customerNumber?.includes(q) ||
      item.bestelltVon?.toLowerCase().includes(q)
    );
  }, [orderedData.data?.items, searchQuery]);

  return (
    <div className="space-y-4">
      {/* Search + Refresh */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-10"
            placeholder={t("stor.searchOrdersPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={() => orderedData.refetch()}
          disabled={orderedData.isFetching}
        >
          <RefreshCw className={`h-4 w-4 ${orderedData.isFetching ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {/* Error */}
      {orderedData.data?.error && (
        <Card className="border-red-200 dark:border-red-800">
          <CardContent className="py-4 flex items-center gap-3 text-red-600 dark:text-red-400">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <div>
              <p className="font-medium">{t("stor.relaConnectionError")}</p>
              <p className="text-sm text-muted-foreground">{orderedData.data.error}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Loading */}
      {orderedData.isLoading && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Loader2 className="h-8 w-8 mx-auto mb-4 animate-spin" />
            <p className="text-lg font-medium">{t("stor.loadingOrderedWheels")}</p>
            <p className="text-sm mt-1">{t("stor.connectingToRela")}</p>
          </CardContent>
        </Card>
      )}

      {/* Table */}
      {!orderedData.isLoading && filteredItems.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>{t("stor.reifenpass")}</TableHead>
                    <TableHead>{t("stor.kontrollschild")}</TableHead>
                    <TableHead>{t("stor.vehicle")}</TableHead>
                    <TableHead>{t("stor.customerNrShort")}</TableHead>
                    <TableHead>{t("stor.deliveryDate")}</TableHead>
                    <TableHead>{t("stor.orderedBy")}</TableHead>
                    <TableHead>{t("stor.pickedUp")}</TableHead>
                    <TableHead>{t("stor.dimension")}</TableHead>
                    <TableHead>{t("stor.status")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredItems.map((item: any, idx: number) => (
                    <TableRow
                      key={`${item.reifenpass}-${idx}`}
                      className={`cursor-pointer hover:bg-muted/60 transition-colors ${item.radsatzDetailId ? '' : 'cursor-default'}`}
                      onClick={() => {
                        if (item.radsatzDetailId) {
                          setSelectedDetail({ detailId: item.radsatzDetailId, licensePlate: item.licensePlate || item.reifenpass });
                        } else {
                          toast.info(t("stor.noDetailId"));
                        }
                      }}
                    >
                      <TableCell className="text-sm text-muted-foreground">
                        {item.rowNumber}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-mono font-bold">
                          {item.reifenpass}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono font-semibold">{item.licensePlate}</span>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-sm">{item.vehicle}</div>
                      </TableCell>
                      <TableCell>
                        <span className="text-muted-foreground">{item.customerNumber || "-"}</span>
                      </TableCell>
                      <TableCell>
                        {item.liefertermin ? (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800">
                            <Truck className="h-3 w-3 mr-1" />
                            {item.liefertermin}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {item.bestelltVon ? (
                          <Badge variant="outline" className="gap-1 text-xs">
                            <User className="h-3 w-3" />
                            {item.bestelltVon}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{item.abgeholtDate || "-"}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-mono">{item.dimension || "-"}</span>
                        {item.tireTypeCode && (
                          <span className="text-xs text-muted-foreground ml-1">({item.tireTypeCode})</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Badge className="bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800">
                            <Clock className="h-3 w-3 mr-1" />
                            {t("stor.statusBestellt")}
                          </Badge>
                          {item.radsatzDetailId && (
                            <Eye className="h-4 w-4 text-muted-foreground" />
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Empty */}
      {!orderedData.isLoading && filteredItems.length === 0 && !orderedData.data?.error && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <Truck className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium">
              {searchQuery ? t("stor.noHits") : t("stor.noOrderedWheels")}
            </p>
            <p className="text-sm mt-1">
              {searchQuery ? t("stor.tryOtherSearch") : t("stor.noOrderedWheelsDesc")}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Summary */}
      {!orderedData.isLoading && filteredItems.length > 0 && (
        <p className="text-xs text-muted-foreground text-right">
          {searchQuery ? t("stor.entriesOfTotal", { shown: filteredItems.length, total: orderedData.data?.items?.length ?? 0 }) : t("stor.entries", { count: filteredItems.length })}
          {" \u00b7 "}{t("stor.lastUpdated", { time: orderedData.dataUpdatedAt ? new Date(orderedData.dataUpdatedAt).toLocaleTimeString(dateLocale) : "-" })}
          {" \u00b7 "}<span className="italic">{t("stor.clickRowForDetails")}</span>
        </p>
      )}

      {/* Detail Dialog */}
      <Dialog
        open={!!selectedDetail}
        onOpenChange={(open) => { if (!open) setSelectedDetail(null); }}
      >
        {selectedDetail && (
          <RelaDetailDialog
            detailId={selectedDetail.detailId}
            licensePlate={selectedDetail.licensePlate}
            onClose={() => setSelectedDetail(null)}
          />
        )}
      </Dialog>
    </div>
  );
}

// ---- Local Storage Tab ----

function LocalStorageTab() {
  const { t, dateLocale } = useI18n();
  const [searchQuery, setSearchQuery] = useState("");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingEntry, setEditingEntry] = useState<any>(null);
  const utils = trpc.useUtils();;
  const storageList = trpc.storage.list.useQuery();
  const searchResults = trpc.storage.search.useQuery(
    { query: searchQuery },
    { enabled: searchQuery.length >= 2 }
  );

  const createMutation = trpc.storage.create.useMutation({
    onSuccess: () => {
      toast.success(t("stor.storageCreated"));
      setShowCreateDialog(false);
      utils.storage.list.invalidate();
      utils.storage.stats.invalidate();
    },
    onError: (err) => toast.error(`Fehler: ${err.message}`),
  });

  const updateMutation = trpc.storage.update.useMutation({
    onSuccess: () => {
      toast.success(t("stor.storageUpdated"));
      setEditingEntry(null);
      utils.storage.list.invalidate();
    },
    onError: (err) => toast.error(t("stor.error", { msg: err.message })),
  });

  const deactivateMutation = trpc.storage.deactivate.useMutation({
    onSuccess: () => {
      toast.success(t("stor.storageEnded"));
      utils.storage.list.invalidate();
      utils.storage.stats.invalidate();
    },
    onError: (err) => toast.error(t("stor.error", { msg: err.message })),
  });

  const entries = searchQuery.length >= 2 ? searchResults.data ?? [] : storageList.data ?? [];

  return (
    <div className="space-y-4">
      {/* Search + Create */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-10"
            placeholder={t("stor.searchLocalPlaceholder")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-2 h-4 w-4" />
              {t("stor.newStorage")}
            </Button>
          </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{t("stor.createStorageTitle")}</DialogTitle>
              <DialogDescription>
                {t("stor.createStorageDesc")}
              </DialogDescription>
            </DialogHeader>
            <StorageForm
              onSubmit={(data) => createMutation.mutate(data)}
              isLoading={createMutation.isPending}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* List */}
      <div className="space-y-3">
        {entries.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium">{t("stor.noLocalStorage")}</p>
              <p className="text-sm mt-1">
                {searchQuery ? t("stor.tryOtherSearch") : t("stor.createNewStorage")}
              </p>
            </CardContent>
          </Card>
        ) : (
          entries.map((entry: any) => (
            <Card key={entry.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-4">
                <div className="flex flex-col lg:flex-row justify-between gap-4">
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-lg">{entry.customerName}</h3>
                      <Badge variant="outline" className="font-mono">
                        <Car className="h-3 w-3 mr-1" />
                        {entry.licensePlate}
                      </Badge>
                      <Badge variant={entry.storageType === "raeder" ? "default" : "secondary"}>
                        {entry.storageType === "raeder" ? t("stor.typeRaeder") : t("stor.typeReifen")}
                      </Badge>
                      {entry.season && (
                        <Badge variant="outline" className="gap-1">
                          {SEASON_ICONS[entry.season]}
                          {entry.season === "sommer" ? t("stor.seasonSommer") : entry.season === "winter" ? t("stor.seasonWinter") : t("stor.seasonAllYear")}
                        </Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" />
                        {entry.customerPhone}
                      </span>
                      {entry.customerEmail && (
                        <span className="flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5" />
                          {entry.customerEmail}
                        </span>
                      )}
                      <span className="flex items-center gap-1">
                        <Package className="h-3.5 w-3.5" />
                        {t("stor.pieces", { count: entry.quantity })}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                      {entry.tireBrand && <span>{t("stor.brandLabel", { brand: entry.tireBrand })}</span>}
                      {entry.tireSize && <span>{t("stor.sizeLabel", { size: entry.tireSize })}</span>}
                      {entry.rimType && (
                        <span>{t("stor.rimsLabel", { type: entry.rimType === "alufelgen" ? t("stor.rimsAlu") : t("stor.rimsSteel") })}</span>
                      )}
                      {entry.storageLocation && <span>{t("stor.locationLabel", { loc: entry.storageLocation })}</span>}
                    </div>
                    {entry.conditionNotes && (
                      <p className="text-xs text-muted-foreground italic">{entry.conditionNotes}</p>
                    )}
                  </div>
                  <div className="flex items-start gap-2 shrink-0">
                    <Dialog
                      open={editingEntry?.id === entry.id}
                      onOpenChange={(open) => { if (!open) setEditingEntry(null); }}
                    >
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" onClick={() => setEditingEntry(entry)}>
                          <Edit2 className="h-3.5 w-3.5 mr-1" />
                          {t("stor.edit")}
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>{t("stor.editStorageTitle")}</DialogTitle>
                          <DialogDescription>
                            {t("stor.editStorageDesc")}
                          </DialogDescription>
                        </DialogHeader>
                        <StorageForm
                          initialData={editingEntry}
                          onSubmit={(data) => updateMutation.mutate({ id: entry.id, ...data })}
                          isLoading={updateMutation.isPending}
                        />
                      </DialogContent>
                    </Dialog>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="destructive" size="sm">
                          <Trash2 className="h-3.5 w-3.5 mr-1" />
                          {t("stor.end")}
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>{t("stor.endStorageTitle")}</AlertDialogTitle>
                          <AlertDialogDescription>
                            {t("stor.endStorageDesc", { name: entry.customerName, plate: entry.licensePlate })}
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>{t("stor.cancel")}</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deactivateMutation.mutate({ id: entry.id })}>
                            {t("stor.end")}
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

// ---- Main Component ----

export default function AdminStorage() {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<TabType>("rela");

  const storageStats = trpc.storage.stats.useQuery();
  const relaData = trpc.rela.getAllStored.useQuery(undefined, {
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  const orderedData = trpc.rela.getAllOrdered.useQuery(undefined, {
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const relaCounts = {
    total: relaData.data?.items?.length ?? 0,
    loading: relaData.isLoading,
  };

  const orderCounts = useMemo(() => {
    const items = orderedData.data?.items ?? [];
    return {
      bestellt: items.length,
      geliefert: 0, // All items on this page are "ordered" (not yet delivered)
      loading: orderedData.isLoading,
    };
  }, [orderedData.data, orderedData.isLoading]);

  const localCount = storageStats.data?.total ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          <Warehouse className="h-6 w-6" />
          {t("stor.title")}
        </h1>
        <p className="text-muted-foreground mt-1">
          {t("stor.subtitle")}
        </p>
      </div>

      {/* Sync Status */}
      <SyncStatusCard />

      {/* Tab Bar */}
      <TabBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        relaCounts={relaCounts}
        orderCounts={orderCounts}
        localCount={localCount}
      />

      {/* Tab Content */}
      {activeTab === "rela" && <RelaStorageTab />}
      {activeTab === "orders" && <OrdersTab />}
      {activeTab === "local" && <LocalStorageTab />}
    </div>
  );
}
