import { trpc } from "@/lib/trpc";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/_core/hooks/useAuth";
import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import {
  Megaphone, Plus, Send, Eye, Ban, Users, Clock, CheckCircle, XCircle, AlertTriangle,
  Leaf, Snowflake, Mail, MessageSquare, Phone, Instagram, Facebook, Copy, ExternalLink,
  Hash, Image, Calendar, Pencil, Trash2, Globe, Share2, Upload, X, Loader2
} from "lucide-react";

const CAMPAIGN_TYPE_LABELS: Record<string, { label: string; icon: typeof Megaphone }> = {
  saisonwechsel: { label: "camp.campaignType.saisonwechsel", icon: Leaf },
  erinnerung: { label: "camp.campaignType.erinnerung", icon: Clock },
  angebot: { label: "camp.campaignType.angebot", icon: Megaphone },
  individuell: { label: "camp.campaignType.individuell", icon: Megaphone },
};

const AUDIENCE_LABELS: Record<string, string> = {
  alle_einlagerung: "Alle mit Einlagerung",
  sommer_einlagerung: "Sommer-Einlagerung",
  winter_einlagerung: "Winter-Einlagerung",
  alle_kunden: "Alle Kunden",
};

const STATUS_BADGES: Record<string, { label: string; color: string; icon: typeof Clock }> = {
  entwurf: { label: "camp.status.entwurf", color: "bg-zinc-500/10 text-zinc-600", icon: Clock },
  geplant: { label: "camp.status.geplant", color: "bg-blue-500/10 text-blue-600", icon: Clock },
  wird_gesendet: { label: "camp.status.wird_gesendet", color: "bg-yellow-500/10 text-yellow-600", icon: Send },
  abgeschlossen: { label: "camp.status.abgeschlossen", color: "bg-green-500/10 text-green-600", icon: CheckCircle },
  abgebrochen: { label: "camp.status.abgebrochen", color: "bg-red-500/10 text-red-600", icon: XCircle },
};

const SOCIAL_STATUS_BADGES: Record<string, { label: string; color: string }> = {
  entwurf: { label: "camp.status.entwurf", color: "bg-zinc-500/10 text-zinc-600" },
  geplant: { label: "camp.status.geplant", color: "bg-blue-500/10 text-blue-600" },
  veroeffentlicht: { label: "camp.socialStatus.veroeffentlicht", color: "bg-green-500/10 text-green-600" },
};

const CHANNEL_LABELS: Record<string, string> = {
  sms: "SMS",
  whatsapp: "WhatsApp",
  email: "E-Mail",
  beide: "SMS + WhatsApp",
  alle: "SMS + WhatsApp + E-Mail",
};

const SEASON_TEMPLATES = {
  sommer_zu_winter: {
    name: "camp.template.sommer_zu_winter.name",
    type: "saisonwechsel" as const,
    audience: "sommer_einlagerung" as const,
    message: "camp.template.sommer_zu_winter.message",
  },
  winter_zu_sommer: {
    name: "camp.template.winter_zu_sommer.name",
    type: "saisonwechsel" as const,
    audience: "winter_einlagerung" as const,
    message: "camp.template.winter_zu_sommer.message",
  },
};

function copyToClipboard(text: string, label: string, copiedMsg: string) {
  navigator.clipboard.writeText(text).then(
    () => toast.success(`${label} ${copiedMsg}`),
    () => {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      toast.success(`${label} ${copiedMsg}`);
    }
  );
}

