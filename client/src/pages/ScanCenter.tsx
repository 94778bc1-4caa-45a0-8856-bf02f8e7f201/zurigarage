import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Archive, BarChart3, CheckCircle2, Download, FileSearch, FileText, Filter, Loader2, Search, ShieldAlert, UploadCloud } from "lucide-react";
import type { ReactNode } from "react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useLocation } from "wouter";

type ViewMode = "upload" | "manual" | "archive" | "reporting";
type DocumentType = "auftrag" | "lieferschein" | "ras" | "beleg" | "unbekannt";
type PaymentStatus = "nicht_relevant" | "unbekannt" | "offen" | "bezahlt" | "ueberfaellig";
type LineItemCategory = "parts" | "tires" | "labor" | "fluids" | "other";

type LineItem = {
  description: string;
  quantity: number;
  unit: string | null;
  unitPriceCents: number;
  totalCents: number;
  category: LineItemCategory;
  supplierArticleNumber: string | null;
  oeNumber: string | null;
};

type ManualForm = {
  id: number;
  documentType: Exclude<DocumentType, "unbekannt">;
  orderNumber: string;
  invoiceNumber: string;
  rasNumber: string;
  customerName: string;
  licensePlate: string;
  documentDate: string;
  supplierName: string;
  paymentStatus: PaymentStatus;
  paymentReference: string;
  amountTotal: string;
  amountParts: string;
  amountTires: string;
  amountLabor: string;
  amountFluids: string;
  purchaseAmount: string;
  lineItemsText: string;
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Datei konnte nicht gelesen werden."));
    reader.readAsDataURL(file);
  });
}

function currentView(location: string): ViewMode {
  if (location === "/termine/dashboard/scans/manual") return "manual";
  if (location === "/termine/dashboard/scans/archive") return "archive";
  if (location === "/termine/dashboard/scans/reporting") return "reporting";
  return "upload";
}

function typeLabel(type: DocumentType | string) {
  if (type === "auftrag") return "Auftrag";
  if (type === "lieferschein") return "Lieferschein";
  if (type === "ras") return "RAS Reifeneinlagerung";
  if (type === "beleg") return "Beleg/Rechnung";
  return "Unbekannt";
}

function paymentLabel(status: PaymentStatus | string | null | undefined) {
  if (status === "bezahlt") return "Bezahlt";
  if (status === "offen") return "Offen";
  if (status === "ueberfaellig") return "Überfällig";
  if (status === "unbekannt") return "Unbekannt";
  return "Nicht relevant";
}

function formatDateTime(value: unknown) {
  if (!value) return "-";
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("de-CH", { dateStyle: "medium", timeStyle: "short" });
}

function formatMoney(cents: number | null | undefined) {
  return new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" }).format((cents ?? 0) / 100);
}

function parseMoneyToCents(value: string) {
  const normalized = value.replace("'", "").replace(",", ".").replace(/[^0-9.-]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.max(0, Math.round(parsed * 100)) : 0;
}

function centsToInput(value: number | null | undefined) {
  return ((value ?? 0) / 100).toFixed(2);
}

function parseLineItemsJson(value: string | null | undefined): LineItem[] {
  if (!value?.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(item => item && typeof item.description === "string") : [];
  } catch {
    return [];
  }
}

function lineItemsToManualText(value: string | null | undefined) {
  return parseLineItemsJson(value)
    .map(item => [item.description, item.quantity || 1, centsToInput(item.totalCents), item.category, item.supplierArticleNumber ?? "", item.oeNumber ?? ""].join(" | "))
    .join("\n");
}

function parseManualLineItems(value: string): LineItem[] {
  return value
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const [description = "", quantity = "1", total = "0", category = "other", supplierArticleNumber = "", oeNumber = ""] = line.split("|").map(part => part.trim());
      const normalizedCategory = ["parts", "tires", "labor", "fluids", "other"].includes(category) ? category as LineItemCategory : "other";
      return {
        description,
        quantity: Math.max(0, Number(quantity.replace(",", ".")) || 1),
        unit: null,
        unitPriceCents: 0,
        totalCents: parseMoneyToCents(total),
        category: normalizedCategory,
        supplierArticleNumber: supplierArticleNumber || null,
        oeNumber: oeNumber || null,
      };
    })
    .filter(item => item.description && item.totalCents >= 0);
}

