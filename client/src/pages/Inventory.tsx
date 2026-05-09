import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Package, Plus, Search, AlertTriangle, TrendingDown, ArrowUpDown, ArrowDown, ArrowUp, ShoppingCart, Loader2 } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";

function formatCHF(rappen: number): string {
  return `CHF ${(rappen / 100).toFixed(2)}`;
}

export default function Inventory() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("");
  const [showLowStock, setShowLowStock] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showMovement, setShowMovement] = useState<number | null>(null);
  const [selectedItem, setSelectedItem] = useState<number | null>(null);

  const items = trpc.inventory.list.useQuery({
    search: search || undefined,
    category: category || undefined,
    lowStock: showLowStock || undefined,
    limit: 100,
  });
  const categories = trpc.inventory.categories.useQuery();
  const valueSummary = trpc.inventory.valueSummary.useQuery();
  const lowStockItems = trpc.inventory.lowStock.useQuery();

  const reorderSuggestions = trpc.inventory.reorderSuggestions.useQuery(undefined, {
    enabled: user?.role === "admin" || user?.role === "geschaeftsfuehrer" || user?.role === "werkstattchef",
  });
  const [showReorder, setShowReorder] = useState(false);

  const isManager = user?.role === "admin" || user?.role === "geschaeftsfuehrer" || user?.role === "werkstattchef";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("inv2.title")}</h1>
          <p className="text-muted-foreground">{t("inv2.subtitle")}</p>
        </div>
        {isManager && (
          <Button onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Neuer Artikel
          </Button>
        )}
      </div>

      {/* Summary Cards */}
      {valueSummary.data && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold">{valueSummary.data.totalItems || 0}</div>
              <div className="text-sm text-muted-foreground">{t("inv2.items")}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold">{valueSummary.data.totalStock || 0}</div>
              <div className="text-sm text-muted-foreground">{t("inv2.totalStock")}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold">{formatCHF(valueSummary.data.totalPurchaseValue || 0)}</div>
              <div className="text-sm text-muted-foreground">{t("inv2.purchaseValue")}</div>
            </CardContent>
          </Card>
          <Card className={Number(valueSummary.data.lowStockCount) > 0 ? "border-amber-500" : ""}>
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-amber-600">{valueSummary.data.lowStockCount || 0}</div>
              <div className="text-sm text-muted-foreground">{t("inv2.belowMinStock")}</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Low Stock Warning */}
      {lowStockItems.data && lowStockItems.data.length > 0 && (
        <Card className="border-amber-500 bg-amber-50/50 dark:bg-amber-950/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <span className="font-medium text-amber-700">{t("inv2.stockWarning").replace("{count}", String(lowStockItems.data.length))}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {lowStockItems.data.slice(0, 5).map((item) => (
                <Badge key={item.id} variant="outline" className="text-amber-700 border-amber-300">
                  {item.name} ({item.stock}/{item.minStock})
                </Badge>
              ))}
              {lowStockItems.data.length > 5 && (
                <Badge variant="outline" className="text-amber-700 border-amber-300">
                  +{lowStockItems.data.length - 5} weitere
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Reorder Suggestions */}
      {isManager && reorderSuggestions.data && reorderSuggestions.data.length > 0 && (
        <Card className="border-blue-500 bg-blue-50/50 dark:bg-blue-950/20">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-blue-600" />
                <span className="font-medium text-blue-700">{t("inv2.reorderSuggestions").replace("{count}", String(reorderSuggestions.data.length))}</span>
              </div>
              <Button variant="outline" size="sm" onClick={() => setShowReorder(!showReorder)}>
                {showReorder ? t("inv2.hide") : t("inv2.showDetails")}
              </Button>
            </div>
            {showReorder && (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("inv2.items")}</TableHead>
                      <TableHead>{t("inv2.supplier")}</TableHead>
                      <TableHead className="text-right">{t("inv2.stock")}</TableHead>
                      <TableHead className="text-right">{t("inv2.minStock")}</TableHead>
                      <TableHead className="text-right">{t("inv2.deficit")}</TableHead>
                      <TableHead className="text-right">{t("inv2.suggestion")}</TableHead>
                      <TableHead className="text-right">{t("inv2.estimatedCost")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reorderSuggestions.data.map((item: any) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="font-medium">{item.name}</div>
                          <div className="text-xs text-muted-foreground">{item.artikelNr}</div>
                        </TableCell>
                        <TableCell>{item.supplierName || "–"}</TableCell>
                        <TableCell className="text-right text-red-600 font-medium">{item.stock}</TableCell>
                        <TableCell className="text-right">{item.minStock}</TableCell>
                        <TableCell className="text-right text-red-600">{item.deficit > 0 ? `+${item.deficit}` : item.deficit}</TableCell>
                        <TableCell className="text-right font-medium text-blue-600">{item.suggestedOrderQty} {item.unit}</TableCell>
                        <TableCell className="text-right">{formatCHF(item.estimatedCost)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <div className="flex justify-end mt-3 pt-3 border-t">
                  <div className="text-right">
                    <p className="text-sm text-muted-foreground">{t("inv2.totalEstimatedCost")}</p>
                    <p className="text-lg font-bold text-blue-700">
                      {formatCHF(reorderSuggestions.data.reduce((sum: number, i: any) => sum + i.estimatedCost, 0))}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Search & Filter */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder={t("inv2.searchPlaceholder")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder={t("inv2.allCategories")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("inv2.allCategories")}</SelectItem>
            {categories.data?.map((c) => (
              <SelectItem key={c.category} value={c.category}>
                {c.category} ({c.count})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant={showLowStock ? "default" : "outline"}
          onClick={() => setShowLowStock(!showLowStock)}
        >
          <TrendingDown className="h-4 w-4 mr-2" />
          Unter Mindestbestand
        </Button>
      </div>

      {/* Items Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left py-3 px-4">{t("inv2.items")}</th>
                  <th className="text-left py-3 px-4">{t("inv2.category")}</th>
                  <th className="text-right py-3 px-4">{t("inv2.stock")}</th>
                  <th className="text-right py-3 px-4">Min</th>
                  <th className="text-right py-3 px-4">{t("inv2.purchasePrice")}</th>
                  <th className="text-right py-3 px-4">{t("inv2.sellingPrice")}</th>
                  <th className="text-left py-3 px-4">{t("inv2.location")}</th>
                  <th className="text-center py-3 px-4">{t("inv2.action")}</th>
                </tr>
              </thead>
              <tbody>
                {items.isLoading ? (
                  <tr><td colSpan={8} className="text-center py-8 text-muted-foreground">{t("inv2.loading")}</td></tr>
                ) : !items.data?.items.length ? (
                  <tr><td colSpan={8} className="text-center py-8 text-muted-foreground">
                    {search ? t("inv2.noItemsFound") : t("inv2.noItemsInStock")}
                  </td></tr>
                ) : (
                  items.data.items.map((item) => (
                    <tr key={item.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="py-3 px-4">
                        <div className="font-medium">{item.name}</div>
                        <div className="text-xs text-muted-foreground">{item.artikelNr}</div>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="outline">{item.category}</Badge>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span className={item.stock <= item.minStock && item.minStock > 0 ? "text-amber-600 font-bold" : ""}>
                          {item.stock}
                        </span>
                        <span className="text-muted-foreground"> {item.unit}</span>
                      </td>
                      <td className="py-3 px-4 text-right text-muted-foreground">{item.minStock}</td>
                      <td className="py-3 px-4 text-right">{formatCHF(item.purchasePrice)}</td>
                      <td className="py-3 px-4 text-right">{formatCHF(item.sellingPrice)}</td>
                      <td className="py-3 px-4 text-muted-foreground">{item.location || "–"}</td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex gap-1 justify-center">
                          <Button variant="outline" size="sm" onClick={() => setShowMovement(item.id)}>
                            <ArrowUpDown className="h-3 w-3 mr-1" />
                            Bewegung
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Create Item Dialog */}
      <CreateItemDialog open={showCreate} onClose={() => setShowCreate(false)} onSuccess={() => { items.refetch(); valueSummary.refetch(); categories.refetch(); }} />

      {/* Movement Dialog */}
      {showMovement && (
        <MovementDialog
          itemId={showMovement}
          open={!!showMovement}
          onClose={() => setShowMovement(null)}
          onSuccess={() => { items.refetch(); valueSummary.refetch(); lowStockItems.refetch(); }}
        />
      )}
    </div>
  );
}

function CreateItemDialog({ open, onClose, onSuccess }: { open: boolean; onClose: () => void; onSuccess: () => void }) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    artikelNr: "", name: "", description: "", category: t("inv2.catGeneral"), unit: t("inv2.unitPcs"),
    purchasePrice: 0, sellingPrice: 0, stock: 0, minStock: 0, location: "",
  });

  const create = trpc.inventory.create.useMutation({
    onSuccess: () => {
      toast.success(t("inv2.itemCreated"));
      onClose();
      onSuccess();
      setForm({ artikelNr: "", name: "", description: "", category: t("inv2.catGeneral"), unit: t("inv2.unitPcs"), purchasePrice: 0, sellingPrice: 0, stock: 0, minStock: 0, location: "" });
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("inv2.createItemTitle")}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>{t("inv2.itemNo")}</Label>
            <Input value={form.artikelNr} onChange={(e) => setForm(f => ({ ...f, artikelNr: e.target.value }))} />
          </div>
          <div>
            <Label>{t("inv2.name")}</Label>
            <Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} />
          </div>
          <div className="col-span-2">
            <Label>{t("inv2.description")}</Label>
            <Textarea value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} rows={2} />
          </div>
          <div>
            <Label>{t("inv2.category")}</Label>
            <Select value={form.category} onValueChange={(v) => setForm(f => ({ ...f, category: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["Allgemein", "Bremsen", "Filter", "Öl", "Reifen", "Werkzeug", "Elektrik", "Fahrwerk", "Motor", "Karosserie", "Zubehör"].map(c => (
                  <SelectItem key={c} value={c}>{c}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("inv2.unit")}</Label>
            <Select value={form.unit} onValueChange={(v) => setForm(f => ({ ...f, unit: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {["Stk.", "Liter", "Meter", "kg", "Paar", "Set"].map(u => (
                  <SelectItem key={u} value={u}>{u}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("inv2.purchasePriceCHF")}</Label>
            <Input type="number" step="0.01" value={(form.purchasePrice / 100).toFixed(2)} onChange={(e) => setForm(f => ({ ...f, purchasePrice: Math.round(parseFloat(e.target.value || "0") * 100) }))} />
          </div>
          <div>
            <Label>{t("inv2.sellingPriceCHF")}</Label>
            <Input type="number" step="0.01" value={(form.sellingPrice / 100).toFixed(2)} onChange={(e) => setForm(f => ({ ...f, sellingPrice: Math.round(parseFloat(e.target.value || "0") * 100) }))} />
          </div>
          <div>
            <Label>{t("inv2.initialStock")}</Label>
            <Input type="number" value={form.stock} onChange={(e) => setForm(f => ({ ...f, stock: parseInt(e.target.value || "0") }))} />
          </div>
          <div>
            <Label>{t("inv2.minStockLabel")}</Label>
            <Input type="number" value={form.minStock} onChange={(e) => setForm(f => ({ ...f, minStock: parseInt(e.target.value || "0") }))} />
          </div>
          <div className="col-span-2">
            <Label>{t("inv2.location")}</Label>
            <Input value={form.location} onChange={(e) => setForm(f => ({ ...f, location: e.target.value }))} placeholder={t("inv2.locationPlaceholder")} />
          </div>
        </div>
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={onClose}>{t("inv2.cancel")}</Button>
          <Button onClick={() => create.mutate(form)} disabled={!form.artikelNr || !form.name || create.isPending}>
            Erstellen
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MovementDialog({ itemId, open, onClose, onSuccess }: { itemId: number; open: boolean; onClose: () => void; onSuccess: () => void }) {
  const { t } = useI18n();
  const [movementType, setMovementType] = useState<string>("eingang");
  const [quantity, setQuantity] = useState(1);
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  const item = trpc.inventory.getById.useQuery({ id: itemId });
  const movements = trpc.inventory.movements.useQuery({ itemId });

  const addMovement = trpc.inventory.addMovement.useMutation({
    onSuccess: (data) => {
      toast.success(`Bestand aktualisiert: ${data.newStock}`);
      movements.refetch();
      item.refetch();
      onSuccess();
      setQuantity(1);
      setReference("");
      setNotes("");
    },
    onError: (err) => toast.error(err.message),
  });

  const MOVEMENT_LABELS: Record<string, { label: string; icon: typeof ArrowUp; color: string }> = {
    eingang: { label: t("inv2.movIn"), icon: ArrowDown, color: "text-green-600" },
    ausgang: { label: t("inv2.movOut"), icon: ArrowUp, color: "text-red-600" },
    korrektur: { label: t("inv2.movCorrection"), icon: ArrowUpDown, color: "text-blue-600" },
    retoure: { label: t("inv2.movReturn"), icon: ArrowDown, color: "text-amber-600" },
    inventur: { label: t("inv2.movInventory"), icon: ArrowUpDown, color: "text-purple-600" },
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {item.data ? `${item.data.name} (${item.data.artikelNr})` : t("inv2.stockMovement")}
          </DialogTitle>
        </DialogHeader>

        {item.data && (
          <div className="flex gap-4 p-3 bg-muted/50 rounded-lg text-sm">
            <div>Bestand: <strong>{item.data.stock} {item.data.unit}</strong></div>
            <div>Min: <strong>{item.data.minStock}</strong></div>
            <div>Lagerort: <strong>{item.data.location || "–"}</strong></div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>{t("inv2.movementType")}</Label>
            <Select value={movementType} onValueChange={setMovementType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(MOVEMENT_LABELS).map(([key, { label }]) => (
                  <SelectItem key={key} value={key}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("inv2.quantity")}</Label>
            <Input type="number" min={1} value={quantity} onChange={(e) => setQuantity(parseInt(e.target.value || "1"))} />
          </div>
          <div className="col-span-2">
            <Label>{t("inv2.referenceLabel")}</Label>
            <Input value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>
          <div className="col-span-2">
            <Label>{t("inv2.notes")}</Label>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </div>
        </div>

        <Button
          onClick={() => addMovement.mutate({
            itemId,
            movementType: movementType as any,
            quantity,
            reference: reference || undefined,
            notes: notes || undefined,
          })}
          disabled={addMovement.isPending || quantity < 1}
          className="w-full"
        >
          Bewegung erfassen
        </Button>

        {/* Movement History */}
        <div className="mt-4">
          <h4 className="font-medium mb-2">{t("inv2.recentMovements")}</h4>
          {movements.data?.length ? (
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {movements.data.map((m) => {
                const info = MOVEMENT_LABELS[m.movementType] || MOVEMENT_LABELS.eingang;
                return (
                  <div key={m.id} className="flex items-center gap-2 text-xs p-2 border rounded">
                    <info.icon className={`h-3 w-3 ${info.color}`} />
                    <span className="font-medium">{info.label}</span>
                    <span className={m.quantity > 0 ? "text-green-600" : "text-red-600"}>
                      {m.quantity > 0 ? "+" : ""}{m.quantity}
                    </span>
                    <span className="text-muted-foreground">→ {m.stockAfter}</span>
                    {m.reference && <span className="text-muted-foreground">({m.reference})</span>}
                    <span className="ml-auto text-muted-foreground">
                      {new Date(m.createdAt).toLocaleDateString("de-CH")}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{t("inv2.noMovements")}</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
