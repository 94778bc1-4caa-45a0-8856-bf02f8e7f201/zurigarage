import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CalendarRange, ChevronLeft, ChevronRight, Plus, Settings, Gauge } from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";

const HOURS = Array.from({ length: 10 }, (_, i) => i + 7); // 07:00 - 16:00

function getStartOfDay(date: Date): number {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export default function WorkshopPlanner() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [dayOffset, setDayOffset] = useState(0);
  const [showCreateSlot, setShowCreateSlot] = useState(false);
  const [showCreateResource, setShowCreateResource] = useState(false);
  const [selectedSlotData, setSelectedSlotData] = useState<{ resourceId: number; hour: number } | null>(null);

  const isManager = user?.role === "admin" || user?.role === "geschaeftsfuehrer" || user?.role === "werkstattchef";

  const currentDate = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + dayOffset);
    return d;
  }, [dayOffset]);

  const dayStart = useMemo(() => getStartOfDay(currentDate), [currentDate]);
  const dayEnd = dayStart + 24 * 60 * 60 * 1000;

  const resources = trpc.workshopPlanner.listResources.useQuery();
  const slots = trpc.workshopPlanner.getSlots.useQuery({ startDate: dayStart, endDate: dayEnd });
  const utilization = trpc.workshopPlanner.utilization.useQuery({ date: dayStart });
  const mechanics = trpc.workshopPlanner.mechanics.useQuery();

  const isToday = dayOffset === 0;
  const dateStr = currentDate.toLocaleDateString("de-CH", {
    weekday: "long", day: "2-digit", month: "long", year: "numeric"
  });

  const RESOURCE_TYPE_LABELS: Record<string, string> = {
    hebebuehne: t("wp.resource.hebebuehne"),
    arbeitsplatz: t("wp.resource.arbeitsplatz"),
    spezialwerkzeug: t("wp.resource.spezialwerkzeug"),
    diagnose: t("wp.resource.diagnose"),
    lackierkabine: t("wp.resource.lackierkabine"),
  };

  const STATUS_LABELS: Record<string, { label: string; color: string }> = {
    geplant: { label: t("wp.status.geplant"), color: "bg-blue-500" },
    aktiv: { label: t("wp.status.aktiv"), color: "bg-green-500" },
    abgeschlossen: { label: t("wp.status.abgeschlossen"), color: "bg-zinc-400" },
    storniert: { label: t("wp.status.storniert"), color: "bg-red-500" },
  };

  // Group slots by resource
  const slotsByResource = useMemo(() => {
    const map = new Map<number, typeof slots.data>();
    if (slots.data) {
      for (const slot of slots.data) {
        const existing = map.get(slot.resourceId) || [];
        existing.push(slot);
        map.set(slot.resourceId, existing);
      }
    }
    return map;
  }, [slots.data]);

  const handleCellClick = (resourceId: number, hour: number) => {
    setSelectedSlotData({ resourceId, hour });
    setShowCreateSlot(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("wp.title")}</h1>
          <p className="text-muted-foreground">{t("wp.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          {isManager && (
            <Button variant="outline" size="sm" onClick={() => setShowCreateResource(true)}>
              <Settings className="h-4 w-4 mr-2" />
              {t("wp.resource.button")}
            </Button>
          )}
          <Button size="sm" onClick={() => { setSelectedSlotData(null); setShowCreateSlot(true); }}>
            <Plus className="h-4 w-4 mr-2" />
            {t("wp.slot.button")}
          </Button>
        </div>
      </div>

      {/* Utilization Overview */}
      {utilization.data && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {utilization.data.map((u) => (
            <Card key={u.resource.id} className={u.utilizationPercent > 80 ? "border-amber-500" : ""}>
              <CardContent className="p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium truncate">{u.resource.name}</span>
                  <Badge variant="outline" className="text-xs">
                    {RESOURCE_TYPE_LABELS[u.resource.resourceType] || u.resource.resourceType}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        u.utilizationPercent > 80 ? "bg-amber-500" : u.utilizationPercent > 50 ? "bg-blue-500" : "bg-green-500"
                      }`}
                      style={{ width: `${u.utilizationPercent}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono font-medium w-10 text-right">{u.utilizationPercent}%</span>
                </div>
                <div className="text-xs text-muted-foreground mt-1">{u.slotCount} {t("wp.slots")} · {Math.round(u.bookedMinutes / 60)}{t("wp.hoursBooked")}</div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Date Navigation */}
      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" onClick={() => setDayOffset(d => d - 1)}>
          <ChevronLeft className="h-4 w-4 mr-1" /> {t("wp.prevDay")}
        </Button>
        <div className="text-center">
          <div className="font-medium">{dateStr}</div>
          {!isToday && (
            <Button variant="link" size="sm" className="text-xs" onClick={() => setDayOffset(0)}>
              {t("wp.today")}
            </Button>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={() => setDayOffset(d => d + 1)}>
          {t("wp.nextDay")} <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>

      {/* Calendar Grid */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {!resources.data?.length ? (
            <div className="text-center py-12 text-muted-foreground">
              <CalendarRange className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>{t("wp.noResources")}</p>
              {isManager && (
                <Button variant="outline" className="mt-3" onClick={() => setShowCreateResource(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  {t("wp.createFirstResource")}
                </Button>
              )}
            </div>
          ) : (
            <table className="w-full text-sm border-collapse min-w-[800px]">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left py-2 px-3 w-36 sticky left-0 bg-muted/50 z-10">{t("wp.resource.header")}</th>
                  {HOURS.map(h => (
                    <th key={h} className="text-center py-2 px-1 min-w-[80px]">
                      {h.toString().padStart(2, "0")}:00
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {resources.data.map((res) => {
                  const resSlots = slotsByResource.get(res.id) || [];
                  return (
                    <tr key={res.id} className="border-b last:border-0">
                      <td className="py-2 px-3 sticky left-0 bg-background z-10">
                        <div className="font-medium text-xs">{res.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {RESOURCE_TYPE_LABELS[res.resourceType]}
                        </div>
                      </td>
                      {HOURS.map(h => {
                        const hourStart = dayStart + h * 3600000;
                        const hourEnd = hourStart + 3600000;
                        const slotInHour = resSlots.find(
                          s => s.startTime < hourEnd && s.endTime > hourStart && s.status !== "storniert"
                        );
                        return (
                          <td
                            key={h}
                            className={`py-1 px-1 border-l cursor-pointer transition-colors ${
                              slotInHour ? "" : "hover:bg-muted/50"
                            }`}
                            onClick={() => !slotInHour && handleCellClick(res.id, h)}
                          >
                            {slotInHour && (
                              <div
                                className="rounded px-1.5 py-1 text-xs text-white truncate"
                                style={{ backgroundColor: slotInHour.color || "#3b82f6" }}
                                title={`${slotInHour.title || t("wp.slot.defaultTitle")} – ${slotInHour.mechanicName || ""}`}
                              >
                                <div className="font-medium truncate">{slotInHour.title || t("wp.slot.defaultTitle")}</div>
                                {slotInHour.mechanicName && (
                                  <div className="opacity-80 truncate">{slotInHour.mechanicName}</div>
                                )}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Create Slot Dialog */}
      <CreateSlotDialog
        open={showCreateSlot}
        onClose={() => { setShowCreateSlot(false); setSelectedSlotData(null); }}
        onSuccess={() => { slots.refetch(); utilization.refetch(); }}
        resources={resources.data || []}
        mechanics={mechanics.data || []}
        defaultResourceId={selectedSlotData?.resourceId}
        defaultHour={selectedSlotData?.hour}
        dayStart={dayStart}
      />

      {/* Create Resource Dialog */}
      <CreateResourceDialog
        open={showCreateResource}
        onClose={() => setShowCreateResource(false)}
        onSuccess={() => { resources.refetch(); utilization.refetch(); }}
      />
    </div>
  );
}

function CreateSlotDialog({
  open, onClose, onSuccess, resources, mechanics, defaultResourceId, defaultHour, dayStart
}: {
  open: boolean; onClose: () => void; onSuccess: () => void;
  resources: { id: number; name: string }[];
  mechanics: { id: number; name: string | null }[];
  defaultResourceId?: number; defaultHour?: number; dayStart: number;
}) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    resourceId: defaultResourceId || 0,
    mechanicId: 0,
    title: "",
    startHour: defaultHour || 8,
    durationHours: 1,
    color: "#3b82f6",
    notes: "",
  });

  // Update defaults when they change
  useMemo(() => {
    if (defaultResourceId) setForm(f => ({ ...f, resourceId: defaultResourceId }));
    if (defaultHour) setForm(f => ({ ...f, startHour: defaultHour }));
  }, [defaultResourceId, defaultHour]);

  const createSlot = trpc.workshopPlanner.createSlot.useMutation({
    onSuccess: () => {
      toast.success(t("wp.slot.success"));
      onClose();
      onSuccess();
    },
    onError: (err) => toast.error(err.message),
  });

  const handleSubmit = () => {
    if (!form.resourceId) { toast.error(t("wp.slot.error.noResource")); return; }
    const startTime = dayStart + form.startHour * 3600000;
    const endTime = startTime + form.durationHours * 3600000;
    createSlot.mutate({
      resourceId: form.resourceId,
      mechanicId: form.mechanicId || undefined,
      startTime,
      endTime,
      title: form.title || undefined,
      color: form.color,
      notes: form.notes || undefined,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("wp.slot.dialogTitle")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>{t("wp.slot.resourceLabel")} *</Label>
            <Select value={form.resourceId ? String(form.resourceId) : ""} onValueChange={(v) => setForm(f => ({ ...f, resourceId: parseInt(v) }))}>
              <SelectTrigger><SelectValue placeholder={t("wp.slot.resourcePlaceholder")} /></SelectTrigger>
              <SelectContent>
                {resources.map(r => (
                  <SelectItem key={r.id} value={String(r.id)}>{r.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("wp.slot.mechanicLabel")}</Label>
            <Select value={form.mechanicId ? String(form.mechanicId) : "none"} onValueChange={(v) => setForm(f => ({ ...f, mechanicId: v === "none" ? 0 : parseInt(v) }))}>
              <SelectTrigger><SelectValue placeholder={t("wp.slot.mechanicPlaceholder")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("wp.slot.noMechanic")}</SelectItem>
                {mechanics.map(m => (
                  <SelectItem key={m.id} value={String(m.id)}>{m.name || t("wp.slot.unknown")}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("wp.slot.titleLabel")}</Label>
            <Input value={form.title} onChange={(e) => setForm(f => ({ ...f, title: e.target.value }))} placeholder={t("wp.slot.titlePlaceholder")} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{t("wp.slot.startLabel")}</Label>
              <Select value={String(form.startHour)} onValueChange={(v) => setForm(f => ({ ...f, startHour: parseInt(v) }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {HOURS.map(h => (
                    <SelectItem key={h} value={String(h)}>{h.toString().padStart(2, "0")}:00</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t("wp.slot.durationLabel")}</Label>
              <Select value={String(form.durationHours)} onValueChange={(v) => setForm(f => ({ ...f, durationHours: parseFloat(v) }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8].map(d => (
                    <SelectItem key={d} value={String(d)}>{d}h</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>{t("wp.slot.colorLabel")}</Label>
            <div className="flex gap-2 mt-1">
              {["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899", "#64748b"].map(c => (
                <button
                  key={c}
                  className={`w-7 h-7 rounded-full border-2 transition-all ${form.color === c ? "border-foreground scale-110" : "border-transparent"}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setForm(f => ({ ...f, color: c }))}
                />
              ))}
            </div>
          </div>
          <div>
            <Label>{t("wp.slot.notesLabel")}</Label>
            <Textarea value={form.notes} onChange={(e) => setForm(f => ({ ...f, notes: e.target.value }))} rows={2} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>{t("wp.cancel")}</Button>
            <Button onClick={handleSubmit} disabled={createSlot.isPending}>{t("wp.slot.submit")}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CreateResourceDialog({ open, onClose, onSuccess }: { open: boolean; onClose: () => void; onSuccess: () => void }) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    name: "",
    resourceType: "hebebuehne" as string,
    description: "",
  });

  const RESOURCE_TYPE_LABELS: Record<string, string> = {
    hebebuehne: t("wp.resource.hebebuehne"),
    arbeitsplatz: t("wp.resource.arbeitsplatz"),
    spezialwerkzeug: t("wp.resource.spezialwerkzeug"),
    diagnose: t("wp.resource.diagnose"),
    lackierkabine: t("wp.resource.lackierkabine"),
  };

  const createResource = trpc.workshopPlanner.createResource.useMutation({
    onSuccess: () => {
      toast.success(t("wp.resource.success"));
      onClose();
      onSuccess();
      setForm({ name: "", resourceType: "hebebuehne", description: "" });
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("wp.resource.dialogTitle")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>{t("wp.resource.nameLabel")} *</Label>
            <Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} placeholder={t("wp.resource.namePlaceholder")} />
          </div>
          <div>
            <Label>{t("wp.resource.typeLabel")}</Label>
            <Select value={form.resourceType} onValueChange={(v) => setForm(f => ({ ...f, resourceType: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(RESOURCE_TYPE_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("wp.resource.descLabel")}</Label>
            <Textarea value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} rows={2} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>{t("wp.cancel")}</Button>
            <Button onClick={() => createResource.mutate(form as any)} disabled={!form.name || createResource.isPending}>
              {t("wp.resource.submit")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
