import React, { useState, useMemo } from "react";
import { useI18n } from "@/lib/i18n";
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
import {
  Plus,
  Search,
  Loader2,
  Pencil,
  Trash2,
  Package,
  Wrench,
  Clock,
  ToggleLeft,
  ToggleRight,
  Filter,
  Upload,
  Download,
  FileText,
} from "lucide-react";

const CATEGORIES = [
  { value: "reifen", label: "Reifen" },
  { value: "service", label: "Service" },
  { value: "bremsen", label: "Bremsen" },
  { value: "karosserie", label: "Karosserie" },
  { value: "elektrik", label: "Elektrik" },
  { value: "motor", label: "Motor" },
  { value: "getriebe", label: "Getriebe" },
  { value: "fahrwerk", label: "Fahrwerk" },
  { value: "klima", label: "Klima" },
  { value: "inspektion", label: "Inspektion" },
  { value: "sonstiges", label: "Sonstiges" },
] as const;

const ITEM_TYPES = [
  { value: "arbeit", label: "Arbeit", icon: Wrench },
  { value: "material", label: "Material", icon: Package },
  { value: "fremdleistung", label: "Fremdleistung", icon: Clock },
] as const;

const CATEGORY_COLORS: Record<string, string> = {
  reifen: "bg-blue-500/10 text-blue-600",
  service: "bg-green-500/10 text-green-600",
  bremsen: "bg-red-500/10 text-red-600",
  karosserie: "bg-purple-500/10 text-purple-600",
  elektrik: "bg-yellow-500/10 text-yellow-600",
  motor: "bg-orange-500/10 text-orange-600",
  getriebe: "bg-cyan-500/10 text-cyan-600",
  fahrwerk: "bg-teal-500/10 text-teal-600",
  klima: "bg-sky-500/10 text-sky-600",
  inspektion: "bg-indigo-500/10 text-indigo-600",
  sonstiges: "bg-gray-500/10 text-gray-600",
};

type FormData = {
  name: string;
  description: string;
  category: string;
  itemType: string;
  unit: string;
  unitPrice: string;
  laborMinutes: string;
  isFixedPrice: boolean;
  sortOrder: string;
  articleNumber: string;
};

const EMPTY_FORM: FormData = {
  name: "",
  description: "",
  category: "service",
  itemType: "arbeit",
  unit: "Stk.",
  unitPrice: "",
  laborMinutes: "",
  isFixedPrice: true,
  sortOrder: "0",
  articleNumber: "",
};