export default function AdminCampaigns() {
  const { t } = useI18n();
  const { user } = useAuth();
  const { data: myPerms } = trpc.permissions.mine.useQuery(undefined, {
    refetchInterval: 15_000,
  });
  const isAdmin = user?.role === "admin";
  const canCampaigns = isAdmin || myPerms?.kampagnen_senden === true;

  const [activeTab, setActiveTab] = useState("campaigns");

  // ─── Campaign State ─────────────────────────────────────────────────────
  const [createOpen, setCreateOpen] = useState(false);
  const [sendConfirmId, setSendConfirmId] = useState<number | null>(null);
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState<string>("saisonwechsel");
  const [formChannel, setFormChannel] = useState<string>("sms");
  const [formAudience, setFormAudience] = useState<string>("alle_einlagerung");
  const [formMessage, setFormMessage] = useState("");
  const [formEmailSubject, setFormEmailSubject] = useState("");

  // ─── Social Media State ─────────────────────────────────────────────────
  const [socialCreateOpen, setSocialCreateOpen] = useState(false);
  const [socialEditId, setSocialEditId] = useState<number | null>(null);
  const [socialTitle, setSocialTitle] = useState("");
  const [socialContent, setSocialContent] = useState("");
  const [socialHashtags, setSocialHashtags] = useState("");
  const [socialPlatforms, setSocialPlatforms] = useState<string>("beide");
  const [socialNotes, setSocialNotes] = useState("");
  const [socialImageUrl, setSocialImageUrl] = useState("");
  const [imageUploading, setImageUploading] = useState(false);

  // ─── Queries ────────────────────────────────────────────────────────────
  const { data: campaigns, isLoading, refetch } = trpc.campaigns.list.useQuery();
  const { data: socialPosts, isLoading: socialLoading, refetch: refetchSocial } = trpc.socialMedia.list.useQuery();

  const previewInput = useMemo(() => ({ targetAudience: formAudience as any }), [formAudience]);
  const { data: preview } = trpc.campaigns.preview.useQuery(previewInput);

  // ─── Campaign Mutations ─────────────────────────────────────────────────
  const createMutation = trpc.campaigns.create.useMutation({
    onSuccess: () => {
      toast.success(t("camp.toast.campaignCreated"));
      setCreateOpen(false);
      resetCampaignForm();
      refetch();
    },
    onError: (err) => toast.error(err.message || t("camp.toast.error")),
  });

  const sendMutation = trpc.campaigns.send.useMutation({
    onSuccess: (result) => {
      toast.success(t("camp.toast.campaignSent", { successCount: result.successCount, recipientCount: result.recipientCount }));
      setSendConfirmId(null);
      refetch();
    },
    onError: (err) => toast.error(err.message || t("camp.toast.error")),
  });

  const cancelMutation = trpc.campaigns.cancel.useMutation({
    onSuccess: () => {
      toast.success(t("camp.toast.campaignCancelled"));
      refetch();
    },
    onError: (err) => toast.error(err.message || t("camp.toast.error")),
  });

  // ─── Social Media Mutations ─────────────────────────────────────────────
  const createSocialMutation = trpc.socialMedia.create.useMutation({
    onSuccess: () => {
      toast.success(t("camp.toast.socialPostCreated"));
      setSocialCreateOpen(false);
      resetSocialForm();
      refetchSocial();
    },
    onError: (err) => toast.error(err.message || t("camp.toast.error")),
  });

  const updateSocialMutation = trpc.socialMedia.update.useMutation({
    onSuccess: () => {
      toast.success(t("camp.toast.postUpdated"));
      setSocialEditId(null);
      resetSocialForm();
      refetchSocial();
    },
    onError: (err) => toast.error(err.message || t("camp.toast.error")),
  });

  const deleteSocialMutation = trpc.socialMedia.delete.useMutation({
    onSuccess: () => {
      toast.success(t("camp.toast.postDeleted"));
      refetchSocial();
    },
    onError: (err) => toast.error(err.message || t("camp.toast.error")),
  });

  const publishSocialMutation = trpc.socialMedia.markPublished.useMutation({
    onSuccess: () => {
      toast.success(t("camp.toast.postPublished"));
      refetchSocial();
    },
    onError: (err) => toast.error(err.message || t("camp.toast.error")),
  });

  const uploadImageMutation = trpc.socialMedia.uploadImage.useMutation();

  const apiPublishMutation = trpc.socialMedia.publish.useMutation({
    onSuccess: (data) => {
      const successes = data.results.filter((r) => r.success);
      const failures = data.results.filter((r) => !r.success);
      if (successes.length > 0) {
        toast.success(t("camp.toast.postedSuccessfully", { platforms: successes.map((r) => r.platform).join(", ") }));
      }
      if (failures.length > 0) {
        failures.forEach((r) => toast.error(`${r.platform}: ${r.error}`));
      }
      refetchSocial();
    },
    onError: (err) => toast.error(err.message || t("camp.toast.postingError")),
  });

  // ─── Helpers ────────────────────────────────────────────────────────────
  function resetCampaignForm() {
    setFormName("");
    setFormType("saisonwechsel");
    setFormChannel("sms");
    setFormAudience("alle_einlagerung");
    setFormMessage("");
    setFormEmailSubject("");
  }

  function resetSocialForm() {
    setSocialTitle("");
    setSocialContent("");
    setSocialHashtags("");
    setSocialPlatforms("beide");
    setSocialNotes("");
    setSocialImageUrl("");
  }

  function applyTemplate(key: keyof typeof SEASON_TEMPLATES) {
    const tmpl = SEASON_TEMPLATES[key];
    setFormName(t(tmpl.name as any));
    setFormType(tmpl.type);
    setFormAudience(tmpl.audience);
    setFormMessage(t(tmpl.message as any));
  }

  function openSocialEdit(post: any) {
    setSocialEditId(post.id);
    setSocialTitle(post.title);
    setSocialContent(post.content);
    setSocialHashtags(post.hashtags || "");
    setSocialPlatforms(post.platforms);
    setSocialNotes(post.notes || "");
    setSocialImageUrl(post.imageUrl || "");
    setSocialCreateOpen(true);
  }

  function formatDate(d: string | Date | null) {
    if (!d) return "-";
    return new Date(d).toLocaleDateString("de-CH", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function buildSocialCopyText(post: any) {
    let text = post.content;
    if (post.hashtags) {
      text += "\n\n" + post.hashtags.split(",").map((h: string) => h.trim().startsWith("#") ? h.trim() : `#${h.trim()}`).join(" ");
    }
    return text;
  }

  const showEmailSubject = formChannel === "email" || formChannel === "alle";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Megaphone className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t("camp.title")}</h1>
            <p className="text-sm text-muted-foreground">
              Kampagnen, Werbung und Social-Media-Inhalte verwalten
            </p>
          </div>
        </div>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="campaigns" className="gap-2">
            <Send className="h-4 w-4" />
            {t("camp.tabs.campaigns")}
          </TabsTrigger>
          <TabsTrigger value="social" className="gap-2">
            <Share2 className="h-4 w-4" />
            {t("camp.tabs.socialMedia")}
          </TabsTrigger>
        </TabsList>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* CAMPAIGNS TAB */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="campaigns" className="space-y-4 mt-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">
              SMS, WhatsApp und E-Mail Kampagnen an Ihre Kunden
            </p>
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              {canCampaigns && (
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    {t("camp.campaigns.new")}
                  </Button>
                </DialogTrigger>
              )}
              <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>{t("camp.campaigns.createTitle")}</DialogTitle>
                </DialogHeader>
                <Tabs defaultValue="custom" className="mt-4">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="custom">{t("camp.campaigns.tabs.custom")}</TabsTrigger>
                    <TabsTrigger value="winter">
                      <Snowflake className="h-3 w-3 mr-1" />
                      {t("camp.campaigns.tabs.winter")}
                    </TabsTrigger>
                    <TabsTrigger value="sommer">
                      <Leaf className="h-3 w-3 mr-1" />
                      {t("camp.campaigns.tabs.sommer")}
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="winter" className="mt-4">
                    <Card>
                      <CardContent className="pt-4">
                        <p className="text-sm text-muted-foreground mb-3">
                          Sendet eine Erinnerung an alle Kunden mit eingelagerten Sommerreifen, dass es Zeit für den Winterreifenwechsel ist.
                        </p>
                        <Button onClick={() => applyTemplate("sommer_zu_winter")} variant="outline" className="w-full">
                          {t("camp.campaigns.useTemplate")}
                        </Button>
                      </CardContent>
                    </Card>
                  </TabsContent>
                  <TabsContent value="sommer" className="mt-4">
                    <Card>
                      <CardContent className="pt-4">
                        <p className="text-sm text-muted-foreground mb-3">
                          Sendet eine Erinnerung an alle Kunden mit eingelagerten Winterreifen, dass es Zeit für den Sommerreifenwechsel ist.
                        </p>
                        <Button onClick={() => applyTemplate("winter_zu_sommer")} variant="outline" className="w-full">
                          {t("camp.campaigns.useTemplate")}
                        </Button>
                      </CardContent>
                    </Card>
                  </TabsContent>
                  <TabsContent value="custom" className="mt-4">
                    <p className="text-sm text-muted-foreground">
                      Erstellen Sie eine individuelle Kampagne mit eigener Nachricht.
                    </p>
                  </TabsContent>
                </Tabs>

                <div className="space-y-4 mt-4">
                  <div>
                    <Label>{t("camp.campaigns.form.name")}</Label>
                    <Input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder={t("camp.campaigns.form.namePlaceholder")} />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>{t("camp.campaigns.form.type")}</Label>
                      <Select value={formType} onValueChange={setFormType}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="saisonwechsel">{t("camp.campaignType.saisonwechsel")}</SelectItem>
                          <SelectItem value="erinnerung">{t("camp.campaignType.erinnerung")}</SelectItem>
                          <SelectItem value="angebot">{t("camp.campaignType.angebot")}</SelectItem>
                          <SelectItem value="individuell">{t("camp.campaigns.tabs.custom")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>{t("camp.campaigns.form.channel")}</Label>
                      <Select value={formChannel} onValueChange={setFormChannel}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="sms">
                            <span className="flex items-center gap-2"><Phone className="h-3 w-3" /> SMS</span>
                          </SelectItem>
                          <SelectItem value="whatsapp">
                            <span className="flex items-center gap-2"><MessageSquare className="h-3 w-3" /> WhatsApp</span>
                          </SelectItem>
                          <SelectItem value="email">
                            <span className="flex items-center gap-2"><Mail className="h-3 w-3" /> E-Mail</span>
                          </SelectItem>
                          <SelectItem value="beide">
                            <span className="flex items-center gap-2"><Phone className="h-3 w-3" /> SMS + WhatsApp</span>
                          </SelectItem>
                          <SelectItem value="alle">
                            <span className="flex items-center gap-2"><Globe className="h-3 w-3" /> {t("camp.campaigns.form.allChannels")}</span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {showEmailSubject && (
                    <div>
                      <Label>{t("camp.campaigns.form.emailSubject")}</Label>
                      <Input
                        value={formEmailSubject}
                        onChange={(e) => setFormEmailSubject(e.target.value)}
                        placeholder={t("camp.campaigns.form.emailSubjectPlaceholder")}
                      />
                    </div>
                  )}

                  <div>
                    <Label>{t("camp.campaigns.form.audience")}</Label>
                    <Select value={formAudience} onValueChange={setFormAudience}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="alle_einlagerung">{t("camp.audience.alle_einlagerung")}</SelectItem>
                        <SelectItem value="sommer_einlagerung">{t("camp.audience.sommer_einlagerung")}</SelectItem>
                        <SelectItem value="winter_einlagerung">{t("camp.audience.winter_einlagerung")}</SelectItem>
                        <SelectItem value="alle_kunden">{t("camp.audience.alle_kunden")}</SelectItem>
                      </SelectContent>
                    </Select>
                    {preview && (
                      <p className="text-xs text-muted-foreground mt-1">
                        <Users className="h-3 w-3 inline mr-1" />
                        {t("camp.campaigns.form.recipients", { count: preview.count })}
                      </p>
                    )}
                  </div>
                  <div>
                    <Label>{t("camp.campaigns.form.message")}</Label>
                    <Textarea
                      value={formMessage}
                      onChange={(e) => setFormMessage(e.target.value)}
                      rows={5}
                      placeholder={t("camp.campaigns.form.messagePlaceholder")}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      {t("camp.campaigns.form.placeholders")} {"{kundenname}"}, {"{kontrollschild}"}
                    </p>
                  </div>
                </div>
                <DialogFooter className="mt-4">
                  <Button variant="outline" onClick={() => setCreateOpen(false)}>{t("camp.common.cancel")}</Button>
                  <Button
                    onClick={() => createMutation.mutate({
                      name: formName,
                      campaignType: formType as any,
                      messageContent: formMessage,
                      channel: formChannel as any,
                      targetAudience: formAudience as any,
                      emailSubject: showEmailSubject ? formEmailSubject : undefined,
                    })}
                    disabled={!formName || !formMessage || createMutation.isPending}
                  >
                    {createMutation.isPending ? t("camp.campaigns.form.creating") : t("camp.campaigns.form.create")}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>

          {/* Campaign List */}
          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-24 bg-muted animate-pulse rounded-lg" />
              ))}
            </div>
          ) : !campaigns?.length ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Megaphone className="h-12 w-12 mx-auto mb-4 opacity-30" />
                <p className="text-muted-foreground">{t("camp.campaigns.empty")}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Erstellen Sie Ihre erste Kampagne, um Kunden über den Saisonwechsel zu informieren.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {campaigns.map((c: any) => {
                const statusInfo = STATUS_BADGES[c.status] || STATUS_BADGES.entwurf;
                const typeInfo = CAMPAIGN_TYPE_LABELS[c.campaignType] || CAMPAIGN_TYPE_LABELS.individuell;
                const StatusIcon = statusInfo.icon;

                return (
                  <Card key={c.id} className="hover:shadow-sm transition-shadow">
                    <CardContent className="pt-4 pb-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <h3 className="font-semibold">{c.name}</h3>
                            <Badge variant="outline" className={statusInfo.color}>
                              <StatusIcon className="h-3 w-3 mr-1" />
                              {t(statusInfo.label as any)}
                            </Badge>
                            <Badge variant="secondary">{t(typeInfo.label as any)}</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                            {c.messageContent}
                          </p>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                            <span>{AUDIENCE_LABELS[c.targetAudience] ? t(AUDIENCE_LABELS[c.targetAudience] as any) : c.targetAudience}</span>
                            <span>{t("camp.campaigns.list.channel")} {CHANNEL_LABELS[c.channel] && CHANNEL_LABELS[c.channel].startsWith("camp.") ? t(CHANNEL_LABELS[c.channel] as any) : CHANNEL_LABELS[c.channel] || c.channel}</span>
                            <span>{t("camp.campaigns.list.created")} {formatDate(c.createdAt)}</span>
                            {c.sentAt && <span>{t("camp.campaigns.list.sent")} {formatDate(c.sentAt)}</span>}
                            {c.status === "abgeschlossen" && (
                              <span className="flex items-center gap-1">
                                <CheckCircle className="h-3 w-3 text-green-600" />
                                {c.successCount}/{c.recipientCount}
                                {c.failCount > 0 && (
                                  <span className="text-red-600 ml-1">
                                    <XCircle className="h-3 w-3 inline" /> {c.failCount} {t("camp.campaigns.list.failed")}
                                  </span>
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {(c.status === "entwurf" || c.status === "geplant") && (
                            <>
                              {canCampaigns && (
                                <Button
                                  size="sm"
                                  onClick={() => setSendConfirmId(c.id)}
                                  disabled={sendMutation.isPending}
                                >
                                  <Send className="h-3 w-3 mr-1" />
                                  {t("camp.campaigns.list.send")}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => cancelMutation.mutate({ id: c.id })}
                                disabled={cancelMutation.isPending}
                              >
                                <Ban className="h-3 w-3 mr-1" />
                                {t("camp.common.cancel")}
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════════════════ */}
        {/* SOCIAL MEDIA TAB */}
        {/* ═══════════════════════════════════════════════════════════════════ */}
        <TabsContent value="social" className="space-y-4 mt-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-muted-foreground">
              Inhalte für Instagram und Facebook vorbereiten und mit einem Klick kopieren
            </p>
            <Button onClick={() => { resetSocialForm(); setSocialEditId(null); setSocialCreateOpen(true); }}>
              <Plus className="h-4 w-4 mr-2" />
              {t("camp.social.new")}
            </Button>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-3 gap-3">
            <Card>
              <CardContent className="pt-4 pb-4 text-center">
                <p className="text-2xl font-bold">{socialPosts?.filter((p: any) => p.status === "entwurf").length || 0}</p>
                <p className="text-xs text-muted-foreground">{t("camp.social.drafts")}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4 text-center">
                <p className="text-2xl font-bold">{socialPosts?.filter((p: any) => p.status === "geplant").length || 0}</p>
                <p className="text-xs text-muted-foreground">{t("camp.social.scheduled")}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4 pb-4 text-center">
                <p className="text-2xl font-bold">{socialPosts?.filter((p: any) => p.status === "veroeffentlicht").length || 0}</p>
                <p className="text-xs text-muted-foreground">{t("camp.social.published")}</p>
              </CardContent>
            </Card>
          </div>

          {/* Social Posts List */}
          {socialLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-32 bg-muted animate-pulse rounded-lg" />
              ))}
            </div>
          ) : !socialPosts?.length ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Share2 className="h-12 w-12 mx-auto mb-4 opacity-30" />
                <p className="text-muted-foreground">{t("camp.social.empty")}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Erstellen Sie Ihren ersten Post für Instagram, Facebook oder TikTok.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {socialPosts.map((post: any) => {
                const statusInfo = SOCIAL_STATUS_BADGES[post.status] || SOCIAL_STATUS_BADGES.entwurf;
                const fullText = buildSocialCopyText(post);

                return (
                  <Card key={post.id} className="hover:shadow-sm transition-shadow">
                    <CardContent className="pt-4 pb-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-2">
                            <h3 className="font-semibold">{post.title}</h3>
                            <Badge variant="outline" className={statusInfo.color}>
                              {t(statusInfo.label as any)}
                            </Badge>
                            <div className="flex items-center gap-1">
                              {(post.platforms === "instagram" || post.platforms === "beide" || post.platforms === "alle") && (
                                <Badge variant="secondary" className="gap-1">
                                  <Instagram className="h-3 w-3" /> IG
                                </Badge>
                              )}
                              {(post.platforms === "facebook" || post.platforms === "beide" || post.platforms === "alle") && (
                                <Badge variant="secondary" className="gap-1">
                                  <Facebook className="h-3 w-3" /> FB
                                </Badge>
                              )}
                              {(post.platforms === "tiktok" || post.platforms === "alle") && (
                                <Badge variant="secondary" className="gap-1">
                                  <Share2 className="h-3 w-3" /> TT
                                </Badge>
                              )}
                            </div>
                          </div>

                          {/* Content Preview */}
                          <div className="bg-muted/50 rounded-lg p-3 mb-2">
                            <p className="text-sm whitespace-pre-wrap line-clamp-4">{post.content}</p>
                            {post.hashtags && (
                              <p className="text-sm text-blue-600 mt-2">
                                {post.hashtags.split(",").map((h: string) => h.trim().startsWith("#") ? h.trim() : `#${h.trim()}`).join(" ")}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span>{t("camp.campaigns.list.created")} {formatDate(post.createdAt)}</span>
                            {post.publishedAt && <span>Veröffentlicht: {formatDate(post.publishedAt)}</span>}
                            {post.notes && <span className="italic">{t("camp.social.list.note")} {post.notes}</span>}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-col gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => copyToClipboard(fullText, "Post-Text", t("camp.toast.copied"))}
                            className="gap-1"
                          >
                            <Copy className="h-3 w-3" />
                            {t("camp.social.list.copy")}
                          </Button>
                          {post.status !== "veroeffentlicht" && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => openSocialEdit(post)}
                                className="gap-1"
                              >
                                <Pencil className="h-3 w-3" />
                                {t("camp.social.list.edit")}
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => apiPublishMutation.mutate({ id: post.id })}
                                disabled={apiPublishMutation.isPending}
                                className="gap-1 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white"
                              >
                                <Send className="h-3 w-3" />
                                {apiPublishMutation.isPending ? t("camp.social.list.posting") : t("camp.social.list.postNow")}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => publishSocialMutation.mutate({ id: post.id })}
                                disabled={publishSocialMutation.isPending}
                                className="gap-1"
                              >
                                <CheckCircle className="h-3 w-3" />
                                {t("camp.social.list.markPublished")}
                              </Button>
                            </>
                          )}
                          {post.publishResults && (() => {
                            try {
                              const results = JSON.parse(post.publishResults);
                              return (
                                <div className="mt-2 space-y-1">
                                  {results.map((r: any, i: number) => (
                                    <div key={i} className={`text-xs flex items-center gap-1 ${r.success ? "text-green-600" : "text-red-500"}`}>
                                      {r.success ? <CheckCircle className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                                      {r.platform}: {r.success ? t("camp.social.list.success") : r.error}
                                    </div>
                                  ))}
                                </div>
                              );
                            } catch { return null; }
                          })()}
                          {isAdmin && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-red-600 hover:text-red-700 gap-1"
                              onClick={() => {
                                if (confirm(t("camp.social.list.deleteConfirm"))) {
                                  deleteSocialMutation.mutate({ id: post.id });
                                }
                              }}
                            >
                              <Trash2 className="h-3 w-3" />
                              {t("camp.social.list.delete")}
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* SOCIAL MEDIA CREATE/EDIT DIALOG */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
      <Dialog open={socialCreateOpen} onOpenChange={(open) => { if (!open) { setSocialCreateOpen(false); setSocialEditId(null); } else setSocialCreateOpen(true); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{socialEditId ? t("camp.social.form.editTitle") : t("camp.social.form.createTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            {/* Social Media Vorlagen */}
            <div>
              <Label className="mb-2 block">{t("camp.social.form.useTemplate")}</Label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { title: t("camp.social.template.spring.title"), content: t("camp.social.template.spring.content"), hashtags: "zürigarage, reifenwechsel, frühling, sommerreifen, zürich, autoservice", icon: "\ud83c\udf38" },
                  { title: t("camp.social.template.autumn.title"), content: t("camp.social.template.autumn.content"), hashtags: "zürigarage, winterreifen, reifenwechsel, winter, zürich, sicherheit", icon: "\u2744\ufe0f" },
                  { title: t("camp.social.template.storage.title"), content: t("camp.social.template.storage.content"), hashtags: "zürigarage, reifeneinlagerung, zürich, autoservice, platzsparend", icon: "\ud83c\udfe0" },
                  { title: t("camp.social.template.promo.title"), content: t("camp.social.template.promo.content"), hashtags: "zürigarage, aktion, reifenwechsel, angebot, zürich, sparen", icon: "\ud83d\udea8" },
                  { title: t("camp.social.template.tip.title"), content: t("camp.social.template.tip.content"), hashtags: "zürigarage, reifentipp, reifendruck, spritsparen, z\u00fcrich", icon: "\ud83d\udca1" },
                  { title: t("camp.social.template.review.title"), content: t("camp.social.template.review.content"), hashtags: "z\u00fcrigarage, bewertung, kundenzufriedenheit, z\u00fcrich, danke", icon: "\u2b50" },
                ].map((tpl) => (
                  <button
                    key={tpl.title}
                    type="button"
                    className="text-left p-2 border rounded-md hover:bg-accent/50 transition-colors text-sm"
                    onClick={() => {
                      setSocialTitle(tpl.title);
                      setSocialContent(tpl.content);
                      setSocialHashtags(tpl.hashtags);
                    }}
                  >
                    <span className="font-medium">{tpl.icon} {tpl.title}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label>{t("camp.social.form.title")}</Label>
              <Input
                value={socialTitle}
                onChange={(e) => setSocialTitle(e.target.value)}
                placeholder={t("camp.social.form.titlePlaceholder")}
              />
            </div>
            <div>
              <Label>{t("camp.social.form.platform")}</Label>
              <Select value={socialPlatforms} onValueChange={setSocialPlatforms}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="alle">
                    <span className="flex items-center gap-2"><Globe className="h-3 w-3" /> {t("camp.social.form.allPlatforms")}</span>
                  </SelectItem>
                  <SelectItem value="beide">
                    <span className="flex items-center gap-2"><Globe className="h-3 w-3" /> {t("camp.social.form.igAndFb")}</span>
                  </SelectItem>
                  <SelectItem value="instagram">
                    <span className="flex items-center gap-2"><Instagram className="h-3 w-3" /> {t("camp.social.form.onlyIg")}</span>
                  </SelectItem>
                  <SelectItem value="facebook">
                    <span className="flex items-center gap-2"><Facebook className="h-3 w-3" /> {t("camp.social.form.onlyFb")}</span>
                  </SelectItem>
                  <SelectItem value="tiktok">
                    <span className="flex items-center gap-2"><Share2 className="h-3 w-3" /> {t("camp.social.form.onlyTt")}</span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t("camp.social.form.postText")}</Label>
              <Textarea
                value={socialContent}
                onChange={(e) => setSocialContent(e.target.value)}
                rows={6}
                placeholder={t("camp.social.form.postTextPlaceholder")}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Tipp: Halten Sie den Text kurz und ansprechend. Emojis sind auf Social Media willkommen!
              </p>
            </div>
            <div>
              <Label className="flex items-center gap-1">
                <Hash className="h-3 w-3" /> {t("camp.social.form.hashtags")}
              </Label>
              <Input
                value={socialHashtags}
                onChange={(e) => setSocialHashtags(e.target.value)}
                placeholder={t("camp.social.form.hashtagsPlaceholder")}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Kommagetrennt, ohne #. Wird automatisch formatiert.
              </p>
            </div>
            {/* Image Upload */}
            <div>
              <Label>{t("camp.social.form.image")}</Label>
              {socialImageUrl ? (
                <div className="relative mt-2">
                  <img src={socialImageUrl} alt="Post-Bild" className="w-full max-h-48 object-cover rounded-lg border" />
                  <button
                    type="button"
                    onClick={() => setSocialImageUrl("")}
                    className="absolute top-2 right-2 p-1 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="mt-2">
                  <label className="flex items-center justify-center gap-2 p-4 border-2 border-dashed rounded-lg cursor-pointer hover:border-primary/50 hover:bg-primary/5 transition-colors">
                    {imageUploading ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">{t("camp.social.form.uploading")}</span>
                      </>
                    ) : (
                      <>
                        <Upload className="h-5 w-5 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">{t("camp.social.form.uploadImage")}</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={imageUploading}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 10 * 1024 * 1024) {
                          toast.error(t("camp.social.form.imageTooBig"));
                          return;
                        }
                        setImageUploading(true);
                        try {
                          const reader = new FileReader();
                          reader.onload = async () => {
                            const base64 = (reader.result as string).split(",")[1];
                            try {
                              const result = await uploadImageMutation.mutateAsync({
                                base64,
                                filename: file.name,
                                mimeType: file.type,
                              });
                              setSocialImageUrl(result.url);
                              toast.success(t("camp.social.form.imageUploaded"));
                            } catch (err: any) {
                              toast.error(err.message || t("camp.social.form.uploadError"));
                            } finally {
                              setImageUploading(false);
                            }
                          };
                          reader.readAsDataURL(file);
                        } catch {
                          setImageUploading(false);
                          toast.error(t("camp.social.form.readError"));
                        }
                      }}
                    />
                  </label>
                </div>
              )}
            </div>
            <div>
              <Label>{t("camp.social.form.internalNotes")}</Label>
              <Input
                value={socialNotes}
                onChange={(e) => setSocialNotes(e.target.value)}
                placeholder={t("camp.social.form.internalNotesPlaceholder")}
              />
            </div>

            {/* Live Preview */}
            <div>
              <Label className="mb-2 block">{t("camp.social.form.preview")}</Label>
              <div className="border rounded-lg p-4 bg-white">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-full bg-zinc-900 flex items-center justify-center">
                    <span className="text-white text-xs font-bold">ZG</span>
                  </div>
                  <span className="font-semibold text-sm">zuerigarage</span>
                </div>
                {socialImageUrl && (
                  <img src={socialImageUrl} alt="Preview" className="w-full max-h-40 object-cover rounded-lg mb-3" />
                )}
                <p className="text-sm whitespace-pre-wrap">{socialContent || t("camp.social.form.previewText")}</p>
                {socialHashtags && (
                  <p className="text-sm text-blue-600 mt-2">
                    {socialHashtags.split(",").map((h) => h.trim().startsWith("#") ? h.trim() : `#${h.trim()}`).join(" ")}
                  </p>
                )}
              </div>
            </div>
          </div>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => { setSocialCreateOpen(false); setSocialEditId(null); }}>
              Abbrechen
            </Button>
            {socialEditId ? (
              <Button
                onClick={() => updateSocialMutation.mutate({
                  id: socialEditId,
                  title: socialTitle,
                  content: socialContent,
                  hashtags: socialHashtags || undefined,
                  platforms: socialPlatforms as any,
                  notes: socialNotes || undefined,
                  imageUrl: socialImageUrl || undefined,
                })}
                disabled={!socialTitle || !socialContent || updateSocialMutation.isPending}
              >
                {updateSocialMutation.isPending ? t("camp.social.form.saving") : t("camp.social.form.saveChanges")}
              </Button>
            ) : (
              <Button
                onClick={() => createSocialMutation.mutate({
                  title: socialTitle,
                  content: socialContent,
                  hashtags: socialHashtags || undefined,
                  platforms: socialPlatforms as any,
                  notes: socialNotes || undefined,
                  imageUrl: socialImageUrl || undefined,
                })}
                disabled={!socialTitle || !socialContent || createSocialMutation.isPending}
              >
                {createSocialMutation.isPending ? t("camp.campaigns.form.creating") : t("camp.social.form.createPost")}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Send Confirmation Dialog */}
      <Dialog open={sendConfirmId !== null} onOpenChange={() => setSendConfirmId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              {t("camp.confirm.title")}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {t("camp.confirm.desc")}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendConfirmId(null)}>{t("camp.common.cancel")}</Button>
            <Button
              onClick={() => sendConfirmId && sendMutation.mutate({ id: sendConfirmId })}
              disabled={sendMutation.isPending}
            >
              {sendMutation.isPending ? t("camp.confirm.sending") : t("camp.confirm.sendNow")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