function lineItemCategoryLabel(category: string) {
  if (category === "parts") return "Teile";
  if (category === "tires") return "Reifen";
  if (category === "labor") return "Arbeit";
  if (category === "fluids") return "Flüssigkeit";
  return "Sonstiges";
}

function statusBadge(status: string) {
  if (status === "archiviert") {
    return <Badge className="bg-emerald-600 text-white hover:bg-emerald-600">Archiviert</Badge>;
  }
  return <Badge className="bg-amber-500 text-white hover:bg-amber-500">Manuelle Kontrolle</Badge>;
}

function paymentBadge(status: string | null | undefined) {
  if (status === "bezahlt") return <Badge className="bg-emerald-700 text-white hover:bg-emerald-700">Bezahlt</Badge>;
  if (status === "offen") return <Badge className="bg-sky-700 text-white hover:bg-sky-700">Offen</Badge>;
  if (status === "ueberfaellig") return <Badge className="bg-red-700 text-white hover:bg-red-700">Überfällig</Badge>;
  if (status === "unbekannt") return <Badge className="bg-orange-500 text-white hover:bg-orange-500">Zahlung prüfen</Badge>;
  return null;
}

function supplierBadge(document: any) {
  if (document.documentType !== "lieferschein") return null;
  if (document.supplierVerificationStatus === "verifiziert") {
    return <Badge className="bg-sky-700 text-white hover:bg-sky-700">Lieferant verifiziert</Badge>;
  }
  if (document.supplierVerificationStatus === "unsicher") {
    return <Badge className="bg-orange-500 text-white hover:bg-orange-500">Lieferant unsicher</Badge>;
  }
  return <Badge variant="outline">Lieferant unbekannt</Badge>;
}

function buildManualForm(document: any): ManualForm {
  const detectedType = ["auftrag", "lieferschein", "ras", "beleg"].includes(document.documentType)
    ? document.documentType
    : "auftrag";
  return {
    id: document.id,
    documentType: detectedType,
    orderNumber: document.orderNumber ?? "",
    invoiceNumber: document.invoiceNumber ?? "",
    rasNumber: document.rasNumber ?? "",
    customerName: document.customerName ?? "",
    licensePlate: document.licensePlate ?? "",
    documentDate: document.documentDate ?? "",
    supplierName: document.supplierName ?? "",
    paymentStatus: document.paymentStatus ?? "nicht_relevant",
    paymentReference: document.paymentReference ?? "",
    amountTotal: centsToInput(document.amountTotalCents),
    amountParts: centsToInput(document.amountPartsCents),
    amountTires: centsToInput(document.amountTiresCents),
    amountLabor: centsToInput(document.amountLaborCents),
    amountFluids: centsToInput(document.amountFluidsCents),
    purchaseAmount: centsToInput(document.purchaseAmountCents),
    lineItemsText: lineItemsToManualText(document.lineItemsJson),
  };
}

