import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertTriangle, Mail, MessageSquare, FileText, Send, Settings, Clock, ChevronRight } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function DunningPage() {
  const { t } = useI18n();
  const [selectedInvoice, setSelectedInvoice] = useState<number | null>(null);
  const [channel, setChannel] = useState<"email" | "sms" | "manual">("email");
  const [notes, setNotes] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [settingsLevel, setSettingsLevel] = useState(1);
  const [settingsFee, setSettingsFee] = useState("0");
  const [settingsDays, setSettingsDays] = useState("30");
  const [settingsPaymentDays, setSettingsPaymentDays] = useState("10");
  const [settingsSubject, setSettingsSubject] = useState("");
  const [settingsBody, setSettingsBody] = useState("");

  const overdueQuery = trpc.dunning.getOverdueInvoices.useQuery();
  const historyQuery = trpc.dunning.getDunningHistory.useQuery({ limit: 50 });
  const settingsQuery = trpc.dunning.listSettings.useQuery();

  const sendDunning = trpc.dunning.sendDunning.useMutation({
    onSuccess: () => {
      toast.success(t("dun.success_sent"));
      setSelectedInvoice(null);
      setNotes("");
      overdueQuery.refetch();
      historyQuery.refetch();
    },
    onError: (err: any) => toast.error(err.message),
  });

  const saveSettings = trpc.dunning.updateSetting.useMutation({
    onSuccess: () => {
      toast.success(t("dun.success_settings"));
      settingsQuery.refetch();
      setShowSettings(false);
    },
    onError: (err: any) => toast.error(err.message),
  });

  const levelColors: Record<number, string> = {
    0: "bg-gray-500",
    1: "bg-yellow-500",
    2: "bg-orange-500",
    3: "bg-red-500",
  };

  const levelLabels: Record<number, string> = {
    0: t("dun.level_0"),
    1: t("dun.level_1"),
    2: t("dun.level_2"),
    3: t("dun.level_3"),
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <AlertTriangle className="h-6 w-6 text-orange-500" />
            {t("dun.title")}
          </h1>
          <p className="text-muted-foreground mt-1">{t("dun.description")}</p>
        </div>
        <Button variant="outline" onClick={() => setShowSettings(true)}>
          <Settings className="h-4 w-4 mr-2" />
          {t("dun.settings")}
        </Button>
      </div>

      <Tabs defaultValue="overdue">
        <TabsList>
          <TabsTrigger value="overdue">
            {t("dun.tab_overdue").replace("{count}", String(overdueQuery.data?.length ?? 0))}
          </TabsTrigger>
          <TabsTrigger value="history">
            {t("dun.tab_history")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overdue" className="space-y-4">
          {overdueQuery.isLoading ? (
            <Card><CardContent className="p-8 text-center text-muted-foreground">{t("dun.loading")}</CardContent></Card>
          ) : !overdueQuery.data?.length ? (
            <Card>
              <CardContent className="p-8 text-center">
                <div className="text-green-500 text-lg font-medium">{t("dun.no_overdue")}</div>
                <p className="text-muted-foreground mt-1">{t("dun.no_overdue_desc")}</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {overdueQuery.data.map((item: any) => {
                const daysOverdue = Math.floor((Date.now() - new Date(item.invoice.dueDate).getTime()) / 86400000);
                const amount = (Number(item.invoice.totalAmount ?? item.invoice.total ?? 0) / 100).toFixed(2);
                const customerName = item.customer.companyName || `${item.customer.firstName} ${item.customer.lastName}`;

                return (
                  <Card key={item.invoice.id} className="hover:border-orange-500/50 transition-colors">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <Badge className={`${levelColors[item.latestDunningLevel] ?? "bg-gray-500"} text-white`}>
                              {levelLabels[item.latestDunningLevel] ?? t("dun.level_n").replace("{level}", String(item.latestDunningLevel))}
                            </Badge>
                            <span className="font-mono font-medium">{item.invoice.invoiceNumber}</span>
                            <span className="text-muted-foreground">{customerName}</span>
                          </div>
                          <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                            <span className="font-medium text-foreground">CHF {amount}</span>
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {t("dun.days_overdue").replace("{days}", String(daysOverdue))}
                            </span>
                            {item.lastDunningDate && (
                              <span>{t("dun.last_dunning").replace("{date}", new Date(item.lastDunningDate).toLocaleDateString("de-CH"))}</span>
                            )}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => setSelectedInvoice(item.invoice.id)}
                          className="bg-orange-500 hover:bg-orange-600"
                        >
                          <Send className="h-4 w-4 mr-1" />
                          {t("dun.send_dunning_btn")}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          {historyQuery.isLoading ? (
            <Card><CardContent className="p-8 text-center text-muted-foreground">{t("dun.loading")}</CardContent></Card>
          ) : !historyQuery.data?.length ? (
            <Card>
              <CardContent className="p-8 text-center text-muted-foreground">
                {t("dun.no_history")}
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {historyQuery.data.map((record: any) => (
                <Card key={record.id}>
                  <CardContent className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Badge variant={record.status === "versendet" ? "default" : "secondary"}>
                        {t("dun.level_n").replace("{level}", String(record.level))}
                      </Badge>
                      <span className="font-mono text-sm">{record.invoiceNumber || `#${record.invoiceId}`}</span>
                      <span className="text-sm text-muted-foreground">{record.customerName}</span>
                      <span className="text-sm text-muted-foreground">
                        {record.sentVia === "email" ? <Mail className="h-3 w-3 inline mr-1" /> : 
                         record.sentVia === "post" ? <FileText className="h-3 w-3 inline mr-1" /> :
                         <MessageSquare className="h-3 w-3 inline mr-1" />}
                        {record.sentVia}
                      </span>
                      {record.fee > 0 && (
                        <span className="text-sm">{t("dun.fee").replace("{amount}", (record.fee / 100).toFixed(2))}</span>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {new Date(record.createdAt).toLocaleDateString("de-CH")}
                    </span>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Send Dunning Dialog */}
      <Dialog open={selectedInvoice !== null} onOpenChange={() => setSelectedInvoice(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("dun.dialog_send_title")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">{t("dun.channel")}</label>
              <Select value={channel} onValueChange={(v) => setChannel(v as "email" | "sms" | "manual")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="email">{t("dun.channel_email")}</SelectItem>
                  <SelectItem value="sms">{t("dun.channel_sms")}</SelectItem>
                  <SelectItem value="manual">{t("dun.channel_manual")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium">{t("dun.notes")}</label>
              <Textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder={t("dun.notes_placeholder")} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedInvoice(null)}>{t("dun.cancel")}</Button>
            <Button
              onClick={() => {
                if (selectedInvoice) {
                  sendDunning.mutate({ invoiceId: selectedInvoice, channel, notes });
                }
              }}
              disabled={sendDunning.isPending}
              className="bg-orange-500 hover:bg-orange-600"
            >
              {sendDunning.isPending ? t("dun.sending") : t("dun.send")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("dun.dialog_settings_title")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {[1, 2, 3].map(level => (
                <Button
                  key={level}
                  variant={settingsLevel === level ? "default" : "outline"}
                  onClick={() => {
                    setSettingsLevel(level);
                    const existing = settingsQuery.data?.find((s: any) => s.level === level);
                    if (existing) {
                      setSettingsFee(String(existing.fee));
                      setSettingsDays(String(existing.daysAfterDue));
                      setSettingsPaymentDays(String(existing.newPaymentDays));
                      setSettingsSubject(existing.emailSubject || "");
                      setSettingsBody(existing.emailBody || "");
                    } else {
                      setSettingsFee("0");
                      setSettingsDays(level === 1 ? "30" : level === 2 ? "60" : "90");
                      setSettingsPaymentDays("10");
                      setSettingsSubject("");
                      setSettingsBody("");
                    }
                  }}
                >
                  {t("dun.level_btn").replace("{level}", String(level))}
                </Button>
              ))}
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-sm font-medium">{t("dun.days_after_due")}</label>
                <Input type="number" value={settingsDays} onChange={e => setSettingsDays(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">{t("dun.fee_label")}</label>
                <Input type="number" value={settingsFee} onChange={e => setSettingsFee(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium">{t("dun.new_payment_days")}</label>
                <Input type="number" value={settingsPaymentDays} onChange={e => setSettingsPaymentDays(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">{t("dun.email_subject")}</label>
              <Input value={settingsSubject} onChange={e => setSettingsSubject(e.target.value)} placeholder={t("dun.email_subject_placeholder").replace("{level}", String(settingsLevel)).replace("{invoiceNumber}", "1234")} />
            </div>
            <div>
              <label className="text-sm font-medium">{t("dun.email_body")}</label>
              <Textarea value={settingsBody} onChange={e => setSettingsBody(e.target.value)} rows={4} placeholder={t("dun.email_body_placeholder")} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSettings(false)}>{t("dun.cancel")}</Button>
            <Button onClick={() => {
              saveSettings.mutate({
                level: settingsLevel,
                daysAfterDue: Number(settingsDays),
                fee: Number(settingsFee),
                newPaymentDays: Number(settingsPaymentDays),
                emailSubject: settingsSubject,
                emailBody: settingsBody,
              });
            }} disabled={saveSettings.isPending}>
              {t("dun.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
