import { useState, useRef, useMemo, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Wrench,
  Plus,
  Search,
  Loader2,
  Eye,
  Camera,
  Image as ImageIcon,
  Clock,
  PlayCircle,
  PauseCircle,
  CheckCircle2,
  XCircle,
  Trash2,
  Upload,
  FileText,
  Mail,
  PenLine,
  Package,
  ClipboardList,
  User,
  Car,
  Receipt,
  RotateCcw,
  AlertTriangle,
  ShoppingCart,
  Database,
} from "lucide-react";

// ─── Constants (color/icon only, labels come from i18n) ────────────
const STATUS_STYLE: Record<string, { key: string; color: string; icon: typeof Clock }> = {
  offen: { key: "wo.statusOffen", color: "bg-blue-500/10 text-blue-600", icon: Clock },
  in_arbeit: { key: "wo.statusInArbeit", color: "bg-amber-500/10 text-amber-600", icon: PlayCircle },
  wartet_auf_teile: { key: "wo.statusWartet", color: "bg-purple-500/10 text-purple-600", icon: PauseCircle },
  fertig: { key: "wo.statusFertig", color: "bg-green-500/10 text-green-600", icon: CheckCircle2 },
  abgeholt: { key: "wo.statusAbgeholt", color: "bg-emerald-500/10 text-emerald-600", icon: CheckCircle2 },
  storniert: { key: "wo.statusStorniert", color: "bg-red-500/10 text-red-600", icon: XCircle },
};

const PRIORITY_STYLE: Record<string, { key: string; color: string }> = {
  niedrig: { key: "wo.prioNiedrig", color: "bg-zinc-500/10 text-zinc-600" },
  normal: { key: "wo.prioNormal", color: "bg-blue-500/10 text-blue-600" },
  hoch: { key: "wo.prioHoch", color: "bg-amber-500/10 text-amber-600" },
  dringend: { key: "wo.prioDringend", color: "bg-red-500/10 text-red-600" },
};

const PHOTO_CAT_KEY: Record<string, string> = {
  annahme: "wo.catAnnahme",
  befund: "wo.catBefund",
  reparatur: "wo.catReparatur",
  erledigt: "wo.catErledigt",
  sonstiges: "wo.catSonstiges",
};

const SOURCE_STYLE: Record<string, { key: string; color: string }> = {
  stammdaten: { key: "wo.srcStammdaten", color: "bg-emerald-500/10 text-emerald-600" },
  freiposition: { key: "wo.srcFreiposition", color: "bg-zinc-500/10 text-zinc-600" },
  lieferant: { key: "wo.srcLieferant", color: "bg-blue-500/10 text-blue-600" },
  werkstattdb: { key: "wo.srcWerkstattDb", color: "bg-purple-500/10 text-purple-600" },
};

const CATEGORY_KEY: Record<string, string> = {
  reifen: "wo.catReifen", service: "wo.catService", bremsen: "wo.catBremsen",
  karosserie: "wo.catKarosserie", elektrik: "wo.catElektrik", motor: "wo.catMotor",
  getriebe: "wo.catGetriebe", fahrwerk: "wo.catFahrwerk", klima: "wo.catKlima",
  inspektion: "wo.catInspektion", sonstiges: "wo.catSonstiges",
};

const ITEM_TYPE_KEY: Record<string, string> = {
  arbeit: "wo.typeArbeit", material: "wo.typeMaterial", fremdleistung: "wo.typeFremdleistung",
};

const ITEM_TYPE_SHORT_KEY: Record<string, string> = {
  arbeit: "wo.typeArbeit", material: "wo.typeMaterial", fremdleistung: "wo.typeFremdl",
};

type OrderItem = {
  itemType: "arbeit" | "material" | "fremdleistung";
  source: "stammdaten" | "freiposition" | "lieferant" | "werkstattdb";
  catalogItemId?: number | null;
  supplierName?: string;
  articleNumber?: string;
  description: string;
  quantity: string;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  laborMinutes?: number;
};

