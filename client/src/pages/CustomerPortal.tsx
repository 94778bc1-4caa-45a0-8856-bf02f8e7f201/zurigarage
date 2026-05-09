import { useState } from "react";
import { useI18n } from "@/lib/i18n";

import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Search,
  FileText,
  Download,
  Car,
  Wrench,
  Receipt,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowLeft,
  Eye,
} from "lucide-react";



function formatCHF(rappen: number) {
  return `CHF ${(rappen / 100).toFixed(2)}`;
}

function formatDate(d: string | Date | null) {
  if (!d) return "–";
  return new Date(d).toLocaleDateString("de-CH");
}

export default function CustomerPortal() {
  const { t } = useI18n();

  const STATUS_LABELS: Record<string, { label: string; color: string }> = {
    offen: { label: t("cp.status.open"), color: "bg-blue-100 text-blue-800" },
    in_arbeit: { label: t("cp.status.inProgress"), color: "bg-yellow-100 text-yellow-800" },
    wartet_auf_teile: { label: t("cp.status.waitingForParts"), color: "bg-orange-100 text-orange-800" },
    fertig: { label: t("cp.status.done"), color: "bg-green-100 text-green-800" },
    abgeholt: { label: t("cp.status.pickedUp"), color: "bg-gray-100 text-gray-800" },
    storniert: { label: t("cp.status.cancelled"), color: "bg-red-100 text-red-800" },
  };
  
  const INVOICE_STATUS: Record<string, { label: string; color: string }> = {
    entwurf: { label: t("cp.invoice.draft"), color: "bg-gray-100 text-gray-800" },
    versendet: { label: t("cp.invoice.sent"), color: "bg-blue-100 text-blue-800" },
    bezahlt: { label: t("cp.invoice.paid"), color: "bg-green-100 text-green-800" },
    ueberfaellig: { label: t("cp.invoice.overdue"), color: "bg-red-100 text-red-800" },
    teilbezahlt: { label: t("cp.invoice.partiallyPaid"), color: "bg-yellow-100 text-yellow-800" },
    storniert: { label: t("cp.status.cancelled"), color: "bg-gray-100 text-gray-600" },
  };
  
  const [email, setEmail] = useState("");
  const [lastName, setLastName] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  const lookupQuery = trpc.customerPortal.lookup.useQuery(
    { email, lastName },
    { enabled: isAuthenticated && !!email && !!lastName, retry: false }
  );

  const orderDetailQuery = trpc.customerPortal.getOrderDetails.useQuery(
    { email, lastName, orderId: selectedOrderId! },
    { enabled: !!selectedOrderId && isAuthenticated }
  );

  const downloadPdf = trpc.customerPortal.downloadInvoicePdf.useMutation({
    onSuccess: (data) => {
      window.open(data.url, "_blank");
      toast.success(t("cp.toast.downloadingPdf"));
    },
    onError: (err) => toast.error(err.message),
  });

  function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !lastName) {
      toast.error(t("cp.toast.enterEmailAndLastName"));
      return;
    }
    setIsAuthenticated(true);
  }

  function handleLogout() {
    setIsAuthenticated(false);
    setEmail("");
    setLastName("");
    setSelectedOrderId(null);
  }

  // Login form
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-zinc-50 to-zinc-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
              <Car className="h-7 w-7 text-primary" />
            </div>
            <CardTitle className="text-2xl">{t("cp.login.title")}</CardTitle>
            <CardDescription>
              {t("cp.login.description")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">{t("cp.login.emailLabel")}</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder={t("cp.login.emailPlaceholder")}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">{t("cp.login.lastNameLabel")}</Label>
                <Input
                  id="lastName"
                  type="text"
                  placeholder={t("cp.login.lastNamePlaceholder")}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="w-full">
                <Search className="mr-2 h-4 w-4" />
                {t("cp.login.searchOrdersBtn")}
              </Button>
            </form>
            <p className="mt-4 text-xs text-muted-foreground text-center">
              Geben Sie die {t("cp.login.emailLabel")} und den Nachnamen ein, mit dem Sie bei uns registriert sind.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Loading state
  if (lookupQuery.isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-zinc-50 to-zinc-100 flex items-center justify-center">
        <div className="text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
          <p className="text-muted-foreground">{t("cp.loading.data")}</p>
        </div>
      </div>
    );
  }

  // Error state
  if (lookupQuery.error) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-zinc-50 to-zinc-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="pt-6 text-center space-y-4">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto" />
            <h2 className="text-lg font-semibold">{t("cp.error.notFoundTitle")}</h2>
            <p className="text-muted-foreground">
              {lookupQuery.error.message || t("cp.error.notFoundDesc")}
            </p>
            <Button variant="outline" onClick={handleLogout}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("cp.btn.back")}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const data = lookupQuery.data;
  if (!data) return null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-50 to-zinc-100">
      {/* Header */}
      <header className="bg-white border-b shadow-sm">
        <div className="container max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Car className="h-6 w-6 text-primary" />
            <div>
              <h1 className="font-semibold text-lg">{t("cp.header.title")}</h1>
              <p className="text-sm text-muted-foreground">
                {t("cp.header.welcome")}{data.customer.firstName} {data.customer.lastName}
                {data.customer.companyName ? ` (${data.customer.companyName})` : ""}
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleLogout}>
            {t("cp.btn.logout")}
          </Button>
        </div>
      </header>

      {/* Content */}
      <main className="container max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-4 pb-3 text-center">
              <Wrench className="h-5 w-5 mx-auto mb-1 text-blue-600" />
              <div className="text-2xl font-bold">{data.orders.length}</div>
              <div className="text-xs text-muted-foreground">{t("cp.stats.orders")}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 text-center">
              <Clock className="h-5 w-5 mx-auto mb-1 text-yellow-600" />
              <div className="text-2xl font-bold">
                {data.orders.filter(o => o.status === "in_arbeit" || o.status === "offen").length}
              </div>
              <div className="text-xs text-muted-foreground">{t("cp.stats.active")}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 text-center">
              <Receipt className="h-5 w-5 mx-auto mb-1 text-green-600" />
              <div className="text-2xl font-bold">{data.invoices.length}</div>
              <div className="text-xs text-muted-foreground">{t("cp.stats.invoices")}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 text-center">
              <AlertCircle className="h-5 w-5 mx-auto mb-1 text-red-600" />
              <div className="text-2xl font-bold">
                {data.invoices.filter(i => i.status === "ueberfaellig" || i.status === "versendet").length}
              </div>
              <div className="text-xs text-muted-foreground">{t("cp.stats.open")}</div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="orders" className="space-y-4">
          <TabsList>
            <TabsTrigger value="orders">
              <Wrench className="mr-2 h-4 w-4" />
              {t("cp.tabs.orders")} ({data.orders.length})
            </TabsTrigger>
            <TabsTrigger value="invoices">
              <Receipt className="mr-2 h-4 w-4" />
              {t("cp.tabs.invoices")} ({data.invoices.length})
            </TabsTrigger>
          </TabsList>

          {/* Orders Tab */}
          <TabsContent value="orders">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{t("cp.orders.title")}</CardTitle>
              </CardHeader>
              <CardContent>
                {data.orders.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Wrench className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    <p>{t("cp.orders.empty")}</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("cp.table.nr")}</TableHead>
                        <TableHead>{t("cp.table.title")}</TableHead>
                        <TableHead>{t("cp.table.vehicle")}</TableHead>
                        <TableHead>{t("cp.table.status")}</TableHead>
                        <TableHead>{t("cp.table.date")}</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.orders.map((order) => {
                        const st = STATUS_LABELS[order.status] || { label: order.status, color: "bg-gray-100" };
                        return (
                          <TableRow key={order.id}>
                            <TableCell className="font-mono text-sm">{order.orderNumber}</TableCell>
                            <TableCell className="max-w-[200px] truncate">{order.title}</TableCell>
                            <TableCell className="text-sm">
                              {order.vehicle
                                ? `${order.vehicle.brand} ${order.vehicle.model} (${order.vehicle.licensePlate})`
                                : "–"}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className={st.color}>{st.label}</Badge>
                            </TableCell>
                            <TableCell className="text-sm">{formatDate(order.createdAt)}</TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedOrderId(order.id)}
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Invoices Tab */}
          <TabsContent value="invoices">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">{t("cp.invoices.title")}</CardTitle>
              </CardHeader>
              <CardContent>
                {data.invoices.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Receipt className="h-10 w-10 mx-auto mb-2 opacity-30" />
                    <p>{t("cp.invoices.empty")}</p>
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("cp.table.nr")}</TableHead>
                        <TableHead>{t("cp.table.title")}</TableHead>
                        <TableHead>{t("cp.table.amount")}</TableHead>
                        <TableHead>{t("cp.table.paid")}</TableHead>
                        <TableHead>{t("cp.table.status")}</TableHead>
                        <TableHead>{t("cp.table.dueDate")}</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.invoices.map((inv) => {
                        const st = INVOICE_STATUS[inv.status] || { label: inv.status, color: "bg-gray-100" };
                        return (
                          <TableRow key={inv.id}>
                            <TableCell className="font-mono text-sm">{inv.invoiceNumber}</TableCell>
                            <TableCell className="max-w-[200px] truncate">{inv.title}</TableCell>
                            <TableCell className="font-medium">{formatCHF(inv.total)}</TableCell>
                            <TableCell>{formatCHF(inv.paidAmount)}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className={st.color}>{st.label}</Badge>
                            </TableCell>
                            <TableCell className="text-sm">{formatDate(inv.dueDate)}</TableCell>
                            <TableCell>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() =>
                                  downloadPdf.mutate({ email, lastName, invoiceId: inv.id })
                                }
                                disabled={downloadPdf.isPending}
                              >
                                {downloadPdf.isPending ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Download className="h-4 w-4" />
                                )}
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>

      {/* Order Detail Dialog */}
      <Dialog open={!!selectedOrderId} onOpenChange={() => setSelectedOrderId(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              {t("cp.dialog.orderDetailTitle")}
            </DialogTitle>
          </DialogHeader>
          {orderDetailQuery.isLoading ? (
            <div className="text-center py-8">
              <Loader2 className="h-6 w-6 animate-spin mx-auto" />
            </div>
          ) : orderDetailQuery.data ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">{t("cp.detail.orderNumber")}</p>
                  <p className="font-mono font-medium">{orderDetailQuery.data.orderNumber}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t("cp.detail.status")}</p>
                  <Badge
                    variant="outline"
                    className={
                      STATUS_LABELS[orderDetailQuery.data.status]?.color || "bg-gray-100"
                    }
                  >
                    {STATUS_LABELS[orderDetailQuery.data.status]?.label || orderDetailQuery.data.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t("cp.detail.title")}</p>
                  <p className="font-medium">{orderDetailQuery.data.title}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t("cp.detail.date")}</p>
                  <p>{formatDate(orderDetailQuery.data.createdAt)}</p>
                </div>
              </div>

              {orderDetailQuery.data.vehicle && (
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-sm font-medium mb-1 flex items-center gap-1">
                    <Car className="h-4 w-4" /> {t("cp.detail.vehicle")}
                  </p>
                  <p className="text-sm">
                    {orderDetailQuery.data.vehicle.brand} {orderDetailQuery.data.vehicle.model}{" "}
                    ({orderDetailQuery.data.vehicle.licensePlate})
                    {orderDetailQuery.data.vehicle.firstRegistration
                      ? ` – {t("cp.detail.firstReg")} ${orderDetailQuery.data.vehicle.firstRegistration}`
                      : ""}
                  </p>
                </div>
              )}

              {orderDetailQuery.data.description && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t("cp.detail.description")}</p>
                  <p className="text-sm">{orderDetailQuery.data.description}</p>
                </div>
              )}

              {orderDetailQuery.data.items.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-2">{t("cp.detail.items")}</p>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("cp.itemTable.desc")}</TableHead>
                        <TableHead>{t("cp.itemTable.type")}</TableHead>
                        <TableHead className="text-right">{t("cp.itemTable.qty")}</TableHead>
                        <TableHead className="text-right">{t("cp.itemTable.price")}</TableHead>
                        <TableHead className="text-right">{t("cp.itemTable.total")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {orderDetailQuery.data.items.map((item, idx) => (
                        <TableRow key={idx}>
                          <TableCell className="text-sm">{item.description}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {item.itemType === "arbeit"
                                ? t("cp.itemType.labor")
                                : item.itemType === "material"
                                ? t("cp.itemType.material")
                                : t("cp.itemType.external")}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-sm">
                            {item.quantity} {item.unit}
                          </TableCell>
                          <TableCell className="text-right text-sm">
                            {formatCHF(item.unitPrice)}
                          </TableCell>
                          <TableCell className="text-right font-medium text-sm">
                            {formatCHF(item.totalPrice)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* Status Timeline */}
              <div className="bg-muted/50 rounded-lg p-4">
                <p className="text-sm font-medium mb-3">{t("cp.timeline.title")}</p>
                <div className="flex items-center gap-2">
                  {["offen", "in_arbeit", "fertig", "abgeholt"].map((s, idx) => {
                    const statusOrder = ["offen", "in_arbeit", "fertig", "abgeholt"];
                    const currentIdx = statusOrder.indexOf(orderDetailQuery.data!.status);
                    const isCompleted = idx <= currentIdx;
                    const isCurrent = s === orderDetailQuery.data!.status;
                    return (
                      <div key={s} className="flex items-center gap-2 flex-1">
                        <div
                          className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium ${
                            isCompleted
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground"
                          } ${isCurrent ? "ring-2 ring-primary ring-offset-2" : ""}`}
                        >
                          {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                        </div>
                        {idx < 3 && (
                          <div
                            className={`h-0.5 flex-1 ${
                              idx < currentIdx ? "bg-primary" : "bg-muted-foreground/20"
                            }`}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between mt-1">
                  {[t("cp.timeline.open"), t("cp.timeline.inProgress"), t("cp.timeline.done"), t("cp.timeline.pickedUp")].map((label) => (
                    <span key={label} className="text-[10px] text-muted-foreground">{label}</span>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
