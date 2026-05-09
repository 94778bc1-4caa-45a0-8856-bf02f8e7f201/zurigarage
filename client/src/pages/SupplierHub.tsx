import { useState, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useI18n } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link2, Plus, ExternalLink, Key, Wifi, WifiOff, RefreshCw, Database, Globe, ShieldCheck, Package, Truck, CheckCircle2, Clock, XCircle, FileText } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";

const CONNECTION_STATUS: Record<string, { key: string; color: string; icon: typeof Wifi }> = {
  nicht_konfiguriert: { key: "sh.statusNotConfigured", color: "text-zinc-400", icon: WifiOff },
  konfiguriert: { key: "sh.statusConfigured", color: "text-amber-500", icon: Key },
  verbunden: { key: "sh.statusConnected", color: "text-green-500", icon: Wifi },
  fehler: { key: "sh.statusError", color: "text-red-500", icon: WifiOff },
};

const TYPE_LABELS: Record<string, { key: string; color: string }> = {
  teilelieferant: { key: "sh.typeTeile", color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  oe_teile: { key: "sh.typeOeTeile", color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300" },
  werkstattdaten: { key: "sh.typeWerkstattdaten", color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300" },
  kalkulation: { key: "sh.typeKalkulation", color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" },
  teilekatalog: { key: "sh.typeTeilekatalog", color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300" },
  werkstattbedarf: { key: "sh.typeWerkstattbedarf", color: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300" },
  schmierstoffe: { key: "sh.typeSchmierstoffe", color: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" },
  werkstattnetz: { key: "sh.typeWerkstattnetz", color: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300" },
  grosshandel: { key: "sh.typeGrosshandel", color: "bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300" },
};

// Credential field templates per supplier type
const CREDENTIAL_TEMPLATES: Record<string, { key: string; labelKey: string; type: string }[]> = {
  default: [
    { key: "username", labelKey: "sh.username", type: "text" },
    { key: "password", labelKey: "sh.password", type: "password" },
  ],
  api: [
    { key: "apiKey", labelKey: "sh.apiKey", type: "password" },
    { key: "apiSecret", labelKey: "sh.apiSecret", type: "password" },
    { key: "accountId", labelKey: "sh.accountId", type: "text" },
  ],
};

const ORDER_STATUS: Record<string, { key: string; color: string; icon: typeof Clock }> = {
  entwurf: { key: "sh.orderDraft", color: "text-zinc-500", icon: FileText },
  bestellt: { key: "sh.orderOrdered", color: "text-blue-500", icon: Clock },
  bestaetigt: { key: "sh.orderConfirmed", color: "text-cyan-500", icon: CheckCircle2 },
  versendet: { key: "sh.orderShipped", color: "text-amber-500", icon: Truck },
  geliefert: { key: "sh.orderDelivered", color: "text-green-500", icon: Package },
  teilgeliefert: { key: "sh.orderPartial", color: "text-orange-500", icon: Package },
  storniert: { key: "sh.orderCancelled", color: "text-red-500", icon: XCircle },
};

export default function SupplierHub() {
  const { t } = useI18n();
  const { user } = useAuth();
  const [selectedSupplier, setSelectedSupplier] = useState<number | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [activeTab, setActiveTab] = useState<"suppliers" | "orders">("suppliers");
  const [showCredentials, setShowCredentials] = useState<number | null>(null);
  const [filter, setFilter] = useState<string>("");

  const isManager = user?.role === "admin" || user?.role === "geschaeftsfuehrer" || user?.role === "werkstattchef";

  const supplierList = trpc.supplier.list.useQuery();
  const seedDefaults = trpc.supplier.seedDefaults.useMutation({
    onSuccess: (data) => {
      toast.success(data.message);
      supplierList.refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const testConnection = trpc.supplier.testConnection.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        toast.success(`${t("sh.connectionOk" as any)}: ${data.message}`);
      } else {
        toast.error(`${t("sh.connectionFailed" as any)}: ${data.message}`);
      }
      supplierList.refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const filteredSuppliers = supplierList.data?.filter(s => {
    if (!filter) return true;
    return s.supplierType === filter;
  }) || [];

  // Group by type
  const groupedSuppliers = filteredSuppliers.reduce((acc, s) => {
    const type = s.supplierType;
    if (!acc[type]) acc[type] = [];
    acc[type].push(s);
    return acc;
  }, {} as Record<string, typeof filteredSuppliers>);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t("sh.title" as any)}</h1>
          <p className="text-muted-foreground">{t("sh.subtitle" as any)}</p>
        </div>
        <div className="flex gap-2">
          {isManager && !supplierList.data?.length && (
            <Button variant="outline" onClick={() => seedDefaults.mutate()} disabled={seedDefaults.isPending}>
              <Database className="h-4 w-4 mr-2" />
              {t("sh.loadDefaults" as any)}
            </Button>
          )}
          {isManager && (
            <Button onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4 mr-2" />
              {t("sh.newSupplier" as any)}
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold">{supplierList.data?.length || 0}</div>
            <div className="text-sm text-muted-foreground">{t("sh.suppliers" as any)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-green-600">
              {supplierList.data?.filter(s => s.connectionStatus === "verbunden").length || 0}
            </div>
            <div className="text-sm text-muted-foreground">{t("sh.statusConnected" as any)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-amber-600">
              {supplierList.data?.filter(s => s.connectionStatus === "konfiguriert").length || 0}
            </div>
            <div className="text-sm text-muted-foreground">{t("sh.statusConfigured" as any)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-zinc-400">
              {supplierList.data?.filter(s => s.connectionStatus === "nicht_konfiguriert").length || 0}
            </div>
            <div className="text-sm text-muted-foreground">Offen</div>
          </CardContent>
        </Card>
      </div>

      {/* Tab Switcher */}
      <div className="flex gap-2 border-b pb-3">
        <Button
          variant={activeTab === "suppliers" ? "default" : "outline"}
          onClick={() => setActiveTab("suppliers")}
        >
          <Link2 className="h-4 w-4 mr-2" />
          {t("sh.suppliers" as any)}
        </Button>
        <Button
          variant={activeTab === "orders" ? "default" : "outline"}
          onClick={() => setActiveTab("orders")}
        >
          <Package className="h-4 w-4 mr-2" />
          {t("sh.orders" as any)}
        </Button>
      </div>

      {/* Suppliers Tab */}
      {activeTab === "suppliers" && <>
      {/* Filter */}
      <div className="flex gap-2 flex-wrap">
        <Button variant={!filter ? "default" : "outline"} size="sm" onClick={() => setFilter("")}>
          {t("sh.all" as any)}
        </Button>
        {Object.entries(TYPE_LABELS).map(([key, tl]) => {
          const count = supplierList.data?.filter(s => s.supplierType === key).length || 0;
          if (count === 0) return null;
          return (
            <Button key={key} variant={filter === key ? "default" : "outline"} size="sm" onClick={() => setFilter(key)}>
              {t(tl.key as any)} ({count})
            </Button>
          );
        })}
      </div>

      {/* Supplier Cards */}
      {supplierList.isLoading ? (
        <div className="text-center py-12 text-muted-foreground">{t("sh.loading" as any)}</div>
      ) : !supplierList.data?.length ? (
        <Card>
          <CardContent className="text-center py-12">
            <Link2 className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground mb-4">{t("sh.noSuppliers" as any)}</p>
            {isManager && (
              <Button onClick={() => seedDefaults.mutate()} disabled={seedDefaults.isPending}>
                <Database className="h-4 w-4 mr-2" />
                {t("sh.loadDefaultsLong" as any)}
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        Object.entries(groupedSuppliers).map(([type, suppliers]) => {
          const typeInfo = TYPE_LABELS[type] || { key: type, color: "bg-zinc-100 text-zinc-700" };
          return (
            <div key={type}>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                {t(typeInfo.key as any)}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                {suppliers.map((supplier) => {
                  const status = CONNECTION_STATUS[supplier.connectionStatus] || CONNECTION_STATUS.nicht_konfiguriert;
                  const StatusIcon = status.icon;
                  return (
                    <Card key={supplier.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center text-lg font-bold text-muted-foreground">
                              {supplier.name.charAt(0)}
                            </div>
                            <div>
                              <h4 className="font-semibold text-sm">{supplier.name}</h4>
                              <Badge className={`text-xs ${typeInfo.color}`}>{t(typeInfo.key as any)}</Badge>
                            </div>
                          </div>
                          <div className={`flex items-center gap-1 ${status.color}`} title={t(status.key as any)}>
                            <StatusIcon className="h-4 w-4" />
                          </div>
                        </div>

                        {supplier.description && (
                          <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{supplier.description}</p>
                        )}

                        <div className="flex gap-2 flex-wrap">
                          {supplier.website && (
                            <Button variant="outline" size="sm" className="text-xs h-7" asChild>
                              <a href={supplier.website} target="_blank" rel="noopener noreferrer">
                                <Globe className="h-3 w-3 mr-1" />
                                Website
                              </a>
                            </Button>
                          )}
                          {isManager && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-xs h-7"
                                onClick={() => setShowCredentials(supplier.id)}
                              >
                                <Key className="h-3 w-3 mr-1" />
                                Login
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-xs h-7"
                                onClick={() => testConnection.mutate({ id: supplier.id })}
                                disabled={testConnection.isPending}
                              >
                                <RefreshCw className={`h-3 w-3 mr-1 ${testConnection.isPending ? "animate-spin" : ""}`} />
                                Test
                              </Button>
                            </>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          );
        })
      )}

      </>}

      {/* Orders Tab */}
      {activeTab === "orders" && <SupplierOrdersSection isManager={isManager} />}

      {/* Credentials Dialog */}
      {showCredentials && (
        <CredentialsDialog
          supplierId={showCredentials}
          open={!!showCredentials}
          onClose={() => setShowCredentials(null)}
          onSuccess={() => supplierList.refetch()}
        />
      )}

      {/* Create Supplier Dialog */}
      <CreateSupplierDialog
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onSuccess={() => supplierList.refetch()}
      />
    </div>
  );
}

function CredentialsDialog({ supplierId, open, onClose, onSuccess }: {
  supplierId: number; open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const { t } = useI18n();
  const [credentials, setCredentials] = useState<Record<string, string>>({
    username: "",
    password: "",
    apiKey: "",
  });
  const [loaded, setLoaded] = useState(false);

  const supplier = trpc.supplier.getById.useQuery({ id: supplierId });
  const existingCreds = trpc.supplier.getCredentials.useQuery(
    { id: supplierId },
    { enabled: open && !loaded }
  );

  // Load existing credentials into form when available
  useEffect(() => {
    if (existingCreds.data?.credentials && !loaded) {
      const creds = existingCreds.data.credentials;
      setCredentials({
        username: creds.username || "",
        password: creds.password || "",
        apiKey: creds.apiKey || "",
        accountId: creds.accountId || "",
      });
      setLoaded(true);
    }
  }, [existingCreds.data, loaded]);

  // Reset loaded state when dialog closes/opens
  useEffect(() => {
    if (!open) {
      setLoaded(false);
      setCredentials({ username: "", password: "", apiKey: "" });
    }
  }, [open]);

  const saveCredentials = trpc.supplier.saveCredentials.useMutation({
    onSuccess: () => {
      toast.success(t("sh.credentialsSaved" as any));
      onClose();
      onSuccess();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" />
            {t("sh.credentials" as any)}: {supplier.data?.name}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("sh.credentialsDesc" as any)}
          </p>

          {supplier.data?.credentialFields && supplier.data.credentialFields.length > 0 && (
            <div className="p-3 bg-green-50 dark:bg-green-950/20 rounded-lg text-sm">
              <span className="font-medium text-green-700">{t("sh.alreadyConfigured" as any)}:</span>{" "}
              {supplier.data.credentialFields.join(", ")}
            </div>
          )}

          <div>
            <Label>{t("sh.usernameEmail" as any)}</Label>
            <Input
              value={credentials.username}
              onChange={(e) => setCredentials(c => ({ ...c, username: e.target.value }))}
              placeholder={t("sh.phUsername" as any)}
            />
          </div>
          <div>
            <Label>{t("sh.passwordLabel" as any)}</Label>
            <Input
              type="password"
              value={credentials.password}
              onChange={(e) => setCredentials(c => ({ ...c, password: e.target.value }))}
              placeholder={t("sh.phPassword" as any)}
            />
          </div>
          <div>
            <Label>{t("sh.apiKeyLabel" as any)}</Label>
            <Input
              type="password"
              value={credentials.apiKey}
              onChange={(e) => setCredentials(c => ({ ...c, apiKey: e.target.value }))}
              placeholder={t("sh.phOptional" as any)}
            />
          </div>
          <div>
            <Label>{t("sh.accountIdLabel" as any)}</Label>
            <Input
              value={credentials.accountId || ""}
              onChange={(e) => setCredentials(c => ({ ...c, accountId: e.target.value }))}
              placeholder={t("sh.phAccountId" as any)}
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>{t("sh.cancelBtn" as any)}</Button>
            <Button
              onClick={() => {
                const filtered: Record<string, string> = {};
                for (const [k, v] of Object.entries(credentials)) {
                  if (v.trim()) filtered[k] = v.trim();
                }
                if (Object.keys(filtered).length === 0) {
                  toast.error(t("sh.errFillField" as any));
                  return;
                }
                saveCredentials.mutate({ id: supplierId, credentials: filtered });
              }}
              disabled={saveCredentials.isPending}
            >
              <Key className="h-4 w-4 mr-2" />
              {t("sh.save" as any)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CreateSupplierDialog({ open, onClose, onSuccess }: {
  open: boolean; onClose: () => void; onSuccess: () => void;
}) {
  const { t } = useI18n();
  const [form, setForm] = useState({
    name: "",
    supplierType: "teilelieferant" as string,
    website: "",
    description: "",
    contactPerson: "",
    contactEmail: "",
    contactPhone: "",
  });

  const create = trpc.supplier.create.useMutation({
    onSuccess: () => {
      toast.success(t("sh.supplierCreated" as any));
      onClose();
      onSuccess();
      setForm({ name: "", supplierType: "teilelieferant", website: "", description: "", contactPerson: "", contactEmail: "", contactPhone: "" });
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("sh.createSupplier" as any)}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>{t("sh.name" as any)} *</Label>
              <Input value={form.name} onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} />
            </div>
            <div>
              <Label>{t("sh.type" as any)}</Label>
              <Select value={form.supplierType} onValueChange={(v) => setForm(f => ({ ...f, supplierType: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(TYPE_LABELS).map(([key, tl]) => (
                    <SelectItem key={key} value={key}>{t(tl.key as any)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>{t("sh.website" as any)}</Label>
            <Input value={form.website} onChange={(e) => setForm(f => ({ ...f, website: e.target.value }))} placeholder="https://..." />
          </div>
          <div>
            <Label>{t("sh.description" as any)}</Label>
            <Textarea value={form.description} onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))} rows={2} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>{t("sh.contactPerson" as any)}</Label>
              <Input value={form.contactPerson} onChange={(e) => setForm(f => ({ ...f, contactPerson: e.target.value }))} />
            </div>
            <div>
              <Label>E-Mail</Label>
              <Input value={form.contactEmail} onChange={(e) => setForm(f => ({ ...f, contactEmail: e.target.value }))} />
            </div>
            <div>
              <Label>{t("sh.phone" as any)}</Label>
              <Input value={form.contactPhone} onChange={(e) => setForm(f => ({ ...f, contactPhone: e.target.value }))} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>{t("sh.cancelBtn" as any)}</Button>
            <Button onClick={() => create.mutate(form as any)} disabled={!form.name || create.isPending}>
              {t("sh.create" as any)}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SupplierOrdersSection({ isManager }: { isManager: boolean }) {
  const { t } = useI18n();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [selectedOrder, setSelectedOrder] = useState<number | null>(null);

  const orders = trpc.supplier.listOrders.useQuery({
    status: statusFilter || undefined,
    limit: 100,
  });

  const supplierList = trpc.supplier.list.useQuery();
  const supplierMap = useMemo(() => {
    const map: Record<number, string> = {};
    supplierList.data?.forEach(s => { map[s.id] = s.name; });
    return map;
  }, [supplierList.data]);

  return (
    <div className="space-y-4">
      {/* Status Filter */}
      <div className="flex gap-2 flex-wrap">
        <Button variant={!statusFilter ? "default" : "outline"} size="sm" onClick={() => setStatusFilter("")}>
          {t("sh.all" as any)} ({orders.data?.length || 0})
        </Button>
        {Object.entries(ORDER_STATUS).map(([key, { key: oKey, icon: Icon, color }]) => (
          <Button
            key={key}
            variant={statusFilter === key ? "default" : "outline"}
            size="sm"
            onClick={() => setStatusFilter(key)}
          >
            <Icon className={`h-3 w-3 mr-1 ${statusFilter !== key ? color : ""}`} />
            {t(oKey as any)}
          </Button>
        ))}
      </div>

      {/* Orders Table */}
      {orders.isLoading ? (
        <div className="text-center py-8 text-muted-foreground">{t("sh.loading" as any)}</div>
      ) : !orders.data?.length ? (
        <Card>
          <CardContent className="text-center py-12">
            <Package className="h-12 w-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">{t("sh.noOrders" as any)}</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("sh.order" as any)}</TableHead>
                    <TableHead>{t("sh.supplier" as any)}</TableHead>
                    <TableHead>{t("sh.status" as any)}</TableHead>
                    <TableHead className="text-right">Betrag</TableHead>
                    <TableHead>{t("sh.orderedAt" as any)}</TableHead>
                    <TableHead>{t("sh.expectedDelivery" as any)}</TableHead>
                    <TableHead>{t("sh.deliveryNote" as any)}</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orders.data.map((order) => {
                    const status = ORDER_STATUS[order.status] || ORDER_STATUS.entwurf;
                    const StatusIcon = status.icon;
                    return (
                      <TableRow key={order.id} className="cursor-pointer" onClick={() => setSelectedOrder(order.id)}>
                        <TableCell>
                          <div className="font-medium">#{order.id}</div>
                          {order.supplierOrderNumber && (
                            <div className="text-xs text-muted-foreground">{order.supplierOrderNumber}</div>
                          )}
                        </TableCell>
                        <TableCell>{supplierMap[order.supplierId] || `#${order.supplierId}`}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`${status.color} gap-1`}>
                            <StatusIcon className="h-3 w-3" />
                            {t(status.key as any)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-medium">
                          CHF {(order.totalAmount / 100).toFixed(2)}
                        </TableCell>
                        <TableCell>
                          {order.orderDate ? new Date(order.orderDate).toLocaleDateString("de-CH") : "–"}
                        </TableCell>
                        <TableCell>
                          {order.expectedDelivery ? new Date(order.expectedDelivery).toLocaleDateString("de-CH") : "–"}
                        </TableCell>
                        <TableCell>{order.deliveryNote || "–"}</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setSelectedOrder(order.id); }}>
                            Details
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Order Detail Dialog */}
      {selectedOrder && (
        <OrderDetailDialog
          orderId={selectedOrder}
          open={!!selectedOrder}
          onClose={() => setSelectedOrder(null)}
          isManager={isManager}
          onUpdate={() => orders.refetch()}
        />
      )}
    </div>
  );
}

function OrderDetailDialog({ orderId, open, onClose, isManager, onUpdate }: {
  orderId: number; open: boolean; onClose: () => void; isManager: boolean; onUpdate: () => void;
}) {
  const { t } = useI18n();
  const order = trpc.supplier.getOrderById.useQuery({ id: orderId });
  const [newStatus, setNewStatus] = useState("");
  const [deliveryNote, setDeliveryNote] = useState("");

  const updateStatus = trpc.supplier.updateOrderStatus.useMutation({
    onSuccess: () => {
      toast.success(t("sh.statusUpdated" as any));
      order.refetch();
      onUpdate();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateItemReceived = trpc.supplier.updateOrderItemReceived.useMutation({
    onSuccess: () => {
      toast.success(t("sh.receivedUpdated" as any));
      order.refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const data = order.data;
  if (!data) return null;

  const status = ORDER_STATUS[data.status] || ORDER_STATUS.entwurf;
  const StatusIcon = status.icon;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            {t("sh.order" as any)} #{data.id}
            <Badge variant="outline" className={`${status.color} gap-1 ml-2`}>
              <StatusIcon className="h-3 w-3" />
              {t(status.key as any)}
            </Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Order Info */}
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <span className="text-muted-foreground">{t("sh.supplier" as any)}:</span>{" "}
              <span className="font-medium">{data.supplier?.name || "–"}</span>
            </div>
            <div>
              <span className="text-muted-foreground">{t("sh.orderedBy" as any)}:</span>{" "}
              <span className="font-medium">{data.orderedByName || "–"}</span>
            </div>
            <div>
              <span className="text-muted-foreground">{t("sh.orderDate" as any)}:</span>{" "}
              <span>{data.orderDate ? new Date(data.orderDate).toLocaleDateString("de-CH") : "–"}</span>
            </div>
            <div>
              <span className="text-muted-foreground">{t("sh.expectedDelivery" as any)}:</span>{" "}
              <span>{data.expectedDelivery ? new Date(data.expectedDelivery).toLocaleDateString("de-CH") : "–"}</span>
            </div>
            {data.actualDelivery && (
              <div>
                <span className="text-muted-foreground">{t("sh.deliveredAt" as any)}:</span>{" "}
                <span className="text-green-600 font-medium">{new Date(data.actualDelivery).toLocaleDateString("de-CH")}</span>
              </div>
            )}
            {data.deliveryNote && (
              <div>
                <span className="text-muted-foreground">{t("sh.deliveryNote" as any)}:</span>{" "}
                <span>{data.deliveryNote}</span>
              </div>
            )}
          </div>

          {data.notes && (
            <div className="p-3 bg-muted/50 rounded text-sm">
              <span className="text-muted-foreground">{t("sh.notes" as any)}:</span> {data.notes}
            </div>
          )}

          {/* Items */}
          <div>
            <h4 className="font-medium mb-2">Positionen</h4>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("sh.artNr" as any)}</TableHead>
                  <TableHead>{t("sh.description" as any)}</TableHead>
                  <TableHead className="text-right">{t("sh.quantity" as any)}</TableHead>
                  <TableHead className="text-right">{t("sh.received" as any)}</TableHead>
                  <TableHead className="text-right">{t("sh.price" as any)}</TableHead>
                  <TableHead className="text-right">{t("sh.total" as any)}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items?.map((item: any) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs">{item.artikelNr}</TableCell>
                    <TableCell>{item.description}</TableCell>
                    <TableCell className="text-right">{item.quantity} {item.unit}</TableCell>
                    <TableCell className="text-right">
                      {isManager && !["geliefert", "storniert"].includes(data.status) ? (
                        <Input
                          type="number"
                          min={0}
                          max={item.quantity}
                          value={item.quantityReceived}
                          onChange={(e) => {
                            const val = parseInt(e.target.value) || 0;
                            updateItemReceived.mutate({ itemId: item.id, quantityReceived: val });
                          }}
                          className="w-16 h-7 text-right text-xs"
                        />
                      ) : (
                        <span className={item.quantityReceived >= item.quantity ? "text-green-600" : "text-amber-600"}>
                          {item.quantityReceived}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">CHF {(item.unitPrice / 100).toFixed(2)}</TableCell>
                    <TableCell className="text-right font-medium">CHF {(item.totalPrice / 100).toFixed(2)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex justify-end mt-2 pt-2 border-t">
              <div className="text-right">
                <span className="text-muted-foreground text-sm mr-2">{t("sh.total" as any)}:</span>
                <span className="text-lg font-bold">CHF {(data.totalAmount / 100).toFixed(2)}</span>
              </div>
            </div>
          </div>

          {/* Status Update */}
          {isManager && !["geliefert", "storniert"].includes(data.status) && (
            <div className="border-t pt-4">
              <h4 className="font-medium mb-2">Status ändern</h4>
              <div className="flex gap-2 items-end">
                <div className="flex-1">
                  <Select value={newStatus} onValueChange={setNewStatus}>
                    <SelectTrigger>
                      <SelectValue placeholder={t("sh.selectNewStatus" as any)} />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(ORDER_STATUS)
                        .filter(([key]) => key !== data.status)
                        .map(([key, { key: oKey, icon: Icon, color }]) => (
                          <SelectItem key={key} value={key}>
                            <span className={`flex items-center gap-1 ${color}`}>
                              <Icon className="h-3 w-3" />
                              {t(oKey as any)}
                            </span>
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
                {["geliefert", "teilgeliefert"].includes(newStatus) && (
                  <div className="flex-1">
                    <Input
                      placeholder={t("sh.deliveryNoteNr" as any)}
                      value={deliveryNote}
                      onChange={(e) => setDeliveryNote(e.target.value)}
                    />
                  </div>
                )}
                <Button
                  onClick={() => {
                    if (!newStatus) { toast.error(t("sh.errSelectStatus" as any)); return; }
                    updateStatus.mutate({
                      id: orderId,
                      status: newStatus as any,
                      deliveryNote: deliveryNote || undefined,
                    });
                    setNewStatus("");
                    setDeliveryNote("");
                  }}
                  disabled={!newStatus || updateStatus.isPending}
                >
                  {t("sh.update" as any)}
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