// ─── Signature Pad Component ────────────────────────────────────────
function SignaturePad({ onSave, onCancel }: { onSave: (data: string) => void; onCancel: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  const getPos = (e: React.TouchEvent | React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e) {
      return { x: e.touches[0].clientX - rect.left, y: e.touches[0].clientY - rect.top };
    }
    return { x: (e as React.MouseEvent).clientX - rect.left, y: (e as React.MouseEvent).clientY - rect.top };
  };

  const startDraw = (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    if (!isDrawing) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = "#1a1a2e";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  };

  const endDraw = () => setIsDrawing(false);

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const handleSave = () => {
    if (!canvasRef.current || !hasDrawn) return;
    const data = canvasRef.current.toDataURL("image/png");
    onSave(data);
  };

  return (
    <div className="space-y-3">
      <div className="border-2 border-dashed border-muted-foreground/30 rounded-lg p-1 bg-white">
        <canvas
          ref={canvasRef}
          width={560}
          height={200}
          className="w-full touch-none cursor-crosshair"
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={endDraw}
          onMouseLeave={endDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={endDraw}
        />
      </div>
      <p className="text-xs text-muted-foreground text-center">Bitte hier unterschreiben (Finger oder Stift)</p>
      <div className="flex gap-2 justify-end">
        <Button variant="outline" size="sm" onClick={clearCanvas}>
          <RotateCcw className="h-3.5 w-3.5 mr-1" />
          Löschen
        </Button>
        <Button variant="outline" size="sm" onClick={onCancel}>Abbrechen</Button>
        <Button size="sm" onClick={handleSave} disabled={!hasDrawn}>
          <PenLine className="h-3.5 w-3.5 mr-1" />
          Unterschrift speichern
        </Button>
      </div>
    </div>
  );
}

// ─── Stammdaten Picker Dialog ───────────────────────────────────────
function StammdatenPicker({ open, onClose, onSelect }: {
  open: boolean;
  onClose: () => void;
  onSelect: (item: OrderItem) => void;
}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const { data: catalogItems } = trpc.serviceCatalog.list.useQuery(
    { isActive: true, category: category !== "all" ? category as any : undefined },
    { enabled: open }
  );

  const filtered = useMemo(() => {
    if (!catalogItems) return [];
    if (!search) return catalogItems;
    const q = search.toLowerCase();
    return catalogItems.filter((i: any) =>
      i.name.toLowerCase().includes(q) || (i.description || "").toLowerCase().includes(q) || (i.articleNumber || "").toLowerCase().includes(q)
    );
  }, [catalogItems, search]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5" />
            Position aus Stammdaten wählen
          </DialogTitle>
        </DialogHeader>
        <div className="flex gap-3 mb-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Suchen..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
          </div>
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Alle</SelectItem>
              <SelectItem value="reifen">Reifen</SelectItem>
              <SelectItem value="service">Service</SelectItem>
              <SelectItem value="bremsen">Bremsen</SelectItem>
              <SelectItem value="karosserie">Karosserie</SelectItem>
              <SelectItem value="elektrik">Elektrik</SelectItem>
              <SelectItem value="motor">Motor</SelectItem>
              <SelectItem value="getriebe">Getriebe</SelectItem>
              <SelectItem value="fahrwerk">Fahrwerk</SelectItem>
              <SelectItem value="klima">Klima</SelectItem>
              <SelectItem value="inspektion">Inspektion</SelectItem>
              <SelectItem value="sonstiges">Sonstiges</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {filtered.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">Keine Positionen gefunden</div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bezeichnung</TableHead>
                <TableHead>Typ</TableHead>
                <TableHead>Kategorie</TableHead>
                <TableHead className="text-right">Preis</TableHead>
                <TableHead className="text-right">Zeit</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((item: any) => (
                <TableRow key={item.id} className="cursor-pointer hover:bg-muted/50" onClick={() => {
                  onSelect({
                    itemType: item.itemType || "arbeit",
                    source: "stammdaten",
                    catalogItemId: item.id,
                    articleNumber: item.articleNumber || "",
                    description: item.name,
                    quantity: "1",
                    unit: item.unit || "Stk.",
                    unitPrice: item.unitPrice,
                    totalPrice: item.unitPrice,
                    laborMinutes: item.laborMinutes || 0,
                  });
                  onClose();
                }}>
                  <TableCell>
                    <div className="font-medium">{item.name}</div>
                    {item.description && <div className="text-xs text-muted-foreground">{item.description}</div>}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {item.itemType === "arbeit" ? "Arbeit" : item.itemType === "material" ? "Material" : "Fremdleistung"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs capitalize">{item.category}</TableCell>
                  <TableCell className="text-right font-mono">
                    {new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" }).format(item.unitPrice / 100)}
                  </TableCell>
                  <TableCell className="text-right text-xs">
                    {item.laborMinutes > 0 ? `${item.laborMinutes} Min.` : "–"}
                  </TableCell>
                  <TableCell>
                    <Button size="sm" variant="ghost"><Plus className="h-4 w-4" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Ersatzteile Picker Dialog (from Supplier Hub / Cart) ────────────────
function ErsatzteilePicker({ open, onClose, onSelect }: {
  open: boolean;
  onClose: () => void;
  onSelect: (item: OrderItem) => void;
}) {
  const [keyword, setKeyword] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const { data: cartData } = trpc.parts.getCart.useQuery(undefined, { enabled: open });
  const { data: searchResults, isLoading: searching } = trpc.parts.liveCompare.useQuery(
    { keyword: searchTerm },
    { enabled: open && searchTerm.length >= 2 }
  );

  const handleSearch = () => {
    if (keyword.trim().length >= 2) setSearchTerm(keyword.trim());
  };

  const addFromCart = (cartItem: any) => {
    onSelect({
      itemType: "material",
      source: "lieferant",
      supplierName: cartItem.source || "",
      articleNumber: cartItem.artikelNr || "",
      description: `${cartItem.bezeichnung}${cartItem.hersteller ? " (" + cartItem.hersteller + ")" : ""}`,
      quantity: String(cartItem.menge || 1),
      unit: "Stk.",
      unitPrice: Math.round(parseFloat(cartItem.preis || "0") * 100),
      totalPrice: Math.round(parseFloat(cartItem.preis || "0") * 100 * (cartItem.menge || 1)),
    });
    onClose();
  };

  const addFromSearch = (result: any) => {
    onSelect({
      itemType: "material",
      source: "lieferant",
      supplierName: result.source || result.supplier || "",
      articleNumber: result.artikelNr || result.articleNumber || "",
      description: `${result.bezeichnung || result.description || ""}${result.hersteller ? " (" + result.hersteller + ")" : ""}`,
      quantity: "1",
      unit: "Stk.",
      unitPrice: Math.round(parseFloat(result.preis || result.price || "0") * 100),
      totalPrice: Math.round(parseFloat(result.preis || result.price || "0") * 100),
    });
    onClose();
  };

  const formatCHF = (v: number | string) => {
    const n = typeof v === "string" ? parseFloat(v) : v;
    return new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" }).format(n);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5" />
            Ersatzteile hinzufügen
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="cart">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="cart">Warenkorb ({cartData?.totalItems || 0})</TabsTrigger>
            <TabsTrigger value="search">Lieferanten-Suche</TabsTrigger>
          </TabsList>

          <TabsContent value="cart" className="mt-4">
            {!cartData?.items?.length ? (
              <div className="text-center py-6 text-muted-foreground">
                <ShoppingCart className="h-8 w-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">Warenkorb ist leer</p>
                <p className="text-xs mt-1">Fügen Sie Teile über den Lieferanten-Hub hinzu</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Artikel</TableHead>
                    <TableHead>Lieferant</TableHead>
                    <TableHead className="text-right">Preis</TableHead>
                    <TableHead className="text-right">Menge</TableHead>
                    <TableHead className="w-20"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cartData.items.map((item: any) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium text-sm">{item.bezeichnung}</p>
                          <p className="text-xs text-muted-foreground">{item.artikelNr} · {item.hersteller}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">{item.source}</Badge>
                      </TableCell>
                      <TableCell className="text-right">{formatCHF(item.preis)}</TableCell>
                      <TableCell className="text-right">{item.menge}</TableCell>
                      <TableCell>
                        <Button size="sm" variant="outline" onClick={() => addFromCart(item)}>
                          <Plus className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TabsContent>

          <TabsContent value="search" className="mt-4 space-y-4">
            <div className="flex gap-2">
              <Input
                placeholder="Artikelbezeichnung suchen..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              />
              <Button onClick={handleSearch} disabled={keyword.length < 2}>
                <Search className="h-4 w-4 mr-1" />
                Suchen
              </Button>
            </div>

            {searching && (
              <div className="text-center py-4">
                <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                <p className="text-xs text-muted-foreground mt-1">Suche bei Lieferanten...</p>
              </div>
            )}

            {searchResults && !searching && (
              <div className="max-h-60 overflow-y-auto">
                {(!searchResults.articles || searchResults.articles.length === 0) ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Keine Ergebnisse</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Artikel</TableHead>
                        <TableHead>Lieferant</TableHead>
                        <TableHead className="text-right">Preis</TableHead>
                        <TableHead className="w-20"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {searchResults.articles.slice(0, 20).map((r: any, idx: number) => (
                        <TableRow key={idx}>
                          <TableCell>
                            <div>
                              <p className="font-medium text-sm">{r.bezeichnung || r.description}</p>
                              <p className="text-xs text-muted-foreground">{r.artikelNr || r.articleNumber} · {r.hersteller}</p>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">{r.source || r.supplier}</Badge>
                          </TableCell>
                          <TableCell className="text-right">{formatCHF(r.preis || r.price || 0)}</TableCell>
                          <TableCell>
                            <Button size="sm" variant="outline" onClick={() => addFromSearch(r)}>
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────────
export default function AdminWorkOrders() {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [photoCategory, setPhotoCategory] = useState("annahme");
  const [photoNote, setPhotoNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showSignature, setShowSignature] = useState(false);
  const [showStammdaten, setShowStammdaten] = useState(false);
  const [showErsatzteile, setShowErsatzteile] = useState(false);
  const [showWerkstattDb, setShowWerkstattDb] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Create/Edit form state
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("normal");
  const [vatRate, setVatRate] = useState("8.1");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [items, setItems] = useState<OrderItem[]>([]);
  const [mileageIn, setMileageIn] = useState("");

  const queryInput = useMemo(
    () => ({
      status: statusFilter !== "all" ? statusFilter : undefined,
      limit: 20,
      offset: page * 20,
    }),
    [statusFilter, page]
  );

  const { data: workOrders, isLoading, refetch } = trpc.workOrder.list.useQuery(queryInput);
  const { data: detail, refetch: refetchDetail } = trpc.workOrder.getById.useQuery(
    { id: selectedId! },
    { enabled: !!selectedId && showDetail }
  );
  const { data: photos, refetch: refetchPhotos } = trpc.workOrder.getPhotos.useQuery(
    { workOrderId: selectedId! },
    { enabled: !!selectedId && showDetail }
  );
  const { data: customers } = trpc.customers.search.useQuery(
    { query: customerSearch || "a" },
    { enabled: (showCreate || editMode) && customerSearch.length > 0 }
  );
  const { data: vehicles } = trpc.vehicle.getByCustomer.useQuery(
    { customerId: selectedCustomerId! },
    { enabled: !!selectedCustomerId && (showCreate || editMode) }
  );

  const createMutation = trpc.workOrder.create.useMutation({
    onSuccess: (result) => {
      toast.success(t("wo.toastCreated" as any, { nr: result.orderNumber }));
      setShowCreate(false);
      resetForm();
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.workOrder.update.useMutation({
    onSuccess: () => {
      toast.success(t("wo.toastUpdated" as any));
      setEditMode(false);
      refetchDetail();
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateStatusMutation = trpc.workOrder.updateStatus.useMutation({
    onSuccess: () => {
      toast.success(t("wo.toastStatusUpdated" as any));
      refetchDetail();
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const saveSignatureMutation = trpc.workOrder.saveSignature.useMutation({
    onSuccess: () => {
      toast.success(t("wo.toastSignatureSaved" as any));
      setShowSignature(false);
      refetchDetail();
    },
    onError: (err) => toast.error(err.message),
  });

  const uploadPhotoMutation = trpc.workOrder.uploadPhoto.useMutation({
    onSuccess: () => {
      toast.success(t("wo.toastPhotoUploaded" as any));
      setShowPhotoUpload(false);
      setPhotoNote("");
      refetchPhotos();
    },
    onError: (err) => toast.error(err.message),
  });

  const createInvoiceMutation = trpc.invoice.createFromWorkOrder.useMutation({
    onSuccess: (result) => {
      toast.success(t("wo.toastInvoiceCreated" as any, { nr: result.invoiceNumber }));
      refetchDetail();
    },
    onError: (err) => toast.error(err.message),
  });

  const resetForm = () => {
    setCustomerSearch("");
    setSelectedCustomerId(null);
    setSelectedVehicleId(null);
    setTitle("");
    setDescription("");
    setPriority("normal");
    setVatRate("8.1");
    setDiscountPercent("0");
    setItems([]);
    setMileageIn("");
  };

  // Load detail into edit form
  const loadDetailIntoForm = useCallback(() => {
    if (!detail) return;
    setSelectedCustomerId(detail.customerId);
    setSelectedVehicleId(detail.vehicleId || null);
    setTitle(detail.title);
    setDescription(detail.description || "");
    setPriority(detail.priority);
    setVatRate(detail.vatRate || "8.1");
    setDiscountPercent(detail.discountPercent || "0");
    setMileageIn(detail.mileageIn ? String(detail.mileageIn) : "");
    if (detail.items) {
      setItems(detail.items.map((i: any) => ({
        itemType: i.itemType,
        source: i.source || "freiposition",
        catalogItemId: i.catalogItemId || null,
        supplierName: i.supplierName || "",
        articleNumber: i.articleNumber || "",
        description: i.description,
        quantity: i.quantity || "1",
        unit: i.unit || "Stk.",
        unitPrice: i.unitPrice,
        totalPrice: i.totalPrice,
        laborMinutes: i.laborMinutes || 0,
      })));
    }
    if (detail.customer) {
      setCustomerSearch(`${detail.customer.firstName} ${detail.customer.lastName}`);
    }
  }, [detail]);

  // ─── Item Management ──────────────────────────────────────────────
  const addFreeItem = () => {
    setItems([...items, {
      itemType: "arbeit",
      source: "freiposition",
      description: "",
      quantity: "1",
      unit: "Stk.",
      unitPrice: 0,
      totalPrice: 0,
    }]);
  };

  const updateItem = (index: number, field: string, value: any) => {
    const updated = [...items];
    (updated[index] as any)[field] = value;
    // Recalculate totalPrice
    const qty = parseFloat(updated[index].quantity) || 0;
    updated[index].totalPrice = Math.round(qty * updated[index].unitPrice);
    setItems(updated);
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  // ─── Totals ───────────────────────────────────────────────────────
  const subtotal = items.reduce((sum, i) => sum + i.totalPrice, 0);
  const discountAmt = Math.round(subtotal * (parseFloat(discountPercent) || 0) / 100);
  const afterDiscount = subtotal - discountAmt;
  const vatAmt = Math.round(afterDiscount * (parseFloat(vatRate) || 8.1) / 100);
  const total = afterDiscount + vatAmt;
  const totalMinutes = items.reduce((sum, i) => sum + (i.laborMinutes || 0), 0);

  const formatCHF = (amount: number) =>
    new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" }).format(amount);

  const formatDate = (ts: number | Date) => {
    const d = ts instanceof Date ? ts : new Date(ts);
    return d.toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric" });
  };

  const formatDateTime = (ts: number | Date) => {
    const d = ts instanceof Date ? ts : new Date(ts);
    return d.toLocaleDateString("de-CH", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  const handleCreate = () => {
    if (!selectedCustomerId) return toast.error(t("wo.errSelectCustomer" as any));
    if (!title) return toast.error(t("wo.errEnterTitle" as any));

    createMutation.mutate({
      customerId: selectedCustomerId,
      vehicleId: selectedVehicleId || undefined,
      title,
      description: description || undefined,
      priority: priority as any,
      vatRate,
      discountPercent,
      mileageIn: mileageIn ? parseInt(mileageIn) : undefined,
      items,
    });
  };

  const handleUpdate = () => {
    if (!selectedId) return;
    updateMutation.mutate({
      id: selectedId,
      title,
      description: description || undefined,
      priority: priority as any,
      vatRate,
      discountPercent,
      mileageIn: mileageIn ? parseInt(mileageIn) : undefined,
      items,
    });
  };

  const handlePhotoUpload = async (file: File) => {
    if (!selectedId) return;
    setUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = (reader.result as string).split(",")[1];
        uploadPhotoMutation.mutate({
          workOrderId: selectedId,
          category: photoCategory as any,
          caption: photoNote || undefined,
          imageData: base64,
          mimeType: file.type,
        });
      };
      reader.readAsDataURL(file);
    } catch {
      toast.error(t("wo.errUpload" as any));
    } finally {
      setUploading(false);
    }
  };

  // ─── Position Editor (shared between Create and Edit) ─────────────
  const renderPositionEditor = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Wrench className="h-4 w-4" />
          {t("wo.positionsTitle" as any)}
        </h3>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setShowStammdaten(true)}>
            <ClipboardList className="h-3.5 w-3.5 mr-1" />
            {t("wo.srcStammdaten" as any)}
          </Button>
          <Button size="sm" variant="outline" onClick={addFreeItem}>
            <Plus className="h-3.5 w-3.5 mr-1" />
            {t("wo.srcFreiposition" as any)}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowErsatzteile(true)}>
            <ShoppingCart className="h-3.5 w-3.5 mr-1" />
            {t("wo.btnErsatzteile" as any)}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setShowWerkstattDb(true)}>
            <Database className="h-3.5 w-3.5 mr-1" />
            {t("wo.btnWerkstattDb" as any)}
          </Button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-6 border-2 border-dashed rounded-lg text-muted-foreground">
          <Package className="h-8 w-8 mx-auto mb-2 opacity-30" />
          <p className="text-sm">{t("wo.noPositions" as any)}</p>
          <p className="text-xs mt-1">{t("wo.noPositionsHint" as any)}</p>
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-8">{t("wo.colNr" as any)}</TableHead>
                <TableHead className="w-20">{t("wo.colSource" as any)}</TableHead>
                <TableHead className="w-24">{t("wo.colType" as any)}</TableHead>
                <TableHead>{t("wo.colDescription" as any)}</TableHead>
                <TableHead className="w-16 text-right">{t("wo.colQty" as any)}</TableHead>
                <TableHead className="w-16">{t("wo.colUnit" as any)}</TableHead>
                <TableHead className="w-28 text-right">{t("wo.colUnitPrice" as any)}</TableHead>
                <TableHead className="w-28 text-right">Total</TableHead>
                <TableHead className="w-20 text-right">{t("wo.colTime" as any)}</TableHead>
                <TableHead className="w-10"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item, idx) => (
                <TableRow key={idx}>
                  <TableCell className="text-xs text-muted-foreground">{idx + 1}</TableCell>
                  <TableCell>
                    <Badge className={`text-[10px] ${SOURCE_STYLE[item.source]?.color || ""}`}>
                      {t(SOURCE_STYLE[item.source]?.key as any || item.source)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Select value={item.itemType} onValueChange={(v) => updateItem(idx, "itemType", v)}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="arbeit">{t("wo.typeArbeit" as any)}</SelectItem>
                        <SelectItem value="material">{t("wo.typeMaterial" as any)}</SelectItem>
                        <SelectItem value="fremdleistung">{t("wo.typeFremdl" as any)}</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Input
                      className="h-8 text-sm"
                      value={item.description}
                      onChange={(e) => updateItem(idx, "description", e.target.value)}
                      placeholder={t("wo.phDescription" as any)}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="h-8 text-sm text-right w-16"
                      value={item.quantity}
                      onChange={(e) => updateItem(idx, "quantity", e.target.value)}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="h-8 text-sm w-16"
                      value={item.unit}
                      onChange={(e) => updateItem(idx, "unit", e.target.value)}
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="h-8 text-sm text-right w-28"
                      type="number"
                      value={(item.unitPrice / 100).toFixed(2)}
                      onChange={(e) => {
                        const cents = Math.round(parseFloat(e.target.value || "0") * 100);
                        updateItem(idx, "unitPrice", cents);
                      }}
                    />
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm font-medium">
                    {formatCHF(item.totalPrice / 100)}
                  </TableCell>
                  <TableCell>
                    <Input
                      className="h-8 text-sm text-right w-20"
                      type="number"
                      value={item.laborMinutes || ""}
                      onChange={(e) => updateItem(idx, "laborMinutes", parseInt(e.target.value) || 0)}
                      placeholder="Min."
                    />
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeItem(idx)}>
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {/* Totals */}
          <div className="border-t bg-muted/30 p-4">
            <div className="flex justify-end">
              <div className="w-72 space-y-1.5 text-sm">
                <div className="flex justify-between">
                            <span className="text-muted-foreground">{t("wo.subtotal" as any)}:</span>
                  <span className="font-mono">{formatCHF(subtotal / 100)}</span>
                </div>
                {parseFloat(discountPercent) > 0 && (
                  <div className="flex justify-between text-red-600">
                    <span>{t("wo.discount" as any)} ({discountPercent}%):</span>
                    <span className="font-mono">-{formatCHF(discountAmt / 100)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                    <span className="text-muted-foreground">{t("wo.vat" as any)} ({vatRate}%):</span>
                  <span className="font-mono">{formatCHF(vatAmt / 100)}</span>
                </div>
                <div className="flex justify-between font-bold text-base border-t pt-1.5">
                  <span>Total:</span>
                  <span className="font-mono">{formatCHF(total / 100)}</span>
                </div>
                {totalMinutes > 0 && (
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{t("wo.targetTime" as any)}:</span>
                    <span>{totalMinutes} Min. ({(totalMinutes / 60).toFixed(1)}h)</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Discount & VAT */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1">
          <Label className="text-xs">{t("wo.discount" as any)} (%)</Label>
          <Input value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} className="h-8" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">{t("wo.vat" as any)} (%)</Label>
          <Input value={vatRate} onChange={(e) => setVatRate(e.target.value)} className="h-8" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("wo.title" as any)}</h1>
          <p className="text-sm text-muted-foreground">{t("wo.subtitle" as any)}</p>
        </div>
        <Button onClick={() => { resetForm(); setShowCreate(true); }}>
          <Plus className="h-4 w-4 mr-2" />
          {t("wo.newOrder" as any)}
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("wo.searchPlaceholder" as any)}
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(0); }}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(0); }}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("wo.allStatus" as any)}</SelectItem>
                <SelectItem value="offen">{t("wo.statusOffen" as any)}</SelectItem>
                <SelectItem value="in_arbeit">{t("wo.statusInArbeit" as any)}</SelectItem>
                <SelectItem value="wartet_auf_teile">{t("wo.statusWartet" as any)}</SelectItem>
                <SelectItem value="fertig">{t("wo.statusFertig" as any)}</SelectItem>
                <SelectItem value="abgeholt">{t("wo.statusAbgeholt" as any)}</SelectItem>
                <SelectItem value="storniert">{t("wo.statusStorniert" as any)}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Work Order List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wrench className="h-5 w-5" />
            {t("wo.orderList" as any)}
            {workOrders && <Badge variant="secondary">{workOrders.length}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : !workOrders?.length ? (
            <div className="text-center py-12 text-muted-foreground">
              <Wrench className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>{t("wo.noOrders" as any)}</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("wo.colNr" as any)}</TableHead>
                    <TableHead>{t("wo.colDate" as any)}</TableHead>
                    <TableHead>{t("wo.colTitle" as any)}</TableHead>
                    <TableHead>{t("wo.colAmount" as any)}</TableHead>
                    <TableHead>{t("wo.colPriority" as any)}</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-center">{t("wo.colEfficiency" as any)}</TableHead>
                    <TableHead className="text-right">{t("wo.colActions" as any)}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {workOrders.map((wo: any) => {
                    const st = STATUS_STYLE[wo.status] || STATUS_STYLE.offen;
                    const pr = PRIORITY_STYLE[wo.priority] || PRIORITY_STYLE.normal;
                    return (
                      <TableRow key={wo.id} className="cursor-pointer hover:bg-muted/50" onClick={() => { setSelectedId(wo.id); setShowDetail(true); setEditMode(false); }}>
                        <TableCell className="font-mono font-bold">{wo.orderNumber}</TableCell>
                        <TableCell>{formatDate(wo.createdAt)}</TableCell>
                        <TableCell className="max-w-[200px] truncate">{wo.title}</TableCell>
                        <TableCell className="font-medium">{formatCHF(wo.total / 100)}</TableCell>
                        <TableCell><Badge className={pr.color}>{t(pr.key as any)}</Badge></TableCell>
                        <TableCell><Badge className={st.color}>{t(st.key as any)}</Badge></TableCell>
                        <TableCell className="text-center">
                          {wo.targetMinutesTotal > 0 && wo.actualMinutesTotal > 0 ? (
                            <span className={`font-mono text-sm font-medium ${
                              wo.actualMinutesTotal <= wo.targetMinutesTotal ? 'text-green-600' :
                              wo.actualMinutesTotal <= wo.targetMinutesTotal * 1.2 ? 'text-amber-600' : 'text-red-600'
                            }`}>
                              {Math.round((wo.targetMinutesTotal / wo.actualMinutesTotal) * 100)}%
                            </span>
                          ) : wo.targetMinutesTotal > 0 ? (
                            <span className="text-xs text-muted-foreground">{wo.targetMinutesTotal}m {t("wo.targetTime" as any)}</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); setSelectedId(wo.id); setShowDetail(true); setEditMode(false); }}>
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <div className="flex justify-between items-center mt-4">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>{t("wo.prev" as any)}</Button>
                <span className="text-sm text-muted-foreground">{t("wo.page" as any)} {page + 1}</span>
                <Button variant="outline" size="sm" disabled={(workOrders?.length || 0) < 20} onClick={() => setPage(page + 1)}>{t("wo.next" as any)}</Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* ─── CREATE DIALOG ───────────────────────────────────────── */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5" />
              {t("wo.newOrder" as any)}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-6">
            {/* Customer & Vehicle Section */}
            <div className="grid grid-cols-2 gap-6">
              {/* Customer */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <User className="h-4 w-4" />
                    {t("wo.customerData" as any)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1">
                    <Label className="text-xs">{t("wo.searchCustomer" as any)} *</Label>
                    <Input
                      placeholder={t("wo.phEnterName" as any)}
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                    />
                    {customers && customers.length > 0 && customerSearch && !selectedCustomerId && (
                      <div className="border rounded-md max-h-32 overflow-y-auto">
                        {customers.map((c: any) => (
                          <button
                            key={c.id}
                            className="w-full text-left px-3 py-2 text-sm hover:bg-muted/50"
                            onClick={() => {
                              setSelectedCustomerId(c.id);
                              setCustomerSearch(`${c.firstName} ${c.lastName}`);
                            }}
                          >
                            <div className="font-medium">{c.firstName} {c.lastName}</div>
                            {c.email && <div className="text-xs text-muted-foreground">{c.email}</div>}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {selectedCustomerId && customers && (
                    <div className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
                      {customers.filter((c: any) => c.id === selectedCustomerId).map((c: any) => (
                        <div key={c.id}>
                          <div className="font-medium">{c.firstName} {c.lastName}</div>
                          {c.street && <div className="text-muted-foreground">{c.street}</div>}
                          {(c.zip || c.city) && <div className="text-muted-foreground">{c.zip} {c.city}</div>}
                          {(c.mobile || c.telHome) && <div className="text-muted-foreground">Tel: {c.mobile || c.telHome}</div>}
                          {c.email && <div className="text-muted-foreground">{c.email}</div>}
                        </div>
                      ))}
                      <Button variant="ghost" size="sm" className="mt-1 h-6 text-xs" onClick={() => { setSelectedCustomerId(null); setCustomerSearch(""); setSelectedVehicleId(null); }}>
                        {t("wo.change" as any)}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Vehicle */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Car className="h-4 w-4" />
                    {t("wo.vehicleInfo" as any)}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {selectedCustomerId && vehicles && vehicles.length > 0 ? (
                    <>
                      <Select value={selectedVehicleId ? String(selectedVehicleId) : ""} onValueChange={(v) => setSelectedVehicleId(parseInt(v))}>
                        <SelectTrigger><SelectValue placeholder={t("wo.phSelectVehicle" as any)} /></SelectTrigger>
                        <SelectContent>
                          {vehicles.map((v: any) => (
                            <SelectItem key={v.id} value={String(v.id)}>
                              {v.licensePlate} – {v.brand} {v.model}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {selectedVehicleId && vehicles.filter((v: any) => v.id === selectedVehicleId).map((v: any) => (
                        <div key={v.id} className="bg-muted/50 rounded-lg p-3 text-sm space-y-1">
                          <div className="font-medium">{v.brand} {v.model} {v.variant || ""}</div>
                          <div className="text-muted-foreground">{t("wo.licensePlate" as any)}: <span className="font-mono font-medium">{v.licensePlate}</span></div>
                          {v.vin && <div className="text-muted-foreground">{t("wo.vin" as any)}: <span className="font-mono">{v.vin}</span></div>}
                          {v.year && <div className="text-muted-foreground">{t("wo.year" as any)}: {v.year}</div>}
                          {v.fuelType && <div className="text-muted-foreground">{t("wo.fuelType" as any)}: {v.fuelType}</div>}
                        </div>
                      ))}
                    </>
                  ) : selectedCustomerId ? (
                    <div className="text-center py-4 text-muted-foreground text-sm">
                      <Car className="h-8 w-8 mx-auto mb-2 opacity-30" />
                      <p>{t("wo.noVehicle" as any)}</p>
                    </div>
                  ) : (
                    <div className="text-center py-4 text-muted-foreground text-sm">
                      <p>{t("wo.selectCustomerFirst" as any)}</p>
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label className="text-xs">{t("wo.mileageIn" as any)}</Label>
                    <Input type="number" value={mileageIn} onChange={(e) => setMileageIn(e.target.value)} placeholder={t("wo.phMileage" as any)} />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Title & Description */}
            <div className="grid grid-cols-3 gap-4">
              <div className="col-span-2 space-y-1">
                <Label className="text-xs">{t("wo.orderTitle" as any)} *</Label>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("wo.phOrderTitle" as any)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("wo.colPriority" as any)}</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="niedrig">{t("wo.prioNiedrig" as any)}</SelectItem>
                    <SelectItem value="normal">{t("wo.prioNormal" as any)}</SelectItem>
                    <SelectItem value="hoch">{t("wo.prioHoch" as any)}</SelectItem>
                    <SelectItem value="dringend">{t("wo.prioDringend" as any)}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("wo.descriptionLabel" as any)}</Label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("wo.phDescription2" as any)} rows={3} />
            </div>

            {/* Positions */}
            {renderPositionEditor()}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>{t("wo.cancel" as any)}</Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Wrench className="h-4 w-4 mr-2" />}
              {t("wo.createOrder" as any)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DETAIL DIALOG ───────────────────────────────────────── */}
      <Dialog open={showDetail} onOpenChange={(open) => { setShowDetail(open); if (!open) setEditMode(false); }}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wrench className="h-5 w-5" />
              {detail ? `${t("wo.order" as any)} ${detail.orderNumber}` : t("wo.order" as any)}
              {detail && (
                <div className="ml-auto flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => window.open(`/termine/auftragsblatt/${detail.id}`, '_blank')}>
                    <FileText className="h-4 w-4 mr-1" />
                    {t("wo.print" as any)}
                  </Button>
                  {!editMode && detail.status !== "storniert" && (
                    <Button variant="outline" size="sm" onClick={() => { loadDetailIntoForm(); setEditMode(true); }}>
                      <PenLine className="h-4 w-4 mr-1" />
                      {t("wo.edit" as any)}
                    </Button>
                  )}
                </div>
              )}
            </DialogTitle>
          </DialogHeader>

          {detail && !editMode && (
            <Tabs defaultValue="details">
              <TabsList>
                <TabsTrigger value="details">{t("wo.tabDetails" as any)}</TabsTrigger>
                <TabsTrigger value="positionen">{t("wo.tabPositions" as any)} ({detail.items?.length || 0})</TabsTrigger>
                <TabsTrigger value="signatur">{t("wo.tabSignature" as any)}</TabsTrigger>
                <TabsTrigger value="fotos" className="flex items-center gap-1">
                  <Camera className="h-3.5 w-3.5" />
                  {t("wo.tabPhotos" as any)} {photos && photos.length > 0 && <Badge variant="secondary" className="ml-1 h-5 px-1.5">{photos.length}</Badge>}
                </TabsTrigger>
                <TabsTrigger value="rechnung">{t("wo.tabInvoice" as any)}</TabsTrigger>
              </TabsList>

              {/* Details Tab */}
              <TabsContent value="details" className="space-y-4 mt-4">
                {/* Status & Actions */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge className={STATUS_STYLE[detail.status]?.color || ""}>
                      {t(STATUS_STYLE[detail.status]?.key as any || detail.status)}
                    </Badge>
                    <Badge className={PRIORITY_STYLE[detail.priority]?.color || ""}>
                      {t(PRIORITY_STYLE[detail.priority]?.key as any || detail.priority)}
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    {detail.status === "offen" && (
                      <Button size="sm" onClick={() => updateStatusMutation.mutate({ id: detail.id, status: "in_arbeit" })}>
                        <PlayCircle className="h-4 w-4 mr-1" /> {t("wo.btnStart" as any)}
                      </Button>
                    )}
                    {detail.status === "in_arbeit" && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => updateStatusMutation.mutate({ id: detail.id, status: "wartet_auf_teile" })}>
                          <PauseCircle className="h-4 w-4 mr-1" /> {t("wo.statusWartet" as any)}
                        </Button>
                        <Button size="sm" onClick={() => updateStatusMutation.mutate({ id: detail.id, status: "fertig" })}>
                          <CheckCircle2 className="h-4 w-4 mr-1" /> {t("wo.statusFertig" as any)}
                        </Button>
                      </>
                    )}
                    {detail.status === "wartet_auf_teile" && (
                      <Button size="sm" onClick={() => updateStatusMutation.mutate({ id: detail.id, status: "in_arbeit" })}>
                        <PlayCircle className="h-4 w-4 mr-1" /> {t("wo.btnContinue" as any)}
                      </Button>
                    )}
                    {detail.status === "fertig" && (
                      <Button size="sm" onClick={() => updateStatusMutation.mutate({ id: detail.id, status: "abgeholt" })}>
                        <CheckCircle2 className="h-4 w-4 mr-1" /> {t("wo.statusAbgeholt" as any)}
                      </Button>
                    )}
                  </div>
                </div>

                {/* Customer & Vehicle Info */}
                <div className="grid grid-cols-2 gap-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <User className="h-4 w-4" /> {t("wo.customer" as any)}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm space-y-1">
                      {detail.customer ? (
                        <>
                          <div className="font-medium">{detail.customer.firstName} {detail.customer.lastName}</div>
                          {(detail.customer as any).street && <div className="text-muted-foreground">{(detail.customer as any).street}</div>}
                          {((detail.customer as any).zip || (detail.customer as any).city) && (
                            <div className="text-muted-foreground">{(detail.customer as any).zip} {(detail.customer as any).city}</div>
                          )}
                          {(detail.customer as any).mobile && <div className="text-muted-foreground">Tel: {(detail.customer as any).mobile}</div>}
                          {detail.customer.email && <div className="text-muted-foreground">{detail.customer.email}</div>}
                        </>
                      ) : (
                        <div className="text-muted-foreground">{t("wo.noCustomer" as any)}</div>
                      )}
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm flex items-center gap-2">
                        <Car className="h-4 w-4" /> {t("wo.vehicle" as any)}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-sm space-y-1">
                      {detail.vehicle ? (
                        <>
                          <div className="font-medium">{detail.vehicle.brand} {detail.vehicle.model} {(detail.vehicle as any).variant || ""}</div>
                          <div className="text-muted-foreground">{t("wo.licensePlate" as any)}: <span className="font-mono font-medium">{detail.vehicle.licensePlate}</span></div>
                          {(detail.vehicle as any).vin && <div className="text-muted-foreground">{t("wo.vin" as any)}: <span className="font-mono">{(detail.vehicle as any).vin}</span></div>}
                          {(detail.vehicle as any).year && <div className="text-muted-foreground">{t("wo.year" as any)}: {(detail.vehicle as any).year}</div>}
                          {detail.mileageIn > 0 && <div className="text-muted-foreground">{t("wo.mileage" as any)}: {detail.mileageIn.toLocaleString("de-CH")} km</div>}
                        </>
                      ) : (
                        <div className="text-muted-foreground">{t("wo.noVehicleAssigned" as any)}</div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Order Info */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div><span className="text-muted-foreground">{t("wo.created" as any)}:</span> {formatDate(detail.createdAt)}</div>
                  <div><span className="text-muted-foreground">{t("wo.colTitle" as any)}:</span> {detail.title}</div>
                  {detail.description && <div className="col-span-2"><span className="text-muted-foreground">{t("wo.colDescription" as any)}:</span> {detail.description}</div>}
                  <div><span className="text-muted-foreground">Total:</span> <span className="font-bold">{formatCHF(detail.total / 100)}</span></div>
                </div>

                {/* Quick Actions */}
                <div className="flex flex-wrap gap-2 p-3 bg-muted/50 rounded-lg">
                  <Button variant="outline" size="sm" onClick={() => window.open(`/termine/auftragsblatt/${detail.id}`, '_blank')}>
                    <FileText className="h-4 w-4 mr-1" /> {t("wo.printSheet" as any)}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => {
                    if (confirm(t('wo.confirmSendEmail' as any))) {
                      fetch(`/api/trpc/workOrders.sendConfirmationEmail`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ json: { id: detail.id } }),
                      }).then(r => r.json()).then(res => {
                        if (res?.result?.data?.json?.success) toast.success(t('wo.toastEmailSent' as any, { email: res.result.data.json.email }));
                        else toast.error(res?.error?.message || t('wo.errSend' as any));
                      }).catch(() => toast.error(t('wo.errSend' as any)));
                    }
                  }}>
                    <Mail className="h-4 w-4 mr-1" /> {t("wo.sendEmail" as any)}
                  </Button>
                </div>
              </TabsContent>

              {/* Positionen Tab */}
              <TabsContent value="positionen" className="mt-4">
                {detail.items && detail.items.length > 0 ? (
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead className="w-8">{t("wo.colPos" as any)}</TableHead>
                          <TableHead className="w-20">{t("wo.colSource" as any)}</TableHead>
                          <TableHead className="w-20">{t("wo.colType" as any)}</TableHead>
                          <TableHead>{t("wo.colDescription" as any)}</TableHead>
                          <TableHead className="text-right">{t("wo.colQty" as any)}</TableHead>
                          <TableHead className="text-right">{t("wo.colPrice" as any)}</TableHead>
                          <TableHead className="text-right">Total</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detail.items.map((item: any) => (
                          <TableRow key={item.id}>
                            <TableCell className="text-xs">{item.position}</TableCell>
                            <TableCell>
                              <Badge className={`text-[10px] ${SOURCE_STYLE[item.source]?.color || SOURCE_STYLE.freiposition.color}`}>
                                {t(SOURCE_STYLE[item.source]?.key as any || "wo.srcFreiposition")}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">
                                {t(ITEM_TYPE_SHORT_KEY[item.itemType] as any || item.itemType)}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div>{item.description}</div>
                              {item.supplierName && <div className="text-xs text-muted-foreground">{t("wo.supplier" as any)}: {item.supplierName}</div>}
                              {item.articleNumber && <div className="text-xs text-muted-foreground">{t("wo.articleNr" as any)}: {item.articleNumber}</div>}
                            </TableCell>
                            <TableCell className="text-right">{item.quantity} {item.unit}</TableCell>
                            <TableCell className="text-right">{formatCHF(item.unitPrice / 100)}</TableCell>
                            <TableCell className="text-right font-medium">{formatCHF(item.totalPrice / 100)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                    <div className="border-t bg-muted/30 p-4">
                      <div className="flex justify-end">
                        <div className="w-60 space-y-1 text-sm">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">{t("wo.subtotal" as any)}:</span>
                            <span className="font-mono">{formatCHF(detail.subtotal / 100)}</span>
                          </div>
                          {detail.discountAmount > 0 && (
                            <div className="flex justify-between text-red-600">
                              <span>{t("wo.discount" as any)}:</span>
                              <span className="font-mono">-{formatCHF(detail.discountAmount / 100)}</span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">MwSt ({detail.vatRate}%):</span>
                            <span className="font-mono">{formatCHF(detail.vatAmount / 100)}</span>
                          </div>
                          <div className="flex justify-between font-bold border-t pt-1.5">
                            <span>Total:</span>
                            <span className="font-mono">{formatCHF(detail.total / 100)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <p>{t("wo.noPositionsExist" as any)}</p>
                    <Button variant="outline" size="sm" className="mt-2" onClick={() => { loadDetailIntoForm(); setEditMode(true); }}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> {t("wo.addPositions" as any)}
                    </Button>
                  </div>
                )}
              </TabsContent>

              {/* Signatur Tab */}
              <TabsContent value="signatur" className="mt-4 space-y-4">
                {(detail as any).customerSignature ? (
                  <div className="space-y-3">
                    <div className="border rounded-lg p-4 bg-white">
                      <img src={(detail as any).customerSignature} alt="Kundenunterschrift" className="max-h-40 mx-auto" />
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                      <span>{t("wo.signedAt" as any)} {(detail as any).signedAt ? formatDateTime((detail as any).signedAt) : formatDateTime(detail.createdAt)}</span>
                    </div>
                  </div>
                ) : showSignature ? (
                  <SignaturePad
                    onSave={(data) => {
                      saveSignatureMutation.mutate({ id: detail.id, signatureData: data });
                    }}
                    onCancel={() => setShowSignature(false)}
                  />
                ) : (
                  <div className="text-center py-8">
                    <PenLine className="h-12 w-12 mx-auto mb-3 text-muted-foreground/30" />
                    <p className="text-muted-foreground mb-3">{t("wo.noSignature" as any)}</p>
                    <Button onClick={() => setShowSignature(true)}>
                      <PenLine className="h-4 w-4 mr-2" />
                      {t("wo.signNow" as any)}
                    </Button>
                  </div>
                )}
              </TabsContent>

              {/* Fotos Tab */}
              <TabsContent value="fotos" className="mt-4 space-y-4">
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button size="lg" className="flex-1 h-14 text-base" onClick={() => { setShowPhotoUpload(true); setTimeout(() => cameraInputRef.current?.click(), 100); }}>
                    <Camera className="h-5 w-5 mr-2" /> {t("wo.takePhoto" as any)}
                  </Button>
                  <Button variant="outline" size="lg" className="flex-1 h-14 text-base" onClick={() => fileInputRef.current?.click()}>
                    <Upload className="h-5 w-5 mr-2" /> {t("wo.fromGallery" as any)}
                  </Button>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) { setShowPhotoUpload(true); (window as any).__pendingPhotoFile = file; }
                  }} />
                </div>
                {photos && photos.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {photos.map((photo: any) => (
                      <Card key={photo.id} className="overflow-hidden">
                        <div className="aspect-video bg-muted relative">
                          {photo.imageUrl ? (
                            <img src={photo.imageUrl} alt={photo.note || "Foto"} className="w-full h-full object-cover" />
                          ) : (
                            <div className="flex items-center justify-center h-full">
                              <ImageIcon className="h-8 w-8 text-muted-foreground/30" />
                            </div>
                          )}
                          <Badge className="absolute top-2 left-2 text-xs">{t(PHOTO_CAT_KEY[photo.category] as any || photo.category)}</Badge>
                        </div>
                        <CardContent className="p-3">
                          {photo.note && <p className="text-sm">{photo.note}</p>}
                          <p className="text-xs text-muted-foreground mt-1">{formatDateTime(photo.createdAt)}</p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    <Camera className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p>{t("wo.noPhotos" as any)}</p>
                  </div>
                )}
              </TabsContent>

              {/* Rechnung Tab */}
              <TabsContent value="rechnung" className="mt-4 space-y-4">
                {(detail as any).invoiceId ? (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center gap-3">
                    <Receipt className="h-6 w-6 text-green-600" />
                    <div>
                      <div className="font-medium">{t("wo.invoiceCreated" as any)}</div>
                      <div className="text-sm text-muted-foreground">{t("wo.invoiceCreatedDesc" as any)}</div>
                    </div>
                    <Button variant="outline" size="sm" className="ml-auto" onClick={() => window.location.href = "/termine/dashboard/invoices"}>
                      {t("wo.goToInvoice" as any)}
                    </Button>
                  </div>
                ) : detail.items && detail.items.length > 0 ? (
                  <div className="text-center py-8">
                    <Receipt className="h-12 w-12 mx-auto mb-3 text-muted-foreground/30" />
                    <p className="text-muted-foreground mb-3">{t("wo.noInvoice" as any)}</p>
                    <Button onClick={() => {
                      if (confirm(t("wo.confirmCreateInvoice" as any))) {
                        createInvoiceMutation.mutate({ workOrderId: detail.id });
                      }
                    }} disabled={createInvoiceMutation.isPending}>
                      {createInvoiceMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Receipt className="h-4 w-4 mr-2" />}
                      {t("wo.createInvoice" as any)}
                    </Button>
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground">
                    <AlertTriangle className="h-8 w-8 mx-auto mb-2 text-amber-500" />
                    <p>{t("wo.addPositionsFirst" as any)}</p>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          )}

          {/* Edit Mode */}
          {detail && editMode && (
            <div className="space-y-6">
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-center gap-2 text-sm">
                <PenLine className="h-4 w-4 text-amber-600" />
                <span className="text-amber-800">{t("wo.editModeHint" as any)}</span>
              </div>

              {/* Title & Description */}
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2 space-y-1">
                  <Label className="text-xs">{t("wo.orderTitle" as any)}</Label>
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{t("wo.colPriority" as any)}</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="niedrig">{t("wo.prioNiedrig" as any)}</SelectItem>
                    <SelectItem value="normal">{t("wo.prioNormal" as any)}</SelectItem>
                    <SelectItem value="hoch">{t("wo.prioHoch" as any)}</SelectItem>
                    <SelectItem value="dringend">{t("wo.prioDringend" as any)}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("wo.colDescription" as any)}</Label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
              </div>

              {/* Positions */}
              {renderPositionEditor()}

              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setEditMode(false)}>{t("wo.cancel" as any)}</Button>
                <Button onClick={handleUpdate} disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
                  {t("wo.saveChanges" as any)}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Photo Upload Dialog */}
      <Dialog open={showPhotoUpload} onOpenChange={(open) => { setShowPhotoUpload(open); if (!open) setPhotoNote(""); }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5" /> {t("wo.documentPhoto" as any)}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t("wo.category" as any)}</Label>
              <Select value={photoCategory} onValueChange={setPhotoCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="annahme">{t("wo.catAnnahme" as any)}</SelectItem>
                  <SelectItem value="befund">{t("wo.catBefund" as any)}</SelectItem>
                  <SelectItem value="reparatur">{t("wo.catReparatur" as any)}</SelectItem>
                  <SelectItem value="erledigt">Erledigt</SelectItem>
                  <SelectItem value="sonstiges">{t("wo.catSonstiges" as any)}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t("wo.noteOptional" as any)}</Label>
              <Input value={photoNote} onChange={(e) => setPhotoNote(e.target.value)} placeholder={t("wo.phPhotoNote" as any)} />
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button size="lg" className="flex-1 h-14" onClick={() => cameraInputRef.current?.click()} disabled={uploading}>
                <Camera className="h-5 w-5 mr-2" /> {t("wo.openCamera" as any)}
              </Button>
              <Button variant="outline" size="lg" className="flex-1 h-14" onClick={() => {
                const pendingFile = (window as any).__pendingPhotoFile;
                if (pendingFile) { handlePhotoUpload(pendingFile); (window as any).__pendingPhotoFile = null; }
                else fileInputRef.current?.click();
              }} disabled={uploading}>
                <Upload className="h-5 w-5 mr-2" /> {t("wo.chooseFile" as any)}
              </Button>
            </div>
            <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handlePhotoUpload(file);
            }} />
            {uploading && (
              <div className="flex items-center justify-center py-4">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
                <span className="ml-2 text-sm">{t("wo.uploading" as any)}</span>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Stammdaten Picker */}
      <StammdatenPicker
        open={showStammdaten}
        onClose={() => setShowStammdaten(false)}
        onSelect={(item) => setItems([...items, item])}
      />

      {/* Ersatzteile Picker (from Supplier Hub / Cart) */}
      <ErsatzteilePicker
        open={showErsatzteile}
        onClose={() => setShowErsatzteile(false)}
        onSelect={(item) => setItems([...items, item])}
      />

      {/* Werkstatt-DB Placeholder */}
      <Dialog open={showWerkstattDb} onOpenChange={setShowWerkstattDb}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Database className="h-5 w-5" />
              {t("wo.btnWerkstattDb" as any)}
            </DialogTitle>
          </DialogHeader>
          <div className="py-6 text-center space-y-3">
            <Database className="h-12 w-12 mx-auto text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">
              {t("wo.werkstattDbHint" as any)}
            </p>
            <p className="text-xs text-muted-foreground/70">
              {t("wo.werkstattDbHint2" as any)}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowWerkstattDb(false)}>{t("wo.close" as any)}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
