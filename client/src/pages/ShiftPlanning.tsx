import { useState, useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Calendar,
  UserX,
} from "lucide-react";

const shiftTypeColors: Record<string, string> = {
  frueh: "bg-blue-100 text-blue-800 border-blue-200",
  spaet: "bg-orange-100 text-orange-800 border-orange-200",
  ganztag: "bg-green-100 text-green-800 border-green-200",
  frei: "bg-gray-100 text-gray-800 border-gray-200",
};

const absenceTypeColors: Record<string, string> = {
  ferien: "bg-cyan-100 text-cyan-800",
  krank: "bg-red-100 text-red-800",
  frei: "bg-gray-100 text-gray-800",
  weiterbildung: "bg-purple-100 text-purple-800",
  militaer: "bg-yellow-100 text-yellow-800",
  sonstiges: "bg-gray-100 text-gray-800",
};

function getWeekDates(baseDate: Date): string[] {
  const d = new Date(baseDate);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const dd = new Date(monday);
    dd.setDate(monday.getDate() + i);
    dates.push(dd.toISOString().slice(0, 10));
  }
  return dates;
}

const dayNames = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

export default function ShiftPlanning() {
  const { t } = useI18n();

  const shiftTypeLabels: Record<string, string> = {
    frueh: t("sp.shiftType.frueh"),
    spaet: t("sp.shiftType.spaet"),
    ganztag: t("sp.shiftType.ganztag"),
    frei: t("sp.shiftType.frei"),
  };

  const absenceTypeLabels: Record<string, string> = {
    ferien: t("sp.absenceType.ferien"),
    krank: t("sp.absenceType.krank"),
    frei: t("sp.shiftType.frei"),
    weiterbildung: t("sp.absenceType.weiterbildung"),
    militaer: t("sp.absenceType.militaer"),
    sonstiges: t("sp.absenceType.sonstiges"),
  };

  const statusLabels: Record<string, string> = {
    beantragt: t("sp.status.beantragt"),
    genehmigt: t("sp.status.genehmigt"),
    abgelehnt: t("sp.status.abgelehnt"),
  };

  const [baseDate, setBaseDate] = useState(new Date());
  const [showShiftDialog, setShowShiftDialog] = useState(false);
  const [showAbsenceDialog, setShowAbsenceDialog] = useState(false);
  const [editShift, setEditShift] = useState<any>(null);

  const weekDates = useMemo(() => getWeekDates(baseDate), [baseDate]);
  const startDate = weekDates[0];
  const endDate = weekDates[6];

  // Shift form state
  const [shiftForm, setShiftForm] = useState({
    userId: 0,
    date: "",
    shiftType: "ganztag" as "frueh" | "spaet" | "ganztag" | "frei",
    startTime: "07:30",
    endTime: "17:00",
    notes: "",
  });

  // Absence form state
  const [absenceForm, setAbsenceForm] = useState({
    userId: 0,
    startDate: "",
    endDate: "",
    absenceType: "ferien" as
      | "ferien"
      | "krank"
      | "frei"
      | "weiterbildung"
      | "militaer"
      | "sonstiges",
    notes: "",
  });

  const { data: staffUsers } = trpc.efficiency.staffUsers.useQuery();
  const { data: shiftsData, refetch: refetchShifts } =
    trpc.efficiency.listShifts.useQuery({ startDate, endDate });
  const { data: absencesData, refetch: refetchAbsences } =
    trpc.efficiency.listAbsences.useQuery({ startDate, endDate });

  const createShiftMut = trpc.efficiency.createShift.useMutation({
    onSuccess: () => {
      toast.success(t("sp.toast.shiftCreated"));
      refetchShifts();
      setShowShiftDialog(false);
    },
    onError: (e) => toast.error(e.message),
  });
  const updateShiftMut = trpc.efficiency.updateShift.useMutation({
    onSuccess: () => {
      toast.success(t("sp.toast.shiftUpdated"));
      refetchShifts();
      setShowShiftDialog(false);
    },
    onError: (e) => toast.error(e.message),
  });
  const deleteShiftMut = trpc.efficiency.deleteShift.useMutation({
    onSuccess: () => {
      toast.success(t("sp.toast.shiftDeleted"));
      refetchShifts();
    },
    onError: (e) => toast.error(e.message),
  });
  const createAbsenceMut = trpc.efficiency.createAbsence.useMutation({
    onSuccess: () => {
      toast.success(t("sp.toast.absenceCreated"));
      refetchAbsences();
      setShowAbsenceDialog(false);
    },
    onError: (e) => toast.error(e.message),
  });
  const updateAbsenceMut = trpc.efficiency.updateAbsence.useMutation({
    onSuccess: () => {
      toast.success(t("sp.toast.absenceUpdated"));
      refetchAbsences();
    },
    onError: (e) => toast.error(e.message),
  });
  const deleteAbsenceMut = trpc.efficiency.deleteAbsence.useMutation({
    onSuccess: () => {
      toast.success(t("sp.toast.absenceDeleted"));
      refetchAbsences();
    },
    onError: (e) => toast.error(e.message),
  });

  // Group shifts by user and date
  const shiftGrid = useMemo(() => {
    if (!staffUsers || !shiftsData) return new Map();
    const grid = new Map<number, Map<string, any[]>>();
    for (const u of staffUsers) {
      const dateMap = new Map<string, any[]>();
      for (const d of weekDates) dateMap.set(d, []);
      grid.set(u.id, dateMap);
    }
    for (const s of shiftsData) {
      const userMap = grid.get(s.shift.userId);
      if (userMap) {
        const existing = userMap.get(s.shift.date) || [];
        existing.push(s);
        userMap.set(s.shift.date, existing);
      }
    }
    return grid;
  }, [staffUsers, shiftsData, weekDates]);

  // Group absences by user
  const absencesByUser = useMemo(() => {
    if (!absencesData) return new Map();
    const map = new Map<number, Set<string>>();
    for (const a of absencesData) {
      if (a.absence.status === "abgelehnt") continue;
      const userId = a.absence.userId;
      if (!map.has(userId)) map.set(userId, new Set());
      const set = map.get(userId)!;
      // Add all dates in the range
      const start = new Date(a.absence.startDate);
      const end = new Date(a.absence.endDate);
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        set.add(d.toISOString().slice(0, 10));
      }
    }
    return map;
  }, [absencesData]);

  const prevWeek = () => {
    const d = new Date(baseDate);
    d.setDate(d.getDate() - 7);
    setBaseDate(d);
  };
  const nextWeek = () => {
    const d = new Date(baseDate);
    d.setDate(d.getDate() + 7);
    setBaseDate(d);
  };
  const goToday = () => setBaseDate(new Date());

  const openNewShift = (userId?: number, date?: string) => {
    setEditShift(null);
    setShiftForm({
      userId: userId || staffUsers?.[0]?.id || 0,
      date: date || weekDates[0],
      shiftType: "ganztag",
      startTime: "07:30",
      endTime: "17:00",
      notes: "",
    });
    setShowShiftDialog(true);
  };

  const openEditShift = (shift: any) => {
    setEditShift(shift);
    setShiftForm({
      userId: shift.shift.userId,
      date: shift.shift.date,
      shiftType: shift.shift.shiftType,
      startTime: shift.shift.startTime,
      endTime: shift.shift.endTime,
      notes: shift.shift.notes || "",
    });
    setShowShiftDialog(true);
  };

  const handleSaveShift = () => {
    if (editShift) {
      updateShiftMut.mutate({ id: editShift.shift.id, ...shiftForm });
    } else {
      createShiftMut.mutate(shiftForm);
    }
  };

  const openNewAbsence = () => {
    setAbsenceForm({
      userId: staffUsers?.[0]?.id || 0,
      startDate: weekDates[0],
      endDate: weekDates[4],
      absenceType: "ferien",
      notes: "",
    });
    setShowAbsenceDialog(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-2xl font-bold">{t("sp.title")}</h1>
          <p className="text-muted-foreground">{t("sp.subtitle")}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={openNewAbsence}>
            <UserX className="h-4 w-4 mr-1" /> {t("sp.btn.absence")}
          </Button>
          <Button size="sm" onClick={() => openNewShift()}>
            <Plus className="h-4 w-4 mr-1" /> {t("sp.btn.shift")}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="calendar">
        <TabsList>
          <TabsTrigger value="calendar">
            <Calendar className="h-4 w-4 mr-1" /> Wochenplan
          </TabsTrigger>
          <TabsTrigger value="absences">
            <UserX className="h-4 w-4 mr-1" /> Abwesenheiten
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calendar">
          {/* Week Navigation */}
          <div className="flex items-center gap-2 mb-4">
            <Button variant="outline" size="icon" onClick={prevWeek}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="sm" onClick={goToday}>
              {t("sp.btn.today")}
            </Button>
            <Button variant="outline" size="icon" onClick={nextWeek}>
              <ChevronRight className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium ml-2">
              {new Date(startDate).toLocaleDateString("de-CH")} –{" "}
              {new Date(endDate).toLocaleDateString("de-CH")}
            </span>
          </div>

          {/* Shift Calendar Grid */}
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50">
                    <th className="text-left py-3 px-3 min-w-[140px] sticky left-0 bg-muted/50">
                      {t("sp.table.employee")}
                    </th>
                    {weekDates.map((d, i) => {
                      const isToday =
                        d === new Date().toISOString().slice(0, 10);
                      return (
                        <th
                          key={d}
                          className={`text-center py-3 px-2 min-w-[120px] ${isToday ? "bg-primary/10" : ""}`}
                        >
                          <div className="font-medium">{dayNames[i]}</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(d + "T12:00:00").toLocaleDateString(
                              "de-CH",
                              { day: "2-digit", month: "2-digit" },
                            )}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {staffUsers?.map((user) => (
                    <tr key={user.id} className="border-b hover:bg-muted/30">
                      <td className="py-2 px-3 font-medium sticky left-0 bg-background">
                        <div>{user.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {user.role}
                        </div>
                      </td>
                      {weekDates.map((d) => {
                        const shifts = shiftGrid.get(user.id)?.get(d) || [];
                        const isAbsent = absencesByUser.get(user.id)?.has(d);
                        const isToday =
                          d === new Date().toISOString().slice(0, 10);
                        return (
                          <td
                            key={d}
                            className={`py-2 px-1 text-center ${isToday ? "bg-primary/5" : ""}`}
                          >
                            {isAbsent && shifts.length === 0 ? (
                              <Badge
                                variant="outline"
                                className="bg-red-50 text-red-700 text-xs"
                              >
                                {t("sp.badge.absent")}
                              </Badge>
                            ) : shifts.length > 0 ? (
                              <div className="space-y-1">
                                {shifts.map((s: any) => (
                                  <button
                                    key={s.shift.id}
                                    onClick={() => openEditShift(s)}
                                    className={`block w-full text-xs px-1.5 py-1 rounded border cursor-pointer hover:opacity-80 ${shiftTypeColors[s.shift.shiftType] || ""}`}
                                  >
                                    <div className="font-medium">
                                      {shiftTypeLabels[s.shift.shiftType]}
                                    </div>
                                    <div>
                                      {s.shift.startTime}–{s.shift.endTime}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            ) : (
                              <button
                                onClick={() => openNewShift(user.id, d)}
                                className="w-full h-8 rounded border border-dashed border-muted-foreground/30 hover:border-primary hover:bg-primary/5 transition-colors text-muted-foreground/50 text-xs"
                              >
                                +
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="absences">
          <Card>
            <CardHeader>
              <CardTitle>{t("sp.tabs.absences")}</CardTitle>
            </CardHeader>
            <CardContent>
              {!absencesData || absencesData.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  Keine Abwesenheiten im gewählten Zeitraum.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-2">
                          {t("sp.table.employee")}
                        </th>
                        <th className="text-left py-3 px-2">
                          {t("sp.table.type")}
                        </th>
                        <th className="text-left py-3 px-2">
                          {t("sp.table.from")}
                        </th>
                        <th className="text-left py-3 px-2">
                          {t("sp.table.to")}
                        </th>
                        <th className="text-left py-3 px-2">
                          {t("sp.table.status")}
                        </th>
                        <th className="text-left py-3 px-2">
                          {t("sp.table.note")}
                        </th>
                        <th className="text-right py-3 px-2">
                          {t("sp.table.actions")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {absencesData.map((a) => (
                        <tr
                          key={a.absence.id}
                          className="border-b hover:bg-muted/50"
                        >
                          <td className="py-3 px-2 font-medium">
                            {a.userName}
                          </td>
                          <td className="py-3 px-2">
                            <Badge
                              className={
                                absenceTypeColors[a.absence.absenceType] || ""
                              }
                            >
                              {absenceTypeLabels[a.absence.absenceType]}
                            </Badge>
                          </td>
                          <td className="py-3 px-2">
                            {new Date(
                              a.absence.startDate + "T12:00:00",
                            ).toLocaleDateString("de-CH")}
                          </td>
                          <td className="py-3 px-2">
                            {new Date(
                              a.absence.endDate + "T12:00:00",
                            ).toLocaleDateString("de-CH")}
                          </td>
                          <td className="py-3 px-2">
                            <Select
                              value={a.absence.status}
                              onValueChange={(v) =>
                                updateAbsenceMut.mutate({
                                  id: a.absence.id,
                                  status: v as any,
                                })
                              }
                            >
                              <SelectTrigger className="w-[130px] h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="beantragt">
                                  {t("sp.select.requested")}
                                </SelectItem>
                                <SelectItem value="genehmigt">
                                  {t("sp.select.approved")}
                                </SelectItem>
                                <SelectItem value="abgelehnt">
                                  {t("sp.select.rejected")}
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="py-3 px-2 text-muted-foreground">
                            {a.absence.notes || "–"}
                          </td>
                          <td className="py-3 px-2 text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-destructive"
                              onClick={() =>
                                deleteAbsenceMut.mutate({ id: a.absence.id })
                              }
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Shift Dialog */}
      <Dialog open={showShiftDialog} onOpenChange={setShowShiftDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editShift ? t("sp.dialog.editShift") : t("sp.dialog.newShift")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{t("sp.table.employee")}</Label>
              <Select
                value={String(shiftForm.userId)}
                onValueChange={(v) =>
                  setShiftForm((f) => ({ ...f, userId: Number(v) }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {staffUsers?.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Datum</Label>
              <Input
                type="date"
                value={shiftForm.date}
                onChange={(e) =>
                  setShiftForm((f) => ({ ...f, date: e.target.value }))
                }
              />
            </div>
            <div>
              <Label>Schichttyp</Label>
              <Select
                value={shiftForm.shiftType}
                onValueChange={(v) => {
                  const presets: Record<
                    string,
                    { start: string; end: string }
                  > = {
                    frueh: { start: "06:00", end: "14:00" },
                    spaet: { start: "14:00", end: "22:00" },
                    ganztag: { start: "07:30", end: "17:00" },
                    frei: { start: "00:00", end: "00:00" },
                  };
                  const p = presets[v] || presets.ganztag;
                  setShiftForm((f) => ({
                    ...f,
                    shiftType: v as any,
                    startTime: p.start,
                    endTime: p.end,
                  }));
                }}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="frueh">
                    {t("sp.select.morning")}
                  </SelectItem>
                  <SelectItem value="spaet">{t("sp.select.late")}</SelectItem>
                  <SelectItem value="ganztag">
                    {t("sp.select.fullDay")}
                  </SelectItem>
                  <SelectItem value="frei">{t("sp.select.off")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t("sp.table.from")}</Label>
                <Input
                  type="time"
                  value={shiftForm.startTime}
                  onChange={(e) =>
                    setShiftForm((f) => ({ ...f, startTime: e.target.value }))
                  }
                />
              </div>
              <div>
                <Label>{t("sp.table.to")}</Label>
                <Input
                  type="time"
                  value={shiftForm.endTime}
                  onChange={(e) =>
                    setShiftForm((f) => ({ ...f, endTime: e.target.value }))
                  }
                />
              </div>
            </div>
            <div>
              <Label>{t("sp.table.note")}</Label>
              <Textarea
                value={shiftForm.notes}
                onChange={(e) =>
                  setShiftForm((f) => ({ ...f, notes: e.target.value }))
                }
                placeholder={t("sp.placeholder.optional")}
              />
            </div>
          </div>
          <DialogFooter className="flex gap-2">
            {editShift && (
              <Button
                variant="destructive"
                onClick={() => {
                  deleteShiftMut.mutate({ id: editShift.shift.id });
                  setShowShiftDialog(false);
                }}
              >
                <Trash2 className="h-4 w-4 mr-1" /> Löschen
              </Button>
            )}
            <Button variant="outline" onClick={() => setShowShiftDialog(false)}>
              {t("sp.btn.cancel")}
            </Button>
            <Button
              onClick={handleSaveShift}
              disabled={createShiftMut.isPending || updateShiftMut.isPending}
            >
              {editShift ? t("sp.btn.save") : t("sp.btn.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Absence Dialog */}
      <Dialog open={showAbsenceDialog} onOpenChange={setShowAbsenceDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("sp.dialog.newAbsence")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>{t("sp.table.employee")}</Label>
              <Select
                value={String(absenceForm.userId)}
                onValueChange={(v) =>
                  setAbsenceForm((f) => ({ ...f, userId: Number(v) }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {staffUsers?.map((u) => (
                    <SelectItem key={u.id} value={String(u.id)}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t("sp.table.type")}</Label>
              <Select
                value={absenceForm.absenceType}
                onValueChange={(v) =>
                  setAbsenceForm((f) => ({ ...f, absenceType: v as any }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ferien">
                    {t("sp.select.holidays")}
                  </SelectItem>
                  <SelectItem value="krank">{t("sp.select.sick")}</SelectItem>
                  <SelectItem value="frei">{t("sp.select.off")}</SelectItem>
                  <SelectItem value="weiterbildung">
                    {t("sp.select.training")}
                  </SelectItem>
                  <SelectItem value="militaer">
                    {t("sp.select.military")}
                  </SelectItem>
                  <SelectItem value="sonstiges">
                    {t("sp.select.other")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t("sp.table.from")}</Label>
                <Input
                  type="date"
                  value={absenceForm.startDate}
                  onChange={(e) =>
                    setAbsenceForm((f) => ({ ...f, startDate: e.target.value }))
                  }
                />
              </div>
              <div>
                <Label>{t("sp.table.to")}</Label>
                <Input
                  type="date"
                  value={absenceForm.endDate}
                  onChange={(e) =>
                    setAbsenceForm((f) => ({ ...f, endDate: e.target.value }))
                  }
                />
              </div>
            </div>
            <div>
              <Label>{t("sp.table.note")}</Label>
              <Textarea
                value={absenceForm.notes}
                onChange={(e) =>
                  setAbsenceForm((f) => ({ ...f, notes: e.target.value }))
                }
                placeholder={t("sp.placeholder.optional")}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowAbsenceDialog(false)}
            >
              {t("sp.btn.cancel")}
            </Button>
            <Button
              onClick={() => createAbsenceMut.mutate(absenceForm)}
              disabled={createAbsenceMut.isPending}
            >
              Eintragen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