export default function ScanCenter() {
  const [location] = useLocation();
  const view = currentView(location);
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingName, setUploadingName] = useState<string | null>(null);
  const [manualForm, setManualForm] = useState<ManualForm | null>(null);
  const [filters, setFilters] = useState({
    documentType: "",
    paymentStatus: "",
    orderNumber: "",
    invoiceNumber: "",
    rasNumber: "",
    licensePlate: "",
    supplierName: "",
    search: "",
    dateFrom: "",
    dateTo: "",
  });

  const canViewFinancials = user?.role === "admin" || user?.role === "buchhalter" || user?.role === "geschaeftsfuehrer";
  const utils = trpc.useUtils();
  const listInput = useMemo(() => {
    const base: Record<string, string> = {};
    if (view === "manual") base.status = "manuelle_kontrolle";
    if (view === "archive") base.status = "archiviert";
    if ((view === "archive" || view === "reporting") && filters.documentType) base.documentType = filters.documentType;
    if ((view === "archive" || view === "reporting") && filters.paymentStatus) base.paymentStatus = filters.paymentStatus;
    if ((view === "archive" || view === "reporting") && filters.orderNumber.trim()) base.orderNumber = filters.orderNumber.trim();
    if ((view === "archive" || view === "reporting") && filters.invoiceNumber.trim()) base.invoiceNumber = filters.invoiceNumber.trim();
    if ((view === "archive" || view === "reporting") && filters.rasNumber.trim()) base.rasNumber = filters.rasNumber.trim();
    if ((view === "archive" || view === "reporting") && filters.licensePlate.trim()) base.licensePlate = filters.licensePlate.trim();
    if ((view === "archive" || view === "reporting") && filters.supplierName.trim()) base.supplierName = filters.supplierName.trim();
    if ((view === "archive" || view === "reporting") && filters.search.trim()) base.search = filters.search.trim();
    if ((view === "archive" || view === "reporting") && filters.dateFrom) base.dateFrom = filters.dateFrom;
    if ((view === "archive" || view === "reporting") && filters.dateTo) base.dateTo = filters.dateTo;
    return base;
  }, [filters, view]);

  const { data: documents = [], isLoading } = trpc.documents.list.useQuery(listInput);
  const { data: report } = trpc.documents.reportingSummary.useQuery(listInput, { enabled: view === "reporting" && canViewFinancials });

  const uploadMutation = trpc.documents.upload.useMutation({
    onSuccess: async result => {
      await utils.documents.list.invalidate();
      await utils.documents.listByOrder.invalidate();
      await utils.documents.reportingSummary.invalidate();
      const doc = result.document;
      if (doc?.status === "archiviert") {
        toast.success("Dokument automatisch archiviert", { description: doc.downloadFileName });
      } else {
        toast.warning("Manuelle Kontrolle erforderlich", { description: doc?.downloadFileName ?? "Bitte Felder prüfen." });
      }
    },
    onError: error => toast.error("Upload fehlgeschlagen", { description: error.message }),
  });

  const updateMutation = trpc.documents.updateManualReview.useMutation({
    onSuccess: async result => {
      await utils.documents.list.invalidate();
      await utils.documents.listByOrder.invalidate();
      await utils.documents.reportingSummary.invalidate();
      setManualForm(null);
      if (result.document?.status === "archiviert") {
        toast.success("Manuelle Kontrolle abgeschlossen", { description: result.document.downloadFileName });
      } else {
        toast.warning("Dokument braucht weiterhin Kontrolle");
      }
    },
    onError: error => toast.error("Korrektur konnte nicht gespeichert werden", { description: error.message }),
  });

  async function handleFiles(files: FileList | File[]) {
    const selected = Array.from(files);
    if (selected.length === 0) return;

    for (const file of selected) {
      setUploadingName(file.name);
      try {
        const base64 = await readFileAsDataUrl(file);
        await uploadMutation.mutateAsync({
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          size: file.size,
          base64,
          origin: window.location.origin,
        });
      } finally {
        setUploadingName(null);
      }
    }
  }

  function saveManualForm() {
    if (!manualForm) return;
    updateMutation.mutate({
      id: manualForm.id,
      documentType: manualForm.documentType,
      orderNumber: manualForm.orderNumber,
      invoiceNumber: manualForm.invoiceNumber,
      rasNumber: manualForm.rasNumber,
      customerName: manualForm.customerName,
      licensePlate: manualForm.licensePlate,
      documentDate: manualForm.documentDate,
      supplierName: manualForm.supplierName,
      paymentStatus: manualForm.paymentStatus,
      paymentReference: manualForm.paymentReference,
      amountTotalCents: parseMoneyToCents(manualForm.amountTotal),
      amountPartsCents: parseMoneyToCents(manualForm.amountParts),
      amountTiresCents: parseMoneyToCents(manualForm.amountTires),
      amountLaborCents: parseMoneyToCents(manualForm.amountLabor),
      amountFluidsCents: parseMoneyToCents(manualForm.amountFluids),
      purchaseAmountCents: parseMoneyToCents(manualForm.purchaseAmount),
      lineItems: parseManualLineItems(manualForm.lineItemsText),
    });
  }

  const manualCount = documents.filter((document: any) => document.status === "manuelle_kontrolle").length;
  const archivedCount = documents.filter((document: any) => document.status === "archiviert").length;
  const supplierCount = new Set(documents.map((document: any) => document.supplierName).filter(Boolean)).size;
  const rasCount = documents.filter((document: any) => document.documentType === "ras").length;

  return (
    <div className="min-h-[calc(100vh-2rem)] bg-[radial-gradient(circle_at_top_left,rgba(180,34,45,0.12),transparent_32%),linear-gradient(135deg,#f8fafc_0%,#f4f1ed_48%,#ffffff_100%)] p-2 sm:p-4 lg:p-6">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="overflow-hidden rounded-[2rem] border border-white/70 bg-zinc-950 text-white shadow-2xl shadow-zinc-900/10">
          <div className="grid gap-6 p-6 md:grid-cols-[1.35fr_0.65fr] md:p-8">
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm text-zinc-200 ring-1 ring-white/15">
                <span className="h-2 w-2 rounded-full bg-red-500" /> Züri Garage AG · scanncenter_ZG
              </div>
              <div>
                <h1 className="max-w-4xl text-3xl font-semibold tracking-tight md:text-5xl">
                  Scan-Zentrale für Belege, Lieferscheine, RAS und Aufträge
                </h1>
                <p className="mt-4 max-w-3xl text-sm leading-6 text-zinc-300 md:text-base">
                  Das System sortiert Scans nach Lieferant, Auftragsnummer, Reifeneinlagerung und Zahlungsstatus. Werkstatt und Kundendienst finden Dokumente schnell; Administration und Buchhaltung erhalten die Grundlage für Mahnprüfung, Umsatzsplit und Margenreporting.
                </p>
              </div>
            </div>
            <div className="grid content-end gap-3 sm:grid-cols-2 md:grid-cols-1">
              <Metric label="Dokumente" value={documents.length} icon={<FileText className="h-4 w-4" />} />
              <Metric label="Archiviert" value={archivedCount} icon={<Archive className="h-4 w-4" />} />
              <Metric label="Kontrolle" value={manualCount} icon={<ShieldAlert className="h-4 w-4" />} />
              <Metric label="RAS" value={rasCount} icon={<CheckCircle2 className="h-4 w-4" />} />
            </div>
          </div>
        </header>

        {view === "upload" && (
          <section className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
            <Card className="border-white/80 bg-white/90 shadow-xl shadow-zinc-200/70 backdrop-blur">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-2xl">
                  <UploadCloud className="h-6 w-6 text-red-600" /> Scans hochladen
                </CardTitle>
                <CardDescription>
                  Unterstützt PDF, JPG, PNG, WEBP und TIFF bis 16 MB. Die KI erkennt Aufträge, Lieferscheine, Reifeneinlagerungsscheine RAS sowie Belege/Rechnungen und legt sie im zentralen Archiv ab.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div
                  className={`flex min-h-72 flex-col items-center justify-center rounded-3xl border-2 border-dashed p-8 text-center transition ${isDragging ? "border-red-500 bg-red-50" : "border-zinc-300 bg-zinc-50/80"}`}
                  onDragOver={event => {
                    event.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={event => {
                    event.preventDefault();
                    setIsDragging(false);
                    void handleFiles(event.dataTransfer.files);
                  }}
                >
                  <div className="mb-5 rounded-2xl bg-red-600 p-4 text-white shadow-lg shadow-red-600/25">
                    {uploadingName ? <Loader2 className="h-8 w-8 animate-spin" /> : <UploadCloud className="h-8 w-8" />}
                  </div>
                  <h2 className="text-xl font-semibold">Dateien hier ablegen</h2>
                  <p className="mt-2 max-w-md text-sm text-muted-foreground">
                    Mehrere Dokumente werden nacheinander verarbeitet. Unsichere Scans landen automatisch in der manuellen Kontrolle.
                  </p>
                  {uploadingName && <p className="mt-4 text-sm font-medium text-red-700">Analysiere: {uploadingName}</p>}
                  <input
                    ref={inputRef}
                    type="file"
                    className="hidden"
                    multiple
                    accept="application/pdf,image/jpeg,image/png,image/webp,image/tiff"
                    onChange={event => event.target.files && void handleFiles(event.target.files)}
                  />
                  <Button className="mt-6 bg-red-600 text-white hover:bg-red-700" onClick={() => inputRef.current?.click()} disabled={uploadMutation.isPending}>
                    Datei auswählen
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card className="border-white/80 bg-white/90 shadow-xl shadow-zinc-200/70 backdrop-blur">
              <CardHeader>
                <CardTitle>Sortierlogik gemäss neuem Konzept</CardTitle>
                <CardDescription>
                  Die Ablage ist nicht nur Archiv, sondern Grundlage für schnelle Suche, Abgleich und spätere Auswertungen.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-3">
                <ConceptRow title="Lieferscheine" description="werden primär nach Lieferant verifiziert und zusätzlich über Auftragsnummer für den Teileabgleich vorbereitet." />
                <ConceptRow title="Aufträge" description="werden nach Auftragsnummer gebündelt, damit Werkstatt und Kundendienst offene Fälle rasch finden." />
                <ConceptRow title="RAS" description="Reifeneinlagerungsscheine werden separat erkannt, bleiben aber über Kunde, Kontrollschild und Auftrag suchbar." />
                <ConceptRow title="Belege & Rechnungen" description="erhalten Zahlungsstatus und Betragsfelder für Mahnlauf-Prüfung, Umsatzsplit und Margenbetrachtung." />
              </CardContent>
            </Card>
          </section>
        )}

        {view === "archive" && (
          <ArchiveView
            filters={filters}
            setFilters={setFilters}
            documents={documents}
            isLoading={isLoading}
            title="Zentrales Archiv"
            description="Suche über Auftragsnummer, Lieferant, Rechnungsnummer, RAS, Kunde, Kontrollschild, Zahlungsreferenz oder Dateiname."
          />
        )}

        {view === "manual" && (
          <section className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
            <Card className="border-white/80 bg-white/90 shadow-xl shadow-zinc-200/70 backdrop-blur">
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><ShieldAlert className="h-5 w-5 text-amber-600" /> Manuelle Kontrolle</CardTitle>
                <CardDescription>
                  Unsichere Scans werden hier korrigiert. Nach vollständiger Prüfung werden sie automatisch archiviert.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {isLoading ? <LoadingState /> : documents.length === 0 ? <EmptyState text="Keine Dokumente in manueller Kontrolle." /> : documents.map((document: any) => (
                  <DocumentCard key={document.id} document={document} onEdit={() => setManualForm(buildManualForm(document))} />
                ))}
              </CardContent>
            </Card>

            <Card className="border-white/80 bg-white/90 shadow-xl shadow-zinc-200/70 backdrop-blur">
              <CardHeader>
                <CardTitle>Prüffelder</CardTitle>
                <CardDescription>
                  Ergänze fehlende Werte, damit die Ablage später zuverlässig gesucht, abgeglichen und ausgewertet werden kann.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {!manualForm ? (
                  <EmptyState text="Bitte links ein Dokument zur Korrektur auswählen." />
                ) : (
                  <div className="space-y-4">
                    <div className="grid gap-3 md:grid-cols-2">
                      <Field label="Dokumenttyp">
                        <select className="h-10 rounded-md border bg-background px-3 text-sm" value={manualForm.documentType} onChange={event => setManualForm({ ...manualForm, documentType: event.target.value as ManualForm["documentType"] })}>
                          <option value="auftrag">Auftrag</option>
                          <option value="lieferschein">Lieferschein</option>
                          <option value="ras">RAS Reifeneinlagerung</option>
                          <option value="beleg">Beleg/Rechnung</option>
                        </select>
                      </Field>
                      <Field label="Dokumentdatum"><Input value={manualForm.documentDate} onChange={event => setManualForm({ ...manualForm, documentDate: event.target.value })} placeholder="YYYY-MM-DD" /></Field>
                      <Field label="Auftragsnummer"><Input value={manualForm.orderNumber} onChange={event => setManualForm({ ...manualForm, orderNumber: event.target.value })} /></Field>
                      <Field label="Rechnungs-/Belegnummer"><Input value={manualForm.invoiceNumber} onChange={event => setManualForm({ ...manualForm, invoiceNumber: event.target.value })} /></Field>
                      <Field label="RAS-Nummer"><Input value={manualForm.rasNumber} onChange={event => setManualForm({ ...manualForm, rasNumber: event.target.value })} /></Field>
                      <Field label="Lieferant"><Input value={manualForm.supplierName} onChange={event => setManualForm({ ...manualForm, supplierName: event.target.value })} /></Field>
                      <Field label="Kunde"><Input value={manualForm.customerName} onChange={event => setManualForm({ ...manualForm, customerName: event.target.value })} /></Field>
                      <Field label="Kontrollschild"><Input value={manualForm.licensePlate} onChange={event => setManualForm({ ...manualForm, licensePlate: event.target.value })} /></Field>
                      <Field label="Zahlungsstatus">
                        <select className="h-10 rounded-md border bg-background px-3 text-sm" value={manualForm.paymentStatus} onChange={event => setManualForm({ ...manualForm, paymentStatus: event.target.value as PaymentStatus })}>
                          <option value="nicht_relevant">Nicht relevant</option>
                          <option value="unbekannt">Unbekannt</option>
                          <option value="offen">Offen</option>
                          <option value="bezahlt">Bezahlt</option>
                          <option value="ueberfaellig">Überfällig</option>
                        </select>
                      </Field>
                      <Field label="Zahlungsreferenz"><Input value={manualForm.paymentReference} onChange={event => setManualForm({ ...manualForm, paymentReference: event.target.value })} /></Field>
                    </div>
                    <Separator />
                    <div className="grid gap-3 md:grid-cols-3">
                      <Field label="Total CHF"><Input value={manualForm.amountTotal} onChange={event => setManualForm({ ...manualForm, amountTotal: event.target.value })} /></Field>
                      <Field label="Teile CHF"><Input value={manualForm.amountParts} onChange={event => setManualForm({ ...manualForm, amountParts: event.target.value })} /></Field>
                      <Field label="Reifen CHF"><Input value={manualForm.amountTires} onChange={event => setManualForm({ ...manualForm, amountTires: event.target.value })} /></Field>
                      <Field label="Arbeit CHF"><Input value={manualForm.amountLabor} onChange={event => setManualForm({ ...manualForm, amountLabor: event.target.value })} /></Field>
                      <Field label="Flüssigkeit CHF"><Input value={manualForm.amountFluids} onChange={event => setManualForm({ ...manualForm, amountFluids: event.target.value })} /></Field>
                      <Field label="Einkauf/Lieferschein CHF"><Input value={manualForm.purchaseAmount} onChange={event => setManualForm({ ...manualForm, purchaseAmount: event.target.value })} /></Field>
                    </div>
                    <Separator />
                    <Field label="Strukturierte Positionen">
                      <Textarea
                        className="min-h-28 font-mono text-xs"
                        value={manualForm.lineItemsText}
                        onChange={event => setManualForm({ ...manualForm, lineItemsText: event.target.value })}
                        placeholder="Eine Position pro Zeile: Beschreibung | Menge | Total CHF | Kategorie | Artikelnummer | OE-Nummer\nBeispiel: Ölfilter | 1 | 24.50 | parts | 12345 | OE-678"
                      />
                    </Field>
                    <p className="text-xs leading-5 text-muted-foreground">Kategorien: parts, tires, labor, fluids oder other. Diese Positionen fliessen in den Auftragsabgleich ein.</p>
                    <Button className="bg-red-600 text-white hover:bg-red-700" onClick={saveManualForm} disabled={updateMutation.isPending}>
                      {updateMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />} Kontrolle speichern
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </section>
        )}

        {view === "reporting" && (
          <section className="space-y-6">
            {!canViewFinancials ? (
              <Card className="border-white/80 bg-white/90 shadow-xl shadow-zinc-200/70 backdrop-blur">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-red-600" /> Buchhaltung & Reporting</CardTitle>
                  <CardDescription>Diese Sicht ist für Administration und Buchhaltung vorgesehen.</CardDescription>
                </CardHeader>
                <CardContent><EmptyState text="Deine aktuelle Rolle hat keinen Zugriff auf Zahlungsstatus, Umsatzsplit und Margenreports." /></CardContent>
              </Card>
            ) : (
              <>
                <ArchiveView
                  filters={filters}
                  setFilters={setFilters}
                  documents={documents}
                  isLoading={isLoading}
                  title="Buchhaltung & Reporting"
                  description="Prüfe offene, bezahlte und überfällige Belege und werte Umsätze nach Teile, Reifen, Arbeit und Flüssigkeiten aus."
                />
                <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
                  <ReportMetric label="Total Umsatz" value={formatMoney(report?.totalRevenueCents)} />
                  <ReportMetric label="Teile" value={formatMoney(report?.partsRevenueCents)} />
                  <ReportMetric label="Reifen" value={formatMoney(report?.tiresRevenueCents)} />
                  <ReportMetric label="Arbeit" value={formatMoney(report?.laborRevenueCents)} />
                  <ReportMetric label="Flüssigkeit" value={formatMoney(report?.fluidsRevenueCents)} />
                  <ReportMetric label="Einkauf/Lieferscheine" value={formatMoney(report?.purchaseCostCents)} />
                  <ReportMetric label="Marge CHF" value={formatMoney(report?.grossMarginCents)} />
                  <ReportMetric label="Marge %" value={report?.grossMarginPercent == null ? "-" : `${report.grossMarginPercent.toFixed(1)} %`} />
                  <ReportMetric label="Bezahlt" value={report?.paidDocumentCount ?? 0} />
                  <ReportMetric label="Offen" value={report?.openDocumentCount ?? 0} />
                  <ReportMetric label="Überfällig" value={report?.overdueDocumentCount ?? 0} />
                  <ReportMetric label="Nicht zugeordnet Einkauf" value={formatMoney(report?.unmatchedPurchaseCents)} />
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function ArchiveView({ filters, setFilters, documents, isLoading, title, description }: {
  filters: Record<string, string>;
  setFilters: (next: any) => void;
  documents: any[];
  isLoading: boolean;
  title: string;
  description: string;
}) {
  return (
    <Card className="border-white/80 bg-white/90 shadow-xl shadow-zinc-200/70 backdrop-blur">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><FileSearch className="h-5 w-5 text-red-600" /> {title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-5">
          <Field label="Zentrale Suche"><Input value={filters.search} onChange={event => setFilters((old: any) => ({ ...old, search: event.target.value }))} placeholder="Kunde, Auftrag, Lieferant..." /></Field>
          <Field label="Dokumenttyp">
            <select className="h-10 rounded-md border bg-background px-3 text-sm" value={filters.documentType} onChange={event => setFilters((old: any) => ({ ...old, documentType: event.target.value }))}>
              <option value="">Alle</option>
              <option value="auftrag">Auftrag</option>
              <option value="lieferschein">Lieferschein</option>
              <option value="ras">RAS</option>
              <option value="beleg">Beleg/Rechnung</option>
              <option value="unbekannt">Unbekannt</option>
            </select>
          </Field>
          <Field label="Zahlung">
            <select className="h-10 rounded-md border bg-background px-3 text-sm" value={filters.paymentStatus} onChange={event => setFilters((old: any) => ({ ...old, paymentStatus: event.target.value }))}>
              <option value="">Alle</option>
              <option value="bezahlt">Bezahlt</option>
              <option value="offen">Offen</option>
              <option value="ueberfaellig">Überfällig</option>
              <option value="unbekannt">Unbekannt</option>
            </select>
          </Field>
          <Field label="Auftrag"><Input value={filters.orderNumber} onChange={event => setFilters((old: any) => ({ ...old, orderNumber: event.target.value }))} /></Field>
          <Field label="Lieferant"><Input value={filters.supplierName} onChange={event => setFilters((old: any) => ({ ...old, supplierName: event.target.value }))} /></Field>
          <Field label="Rechnung"><Input value={filters.invoiceNumber} onChange={event => setFilters((old: any) => ({ ...old, invoiceNumber: event.target.value }))} /></Field>
          <Field label="RAS"><Input value={filters.rasNumber} onChange={event => setFilters((old: any) => ({ ...old, rasNumber: event.target.value }))} /></Field>
          <Field label="Kontrollschild"><Input value={filters.licensePlate} onChange={event => setFilters((old: any) => ({ ...old, licensePlate: event.target.value }))} /></Field>
          <Field label="Von"><Input type="date" value={filters.dateFrom} onChange={event => setFilters((old: any) => ({ ...old, dateFrom: event.target.value }))} /></Field>
          <Field label="Bis"><Input type="date" value={filters.dateTo} onChange={event => setFilters((old: any) => ({ ...old, dateTo: event.target.value }))} /></Field>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Filter className="h-4 w-4" /> {documents.length} Treffer in der aktuellen Sicht</div>
        <div className="grid gap-3">
          {isLoading ? <LoadingState /> : documents.length === 0 ? <EmptyState text="Keine passenden Dokumente gefunden." /> : documents.map(document => <DocumentCard key={document.id} document={document} />)}
        </div>
      </CardContent>
    </Card>
  );
}

function DocumentCard({ document, onEdit }: { document: any; onEdit?: () => void }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{typeLabel(document.documentType)}</Badge>
            {statusBadge(document.status)}
            {paymentBadge(document.paymentStatus)}
            {supplierBadge(document)}
          </div>
          <div>
            <h3 className="truncate font-semibold">{document.downloadFileName}</h3>
            <p className="text-sm text-muted-foreground">{document.customerName ?? "Kunde unbekannt"} · {document.licensePlate ?? "Kontrollschild offen"} · {document.documentDate ?? "Datum offen"}</p>
          </div>
          <div className="grid gap-2 text-sm text-muted-foreground md:grid-cols-3">
            <span>Auftrag: <strong className="text-foreground">{document.orderNumber ?? "-"}</strong></span>
            <span>Lieferant: <strong className="text-foreground">{document.supplierName ?? "-"}</strong></span>
            <span>Rechnung/RAS: <strong className="text-foreground">{document.invoiceNumber ?? document.rasNumber ?? "-"}</strong></span>
            <span>Zahlung: <strong className="text-foreground">{paymentLabel(document.paymentStatus)}</strong></span>
            <span>Total: <strong className="text-foreground">{formatMoney(document.amountTotalCents)}</strong></span>
            <span>Positionen: <strong className="text-foreground">{parseLineItemsJson(document.lineItemsJson).length} / {formatMoney(document.lineItemsTotalCents)}</strong></span>
            <span>Erfasst: <strong className="text-foreground">{formatDateTime(document.createdAt)}</strong></span>
          </div>
          <LineItemsPreview document={document} />
          {document.notes && <Textarea className="min-h-16 resize-none bg-zinc-50 text-sm" value={document.notes} readOnly />}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {onEdit && <Button variant="outline" onClick={onEdit}>Prüfen</Button>}
          <Button variant="outline" asChild>
            <a href={document.storedFileUrl} download={document.downloadFileName} target="_blank" rel="noreferrer"><Download className="mr-2 h-4 w-4" /> Download</a>
          </Button>
        </div>
      </div>
    </div>
  );
}

function LineItemsPreview({ document }: { document: any }) {
  const lineItems = parseLineItemsJson(document.lineItemsJson);
  if (lineItems.length === 0) {
    if (["auftrag", "lieferschein", "beleg"].includes(document.documentType)) {
      return <div className="rounded-xl border border-dashed bg-amber-50/70 p-3 text-xs text-amber-800">Noch keine strukturierten Positionen erkannt. Bitte bei Bedarf in der manuellen Kontrolle ergänzen.</div>;
    }
    return null;
  }

  return (
    <div className="rounded-xl border bg-zinc-50/80 p-3">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Erkannte Positionen</p>
      <div className="grid gap-1 text-xs text-muted-foreground">
        {lineItems.slice(0, 4).map((item, index) => (
          <div key={`${item.description}-${index}`} className="flex flex-wrap justify-between gap-2 rounded-lg bg-white px-2 py-1">
            <span className="min-w-0 flex-1 truncate text-foreground">{item.description}</span>
            <span>{item.quantity}×</span>
            <span>{lineItemCategoryLabel(item.category)}</span>
            <span className="font-medium text-foreground">{formatMoney(item.totalCents)}</span>
          </div>
        ))}
        {lineItems.length > 4 && <p>Weitere {lineItems.length - 4} Positionen ausgeblendet.</p>}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function Metric({ label, value, icon }: { label: string; value: ReactNode; icon: ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
      <div className="mb-2 flex items-center gap-2 text-zinc-300">{icon}<span className="text-xs uppercase tracking-wide">{label}</span></div>
      <div className="text-2xl font-semibold">{value}</div>
    </div>
  );
}

function ReportMetric({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Card className="border-white/80 bg-white/90 shadow-lg shadow-zinc-200/60">
      <CardContent className="p-4">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
        <p className="mt-2 text-2xl font-semibold">{value}</p>
      </CardContent>
    </Card>
  );
}

function ConceptRow({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-2xl border bg-zinc-50/80 p-4">
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
  );
}

function LoadingState() {
  return <div className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" /> Daten werden geladen.</div>;
}

function EmptyState({ text }: { text: string }) {
  return <div className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground"><Search className="mx-auto mb-2 h-5 w-5" /> {text}</div>;
}
