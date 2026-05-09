import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { useState, useMemo } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  FileText,
  Copy,
  Info,
  MessageSquare,
  Tag,
  ArrowUpDown,
  Eye,
  Mail,
  Phone,
  Globe,
  MessageCircle,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

// ─── Main Component ─────────────────────────────────────────────────────────

export default function AdminTemplates() {
  const { t } = useI18n();
  const utils = trpc.useUtils();
  const { data: templates, isLoading } = trpc.messageTemplates.list.useQuery();

  const CHANNEL_OPTIONS = [
    { value: "alle", label: t("tmpl.channels.all"), icon: Globe, color: "bg-gray-500/10 text-gray-700" },
    { value: "sms", label: t("tmpl.channels.sms"), icon: Phone, color: "bg-blue-500/10 text-blue-700" },
    { value: "whatsapp", label: t("tmpl.channels.whatsapp"), icon: MessageCircle, color: "bg-green-500/10 text-green-700" },
    { value: "email", label: t("tmpl.channels.email"), icon: Mail, color: "bg-indigo-500/10 text-indigo-700" },
  ];

  const PLACEHOLDERS = [
    { key: "{kundenname}", label: t("tmpl.placeholders.customerName"), example: "Hans Müller", description: t("tmpl.placeholders.customerNameDesc") },
    { key: "{kontrollschild}", label: t("tmpl.placeholders.licensePlate"), example: "ZH 123456", description: t("tmpl.placeholders.licensePlateDesc") },
    { key: "{datum}", label: t("tmpl.placeholders.todayDate"), example: "16.04.2026", description: t("tmpl.placeholders.todayDateDesc") },
    { key: "{uhrzeit}", label: t("tmpl.placeholders.currentTime"), example: "14:30", description: t("tmpl.placeholders.currentTimeDesc") },
    { key: "{termin_datum}", label: t("tmpl.placeholders.apptDate"), example: "Montag, 20. April 2026", description: t("tmpl.placeholders.apptDateDesc") },
    { key: "{termin_zeit}", label: t("tmpl.placeholders.apptTime"), example: "09:00", description: t("tmpl.placeholders.apptTimeDesc") },
    { key: "{tresor_code}", label: t("tmpl.placeholders.safeCode"), example: "1234", description: t("tmpl.placeholders.safeCodeDesc") },
    { key: "{fahrzeug}", label: t("tmpl.placeholders.vehicleType"), example: "VW Golf", description: t("tmpl.placeholders.vehicleTypeDesc") },
    { key: "{service}", label: t("tmpl.placeholders.serviceType"), example: "Reifenmontage", description: t("tmpl.placeholders.serviceTypeDesc") },
  ];

  const CATEGORIES = [
    { value: "abholung", label: t("tmpl.categories.pickup") },
    { value: "erinnerung", label: t("tmpl.categories.reminder") },
    { value: "kommunikation", label: t("tmpl.categories.communication") },
    { value: "einlagerung", label: t("tmpl.categories.storage") },
    { value: "allgemein", label: t("tmpl.categories.general") },
  ];

  function replacePlaceholdersPreview(template: string): string {
    let result = template;
    PLACEHOLDERS.forEach((p) => {
      result = result.replace(new RegExp(p.key.replace(/[{}]/g, "\\$&"), "gi"), p.example);
    });
    return result;
  }

  // Dialog state
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<{
    id: number;
    name: string;
    content: string;
    category: string;
    sortOrder: number;
  } | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: number; name: string } | null>(null);
  const [showPreview, setShowPreview] = useState<string | null>(null);

  // Form state
  const [formName, setFormName] = useState("");
  const [formContent, setFormContent] = useState("");
  const [formCategory, setFormCategory] = useState("allgemein");
  const [formChannel, setFormChannel] = useState<"sms" | "whatsapp" | "email" | "alle">("alle");
  const [formEmailSubject, setFormEmailSubject] = useState("");
  const [formSortOrder, setFormSortOrder] = useState(0);

  // Mutations
  const createTemplate = trpc.messageTemplates.create.useMutation({
    onSuccess: () => {
      utils.messageTemplates.list.invalidate();
      toast.success(t("tmpl.toast.created"));
      resetForm();
      setShowCreateDialog(false);
    },
    onError: (err) => toast.error(err.message),
  });

  const updateTemplate = trpc.messageTemplates.update.useMutation({
    onSuccess: () => {
      utils.messageTemplates.list.invalidate();
      toast.success(t("tmpl.toast.updated"));
      resetForm();
      setEditingTemplate(null);
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteTemplate = trpc.messageTemplates.delete.useMutation({
    onSuccess: () => {
      utils.messageTemplates.list.invalidate();
      toast.success(t("tmpl.toast.deleted"));
      setDeleteConfirm(null);
    },
    onError: (err) => toast.error(err.message),
  });

  function resetForm() {
    setFormName("");
    setFormContent("");
    setFormCategory("allgemein");
    setFormChannel("alle");
    setFormEmailSubject("");
    setFormSortOrder(0);
  }

  function openEdit(tData: any) {
    setFormName(tData.name);
    setFormContent(tData.content);
    setFormCategory(tData.category);
    setFormChannel(tData.channel || "alle");
    setFormEmailSubject(tData.emailSubject || "");
    setFormSortOrder(tData.sortOrder);
    setEditingTemplate(tData);
  }

  function handleSave() {
    if (!formName.trim() || !formContent.trim()) {
      toast.error(t("tmpl.toast.nameContentRequired"));
      return;
    }
    if (editingTemplate) {
      updateTemplate.mutate({
        id: editingTemplate.id,
        name: formName.trim(),
        content: formContent.trim(),
        category: formCategory,
        channel: formChannel,
        emailSubject: formChannel === "email" ? formEmailSubject.trim() || null : null,
        sortOrder: formSortOrder,
      });
    } else {
      createTemplate.mutate({
        name: formName.trim(),
        content: formContent.trim(),
        category: formCategory,
        channel: formChannel,
        emailSubject: formChannel === "email" ? formEmailSubject.trim() || undefined : undefined,
        sortOrder: formSortOrder,
      });
    }
  }

  function insertPlaceholder(placeholder: string) {
    setFormContent((prev) => prev + placeholder);
  }

  // Group templates by category
  const templatesByCategory = useMemo(() => {
    if (!templates) return {};
    const grouped: Record<string, typeof templates> = {};
    templates.forEach((tData) => {
      if (!grouped[tData.category]) grouped[tData.category] = [];
      grouped[tData.category].push(tData);
    });
    return grouped;
  }, [templates]);

  const categoryLabel = (cat: string) =>
    CATEGORIES.find((c) => c.value === cat)?.label || cat;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("tmpl.title")}</h1>
          <p className="text-muted-foreground">
            {t("tmpl.description")}
          </p>
        </div>
        <Button onClick={() => { resetForm(); setShowCreateDialog(true); }}>
          <Plus className="h-4 w-4 mr-2" />
          {t("tmpl.newTemplate")}
        </Button>
      </div>

      {/* Placeholder Reference Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Info className="h-4 w-4" />
            {t("tmpl.availablePlaceholders")}
          </CardTitle>
          <CardDescription>
            {t("tmpl.placeholdersDesc")}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {PLACEHOLDERS.map((p) => (
              <div
                key={p.key}
                className="flex items-center gap-2 p-2 rounded-md bg-muted/50 text-sm"
              >
                <code className="bg-primary/10 text-primary px-1.5 py-0.5 rounded text-xs font-mono">
                  {p.key}
                </code>
                <span className="text-muted-foreground truncate">{p.description}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Templates List */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
        </div>
      ) : !templates?.length ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <FileText className="h-12 w-12 text-muted-foreground/40 mb-4" />
            <h3 className="text-lg font-semibold">{t("tmpl.noTemplates")}</h3>
            <p className="text-muted-foreground mt-1">
              {t("tmpl.createFirstTemplateDesc")}
            </p>
            <Button className="mt-4" onClick={() => { resetForm(); setShowCreateDialog(true); }}>
              <Plus className="h-4 w-4 mr-2" />
              {t("tmpl.createFirstTemplate")}
            </Button>
          </CardContent>
        </Card>
      ) : (
        Object.entries(templatesByCategory).map(([category, categoryTemplates]) => (
          <Card key={category}>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Tag className="h-4 w-4" />
                {categoryLabel(category)}
                <Badge variant="secondary" className="ml-1">{categoryTemplates.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("tmpl.table.name")}</TableHead>
                    <TableHead className="hidden sm:table-cell w-24">{t("tmpl.table.channel")}</TableHead>
                    <TableHead className="hidden md:table-cell">{t("tmpl.table.contentPreview")}</TableHead>
                    <TableHead className="w-16 text-center">
                      <ArrowUpDown className="h-3.5 w-3.5 mx-auto" />
                    </TableHead>
                    <TableHead className="w-24 text-right">{t("tmpl.table.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categoryTemplates
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((tData) => (
                      <TableRow key={tData.id}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <MessageSquare className="h-4 w-4 text-muted-foreground" />
                            {tData.name}
                            {tData.isDefault && (
                              <Badge variant="outline" className="text-xs">{t("tmpl.badge.default")}</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          {(() => {
                            const ch = CHANNEL_OPTIONS.find(c => c.value === (tData as any).channel) || CHANNEL_OPTIONS[0];
                            const Icon = ch.icon;
                            return (
                              <Badge variant="outline" className={`text-xs ${ch.color}`}>
                                <Icon className="h-3 w-3 mr-1" />
                                {ch.label.replace(t("tmpl.channels.only") + " ", "")}
                              </Badge>
                            );
                          })()}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-muted-foreground text-sm max-w-md truncate">
                          {tData.content.substring(0, 80)}{tData.content.length > 80 ? "..." : ""}
                        </TableCell>
                        <TableCell className="text-center text-muted-foreground text-sm">
                          {tData.sortOrder}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => setShowPreview(tData.content)}
                              title={t("tmpl.actions.preview")}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              onClick={() => openEdit(tData)}
                              title={t("tmpl.actions.edit")}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={() => setDeleteConfirm({ id: tData.id, name: tData.name })}
                              title={t("tmpl.actions.delete")}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))
      )}

      {/* Create/Edit Dialog */}
      <Dialog
        open={showCreateDialog || !!editingTemplate}
        onOpenChange={(open) => {
          if (!open) {
            setShowCreateDialog(false);
            setEditingTemplate(null);
            resetForm();
          }
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTemplate ? t("tmpl.dialog.editTitle") : t("tmpl.dialog.createTitle")}
            </DialogTitle>
            <DialogDescription>
              {t("tmpl.dialog.description")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Name */}
            <div className="space-y-2">
              <Label htmlFor="template-name">{t("tmpl.form.name")}</Label>
              <Input
                id="template-name"
                placeholder={t("tmpl.form.namePlaceholder")}
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
              />
            </div>

            {/* Category, Channel & Sort Order */}
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>{t("tmpl.form.category")}</Label>
                <Select value={formCategory} onValueChange={setFormCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("tmpl.form.channel")}</Label>
                <Select value={formChannel} onValueChange={(v) => setFormChannel(v as any)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CHANNEL_OPTIONS.map((c) => (
                      <SelectItem key={c.value} value={c.value}>
                        <span className="flex items-center gap-2">
                          <c.icon className="h-3 w-3" />
                          {c.label}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sort-order">{t("tmpl.form.sortOrder")}</Label>
                <Input
                  id="sort-order"
                  type="number"
                  value={formSortOrder}
                  onChange={(e) => setFormSortOrder(Number(e.target.value))}
                  min={0}
                />
              </div>
            </div>

            {/* Email Subject (only for email channel) */}
            {formChannel === "email" && (
              <div className="space-y-2">
                <Label htmlFor="email-subject">{t("tmpl.form.emailSubject")}</Label>
                <Input
                  id="email-subject"
                  placeholder={t("tmpl.form.emailSubjectPlaceholder")}
                  value={formEmailSubject}
                  onChange={(e) => setFormEmailSubject(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  {t("tmpl.form.emailSubjectHint")}
                </p>
              </div>
            )}

            {/* Placeholder Buttons */}
            <div className="space-y-2">
              <Label>{t("tmpl.form.insertPlaceholder")}</Label>
              <div className="flex flex-wrap gap-1.5">
                {PLACEHOLDERS.map((p) => (
                  <Button
                    key={p.key}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="text-xs h-7"
                    onClick={() => insertPlaceholder(p.key)}
                    title={p.description}
                  >
                    <Copy className="h-3 w-3 mr-1" />
                    {p.label}
                  </Button>
                ))}
              </div>
            </div>

            {/* Content */}
            <div className="space-y-2">
              <Label htmlFor="template-content">{t("tmpl.form.messageContent")}</Label>
              <Textarea
                id="template-content"
                placeholder={t("tmpl.form.messageContentPlaceholder")}
                value={formContent}
                onChange={(e) => setFormContent(e.target.value)}
                rows={6}
                className="font-mono text-sm"
              />
              <p className="text-xs text-muted-foreground">
                {t("tmpl.form.messageContentHint")}
              </p>
            </div>

            {/* Live Preview */}
            {formContent && (
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Eye className="h-3.5 w-3.5" />
                  {t("tmpl.form.preview")}
                </Label>
                <div className="p-3 rounded-md bg-muted/50 text-sm whitespace-pre-wrap border">
                  {replacePlaceholdersPreview(formContent)}
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowCreateDialog(false);
                setEditingTemplate(null);
                resetForm();
              }}
            >
              {t("tmpl.dialog.cancel")}
            </Button>
            <Button
              onClick={handleSave}
              disabled={createTemplate.isPending || updateTemplate.isPending}
            >
              {(createTemplate.isPending || updateTemplate.isPending) && (
                <div className="animate-spin h-4 w-4 border-2 border-current border-t-transparent rounded-full mr-2" />
              )}
              {editingTemplate ? t("tmpl.dialog.save") : t("tmpl.dialog.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={!!showPreview} onOpenChange={(open) => !open && setShowPreview(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("tmpl.previewDialog.title")}</DialogTitle>
          </DialogHeader>
          <div className="p-4 rounded-md bg-muted/50 text-sm whitespace-pre-wrap border">
            {showPreview && replacePlaceholdersPreview(showPreview)}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPreview(null)}>
              {t("tmpl.previewDialog.close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("tmpl.deleteDialog.title")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("tmpl.deleteDialog.description1")} <strong>"{deleteConfirm?.name}"</strong> {t("tmpl.deleteDialog.description2")}
              <br />
              {t("tmpl.deleteDialog.warning")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("tmpl.deleteDialog.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteConfirm && deleteTemplate.mutate({ id: deleteConfirm.id })}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t("tmpl.deleteDialog.confirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
