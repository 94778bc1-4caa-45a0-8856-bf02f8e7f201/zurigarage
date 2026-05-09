import { useState, useMemo } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { CreditCard, Banknote, Smartphone, ArrowDownUp, Receipt, XCircle } from "lucide-react";
import { useI18n } from "@/lib/i18n";

function formatCHF(rappen: number) {
  return `CHF ${(rappen / 100).toFixed(2)}`;
}

const paymentMethodIcons: Record<string, typeof CreditCard> = {
  bar: Banknote,
  karte: CreditCard,
  twint: Smartphone,
  ueberweisung: ArrowDownUp,
  gemischt: Receipt,
};

export default function POS() {
  const { t } = useI18n();
  const [showPayment, setShowPayment] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<string>("bar");
  const [amount, setAmount] = useState("");
  const [cashGiven, setCashGiven] = useState("");
  const [description, setDescription] = useState("");
  const [invoiceSearch, setInvoiceSearch] = useState("");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | undefined>();
  const [filterMethod, setFilterMethod] = useState("all");

  const todaySummary = trpc.pos.todaySummary.useQuery();
  const transactions = trpc.pos.list.useQuery({ paymentMethod: filterMethod as any, limit: 50 });
  const invoices = trpc.invoice.list.useQuery({ search: invoiceSearch, limit: 10 });

  const utils = trpc.useUtils();

  const processPayment = trpc.pos.processPayment.useMutation({
    onSuccess: (data) => {
      toast.success(`${t("pos.toast.paymentSuccess")}${data.changeReturned > 0 ? `${t("pos.toast.changeReturned")}${formatCHF(data.changeReturned)}` : ""}`);
      setShowPayment(false);
      setAmount("");
      setCashGiven("");
      setDescription("");
      setSelectedInvoiceId(undefined);
      utils.pos.invalidate();
      utils.invoice.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const voidTransaction = trpc.pos.voidTransaction.useMutation({
    onSuccess: () => {
      toast.success(t("pos.toast.transactionVoided"));
      utils.pos.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const amountRappen = useMemo(() => Math.round(parseFloat(amount || "0") * 100), [amount]);
  const cashGivenRappen = useMemo(() => Math.round(parseFloat(cashGiven || "0") * 100), [cashGiven]);
  const changeReturn = useMemo(() => {
    if (paymentMethod === "bar" && cashGivenRappen > amountRappen) {
      return cashGivenRappen - amountRappen;
    }
    return 0;
  }, [paymentMethod, cashGivenRappen, amountRappen]);

  const getPaymentMethodLabel = (method: string) => {
    switch (method) {
      case "bar": return t("pos.paymentMethod.bar");
      case "karte": return t("pos.paymentMethod.karte");
      case "twint": return t("pos.paymentMethod.twint");
      case "ueberweisung": return t("pos.paymentMethod.ueberweisung");
      case "gemischt": return t("pos.paymentMethod.gemischt");
      default: return method;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("pos.title")}</h1>
          <p className="text-muted-foreground">{t("pos.subtitle")}</p>
        </div>
        <Button onClick={() => setShowPayment(true)}>
          <CreditCard className="w-4 h-4 mr-2" />
          {t("pos.button.newPayment")}
        </Button>
      </div>

      {/* Today Summary */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("pos.summary.todayTotal")}</CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formatCHF(todaySummary.data?.totalAmount || 0)}</div>
            <p className="text-xs text-muted-foreground">{todaySummary.data?.transactionCount || 0}{t("pos.summary.transactions")}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("pos.paymentMethod.bar")}</CardTitle>
            <Banknote className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{formatCHF(todaySummary.data?.barAmount || 0)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("pos.paymentMethod.karte")}</CardTitle>
            <CreditCard className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{formatCHF(todaySummary.data?.karteAmount || 0)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t("pos.paymentMethod.twint")}</CardTitle>
            <Smartphone className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-bold">{formatCHF(todaySummary.data?.twintAmount || 0)}</div>
          </CardContent>
        </Card>
        <Card className="flex items-center justify-center">
          <CardContent className="p-4 text-center">
            <div className="text-xs text-muted-foreground mb-1">{t("pos.summary.changeCalculator")}</div>
            <div className="text-lg font-bold text-orange-500">
              {changeReturn > 0 ? formatCHF(changeReturn) : "—"}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filter */}
      <div className="flex gap-3">
        <Select value={filterMethod} onValueChange={setFilterMethod}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder={t("pos.filter.placeholder")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("pos.filter.all")}</SelectItem>
            <SelectItem value="bar">{t("pos.paymentMethod.bar")}</SelectItem>
            <SelectItem value="karte">{t("pos.paymentMethod.karte")}</SelectItem>
            <SelectItem value="twint">{t("pos.paymentMethod.twint")}</SelectItem>
            <SelectItem value="ueberweisung">{t("pos.paymentMethod.ueberweisung")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Transactions Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-3 font-medium">{t("pos.table.time")}</th>
                  <th className="text-left p-3 font-medium">{t("pos.table.type")}</th>
                  <th className="text-left p-3 font-medium">{t("pos.table.paymentMethod")}</th>
                  <th className="text-left p-3 font-medium">{t("pos.table.customer")}</th>
                  <th className="text-left p-3 font-medium">{t("pos.table.description")}</th>
                  <th className="text-right p-3 font-medium">{t("pos.table.amount")}</th>
                  <th className="text-center p-3 font-medium">{t("pos.table.status")}</th>
                  <th className="text-right p-3 font-medium">{t("pos.table.action")}</th>
                </tr>
              </thead>
              <tbody>
                {transactions.data?.map((tx) => {
                  const Icon = paymentMethodIcons[tx.paymentMethod] || Receipt;
                  return (
                    <tr key={tx.id} className="border-b hover:bg-muted/30">
                      <td className="p-3 text-xs">
                        {new Date(tx.transactionDate).toLocaleString("de-CH", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}
                      </td>
                      <td className="p-3">
                        <Badge variant={tx.transactionType === "zahlung" ? "default" : "destructive"}>
                          {tx.transactionType === "zahlung" ? t("pos.transactionType.payment") : tx.transactionType === "rueckerstattung" ? t("pos.transactionType.refund") : t("pos.transactionType.void")}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <Icon className="w-3.5 h-3.5" />
                          {getPaymentMethodLabel(tx.paymentMethod)}
                        </div>
                      </td>
                      <td className="p-3">{tx.customerName || "—"}</td>
                      <td className="p-3 text-muted-foreground max-w-[200px] truncate">{tx.description || "—"}</td>
                      <td className="p-3 text-right font-mono font-bold">
                        <span className={tx.transactionType === "zahlung" ? "text-green-600" : "text-red-500"}>
                          {tx.transactionType === "zahlung" ? "+" : "-"}{formatCHF(tx.amount)}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <Badge variant={tx.status === "abgeschlossen" ? "outline" : "destructive"}>
                          {tx.status}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        {tx.status === "abgeschlossen" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (confirm(t("pos.confirm.void"))) {
                                voidTransaction.mutate({ transactionId: tx.id });
                              }
                            }}
                          >
                            <XCircle className="w-3 h-3" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {transactions.data?.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-8 text-center text-muted-foreground">
                      {t("pos.empty.transactions")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Payment Dialog */}
      <Dialog open={showPayment} onOpenChange={setShowPayment}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("pos.dialog.title")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Payment Method Buttons */}
            <div>
              <Label>{t("pos.table.paymentMethod")}</Label>
              <div className="grid grid-cols-4 gap-2 mt-1">
                {(["bar", "karte", "twint", "ueberweisung"] as const).map((m) => {
                  const Icon = paymentMethodIcons[m];
                  return (
                    <Button
                      key={m}
                      variant={paymentMethod === m ? "default" : "outline"}
                      className="flex flex-col h-16 gap-1"
                      onClick={() => setPaymentMethod(m)}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-xs">{getPaymentMethodLabel(m)}</span>
                    </Button>
                  );
                })}
              </div>
            </div>

            <div>
              <Label>{t("pos.dialog.amountLabel")}</Label>
              <Input
                type="number"
                step="0.05"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="text-2xl font-bold h-14 text-center"
              />
            </div>

            {paymentMethod === "bar" && (
              <div>
                <Label>{t("pos.dialog.cashGivenLabel")}</Label>
                <Input
                  type="number"
                  step="0.05"
                  value={cashGiven}
                  onChange={(e) => setCashGiven(e.target.value)}
                  placeholder="0.00"
                  className="text-lg h-12 text-center"
                />
                {changeReturn > 0 && (
                  <div className="mt-2 p-3 bg-orange-50 dark:bg-orange-950 rounded-lg text-center">
                    <span className="text-sm text-muted-foreground">{t("pos.dialog.changeLabel")}</span>
                    <span className="text-xl font-bold text-orange-600 ml-2">{formatCHF(changeReturn)}</span>
                  </div>
                )}
              </div>
            )}

            <div>
              <Label>{t("pos.dialog.linkInvoiceLabel")}</Label>
              <Input
                value={invoiceSearch}
                onChange={(e) => setInvoiceSearch(e.target.value)}
                placeholder={t("pos.dialog.searchInvoicePlaceholder")}
              />
              {invoiceSearch && invoices.data && invoices.data.length > 0 && (
                <div className="mt-1 border rounded max-h-32 overflow-y-auto">
                  {invoices.data.map((inv: any) => (
                    <button
                      key={inv.id}
                      className={`w-full text-left p-2 text-sm hover:bg-muted/50 ${selectedInvoiceId === inv.id ? "bg-primary/10" : ""}`}
                      onClick={() => {
                        setSelectedInvoiceId(inv.id);
                        setInvoiceSearch(inv.invoiceNumber);
                        if (!amount) setAmount(((inv.total - inv.paidAmount) / 100).toFixed(2));
                      }}
                    >
                      <span className="font-mono">{inv.invoiceNumber}</span>
                      <span className="text-muted-foreground ml-2">{formatCHF(inv.total - inv.paidAmount)}{t("pos.dialog.openAmount")}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <Label>{t("pos.dialog.descriptionLabel")}</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("pos.dialog.descriptionPlaceholder")}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPayment(false)}>{t("pos.dialog.cancel")}</Button>
            <Button
              onClick={() => {
                if (!amount || amountRappen <= 0) {
                  toast.error(t("pos.toast.enterAmount"));
                  return;
                }
                processPayment.mutate({
                  invoiceId: selectedInvoiceId,
                  paymentMethod: paymentMethod as any,
                  amount: amountRappen,
                  cashGiven: cashGivenRappen,
                  description,
                });
              }}
              disabled={processPayment.isPending}
              className="min-w-[120px]"
            >
              {formatCHF(amountRappen)}{t("pos.dialog.collect")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
