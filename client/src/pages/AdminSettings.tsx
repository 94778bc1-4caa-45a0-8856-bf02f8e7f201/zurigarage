import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2,
  Save,
  Clock,
  Code2,
  MessageSquare,
  Phone,
  Mail,
  CheckCircle2,
  XCircle,
  Send,
  Eye,
  EyeOff,
  MessageCircle,
  Shield,
  Info,
  Share2,
  Instagram,
  Facebook,
  ExternalLink,
  Truck,
  AlertTriangle,
  KeyRound,
  Building,
} from "lucide-react";
import { useState, useEffect, useMemo } from "react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n";

function useDayLabels() {
  const { t } = useI18n();
  return useMemo(() => ({
    0: t("day.sun"),
    1: t("day.mon"),
    2: t("day.tue"),
    3: t("day.wed"),
    4: t("day.thu"),
    5: t("day.fri"),
    6: t("day.sat"),
  }), [t]);
}

// ─── Company Settings Tab ──────────────────────────────────────────────────────────
function CompanySettingsTab() {
  const companyQuery = trpc.companyInfo.get.useQuery();
  const updateMut = trpc.companyInfo.update.useMutation({
    onSuccess: () => {
      toast.success("Firmendaten gespeichert");
      companyQuery.refetch();
    },
    onError: (err) => toast.error(err.message || "Fehler beim Speichern"),
  });

  const [form, setForm] = useState({
    companyName: "",
    street: "",
    zip: "",
    city: "",
    country: "CH",
    phone: "",
    email: "",
    website: "",
    iban: "",
    qrIban: "",
    bankName: "",
    mwstNr: "",
  });

  useEffect(() => {
    if (companyQuery.data) {
      setForm({
        companyName: companyQuery.data.companyName || "",
        street: companyQuery.data.street || "",
        zip: companyQuery.data.zip || "",
        city: companyQuery.data.city || "",
        country: companyQuery.data.country || "CH",
        phone: companyQuery.data.phone || "",
        email: companyQuery.data.email || "",
        website: companyQuery.data.website || "",
        iban: companyQuery.data.iban || "",
        qrIban: companyQuery.data.qrIban || "",
        bankName: companyQuery.data.bankName || "",
        mwstNr: companyQuery.data.mwstNr || "",
      });
    }
  }, [companyQuery.data]);

  const handleSave = () => {
    updateMut.mutate(form);
  };

  if (companyQuery.isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <Loader2 className="h-6 w-6 animate-spin mx-auto" />
          <p className="mt-2 text-muted-foreground">Firmendaten werden geladen...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Firmenadresse */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building className="h-5 w-5" />
            Firmenadresse
          </CardTitle>
          <CardDescription>
            Diese Daten werden auf Auftragsformularen, Rechnungen, Offerten und E-Mails verwendet.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Firmenname</Label>
              <Input
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="Züri Garage AG"
              />
            </div>
            <div className="space-y-2">
              <Label>MwSt-Nr.</Label>
              <Input
                value={form.mwstNr}
                onChange={(e) => setForm({ ...form, mwstNr: e.target.value })}
                placeholder="CHE-xxx.xxx.xxx MWST"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Strasse</Label>
            <Input
              value={form.street}
              onChange={(e) => setForm({ ...form, street: e.target.value })}
              placeholder="Huttenstrasse 63"
            />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>PLZ</Label>
              <Input
                value={form.zip}
                onChange={(e) => setForm({ ...form, zip: e.target.value })}
                placeholder="8006"
              />
            </div>
            <div className="space-y-2">
              <Label>Ort</Label>
              <Input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="Zürich"
              />
            </div>
            <div className="space-y-2">
              <Label>Land</Label>
              <Input
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                placeholder="CH"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Telefon</Label>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+41 44 xxx xx xx"
              />
            </div>
            <div className="space-y-2">
              <Label>E-Mail</Label>
              <Input
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="info@zuerigarage.ch"
              />
            </div>
            <div className="space-y-2">
              <Label>Website</Label>
              <Input
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="www.zuerigarage.ch"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Bankverbindung */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5" />
            Bankverbindung
          </CardTitle>
          <CardDescription>
            Für QR-Rechnungen und Zahlungsabgleich.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>IBAN</Label>
              <Input
                value={form.iban}
                onChange={(e) => setForm({ ...form, iban: e.target.value })}
                placeholder="CH00 0000 0000 0000 0000 0"
                className="font-mono"
              />
            </div>
            <div className="space-y-2">
              <Label>QR-IBAN (für Swiss QR-Bill)</Label>
              <Input
                value={form.qrIban}
                onChange={(e) => setForm({ ...form, qrIban: e.target.value })}
                placeholder="CH00 0000 0000 0000 0000 0"
                className="font-mono"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Bankname</Label>
            <Input
              value={form.bankName}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              placeholder="Zürcher Kantonalbank"
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={updateMut.isPending}>
          {updateMut.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
          Firmendaten speichern
        </Button>
      </div>
    </div>
  );
}

// ─── Business Hours Tab ─────────────────────────────────────────────────────────────

function BusinessHoursTab() {  const { t } = useI18n();
  const DAY_LABELS = useDayLabels();
  const hoursQuery = trpc.admin.getBusinessHours.useQuery();
  const utils = trpc.useUtils();
  const updateHours = trpc.admin.updateBusinessHours.useMutation({
    onSuccess: () => {
      utils.admin.getBusinessHours.invalidate();
      toast.success(t("set.hoursSaved"));
    },
    onError: (err) => toast.error(err.message),
  });

  const [editingDay, setEditingDay] = useState<number | null>(null);
  const [form, setForm] = useState({
    openTime: "",
    closeTime: "",
    slotDuration: 60,
    maxPerSlot: 1,
    isActive: true,
  });

  const startEdit = (day: any) => {
    setEditingDay(day.dayOfWeek);
    setForm({
      openTime: day.openTime,
      closeTime: day.closeTime,
      slotDuration: day.slotDuration,
      maxPerSlot: day.maxPerSlot,
      isActive: day.isActive,
    });
  };

  const saveEdit = () => {
    if (editingDay === null) return;
    updateHours.mutate({ dayOfWeek: editingDay, ...form });
    setEditingDay(null);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          {t("set.hoursTitle")}
        </CardTitle>
        <CardDescription>
          {t("set.hoursDesc")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {hoursQuery.isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-3">
            {[1, 2, 3, 4, 5, 6, 0].map((dayNum) => {
              const day = hoursQuery.data?.find((d) => d.dayOfWeek === dayNum);
              if (!day) return null;
              const isEditing = editingDay === dayNum;

              return (
                <div
                  key={dayNum}
                  className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border ${
                    day.isActive ? "bg-card" : "bg-muted/50 opacity-70"
                  } ${isEditing ? "ring-2 ring-primary/30" : ""}`}
                >
                  <div className="flex items-center gap-3 min-w-[120px]">
                    <span className="font-medium text-sm w-24">{DAY_LABELS[dayNum as keyof typeof DAY_LABELS]}</span>
                    {!isEditing && (
                      <span className="text-sm text-muted-foreground">
                        {day.isActive
                          ? `${day.openTime} – ${day.closeTime} · ${day.slotDuration} Min. · max. ${day.maxPerSlot}`
                          : t("set.closed")}
                      </span>
                    )}
                  </div>

                  {isEditing ? (
                    <div className="flex flex-wrap items-end gap-3">
                      <div className="flex items-center gap-2">
                        <Label className="text-xs">{t("set.open")}</Label>
                        <Switch checked={form.isActive} onCheckedChange={(v) => setForm({ ...form, isActive: v })} />
                      </div>
                      <div>
                        <Label className="text-xs">{t("set.from")}</Label>
                        <Input type="time" value={form.openTime} onChange={(e) => setForm({ ...form, openTime: e.target.value })} className="w-28 h-8 text-sm" />
                      </div>
                      <div>
                        <Label className="text-xs">{t("set.to")}</Label>
                        <Input type="time" value={form.closeTime} onChange={(e) => setForm({ ...form, closeTime: e.target.value })} className="w-28 h-8 text-sm" />
                      </div>
                      <div>
                        <Label className="text-xs">Min.</Label>
                        <Input type="number" value={form.slotDuration} onChange={(e) => setForm({ ...form, slotDuration: Number(e.target.value) })} className="w-20 h-8 text-sm" min={15} max={120} />
                      </div>
                      <div>
                        <Label className="text-xs">Max/Slot</Label>
                        <Input type="number" value={form.maxPerSlot} onChange={(e) => setForm({ ...form, maxPerSlot: Number(e.target.value) })} className="w-20 h-8 text-sm" min={1} max={20} />
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" onClick={saveEdit} disabled={updateHours.isPending}>
                          <Save className="h-3.5 w-3.5 mr-1" />
                          {t("set.save")}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setEditingDay(null)}>
                          {t("stor.cancel")}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Button size="sm" variant="ghost" onClick={() => startEdit(day)}>
                      {t("cust.edit")}
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Lunch Break Section ────────────────────────────────────────────────────

function LunchBreakSection() {
  const { t } = useI18n();
  const lunchQuery = trpc.admin.getLunchBreak.useQuery();
  const utils = trpc.useUtils();
  const updateLunch = trpc.admin.updateLunchBreak.useMutation({
    onSuccess: () => {
      utils.admin.getLunchBreak.invalidate();
      toast.success(t("set.lunchSaved"));
    },
    onError: (err) => toast.error(err.message),
  });

  const [enabled, setEnabled] = useState(true);
  const [start, setStart] = useState("12:00");
  const [end, setEnd] = useState("13:00");
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (lunchQuery.data) {
      setEnabled(lunchQuery.data.enabled);
      setStart(lunchQuery.data.start);
      setEnd(lunchQuery.data.end);
    }
  }, [lunchQuery.data]);

  const handleSave = () => {
    updateLunch.mutate({ enabled, start, end });
    setHasChanges(false);
  };

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Clock className="h-5 w-5" />
          {t("set.lunchTitle")}
        </CardTitle>
        <CardDescription>
          {t("set.lunchDesc")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {lunchQuery.isLoading ? (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-sm font-medium">{t("set.lunchEnabled")}</Label>
                <p className="text-xs text-muted-foreground">{t("set.lunchDesc")}</p>
              </div>
              <Switch
                checked={enabled}
                onCheckedChange={(v) => { setEnabled(v); setHasChanges(true); }}
              />
            </div>
            {enabled && (
              <div className="flex items-center gap-4">
                <div>
                  <Label className="text-xs">{t("set.from")}</Label>
                  <Input
                    type="time"
                    value={start}
                    onChange={(e) => { setStart(e.target.value); setHasChanges(true); }}
                    className="w-28 h-8 text-sm"
                  />
                </div>
                <div>
                  <Label className="text-xs">{t("set.to")}</Label>
                  <Input
                    type="time"
                    value={end}
                    onChange={(e) => { setEnd(e.target.value); setHasChanges(true); }}
                    className="w-28 h-8 text-sm"
                  />
                </div>
              </div>
            )}
            {hasChanges && (
              <Button size="sm" onClick={handleSave} disabled={updateLunch.isPending}>
                {updateLunch.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5 mr-1" />
                )}
                {t("set.save")}
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Communication Settings Tab ─────────────────────────────────────────────

function CommunicationSettingsTab() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const channelStatus = trpc.config.channelStatus.useQuery();

  // Twilio SMS form
  const [twilioForm, setTwilioForm] = useState({
    account_sid: "",
    auth_token: "",
    phone_number: "",
  });
  const [twilioLoaded, setTwilioLoaded] = useState(false);
  const [showTwilioSecrets, setShowTwilioSecrets] = useState(false);

  // WhatsApp form
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [whatsappLoaded, setWhatsappLoaded] = useState(false);

  // SMTP form
  const [smtpForm, setSmtpForm] = useState({
    host: "",
    port: "587",
    user: "",
    pass: "",
    from_email: "",
    from_name: "Züri Garage",
  });
  const [smtpLoaded, setSmtpLoaded] = useState(false);
  const [showSmtpSecrets, setShowSmtpSecrets] = useState(false);

  // Test phone/email
  const [testPhone, setTestPhone] = useState("");
  const [testEmail, setTestEmail] = useState("");

  // Load existing config
  const twilioConfig = trpc.config.getByPrefix.useQuery({ prefix: "twilio." });
  const smtpConfig = trpc.config.getByPrefix.useQuery({ prefix: "smtp." });

  // Populate forms from loaded config via useEffect to avoid render-phase setState
  useEffect(() => {
    if (twilioConfig.data && !twilioLoaded) {
      const map: Record<string, string> = {};
      twilioConfig.data.forEach((c) => {
        const key = c.configKey.replace("twilio.", "");
        map[key] = c.configValue;
      });
      setTwilioForm({
        account_sid: map.account_sid || "",
        auth_token: map.auth_token || "",
        phone_number: map.phone_number || "",
      });
      if (map.whatsapp_number) setWhatsappNumber(map.whatsapp_number);
      setWhatsappLoaded(true);
      setTwilioLoaded(true);
    }
  }, [twilioConfig.data, twilioLoaded]);

  useEffect(() => {
    if (smtpConfig.data && !smtpLoaded) {
      const map: Record<string, string> = {};
      smtpConfig.data.forEach((c) => {
        const key = c.configKey.replace("smtp.", "");
        map[key] = c.configValue;
      });
      setSmtpForm({
        host: map.host || "",
        port: map.port || "587",
        user: map.user || "",
        pass: map.pass || "",
        from_email: map.from_email || "",
        from_name: map.from_name || "Züri Garage",
      });
      setSmtpLoaded(true);
    }
  }, [smtpConfig.data, smtpLoaded]);

  // Mutations
  const saveBatch = trpc.config.setBatch.useMutation({
    onSuccess: () => {
      utils.config.channelStatus.invalidate();
      utils.config.getByPrefix.invalidate();
      toast.success(t("set.configSaved"));
    },
    onError: (err) => toast.error(err.message),
  });

  const testSms = trpc.config.testSms.useMutation({
    onSuccess: (r) => {
      if (r.success) toast.success(t("set.smsTestOk"));
      else toast.error(r.error || t("set.smsTestFail"));
    },
    onError: (err) => toast.error(err.message),
  });

  const testWhatsApp = trpc.config.testWhatsApp.useMutation({
    onSuccess: (r) => {
      if (r.success) toast.success(t("set.waTestOk"));
      else toast.error(r.error || t("set.waTestFail"));
    },
    onError: (err) => toast.error(err.message),
  });

  const testEmailMut = trpc.config.testEmail.useMutation({
    onSuccess: (r) => {
      if (r.success) toast.success(t("set.emailTestOk"));
      else toast.error(r.error || t("set.emailTestFail"));
    },
    onError: (err) => toast.error(err.message),
  });

  const saveTwilio = () => {
    const entries = [
      { key: "twilio.account_sid", value: twilioForm.account_sid, isSecret: true, description: "Twilio Account SID" },
      { key: "twilio.auth_token", value: twilioForm.auth_token, isSecret: true, description: "Twilio Auth Token" },
      { key: "twilio.phone_number", value: twilioForm.phone_number, isSecret: false, description: "Twilio SMS-Telefonnummer" },
    ].filter((e) => e.value && e.value !== "••••••••");
    if (entries.length === 0) return toast.error(t("set.fillAtLeastOne"));
    saveBatch.mutate({ entries });
  };

  const saveWhatsApp = () => {
    if (!whatsappNumber || whatsappNumber === "••••••••") return toast.error(t("set.enterWaNumber"));
    saveBatch.mutate({
      entries: [{ key: "twilio.whatsapp_number", value: whatsappNumber, isSecret: false, description: "Twilio WhatsApp-Nummer" }],
    });
  };

  const saveSmtp = () => {
    const entries = [
      { key: "smtp.host", value: smtpForm.host, isSecret: false, description: "SMTP-Server Host" },
      { key: "smtp.port", value: smtpForm.port, isSecret: false, description: "SMTP-Server Port" },
      { key: "smtp.user", value: smtpForm.user, isSecret: false, description: "SMTP-Benutzername" },
      { key: "smtp.pass", value: smtpForm.pass, isSecret: true, description: "SMTP-Passwort" },
      { key: "smtp.from_email", value: smtpForm.from_email, isSecret: false, description: "Absender E-Mail" },
      { key: "smtp.from_name", value: smtpForm.from_name, isSecret: false, description: "Absender Name" },
    ].filter((e) => e.value && e.value !== "••••••••");
    if (entries.length === 0) return toast.error(t("set.fillAtLeastOne"));
    saveBatch.mutate({ entries });
  };

  const status = channelStatus.data;

  return (
    <div className="space-y-6">
      {/* Channel Status Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            {t("set.tabComm")} – Status
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="flex items-center gap-3 p-3 rounded-lg border">
              <div className={`p-2 rounded-lg ${status?.sms.configured ? "bg-green-500/10 text-green-600" : "bg-red-500/10 text-red-600"}`}>
                <Phone className="h-4 w-4" />
              </div>
              <div>
                <p className="font-medium text-sm">SMS (Twilio)</p>
                <div className="flex items-center gap-1.5">
                  {status?.sms.configured ? (
                    <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-200 text-xs">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> {t("set.active")}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-red-500/10 text-red-700 border-red-200 text-xs">
                      <XCircle className="h-3 w-3 mr-1" /> {t("set.notConfigured")}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg border">
              <div className={`p-2 rounded-lg ${status?.whatsapp.configured ? "bg-green-500/10 text-green-600" : "bg-amber-500/10 text-amber-600"}`}>
                <MessageCircle className="h-4 w-4" />
              </div>
              <div>
                <p className="font-medium text-sm">WhatsApp</p>
                <div className="flex items-center gap-1.5">
                  {status?.whatsapp.configured ? (
                    <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-200 text-xs">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> {t("set.active")}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-amber-500/10 text-amber-700 border-amber-200 text-xs">
                      <XCircle className="h-3 w-3 mr-1" /> {t("set.notConfigured")}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg border">
              <div className={`p-2 rounded-lg ${status?.email.configured ? "bg-green-500/10 text-green-600" : "bg-red-500/10 text-red-600"}`}>
                <Mail className="h-4 w-4" />
              </div>
              <div>
                <p className="font-medium text-sm">E-Mail (SMTP)</p>
                <div className="flex items-center gap-1.5">
                  {status?.email.configured ? (
                    <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-200 text-xs">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> {t("set.active")}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-red-500/10 text-red-700 border-red-200 text-xs">
                      <XCircle className="h-3 w-3 mr-1" /> {t("set.notConfigured")}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Twilio Setup Guide */}
      <Card className="border-blue-200 bg-blue-50/30 dark:border-blue-900 dark:bg-blue-950/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Info className="h-4 w-4 text-blue-600" />
            {t("set.twilioGuide")}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-3">
          <ol className="list-decimal list-inside space-y-2 text-muted-foreground">
            <li>{t("set.twilioStep1")} <a href="https://www.twilio.com/try-twilio" target="_blank" rel="noopener noreferrer" className="text-primary underline font-medium">twilio.com/try-twilio</a></li>
            <li>{t("set.twilioStep2")} <strong className="text-foreground">Account SID</strong> & <strong className="text-foreground">Auth Token</strong> {t("set.twilioStep2End")} <a href="https://console.twilio.com" target="_blank" rel="noopener noreferrer" className="text-primary underline">Twilio Console</a> {t("set.twilioStep2End2")}</li>
            <li>{t("set.twilioStep3")} <strong className="text-foreground">Phone Numbers → Buy a Number</strong> {t("set.twilioStep3End")}</li>
            <li>{t("set.twilioStep4")} <a href="https://console.twilio.com/us1/develop/sms/try-it-out/whatsapp-learn" target="_blank" rel="noopener noreferrer" className="text-primary underline">WhatsApp Sandbox</a> {t("set.twilioStep4End")}</li>
            <li>{t("set.twilioStep5")}</li>
          </ol>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge variant="outline" className="text-xs bg-green-500/10 text-green-700 border-green-200">{t("set.freeStart")}</Badge>
            <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-700 border-blue-200">~CHF 0.07/SMS (CH)</Badge>
            <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-700 border-purple-200">{t("set.waFreeSandbox")}</Badge>
          </div>
        </CardContent>
      </Card>

      {/* Twilio SMS Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Phone className="h-5 w-5" />
            {t("set.smsConfig")}
          </CardTitle>
          <CardDescription>
            {t("set.smsConfigDesc")}{" "}
            <a href="https://console.twilio.com" target="_blank" rel="noopener noreferrer" className="text-primary underline">
              console.twilio.com
            </a>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Account SID</Label>
              <div className="relative">
                <Input
                  type={showTwilioSecrets ? "text" : "password"}
                  placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  value={twilioForm.account_sid}
                  onChange={(e) => setTwilioForm({ ...twilioForm, account_sid: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Auth Token</Label>
              <Input
                type={showTwilioSecrets ? "text" : "password"}
                placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                value={twilioForm.auth_token}
                onChange={(e) => setTwilioForm({ ...twilioForm, auth_token: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t("set.smsPhone")}</Label>
              <Input
                placeholder="+41xxxxxxxxx"
                value={twilioForm.phone_number}
                onChange={(e) => setTwilioForm({ ...twilioForm, phone_number: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">{t("set.e164Hint")}</p>
            </div>
            <div className="flex items-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowTwilioSecrets(!showTwilioSecrets)}
              >
                {showTwilioSecrets ? <EyeOff className="h-4 w-4 mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
                {showTwilioSecrets ? t("set.hide") : t("set.show")}
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button onClick={saveTwilio} disabled={saveBatch.isPending}>
              {saveBatch.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              {t("set.saveSmsConfig")}
            </Button>
            <div className="flex items-center gap-2">
              <Input
                placeholder="Testnummer z.B. +41791234567"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                className="w-56 h-9"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => testSms.mutate({ testPhone })}
                disabled={testSms.isPending || !testPhone}
              >
                {testSms.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Send className="h-4 w-4 mr-1" />}
                {t("set.testSms")}
              </Button>
            </div>
          </div>

          {/* Regulatory Bundle Note */}
          <div className="mt-4 p-4 rounded-lg border border-amber-200 bg-amber-50">
            <div className="flex items-start gap-3">
              <Info className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-800">{t("set.regBundleTitle")}</p>
                <p className="text-xs text-amber-700 mt-1">
                  {t("set.regBundleDesc")}
                  {t("set.regBundleHint")}
                </p>
                <a
                  href="https://console.twilio.com/us1/develop/phone-numbers/regulatory-compliance/bundles"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-amber-800 underline mt-2 hover:text-amber-900"
                >
                  <ExternalLink className="h-3 w-3" />
                  Regulatory Bundle in Twilio erstellen
                </a>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* WhatsApp Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageCircle className="h-5 w-5" />
            {t("set.waConfig")}
          </CardTitle>
          <CardDescription>
            {t("set.waConfigDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t("set.waNumber")}</Label>
              <Input
                placeholder="+14155238886"
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Twilio Sandbox: +14155238886 | Business: Ihre verifizierte Nummer
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button onClick={saveWhatsApp} disabled={saveBatch.isPending}>
              {saveBatch.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              {t("set.saveWaConfig")}
            </Button>
            <div className="flex items-center gap-2">
              <Input
                placeholder="Testnummer z.B. +41791234567"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                className="w-56 h-9"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => testWhatsApp.mutate({ testPhone })}
                disabled={testWhatsApp.isPending || !testPhone}
              >
                {testWhatsApp.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Send className="h-4 w-4 mr-1" />}
                {t("set.testWa")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* SMTP Setup Guide */}
      <Card className="border-blue-200 bg-blue-50/30 dark:border-blue-900 dark:bg-blue-950/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Info className="h-4 w-4 text-blue-600" />
            {t("set.smtpGuide")}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-3">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 pr-4 font-medium">{t("set.provider")}</th>
                  <th className="text-left py-2 pr-4 font-medium">SMTP-Host</th>
                  <th className="text-left py-2 pr-4 font-medium">Port</th>
                  <th className="text-left py-2 font-medium">{t("set.note")}</th>
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr className="border-b">
                  <td className="py-2 pr-4 font-medium text-foreground">Gmail</td>
                  <td className="py-2 pr-4 font-mono text-xs">smtp.gmail.com</td>
                  <td className="py-2 pr-4">587</td>
                  <td className="py-2"><a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer" className="text-primary underline">{t("set.appPassword")}</a> {t("set.appPwCreate")}</td>
                </tr>
                <tr className="border-b">
                  <td className="py-2 pr-4 font-medium text-foreground">Outlook / Microsoft 365</td>
                  <td className="py-2 pr-4 font-mono text-xs">smtp.office365.com</td>
                  <td className="py-2 pr-4">587</td>
                  <td className="py-2">E-Mail-Adresse als Benutzername</td>
                </tr>
                <tr className="border-b">
                  <td className="py-2 pr-4 font-medium text-foreground">Infomaniak</td>
                  <td className="py-2 pr-4 font-mono text-xs">mail.infomaniak.com</td>
                  <td className="py-2 pr-4">587</td>
                  <td className="py-2">Schweizer Anbieter, DSGVO-konform</td>
                </tr>
                <tr className="border-b">
                  <td className="py-2 pr-4 font-medium text-foreground">Hostpoint</td>
                  <td className="py-2 pr-4 font-mono text-xs">asmtp.mail.hostpoint.ch</td>
                  <td className="py-2 pr-4">587</td>
                  <td className="py-2">Schweizer Hosting-Anbieter</td>
                </tr>
                <tr>
                  <td className="py-2 pr-4 font-medium text-foreground">Eigener Server</td>
                  <td className="py-2 pr-4 font-mono text-xs">Ihr SMTP-Host</td>
                  <td className="py-2 pr-4">587/465</td>
                  <td className="py-2">587 = STARTTLS, 465 = SSL/TLS</td>
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* SMTP Email Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            {t("set.emailConfig")}
          </CardTitle>
          <CardDescription>
            {t("set.emailConfigDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>SMTP-Host</Label>
              <Input
                placeholder="smtp.gmail.com"
                value={smtpForm.host}
                onChange={(e) => setSmtpForm({ ...smtpForm, host: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Port</Label>
              <Input
                placeholder="587"
                value={smtpForm.port}
                onChange={(e) => setSmtpForm({ ...smtpForm, port: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">587 (TLS) oder 465 (SSL)</p>
            </div>
            <div className="space-y-2">
              <Label>{t("set.username")}</Label>
              <Input
                placeholder="info@zuerigarage.ch"
                value={smtpForm.user}
                onChange={(e) => setSmtpForm({ ...smtpForm, user: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>{t("set.password")}</Label>
              <div className="relative">
                <Input
                  type={showSmtpSecrets ? "text" : "password"}
                  placeholder="••••••••"
                  value={smtpForm.pass}
                  onChange={(e) => setSmtpForm({ ...smtpForm, pass: e.target.value })}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                  onClick={() => setShowSmtpSecrets(!showSmtpSecrets)}
                >
                  {showSmtpSecrets ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>{t("set.senderEmail")}</Label>
              <Input
                placeholder="info@zuerigarage.ch"
                value={smtpForm.from_email}
                onChange={(e) => setSmtpForm({ ...smtpForm, from_email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("set.senderName")}</Label>
              <Input
                placeholder="Züri Garage"
                value={smtpForm.from_name}
                onChange={(e) => setSmtpForm({ ...smtpForm, from_name: e.target.value })}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button onClick={saveSmtp} disabled={saveBatch.isPending}>
              {saveBatch.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              {t("set.saveEmailConfig")}
            </Button>
            <div className="flex items-center gap-2">
              <Input
                type="email"
                placeholder="test@example.com"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                className="w-56 h-9"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => testEmailMut.mutate({ testEmail })}
                disabled={testEmailMut.isPending || !testEmail}
              >
                {testEmailMut.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Send className="h-4 w-4 mr-1" />}
                {t("set.testEmail")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Social Media Settings Tab ──────────────────────────────────────────────

function SocialMediaSettingsTab() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const channelStatus = trpc.config.channelStatus.useQuery();

  // Facebook form
  const [fbForm, setFbForm] = useState({
    page_id: "",
    access_token: "",
    page_name: "",
  });
  const [fbLoaded, setFbLoaded] = useState(false);
  const [showFbSecrets, setShowFbSecrets] = useState(false);

  // Instagram form
  const [igForm, setIgForm] = useState({
    business_account_id: "",
    access_token: "",
    account_name: "",
  });
  const [igLoaded, setIgLoaded] = useState(false);
  const [showIgSecrets, setShowIgSecrets] = useState(false);

  // TikTok form
  const [tkForm, setTkForm] = useState({
    access_token: "",
    open_id: "",
    account_name: "",
  });
  const [tkLoaded, setTkLoaded] = useState(false);
  const [showTkSecrets, setShowTkSecrets] = useState(false);

  // Load existing config
  const fbConfig = trpc.config.getByPrefix.useQuery({ prefix: "facebook." });
  const igConfig = trpc.config.getByPrefix.useQuery({ prefix: "instagram." });
  const tkConfig = trpc.config.getByPrefix.useQuery({ prefix: "tiktok." });

  useEffect(() => {
    if (fbConfig.data && !fbLoaded) {
      const map: Record<string, string> = {};
      fbConfig.data.forEach((c) => {
        const key = c.configKey.replace("facebook.", "");
        map[key] = c.configValue;
      });
      setFbForm({
        page_id: map.page_id || "",
        access_token: map.access_token || "",
        page_name: map.page_name || "",
      });
      setFbLoaded(true);
    }
  }, [fbConfig.data, fbLoaded]);

  useEffect(() => {
    if (igConfig.data && !igLoaded) {
      const map: Record<string, string> = {};
      igConfig.data.forEach((c) => {
        const key = c.configKey.replace("instagram.", "");
        map[key] = c.configValue;
      });
      setIgForm({
        business_account_id: map.business_account_id || "",
        access_token: map.access_token || "",
        account_name: map.account_name || "",
      });
      setIgLoaded(true);
    }
  }, [igConfig.data, igLoaded]);

  useEffect(() => {
    if (tkConfig.data && !tkLoaded) {
      const map: Record<string, string> = {};
      tkConfig.data.forEach((c: any) => {
        const key = c.configKey.replace("tiktok.", "");
        map[key] = c.configValue;
      });
      setTkForm({
        access_token: map.access_token || "",
        open_id: map.open_id || "",
        account_name: map.account_name || "",
      });
      setTkLoaded(true);
    }
  }, [tkConfig.data, tkLoaded]);

  const saveBatch = trpc.config.setBatch.useMutation({
    onSuccess: () => {
      utils.config.channelStatus.invalidate();
      utils.config.getByPrefix.invalidate();
      toast.success(t("set.socialConfigSaved"));
    },
    onError: (err) => toast.error(err.message),
  });

  const saveFacebook = () => {
    const entries = [
      { key: "facebook.page_id", value: fbForm.page_id, isSecret: false, description: "Facebook Page ID" },
      { key: "facebook.access_token", value: fbForm.access_token, isSecret: true, description: "Facebook Page Access Token" },
      { key: "facebook.page_name", value: fbForm.page_name, isSecret: false, description: "Facebook Seitenname" },
    ].filter((e) => e.value && e.value !== "••••••••");
    if (entries.length === 0) return toast.error(t("set.fillAtLeastOne"));
    saveBatch.mutate({ entries });
  };

  const saveInstagram = () => {
    const entries = [
      { key: "instagram.business_account_id", value: igForm.business_account_id, isSecret: false, description: "Instagram Business Account ID" },
      { key: "instagram.access_token", value: igForm.access_token, isSecret: true, description: "Instagram Access Token (oder Facebook Token verwenden)" },
      { key: "instagram.account_name", value: igForm.account_name, isSecret: false, description: "Instagram Kontoname" },
    ].filter((e) => e.value && e.value !== "••••••••");
    if (entries.length === 0) return toast.error(t("set.fillAtLeastOne"));
    saveBatch.mutate({ entries });
  };

  const saveTikTok = () => {
    const entries = [
      { key: "tiktok.access_token", value: tkForm.access_token, isSecret: true, description: "TikTok Access Token" },
      { key: "tiktok.open_id", value: tkForm.open_id, isSecret: false, description: "TikTok Open ID" },
      { key: "tiktok.account_name", value: tkForm.account_name, isSecret: false, description: "TikTok Kontoname" },
    ].filter((e) => e.value && e.value !== "••••••••");
    if (entries.length === 0) return toast.error(t("set.fillAtLeastOne"));
    saveBatch.mutate({ entries });
  };

  // Test connection mutations
  const testFb = trpc.config.testFacebook.useMutation({
    onSuccess: (r) => r.success ? toast.success(`${t("set.fbConnected")} ${r.pageName}`) : toast.error(r.error || t("set.connFailed")),
    onError: (err) => toast.error(err.message),
  });
  const testIg = trpc.config.testInstagram.useMutation({
    onSuccess: (r) => r.success ? toast.success(`${t("set.igConnected")} @${r.username}`) : toast.error(r.error || t("set.connFailed")),
    onError: (err) => toast.error(err.message),
  });
  const testTk = trpc.config.testTikTok.useMutation({
    onSuccess: (r) => r.success ? toast.success(`${t("set.tkConnected")} ${r.username}`) : toast.error(r.error || t("set.connFailed")),
    onError: (err) => toast.error(err.message),
  });

  const status = channelStatus.data;

  return (
    <div className="space-y-6">
      {/* Social Media Status Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Share2 className="h-5 w-5" />
            {t("set.socialStatus")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex items-center gap-3 p-3 rounded-lg border">
              <div className={`p-2 rounded-lg ${status?.facebook?.configured ? "bg-green-500/10 text-green-600" : "bg-zinc-500/10 text-zinc-500"}`}>
                <Facebook className="h-4 w-4" />
              </div>
              <div>
                <p className="font-medium text-sm">Facebook</p>
                <div className="flex items-center gap-1.5">
                  {status?.facebook?.configured ? (
                    <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-200 text-xs">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> {t("set.connected")}
                      {status.facebook.pageName && ` · ${status.facebook.pageName}`}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-zinc-500/10 text-zinc-600 border-zinc-200 text-xs">
                      <XCircle className="h-3 w-3 mr-1" /> {t("set.notConnected")}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg border">
              <div className={`p-2 rounded-lg ${status?.instagram?.configured ? "bg-green-500/10 text-green-600" : "bg-zinc-500/10 text-zinc-500"}`}>
                <Instagram className="h-4 w-4" />
              </div>
              <div>
                <p className="font-medium text-sm">Instagram</p>
                <div className="flex items-center gap-1.5">
                  {status?.instagram?.configured ? (
                    <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-200 text-xs">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> {t("set.connected")}
                      {status.instagram.accountName && ` · @${status.instagram.accountName}`}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-zinc-500/10 text-zinc-600 border-zinc-200 text-xs">
                      <XCircle className="h-3 w-3 mr-1" /> {t("set.notConnected")}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg border">
              <div className={`p-2 rounded-lg ${status?.tiktok?.configured ? "bg-green-500/10 text-green-600" : "bg-zinc-500/10 text-zinc-500"}`}>
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.88-2.88 2.89 2.89 0 0 1 2.88-2.88c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.98a8.18 8.18 0 0 0 4.76 1.52V7.05a4.84 4.84 0 0 1-1-.36z"/></svg>
              </div>
              <div>
                <p className="font-medium text-sm">TikTok</p>
                <div className="flex items-center gap-1.5">
                  {status?.tiktok?.configured ? (
                    <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-200 text-xs">
                      <CheckCircle2 className="h-3 w-3 mr-1" /> {t("set.connected")}
                      {status.tiktok.accountName && ` \u00b7 @${status.tiktok.accountName}`}
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-zinc-500/10 text-zinc-600 border-zinc-200 text-xs">
                      <XCircle className="h-3 w-3 mr-1" /> {t("set.notConnected")}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Setup Guide */}
      <Card className="border-purple-200 bg-purple-50/30 dark:border-purple-900 dark:bg-purple-950/20">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Info className="h-4 w-4 text-purple-600" />
            {t("set.fbIgGuideTitle")}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm space-y-4">
          <div className="space-y-3 text-muted-foreground">
            <p className="font-medium text-foreground">{t("set.prerequisites")}</p>
            <ol className="list-decimal list-inside space-y-2">
              <li>{t("set.prereqFbPage")}</li>
              <li>{t("set.prereqIgBiz")}</li>
              <li>{t("set.prereqMetaDev")} <a href="https://developers.facebook.com" target="_blank" rel="noopener noreferrer" className="text-primary underline">developers.facebook.com</a></li>
            </ol>

            <p className="font-medium text-foreground pt-2">{t("set.howToGetCreds")}</p>
            <ol className="list-decimal list-inside space-y-2">
              <li>{t("set.goToGraphApi")} <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noopener noreferrer" className="text-primary underline">Graph API Explorer</a></li>
              <li>{t("set.selectAppClick")} <strong className="text-foreground">"Get Token" → "Get Page Access Token"</strong></li>
              <li>{t("set.selectPermissions")} <code className="bg-muted px-1 rounded text-xs">pages_manage_posts</code>, <code className="bg-muted px-1 rounded text-xs">pages_read_engagement</code>, <code className="bg-muted px-1 rounded text-xs">instagram_basic</code>, <code className="bg-muted px-1 rounded text-xs">instagram_content_publish</code></li>
              <li>{t("set.copyTokenAndId")}</li>
              <li>{t("set.forIgCall")} <code className="bg-muted px-1 rounded text-xs">GET /{"{page-id}"}?fields=instagram_business_account</code> {t("set.toGetIgId")}</li>
            </ol>

            <div className="mt-3 p-3 rounded-lg bg-amber-50 border border-amber-200 dark:bg-amber-950/30 dark:border-amber-800">
              <p className="text-amber-800 dark:text-amber-300 text-xs">
                <strong>{t("set.note")}:</strong> {t("set.tokenExpiry")}{" "}
                <a href="https://developers.facebook.com/docs/pages/access-tokens#get-a-long-lived-page-access-token" target="_blank" rel="noopener noreferrer" className="underline font-medium">
                  Long-Lived Page Access Token
                </a>{" "}
                {t("set.tokenNeverExpires")}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <a href="https://business.facebook.com" target="_blank" rel="noopener noreferrer">
              <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-700 border-blue-200 cursor-pointer hover:bg-blue-500/20">
                <ExternalLink className="h-3 w-3 mr-1" /> Meta Business Suite
              </Badge>
            </a>
            <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noopener noreferrer">
              <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-700 border-purple-200 cursor-pointer hover:bg-purple-500/20">
                <ExternalLink className="h-3 w-3 mr-1" /> Graph API Explorer
              </Badge>
            </a>
          </div>
        </CardContent>
      </Card>

      {/* Facebook Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Facebook className="h-5 w-5" />
            {t("set.fbConfig")}
          </CardTitle>
          <CardDescription>
            {t("set.fbConfigDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t("set.pageNameOpt")}</Label>
              <Input
                placeholder="Züri Garage"
                value={fbForm.page_name}
                onChange={(e) => setFbForm({ ...fbForm, page_name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("set.pageId")}</Label>
              <Input
                placeholder="123456789012345"
                value={fbForm.page_id}
                onChange={(e) => setFbForm({ ...fbForm, page_id: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                {t("set.pageIdHint")}
              </p>
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t("set.pageAccessToken")}</Label>
            <div className="relative">
              <Input
                type={showFbSecrets ? "text" : "password"}
                placeholder="EAAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                value={fbForm.access_token}
                onChange={(e) => setFbForm({ ...fbForm, access_token: e.target.value })}
              />
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                onClick={() => setShowFbSecrets(!showFbSecrets)}
              >
                {showFbSecrets ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("set.generateTokenIn")}{" "}
              <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                Graph API Explorer
              </a>
            </p>
          </div>
          <div className="flex gap-3 pt-2">
            <Button onClick={saveFacebook} disabled={saveBatch.isPending}>
              {saveBatch.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              {t("set.saveFbConfig")}
            </Button>
            <Button variant="outline" onClick={() => testFb.mutate()} disabled={testFb.isPending}>
              {testFb.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
              {t("set.testConnection")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Instagram Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Instagram className="h-5 w-5" />
            {t("set.igConfig")}
          </CardTitle>
          <CardDescription>
            {t("set.igConfigDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t("set.accountNameOpt")}</Label>
              <Input
                placeholder="zuerigarage"
                value={igForm.account_name}
                onChange={(e) => setIgForm({ ...igForm, account_name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("set.igBizAccountId")}</Label>
              <Input
                placeholder="17841400000000000"
                value={igForm.business_account_id}
                onChange={(e) => setIgForm({ ...igForm, business_account_id: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                {t("set.igBizAccountIdHint")}
              </p>
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t("set.igAccessTokenOpt")}</Label>
            <div className="relative">
              <Input
                type={showIgSecrets ? "text" : "password"}
                placeholder="Same token as Facebook"
                value={igForm.access_token}
                onChange={(e) => setIgForm({ ...igForm, access_token: e.target.value })}
              />
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                onClick={() => setShowIgSecrets(!showIgSecrets)}
              >
                {showIgSecrets ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("set.igAccessTokenHint")}
            </p>
          </div>
          <div className="flex gap-3 pt-2">
            <Button onClick={saveInstagram} disabled={saveBatch.isPending}>
              {saveBatch.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              {t("set.saveIgConfig")}
            </Button>
            <Button variant="outline" onClick={() => testIg.mutate()} disabled={testIg.isPending}>
              {testIg.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
              {t("set.testConnection")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* TikTok Configuration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.88-2.88 2.89 2.89 0 0 1 2.88-2.88c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.98a8.18 8.18 0 0 0 4.76 1.52V7.05a4.84 4.84 0 0 1-1-.36z"/></svg>
            {t("set.tkConfig")}
          </CardTitle>
          <CardDescription>
            {t("set.tkConfigDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t("set.accountNameOpt")}</Label>
              <Input
                placeholder="zuerigarage"
                value={tkForm.account_name}
                onChange={(e) => setTkForm({ ...tkForm, account_name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>{t("set.openId")}</Label>
              <Input
                placeholder="_000xxxxxxxxxxxxxxx"
                value={tkForm.open_id}
                onChange={(e) => setTkForm({ ...tkForm, open_id: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                {t("set.openIdHint")}{" "}
                <a href="https://developers.tiktok.com/" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                  TikTok Developer Platform
                </a>
              </p>
            </div>
          </div>
          <div className="space-y-2">
            <Label>{t("set.accessToken")}</Label>
            <div className="relative">
              <Input
                type={showTkSecrets ? "text" : "password"}
                placeholder="act.xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                value={tkForm.access_token}
                onChange={(e) => setTkForm({ ...tkForm, access_token: e.target.value })}
              />
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                onClick={() => setShowTkSecrets(!showTkSecrets)}
              >
                {showTkSecrets ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("set.tkTokenHint")}
            </p>
          </div>
          <div className="flex gap-3 pt-2">
            <Button onClick={saveTikTok} disabled={saveBatch.isPending}>
              {saveBatch.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
              {t("set.saveTkConfig")}
            </Button>
            <Button variant="outline" onClick={() => testTk.mutate()} disabled={testTk.isPending}>
              {testTk.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
              {t("set.testConnection")}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* TikTok Setup Guide */}
      <Card className="border-dashed">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Info className="h-4 w-4" />
            {t("set.tkSetup")}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-3">
          <ol className="list-decimal list-inside space-y-2">
            <li>{t("set.tkStep1")} <a href="https://developers.tiktok.com/" target="_blank" rel="noopener noreferrer" className="text-primary underline">developers.tiktok.com</a> {t("set.tkStep1End")}</li>
            <li>{t("set.tkStep2")}</li>
            <li>{t("set.tkStep3")} <code className="bg-muted px-1 rounded">video.publish</code> & <code className="bg-muted px-1 rounded">video.upload</code></li>
            <li>{t("set.tkStep4")}</li>
          </ol>
          <p className="text-xs">
            <strong>{t("set.note")}:</strong> {t("set.tkNote")}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── iframe Code Tab ────────────────────────────────────────────────────────

function IframeCodeTab() {
  const { t } = useI18n();
  const iframeCode = `<iframe
  src="https://www.zuerigarage.ch/termine"
  width="100%"
  height="800"
  frameborder="0"
  style="border: none; border-radius: 12px; max-width: 680px; margin: 0 auto; display: block;"
  title="Züri Garage - Termin buchen"
></iframe>`;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Code2 className="h-5 w-5" />
          {t("set.iframeTitle")}
        </CardTitle>
        <CardDescription>
          {t("set.iframeDesc")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="relative">
          <pre className="bg-muted/70 rounded-lg p-4 text-sm overflow-x-auto border">
            <code>{iframeCode}</code>
          </pre>
          <Button
            size="sm"
            variant="outline"
            className="absolute top-2 right-2"
            onClick={() => {
              navigator.clipboard.writeText(iframeCode);
              toast.success(t("set.codeCopied"));
            }}
          >
            {t("set.copy")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main Settings Page ─────────────────────────────────────────────────────

function RelaSettingsTab() {
  const { t } = useI18n();
  const relaStatus = trpc.rela.status.useQuery();
  const testConnection = trpc.rela.testConnection.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        toast.success(`${t("set.connSuccess")} ${data.customerName || "OK"}`);
      } else {
        toast.error(`${t("set.connFailedMsg")} ${data.error}`);
      }
    },
    onError: (err) => toast.error(`${t("common.error")}: ${err.message}`),
  });
  const triggerAutoOrder = trpc.rela.triggerAutoOrder.useMutation({
    onSuccess: (data) => {
      if (data.orderedCount > 0) {
        toast.success(`${data.orderedCount} ${t("set.ordersTriggered")}`);
      } else {
        toast.info(t("set.noOrdersNeeded"));
      }
    },
    onError: (err) => toast.error(`${t("common.error")}: ${err.message}`),
  });
  const passwordStatus = trpc.rela.passwordStatus.useQuery();
  const recordPasswordChange = trpc.rela.recordPasswordChange.useMutation({
    onSuccess: () => {
      toast.success(t("set.pwChangedSuccess"));
      passwordStatus.refetch();
    },
    onError: (err) => toast.error(`${t("common.error")}: ${err.message}`),
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Truck className="h-5 w-5 text-orange-500" />
            {t("set.relaSystem")}
          </CardTitle>
          <CardDescription>
            {t("set.relaDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Connection Status */}
          <div className="flex items-center justify-between p-4 rounded-lg border">
            <div className="flex items-center gap-3">
              {relaStatus.data?.configured ? (
                <CheckCircle2 className="h-5 w-5 text-green-500" />
              ) : (
                <XCircle className="h-5 w-5 text-red-500" />
              )}
              <div>
                <p className="font-medium">
                  {relaStatus.data?.configured ? t("set.configured") : t("set.notConfigured")}
                </p>
                {relaStatus.data?.url && (
                  <p className="text-sm text-muted-foreground">{relaStatus.data.url}</p>
                )}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => testConnection.mutate()}
                disabled={!relaStatus.data?.configured || testConnection.isPending}
              >
                {testConnection.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                ) : (
                  <Send className="h-4 w-4 mr-1" />
                )}
                {t("set.testConn")}
              </Button>
            </div>
          </div>

          {/* Credentials Info */}
          <div className="p-4 rounded-lg bg-muted/50 space-y-2">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <Shield className="h-4 w-4" />
              {t("set.credentials")}
            </h4>
            <p className="text-sm text-muted-foreground">
              {t("set.relaCredsInfo")}
            </p>
            <div className="grid grid-cols-3 gap-4 mt-3">
              <div>
                <Label className="text-xs text-muted-foreground">{t("set.url")}</Label>
                <p className="text-sm font-mono">{relaStatus.data?.url || "—"}</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{t("set.username")}</Label>
                <p className="text-sm font-mono">••••••••</p>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{t("set.password")}</Label>
                <p className="text-sm font-mono">••••••••</p>
              </div>
            </div>
          </div>

          {/* Auto-Order Info */}
          <div className="p-4 rounded-lg border space-y-3">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <Clock className="h-4 w-4" />
              {t("set.autoOrder")}
            </h4>
            <p className="text-sm text-muted-foreground">
              {t("set.autoOrderDesc")}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => triggerAutoOrder.mutate()}
                disabled={!relaStatus.data?.configured || triggerAutoOrder.isPending}
              >
                {triggerAutoOrder.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                ) : (
                  <Truck className="h-4 w-4 mr-1" />
                )}
                {t("set.checkAndOrder")}
              </Button>
            </div>
          </div>

          {/* Password Rotation Status */}
          <div className={`p-4 rounded-lg border space-y-3 ${
            passwordStatus.data?.overdue
              ? "border-red-300 bg-red-50 dark:bg-red-950/20"
              : passwordStatus.data?.neverRecorded
                ? "border-amber-300 bg-amber-50 dark:bg-amber-950/20"
                : "border-green-300 bg-green-50 dark:bg-green-950/20"
          }`}>
            <h4 className="text-sm font-medium flex items-center gap-2">
              <KeyRound className="h-4 w-4" />
              {t("set.pwRotation")}
            </h4>
            {passwordStatus.data?.overdue && (
              <div className="flex items-start gap-2 p-3 rounded bg-red-100 dark:bg-red-900/30 border border-red-200 dark:border-red-800">
                <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-red-800 dark:text-red-200 text-sm">
                    {t("set.pwOldDays").replace("{days}", String(passwordStatus.data.daysOld))}
                  </p>
                  <p className="text-sm text-red-700 dark:text-red-300">
                    {t("set.pwRecommend")}
                    {t("set.lastChanged")} {passwordStatus.data.changedAt
                      ? new Date(passwordStatus.data.changedAt).toLocaleDateString("de-CH")
                      : t("set.unknown")}
                  </p>
                </div>
              </div>
            )}
            {passwordStatus.data?.neverRecorded && (
              <div className="flex items-start gap-2 p-3 rounded bg-amber-100 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800">
                <Info className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-amber-800 dark:text-amber-200 text-sm">
                    {t("set.pwAgeNotRecorded")}
                  </p>
                  <p className="text-sm text-amber-700 dark:text-amber-300">
                    {t("set.pwAgeNotRecordedHint")}
                  </p>
                </div>
              </div>
            )}
            {!passwordStatus.data?.overdue && !passwordStatus.data?.neverRecorded && passwordStatus.data?.daysOld !== null && passwordStatus.data?.daysOld !== undefined && (
              <div className="flex items-center gap-2 p-3 rounded bg-green-100 dark:bg-green-900/30">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm text-green-800 dark:text-green-200">
                  {t("set.pwOk").replace("{days}", String(passwordStatus.data?.daysOld))}
                </span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => recordPasswordChange.mutate()}
                disabled={recordPasswordChange.isPending}
              >
                {recordPasswordChange.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-1" />
                ) : (
                  <KeyRound className="h-4 w-4 mr-1" />
                )}
                {t("set.pwChanged")}
              </Button>
              <span className="text-xs text-muted-foreground">
                {t("set.pwChangedHint")}
              </span>
            </div>
          </div>

          {/* Security Status */}
          <div className="p-4 rounded-lg border space-y-3">
            <h4 className="text-sm font-medium flex items-center gap-2">
              <Shield className="h-4 w-4 text-green-600" />
              {t("set.securityStatus")}
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div className="flex items-center gap-2 p-2 rounded bg-green-50 dark:bg-green-950/20">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm">{t("set.secCredServer")}</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded bg-green-50 dark:bg-green-950/20">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm">{t("set.secRateLimit")}</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded bg-green-50 dark:bg-green-950/20">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm">{t("set.secAuditLog")}</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded bg-green-50 dark:bg-green-950/20">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm">{t("set.secInputVal")}</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded bg-green-50 dark:bg-green-950/20">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm">{t("set.secSessionTimeout")}</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded bg-green-50 dark:bg-green-950/20">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <span className="text-sm">{t("set.secErrorNotify")}</span>
              </div>
            </div>
            <div className="mt-3 p-3 rounded bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
              <h5 className="text-sm font-medium flex items-center gap-2 text-amber-800 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4" />
                {t("set.recommendations")}
              </h5>
              <ul className="text-sm text-amber-700 dark:text-amber-300 mt-1 space-y-1 list-disc list-inside">
                <li>{t("set.recIpRestrict")}</li>
                <li>{t("set.recPwChange")}</li>
                <li>{t("set.recAuditCheck")}</li>
              </ul>
            </div>
          </div>

          {/* How it works */}
          <div className="p-4 rounded-lg bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800">
            <h4 className="text-sm font-medium flex items-center gap-2 text-orange-800 dark:text-orange-200">
              <Info className="h-4 w-4" />
              {t("set.howItWorks")}
            </h4>
            <ul className="text-sm text-orange-700 dark:text-orange-300 mt-2 space-y-1 list-disc list-inside">
              <li>{t("set.howStep1")}</li>
              <li>{t("set.howStep2")}</li>
              <li>{t("set.howStep3")}</li>
              <li>{t("set.howStep4")}</li>
              <li>{t("set.howStep5")}</li>
              <li>{t("set.howStep6")}</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function AdminSettings() {
  const { t } = useI18n();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <MessageSquare className="h-6 w-6 text-primary" />
          {t("set.title")}
        </h1>
        <p className="text-muted-foreground mt-1">
          {t("set.subtitle")}
        </p>
      </div>

      <Tabs defaultValue="company" className="w-full">
        <TabsList className="grid w-full grid-cols-6">
          <TabsTrigger value="company" className="flex items-center gap-2">
            <Building className="h-4 w-4" />
            <span className="hidden sm:inline">Firmendaten</span>
            <span className="sm:hidden">Firma</span>
          </TabsTrigger>
          <TabsTrigger value="hours" className="flex items-center gap-2">
            <Clock className="h-4 w-4" />
            <span className="hidden sm:inline">{t("set.tabHours")}</span>
            <span className="sm:hidden">{t("set.tabHoursShort")}</span>
          </TabsTrigger>
          <TabsTrigger value="communication" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            <span className="hidden sm:inline">{t("set.tabComm")}</span>
            <span className="sm:hidden">{t("set.tabCommShort")}</span>
          </TabsTrigger>
          <TabsTrigger value="social" className="flex items-center gap-2">
            <Share2 className="h-4 w-4" />
            <span className="hidden sm:inline">{t("set.tabSocial")}</span>
            <span className="sm:hidden">{t("set.tabSocialShort")}</span>
          </TabsTrigger>
          <TabsTrigger value="embed" className="flex items-center gap-2">
            <Code2 className="h-4 w-4" />
            <span className="hidden sm:inline">{t("set.tabEmbed")}</span>
            <span className="sm:hidden">{t("set.tabEmbedShort")}</span>
          </TabsTrigger>
          <TabsTrigger value="rela" className="flex items-center gap-2">
            <Truck className="h-4 w-4" />
            <span className="hidden sm:inline">{t("set.tabRela")}</span>
            <span className="sm:hidden">{t("set.tabRelaShort")}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="company" className="mt-6">
          <CompanySettingsTab />
        </TabsContent>

        <TabsContent value="hours" className="mt-6">
          <BusinessHoursTab />
          <LunchBreakSection />
        </TabsContent>

        <TabsContent value="communication" className="mt-6">
          <CommunicationSettingsTab />
        </TabsContent>

        <TabsContent value="social" className="mt-6">
          <SocialMediaSettingsTab />
        </TabsContent>

        <TabsContent value="embed" className="mt-6">
          <IframeCodeTab />
        </TabsContent>

        <TabsContent value="rela" className="mt-6">
          <RelaSettingsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
