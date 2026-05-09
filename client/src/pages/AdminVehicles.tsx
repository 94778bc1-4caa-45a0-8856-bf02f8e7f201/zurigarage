import { useState, useMemo, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Car, Plus, Search, Camera, Loader2, Eye, Pencil, ScanLine } from "lucide-react";
import { useI18n } from "@/lib/i18n";

type VehicleForm = {
  customerId: number;
  licensePlate: string;
  vin: string;
  brand: string;
  model: string;
  variant: string;
  color: string;
  fuelType: string;
  transmission: string;
  displacement: string;
  powerKw: string;
  powerPs: string;
  mileage: string;
  firstRegistration: string;
  nextMfk: string;
  typeApproval: string;
  weight: string;
  insurance: string;
  insurancePolicy: string;
  notes: string;
};

const emptyForm: VehicleForm = {
  customerId: 0,
  licensePlate: "",
  vin: "",
  brand: "",
  model: "",
  variant: "",
  color: "",
  fuelType: "",
  transmission: "",
  displacement: "",
  powerKw: "",
  powerPs: "",
  mileage: "",
  firstRegistration: "",
  nextMfk: "",
  typeApproval: "",
  weight: "",
  insurance: "",
  insurancePolicy: "",
  notes: "",
};

export default function AdminVehicles() {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [showDialog, setShowDialog] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [form, setForm] = useState<VehicleForm>(emptyForm);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [customerSearch, setCustomerSearch] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const queryInput = useMemo(
    () => ({ query: search || "*", limit: 20 }),
    [search]
  );

  const { data: vehicles, isLoading, refetch } = trpc.vehicle.search.useQuery(queryInput);
  const { data: detail } = trpc.vehicle.getById.useQuery(
    { id: selectedId! },
    { enabled: !!selectedId && showDetail }
  );
  const { data: customers } = trpc.customers.search.useQuery(
    { query: customerSearch || "a" },
    { enabled: showDialog && customerSearch.length > 0 }
  );

  const createMutation = trpc.vehicle.create.useMutation({
    onSuccess: () => {
      toast.success(t("veh.successCreated"));
      setShowDialog(false);
      setForm(emptyForm);
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.vehicle.update.useMutation({
    onSuccess: () => {
      toast.success(t("veh.successUpdated"));
      setShowDetail(false);
      setEditMode(false);
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const ocrMutation = trpc.vehicle.ocrScan.useMutation({
    onSuccess: (result) => {
      if (result.success && result.data) {
        const d = result.data;
        setForm((prev) => ({
          ...prev,
          licensePlate: d.licensePlate || prev.licensePlate,
          vin: d.vin || prev.vin,
          brand: d.brand || prev.brand,
          model: d.model || prev.model,
          variant: d.variant || prev.variant,
          color: d.color || prev.color,
          fuelType: d.fuelType || prev.fuelType,
          transmission: d.transmission || prev.transmission,
          displacement: d.displacement || prev.displacement,
          powerKw: d.powerKw ? String(d.powerKw) : prev.powerKw,
          powerPs: d.powerPs ? String(d.powerPs) : prev.powerPs,
          firstRegistration: d.firstRegistration || prev.firstRegistration,
          nextMfk: d.nextMfk || prev.nextMfk,
          typeApproval: d.typeApproval || prev.typeApproval,
          weight: d.weight ? String(d.weight) : prev.weight,
        }));
        toast.success(t("veh.ocrSuccess"));
      } else {
        toast.error(result.error || t("veh.ocrFailed"));
      }
      setOcrLoading(false);
    },
    onError: (err) => {
      toast.error(err.message);
      setOcrLoading(false);
    },
  });

  const handleOcrCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);

    const reader = new FileReader();
    reader.onload = () => {
      const base64 = reader.result as string;
      ocrMutation.mutate({ imageUrl: base64 });
    };
    reader.readAsDataURL(file);
    // Reset input so the same file can be selected again
    e.target.value = "";
  };

  const handleCreate = () => {
    if (!form.customerId) {
      toast.error(t("veh.errorNoCustomer"));
      return;
    }
    if (!form.licensePlate) {
      toast.error(t("veh.errorNoLicensePlate"));
      return;
    }
    createMutation.mutate({
      customerId: form.customerId,
      licensePlate: form.licensePlate,
      vin: form.vin || undefined,
      brand: form.brand || undefined,
      model: form.model || undefined,
      variant: form.variant || undefined,
      color: form.color || undefined,
      fuelType: form.fuelType || undefined,
      transmission: form.transmission || undefined,
      displacement: form.displacement ? parseInt(form.displacement) : undefined,
      powerKw: form.powerKw ? parseInt(form.powerKw) : undefined,
      powerPs: form.powerPs ? parseInt(form.powerPs) : undefined,
      mileage: form.mileage ? parseInt(form.mileage) : undefined,
      firstRegistration: form.firstRegistration || undefined,
      nextMfk: form.nextMfk || undefined,
      typeApproval: form.typeApproval || undefined,
      weight: form.weight ? parseInt(form.weight) : undefined,
      insurance: form.insurance || undefined,
      insurancePolicy: form.insurancePolicy || undefined,
      notes: form.notes || undefined,
    });
  };

  const handleUpdate = () => {
    if (!selectedId) return;
    updateMutation.mutate({
      id: selectedId,
      licensePlate: form.licensePlate || undefined,
      vin: form.vin || undefined,
      brand: form.brand || undefined,
      model: form.model || undefined,
      variant: form.variant || undefined,
      color: form.color || undefined,
      fuelType: form.fuelType || undefined,
      transmission: form.transmission || undefined,
      displacement: form.displacement ? parseInt(form.displacement) : undefined,
      powerKw: form.powerKw ? parseInt(form.powerKw) : undefined,
      powerPs: form.powerPs ? parseInt(form.powerPs) : undefined,
      mileage: form.mileage ? parseInt(form.mileage) : undefined,
      firstRegistration: form.firstRegistration || undefined,
      nextMfk: form.nextMfk || undefined,
      typeApproval: form.typeApproval || undefined,
      weight: form.weight ? parseInt(form.weight) : undefined,
      insurance: form.insurance || undefined,
      insurancePolicy: form.insurancePolicy || undefined,
      notes: form.notes || undefined,
    });
  };

  const openDetail = (id: number) => {
    setSelectedId(id);
    setShowDetail(true);
    setEditMode(false);
  };

  const startEdit = () => {
    if (!detail) return;
    setForm({
      customerId: detail.customerId,
      licensePlate: detail.licensePlate,
      vin: detail.vin || "",
      brand: detail.brand || "",
      model: detail.model || "",
      variant: detail.variant || "",
      color: detail.color || "",
      fuelType: detail.fuelType || "",
      transmission: detail.transmission || "",
      displacement: detail.displacement ? String(detail.displacement) : "",
      powerKw: detail.powerKw ? String(detail.powerKw) : "",
      powerPs: detail.powerPs ? String(detail.powerPs) : "",
      mileage: detail.mileage ? String(detail.mileage) : "",
      firstRegistration: detail.firstRegistration || "",
      nextMfk: detail.nextMfk || "",
      typeApproval: detail.typeApproval || "",
      weight: detail.weight ? String(detail.weight) : "",
      insurance: detail.insurance || "",
      insurancePolicy: detail.insurancePolicy || "",
      notes: detail.notes || "",
    });
    setEditMode(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("veh.title")}</h1>
          <p className="text-sm text-muted-foreground">{t("veh.subtitle")}</p>
        </div>
        <Button onClick={() => { setForm(emptyForm); setShowDialog(true); }}>
          <Plus className="h-4 w-4 mr-2" />
          {t("veh.newVehicle")}
        </Button>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder={t("veh.searchPlaceholder")}
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Vehicle List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Car className="h-5 w-5" />
            {t("veh.vehicleList")}
            {vehicles && <Badge variant="secondary">{vehicles.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !vehicles || vehicles.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Car className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>{t("veh.noVehiclesFound")}</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("veh.licensePlate")}</TableHead>
                    <TableHead>{t("veh.vehicle")}</TableHead>
                    <TableHead>{t("veh.color")}</TableHead>
                    <TableHead>{t("veh.fuelType")}</TableHead>
                    <TableHead>{t("veh.mileage")}</TableHead>
                    <TableHead>{t("veh.nextMfk")}</TableHead>
                    <TableHead className="text-right">{t("veh.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vehicles.map((v) => (
                    <TableRow key={v.id} className="cursor-pointer hover:bg-muted/50" onClick={() => openDetail(v.id)}>
                      <TableCell>
                        <Badge variant="outline" className="font-mono font-bold">
                          {v.licensePlate}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">
                        {[v.brand, v.model, v.variant].filter(Boolean).join(" ") || "–"}
                      </TableCell>
                      <TableCell>{v.color || "–"}</TableCell>
                      <TableCell>{v.fuelType || "–"}</TableCell>
                      <TableCell>{v.mileage ? `${v.mileage.toLocaleString()} km` : "–"}</TableCell>
                      <TableCell>{v.nextMfk || "–"}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); openDetail(v.id); }}>
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="flex justify-between items-center mt-4">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  {t("veh.back")}
                </Button>
                <span className="text-sm text-muted-foreground">{t("veh.page")} {page + 1}</span>
                <Button variant="outline" size="sm" disabled={(vehicles?.length || 0) < 20} onClick={() => setPage(page + 1)}>
                  {t("veh.next")}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Create Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Car className="h-5 w-5" />
              {t("veh.newVehicleTitle")}
            </DialogTitle>
          </DialogHeader>

          {/* OCR Scanner */}
          <Card className="border-dashed border-2 border-primary/30 bg-primary/5">
            <CardContent className="pt-6">
              <div className="flex flex-col items-center gap-3">
                <ScanLine className="h-8 w-8 text-primary" />
                <p className="text-sm text-center font-medium">{t("veh.scanTitle")}</p>
                <p className="text-xs text-muted-foreground text-center">
                  {t("veh.scanDesc")}
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handleOcrCapture}
                />
                <Button
                  variant="outline"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={ocrLoading}
                >
                  {ocrLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {t("veh.recognizing")}
                    </>
                  ) : (
                    <>
                      <Camera className="h-4 w-4 mr-2" />
                      {t("veh.takePhoto")}
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Customer Selection */}
          <div className="space-y-2">
            <Label>{t("veh.customer")}</Label>
            <Input
              placeholder={t("veh.searchCustomer")}
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
            />
            {customers && customers.length > 0 && customerSearch && (
              <div className="border rounded-md max-h-32 overflow-y-auto">
                {customers.map((c: any) => (
                  <button
                    key={c.id}
                    className={`w-full text-left px-3 py-2 text-sm hover:bg-muted/50 ${form.customerId === c.id ? "bg-primary/10 font-medium" : ""}`}
                    onClick={() => {
                      setForm((prev) => ({ ...prev, customerId: c.id }));
                      setCustomerSearch(`${c.firstName} ${c.lastName}`);
                    }}
                  >
                    {c.firstName} {c.lastName} {c.phone ? `(${c.phone})` : ""}  
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Vehicle Form */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t("veh.licensePlateReq")}</Label>
              <Input value={form.licensePlate} onChange={(e) => setForm({ ...form, licensePlate: e.target.value.toUpperCase() })} placeholder={t("veh.licensePlateEx")} />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.vin")}</Label>
              <Input value={form.vin} onChange={(e) => setForm({ ...form, vin: e.target.value })} placeholder="WBA..." />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.brand")}</Label>
              <Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} placeholder="BMW" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.model")}</Label>
              <Input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} placeholder="320d" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.variant")}</Label>
              <Input value={form.variant} onChange={(e) => setForm({ ...form, variant: e.target.value })} placeholder="xDrive Touring" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.color")}</Label>
              <Input value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} placeholder="Schwarz Metallic" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.fuelType")}</Label>
              <Select value={form.fuelType} onValueChange={(v) => setForm({ ...form, fuelType: v })}>
                <SelectTrigger><SelectValue placeholder={t("veh.select")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Benzin">{t("veh.fuelPetrol")}</SelectItem>
                  <SelectItem value="Diesel">{t("veh.fuelDiesel")}</SelectItem>
                  <SelectItem value="Elektro">{t("veh.fuelElectric")}</SelectItem>
                  <SelectItem value="Hybrid">{t("veh.fuelHybrid")}</SelectItem>
                  <SelectItem value="Plug-in-Hybrid">{t("veh.fuelPlugin")}</SelectItem>
                  <SelectItem value="Gas">{t("veh.fuelGas")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("veh.transmission")}</Label>
              <Select value={form.transmission} onValueChange={(v) => setForm({ ...form, transmission: v })}>
                <SelectTrigger><SelectValue placeholder={t("veh.select")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Manuell">{t("veh.transManual")}</SelectItem>
                  <SelectItem value="Automatik">{t("veh.transAuto")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("veh.displacement")}</Label>
              <Input value={form.displacement} onChange={(e) => setForm({ ...form, displacement: e.target.value })} placeholder="1995" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.powerKw")}</Label>
              <Input type="number" value={form.powerKw} onChange={(e) => setForm({ ...form, powerKw: e.target.value })} placeholder="140" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.powerPs")}</Label>
              <Input type="number" value={form.powerPs} onChange={(e) => setForm({ ...form, powerPs: e.target.value })} placeholder="190" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.mileage")}</Label>
              <Input type="number" value={form.mileage} onChange={(e) => setForm({ ...form, mileage: e.target.value })} placeholder="85000" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.firstRegistration")}</Label>
              <Input value={form.firstRegistration} onChange={(e) => setForm({ ...form, firstRegistration: e.target.value })} placeholder="2020-03-15" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.nextMfk")}</Label>
              <Input value={form.nextMfk} onChange={(e) => setForm({ ...form, nextMfk: e.target.value })} placeholder="2026-03-15" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.typeApproval")}</Label>
              <Input value={form.typeApproval} onChange={(e) => setForm({ ...form, typeApproval: e.target.value })} placeholder="1BM123" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.weight")}</Label>
              <Input type="number" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} placeholder="1650" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.insurance")}</Label>
              <Input value={form.insurance} onChange={(e) => setForm({ ...form, insurance: e.target.value })} placeholder="Zurich" />
            </div>
            <div className="space-y-2">
              <Label>{t("veh.insurancePolicy")}</Label>
              <Input value={form.insurancePolicy} onChange={(e) => setForm({ ...form, insurancePolicy: e.target.value })} placeholder="12-345678" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t("veh.notes")}</Label>
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder={t("veh.notesPlaceholder")} />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>{t("veh.cancel")}</Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              {t("veh.createVehicle")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                {detail ? `${detail.brand || ""} ${detail.model || ""} – ${detail.licensePlate}` : t("veh.vehicle")}
              </span>
              {!editMode && (
                <Button variant="outline" size="sm" onClick={startEdit}>
                  <Pencil className="h-4 w-4 mr-1" />
                  {t("veh.edit")}
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>

          {detail && !editMode && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div><span className="text-muted-foreground">{t("veh.licensePlate")}:</span> <strong>{detail.licensePlate}</strong></div>
                <div><span className="text-muted-foreground">{t("veh.vin")}:</span> {detail.vin || "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.brand")}:</span> {detail.brand || "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.model")}:</span> {detail.model || "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.variant")}:</span> {detail.variant || "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.color")}:</span> {detail.color || "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.fuelType")}:</span> {detail.fuelType || "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.transmission")}:</span> {detail.transmission || "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.displacement")}:</span> {detail.displacement || "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.powerKw")}:</span> {detail.powerKw ? `${detail.powerKw} kW / ${detail.powerPs || "–"} PS` : "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.mileage")}:</span> {detail.mileage ? `${detail.mileage.toLocaleString()} km` : "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.firstRegistration")}:</span> {detail.firstRegistration || "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.nextMfk")}:</span> {detail.nextMfk || "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.typeApproval")}:</span> {detail.typeApproval || "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.weight")}:</span> {detail.weight ? `${detail.weight} kg` : "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.insurance")}:</span> {detail.insurance || "–"}</div>
                <div><span className="text-muted-foreground">{t("veh.insurancePolicy")}:</span> {detail.insurancePolicy || "–"}</div>
              </div>
              {detail.notes && (
                <div className="text-sm">
                  <span className="text-muted-foreground">{t("veh.notes")}:</span>
                  <p className="mt-1">{detail.notes}</p>
                </div>
              )}
            </div>
          )}

          {editMode && (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("veh.licensePlate")}</Label>
                  <Input value={form.licensePlate} onChange={(e) => setForm({ ...form, licensePlate: e.target.value.toUpperCase() })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("veh.vin")}</Label>
                  <Input value={form.vin} onChange={(e) => setForm({ ...form, vin: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("veh.brand")}</Label>
                  <Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("veh.model")}</Label>
                  <Input value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("veh.mileage")}</Label>
                  <Input type="number" value={form.mileage} onChange={(e) => setForm({ ...form, mileage: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("veh.nextMfk")}</Label>
                  <Input value={form.nextMfk} onChange={(e) => setForm({ ...form, nextMfk: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("veh.insurance")}</Label>
                  <Input value={form.insurance} onChange={(e) => setForm({ ...form, insurance: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>{t("veh.insurancePolicy")}</Label>
                  <Input value={form.insurancePolicy} onChange={(e) => setForm({ ...form, insurancePolicy: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t("veh.notes")}</Label>
                <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setEditMode(false)}>{t("veh.cancel")}</Button>
                <Button onClick={handleUpdate} disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                  {t("veh.save")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