export default function ServiceCatalog() {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [filterType, setFilterType] = useState<string>("all");
  const [showInactive, setShowInactive] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [importPreview, setImportPreview] = useState<any[]>([]);
  const [importFileName, setImportFileName] = useState("");
  const importFileRef = React.useRef<HTMLInputElement>(null);

  const { data: items = [], isLoading } = trpc.serviceCatalog.list.useQuery({
    isActive: showInactive ? undefined : true,
  });

  const utils = trpc.useUtils();

  const createMut = trpc.serviceCatalog.create.useMutation({
    onSuccess: () => {
      utils.serviceCatalog.list.invalidate();
      toast.success(t("sc.toast.created"));
      setDialogOpen(false);
      setForm(EMPTY_FORM);
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMut = trpc.serviceCatalog.update.useMutation({
    onSuccess: () => {
      utils.serviceCatalog.list.invalidate();
      toast.success(t("sc.toast.updated"));
      setDialogOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMut = trpc.serviceCatalog.delete.useMutation({
    onSuccess: () => {
      utils.serviceCatalog.list.invalidate();
      toast.success(t("sc.toast.deleted"));
      setDeleteConfirm(null);
    },
    onError: (e) => toast.error(e.message),
  });

  const toggleMut = trpc.serviceCatalog.toggleActive.useMutation({
    onSuccess: (data) => {
      utils.serviceCatalog.list.invalidate();
      toast.success(data.isActive ? t("sc.toast.activated") : t("sc.toast.deactivated"));
    },
    onError: (e) => toast.error(e.message),
  });

  const importMut = trpc.serviceCatalog.importCSV.useMutation({
    onSuccess: (data) => {
      utils.serviceCatalog.list.invalidate();
      toast.success(t("sc.toast.importSuccess").replace("{created}", String(data.created)).replace("{total}", String(data.total)).replace("{errors}", data.errors > 0 ? t("sc.toast.importErrors").replace("{errors}", String(data.errors)) : ""));
      setShowImport(false);
      setImportPreview([]);
      setImportFileName("");
    },
    onError: (e) => toast.error(e.message),
  });

  const parseCSV = (text: string) => {
    const lines = text.split("\n").filter((l) => l.trim());
    if (lines.length < 2) return [];
    const headers = lines[0].split(";").map((h) => h.trim().toLowerCase().replace(/"/g, ""));
    return lines.slice(1).map((line) => {
      const values = line.split(";").map((v) => v.trim().replace(/^"|"$/g, ""));
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = values[i] || ""; });
      return row;
    });
  };

  const mapCSVRow = (row: Record<string, string>) => {
    const validCategories = ["reifen", "service", "bremsen", "karosserie", "elektrik", "motor", "getriebe", "fahrwerk", "klima", "inspektion", "sonstiges"];
    const validTypes = ["arbeit", "material", "fremdleistung"];
    const cat = (row.kategorie || row.category || "sonstiges").toLowerCase();
    const typ = (row.typ || row.itemtype || row.type || "arbeit").toLowerCase();
    const priceStr = (row.preis || row.unitprice || row.price || "0").replace(/[^0-9.,]/g, "").replace(",", ".");
    const price = Math.round(parseFloat(priceStr) * 100) || 0;
    return {
      name: row.name || row.bezeichnung || "",
      description: row.beschreibung || row.description || undefined,
      category: (validCategories.includes(cat) ? cat : "sonstiges") as any,
      itemType: (validTypes.includes(typ) ? typ : "arbeit") as any,
      unit: row.einheit || row.unit || "Stk.",
      unitPrice: price,
      laborMinutes: parseInt(row.zeit || row.laborminutes || row.minuten || "0") || 0,
      isFixedPrice: (row.fixpreis || row.isfixedprice || "ja").toLowerCase() !== "nein",
      articleNumber: row.artikelnr || row.articlenumber || row.artikelnummer || undefined,
    };
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result as string;
      const parsed = parseCSV(text);
      const mapped = parsed.map(mapCSVRow).filter((r) => r.name.length > 0);
      setImportPreview(mapped);
      setShowImport(true);
    };
    reader.readAsText(file, "utf-8");
    e.target.value = "";
  };

  const handleExportCSV = () => {
    const headers = [t("sc.export.headers.name"), t("sc.export.headers.description"), t("sc.export.headers.category"), t("sc.export.headers.type"), t("sc.export.headers.unit"), t("sc.export.headers.price"), t("sc.export.headers.time"), t("sc.export.headers.fixedPrice"), t("sc.export.headers.articleNumber")];
    const rows = items.map((i) => [
      i.name,
      i.description || "",
      i.category,
      i.itemType,
      i.unit,
      (i.unitPrice / 100).toFixed(2),
      String(i.laborMinutes || 0),
      i.isFixedPrice ? t("sc.export.yes") : t("sc.export.no"),
      i.articleNumber || "",
    ]);
    const csv = [headers.join(";"), ...rows.map((r) => r.map((v) => `"${v}"`).join(";"))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "stammdaten_export.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast.success(t("sc.toast.csvExported"));
  };

  const filtered = useMemo(() => {
    let result = items;
    if (filterCategory !== "all") result = result.filter((i) => i.category === filterCategory);
    if (filterType !== "all") result = result.filter((i) => i.itemType === filterType);
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (i) =>
          i.name.toLowerCase().includes(q) ||
          (i.description || "").toLowerCase().includes(q) ||
          (i.articleNumber || "").toLowerCase().includes(q)
      );
    }
    return result;
  }, [items, filterCategory, filterType, search]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEdit(item: any) {
    setEditingId(item.id);
    setForm({
      name: item.name,
      description: item.description || "",
      category: item.category,
      itemType: item.itemType,
      unit: item.unit,
      unitPrice: (item.unitPrice / 100).toFixed(2),
      laborMinutes: String(item.laborMinutes || 0),
      isFixedPrice: item.isFixedPrice,
      sortOrder: String(item.sortOrder || 0),
      articleNumber: item.articleNumber || "",
    });
    setDialogOpen(true);
  }

  function handleSave() {
    const priceInCents = Math.round(parseFloat(form.unitPrice || "0") * 100);
    if (!form.name.trim()) return toast.error(t("sc.toast.nameRequired"));
    if (isNaN(priceInCents) || priceInCents < 0) return toast.error(t("sc.toast.invalidPrice"));

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      category: form.category as any,
      itemType: form.itemType as any,
      unit: form.unit,
      unitPrice: priceInCents,
      laborMinutes: parseInt(form.laborMinutes) || 0,
      isFixedPrice: form.isFixedPrice,
      sortOrder: parseInt(form.sortOrder) || 0,
      articleNumber: form.articleNumber.trim() || undefined,
    };

    if (editingId) {
      updateMut.mutate({ id: editingId, ...payload });
    } else {
      createMut.mutate(payload);
    }
  }

  const isSaving = createMut.isPending || updateMut.isPending;

  // Stats
  const totalItems = items.length;
  const activeItems = items.filter((i) => i.isActive).length;
  const categories = Array.from(new Set(items.map((i) => i.category))).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("sc.title")}</h1>
          <p className="text-muted-foreground">
            {t("sc.subtitle")}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => importFileRef.current?.click()}>
            <Upload className="h-4 w-4 mr-2" /> {t("sc.buttons.csvImport")}
          </Button>
          <Button variant="outline" onClick={handleExportCSV}>
            <Download className="h-4 w-4 mr-2" /> {t("sc.buttons.csvExport")}
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4 mr-2" /> {t("sc.buttons.newItem")}
          </Button>
        </div>
        <input ref={importFileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleImportFile} />
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold">{totalItems}</div>
            <p className="text-sm text-muted-foreground">{t("sc.stats.totalItems")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-green-600">{activeItems}</div>
            <p className="text-sm text-muted-foreground">{t("sc.stats.activeItems")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-2xl font-bold text-blue-600">{categories}</div>
            <p className="text-sm text-muted-foreground">{t("sc.stats.categories")}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex-1 min-w-[200px]">
              <Label className="text-xs text-muted-foreground">{t("sc.filters.searchLabel")}</Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t("sc.filters.searchPlaceholder")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="w-[160px]">
              <Label className="text-xs text-muted-foreground">{t("sc.filters.categoryLabel")}</Label>
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("sc.filters.allCategories")}</SelectItem>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{t(`sc.categories.${c.value}`)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="w-[160px]">
              <Label className="text-xs text-muted-foreground">{t("sc.filters.typeLabel")}</Label>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("sc.filters.allTypes")}</SelectItem>
                  {ITEM_TYPES.map((type) => (
                    <SelectItem key={type.value} value={type.value}>{t(`sc.itemTypes.${type.value}`)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant={showInactive ? "default" : "outline"}
              size="sm"
              onClick={() => setShowInactive(!showInactive)}
            >
              <Filter className="h-4 w-4 mr-1" />
              {showInactive ? t("sc.buttons.showAll") : t("sc.buttons.showActiveOnly")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <Package className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>{t("sc.table.empty")}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={openCreate}>
                <Plus className="h-4 w-4 mr-1" /> {t("sc.buttons.createFirstItem")}
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("sc.table.headers.name")}</TableHead>
                  <TableHead>{t("sc.table.headers.category")}</TableHead>
                  <TableHead>{t("sc.table.headers.type")}</TableHead>
                  <TableHead className="text-right">{t("sc.table.headers.price")}</TableHead>
                  <TableHead className="text-right">{t("sc.table.headers.time")}</TableHead>
                  <TableHead>{t("sc.table.headers.articleNumber")}</TableHead>
                  <TableHead>{t("sc.table.headers.status")}</TableHead>
                  <TableHead className="text-right">{t("sc.table.headers.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((item) => (
                  <TableRow key={item.id} className={!item.isActive ? "opacity-50" : ""}>
                    <TableCell>
                      <div>
                        <div className="font-medium">{item.name}</div>
                        {item.description && (
                          <div className="text-xs text-muted-foreground truncate max-w-[250px]">
                            {item.description}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className={CATEGORY_COLORS[item.category] || ""}>
                        {CATEGORIES.find((c) => c.value === item.category) ? t(`sc.categories.${item.category}`) : item.category}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">
                        {ITEM_TYPES.find((type) => type.value === item.itemType) ? t(`sc.itemTypes.${item.itemType}`) : item.itemType}
                      </span>
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {(item.unitPrice / 100).toFixed(2)}
                      {item.isFixedPrice && (
                        <span className="text-xs text-muted-foreground ml-1">{t("sc.table.fixedPriceLabel")}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {item.laborMinutes > 0 ? item.laborMinutes : "–"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {item.articleNumber || "–"}
                    </TableCell>
                    <TableCell>
                      <button
                        onClick={() => toggleMut.mutate({ id: item.id })}
                        className="flex items-center gap-1 text-xs cursor-pointer hover:opacity-80"
                      >
                        {item.isActive ? (
                          <><ToggleRight className="h-4 w-4 text-green-500" /> {t("sc.table.statusActive")}</>
                        ) : (
                          <><ToggleLeft className="h-4 w-4 text-gray-400" /> {t("sc.table.statusInactive")}</>
                        )}
                      </button>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(item)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          onClick={() => setDeleteConfirm(item.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingId ? t("sc.buttons.editItem") : t("sc.buttons.newItem")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>{t("sc.dialog.nameLabel")}</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={t("sc.dialog.namePlaceholder")}
              />
            </div>
            <div>
              <Label>{t("sc.dialog.descLabel")}</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder={t("sc.dialog.descPlaceholder")}
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t("sc.dialog.categoryLabel")}</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>{t(`sc.categories.${c.value}`)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t("sc.dialog.typeLabel")}</Label>
                <Select value={form.itemType} onValueChange={(v) => setForm({ ...form, itemType: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ITEM_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>{t(`sc.itemTypes.${type.value}`)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>{t("sc.dialog.priceLabel")}</Label>
                <Input
                  type="number"
                  step="0.05"
                  min="0"
                  value={form.unitPrice}
                  onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div>
                <Label>{t("sc.dialog.unitLabel")}</Label>
                <Select value={form.unit} onValueChange={(v) => setForm({ ...form, unit: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Stk.">Stk.</SelectItem>
                    <SelectItem value="Std.">Std.</SelectItem>
                    <SelectItem value="Psch.">Psch.</SelectItem>
                    <SelectItem value="km">km</SelectItem>
                    <SelectItem value="Ltr.">Ltr.</SelectItem>
                    <SelectItem value="kg">kg</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t("sc.dialog.timeLabel")}</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.laborMinutes}
                  onChange={(e) => setForm({ ...form, laborMinutes: e.target.value })}
                  placeholder="0"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t("sc.dialog.articleNumberLabel")}</Label>
                <Input
                  value={form.articleNumber}
                  onChange={(e) => setForm({ ...form, articleNumber: e.target.value })}
                  placeholder={t("sc.dialog.articleNumberPlaceholder")}
                />
              </div>
              <div>
                <Label>{t("sc.dialog.sortOrderLabel")}</Label>
                <Input
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                  placeholder="0"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isFixedPrice"
                checked={form.isFixedPrice}
                onChange={(e) => setForm({ ...form, isFixedPrice: e.target.checked })}
                className="rounded"
              />
              <Label htmlFor="isFixedPrice" className="cursor-pointer">
                {t("sc.dialog.fixedPriceLabel")}
              </Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              {t("sc.buttons.cancel")}
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {editingId ? t("sc.buttons.save") : t("sc.buttons.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <Dialog open={deleteConfirm !== null} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("sc.delete.title")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("sc.delete.desc")}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
              {t("sc.buttons.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => deleteConfirm && deleteMut.mutate({ id: deleteConfirm })}
              disabled={deleteMut.isPending}
            >
              {deleteMut.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {t("sc.buttons.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* {t("sc.buttons.csvImport")} Dialog */}
      <Dialog open={showImport} onOpenChange={setShowImport}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {t("sc.buttons.csvImport")}: {importFileName}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {t("sc.import.desc").replace("{count}", String(importPreview.length))}
            </p>
            <div className="text-xs text-muted-foreground bg-muted p-3 rounded-lg">
              <p className="font-medium mb-1">{t("sc.import.formatTitle")}</p>
              <p>{t("sc.import.formatCols")}</p>
              <p className="mt-1">{t("sc.import.formatCats")}</p>
              <p>{t("sc.import.formatTypes")}</p>
            </div>
            {importPreview.length > 0 && (
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("sc.table.headers.name")}</TableHead>
                      <TableHead>{t("sc.table.headers.category")}</TableHead>
                      <TableHead>{t("sc.table.headers.type")}</TableHead>
                      <TableHead className="text-right">Preis</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {importPreview.slice(0, 20).map((row, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="text-sm">{row.name}</TableCell>
                        <TableCell className="text-sm">{row.category}</TableCell>
                        <TableCell className="text-sm">{row.itemType}</TableCell>
                        <TableCell className="text-right text-sm">
                          CHF {(row.unitPrice / 100).toFixed(2)}
                        </TableCell>
                      </TableRow>
                    ))}
                    {importPreview.length > 20 && (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground text-xs">
                          {t("sc.import.andMore").replace("{count}", String(importPreview.length - 20))}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowImport(false); setImportPreview([]); }}>
              {t("sc.buttons.cancel")}
            </Button>
            <Button
              onClick={() => importMut.mutate({ rows: importPreview })}
              disabled={importMut.isPending || importPreview.length === 0}
            >
              {importMut.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {t("sc.buttons.importNItems").replace("{count}", String(importPreview.length))}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
