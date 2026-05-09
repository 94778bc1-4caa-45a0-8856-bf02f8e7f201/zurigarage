import { invokeLLM } from "./_core/llm";

export type DocumentType = "auftrag" | "lieferschein" | "ras" | "beleg" | "unbekannt";
export type DocumentStatus = "archiviert" | "manuelle_kontrolle";
export type SupplierVerificationStatus = "nicht_erforderlich" | "verifiziert" | "unsicher" | "unbekannt";
export type PaymentStatus = "nicht_relevant" | "unbekannt" | "offen" | "bezahlt" | "ueberfaellig";
export type LineItemCategory = "parts" | "tires" | "labor" | "fluids" | "other";

export type SupplierProfile = {
  key: string;
  canonicalName: string;
  aliases: string[];
};

export type ScanLineItem = {
  description: string;
  quantity: number;
  unit: string | null;
  unitPriceCents: number;
  totalCents: number;
  category: LineItemCategory;
  supplierArticleNumber: string | null;
  oeNumber: string | null;
};

export type ExtractedScanFields = {
  documentType: DocumentType;
  orderNumber: string | null;
  invoiceNumber: string | null;
  rasNumber: string | null;
  customerName: string | null;
  licensePlate: string | null;
  documentDate: string | null;
  supplierName: string | null;
  supplierKey: string | null;
  supplierVerificationStatus: SupplierVerificationStatus;
  paymentStatus: PaymentStatus;
  paymentReference: string | null;
  amountTotalCents: number;
  amountPartsCents: number;
  amountTiresCents: number;
  amountLaborCents: number;
  amountFluidsCents: number;
  purchaseAmountCents: number;
  lineItems: ScanLineItem[];
  confidence: number;
  extractedText: string;
  notes: string | null;
};

export type PlausibilityResult = {
  status: DocumentStatus;
  missingFields: string[];
  isReliable: boolean;
};

const DATE_FALLBACK = "unbekanntes-datum";
const VALID_LINE_ITEM_CATEGORIES = new Set<LineItemCategory>(["parts", "tires", "labor", "fluids", "other"]);

export const KNOWN_SUPPLIERS: SupplierProfile[] = [
  { key: "esa", canonicalName: "ESA", aliases: ["esa", "esa burgdorf", "esa einkaufsorganisation"] },
  { key: "derendinger", canonicalName: "Derendinger", aliases: ["derendinger", "technomag derendinger", "swiss automotive group"] },
  { key: "bosch", canonicalName: "Bosch", aliases: ["bosch", "bosch car service", "bosch automotive"] },
  { key: "hostettler", canonicalName: "Hostettler", aliases: ["hostettler", "hoco parts"] },
  { key: "technomag", canonicalName: "Technomag", aliases: ["technomag"] },
  { key: "autotechnik", canonicalName: "Autotechnik", aliases: ["autotechnik"] },
];

export function normalizeDocumentType(value: string | null | undefined): DocumentType {
  const normalized = (value ?? "").toLowerCase().trim();
  if (normalized.includes("liefer")) return "lieferschein";
  if (normalized.includes("reifen") || normalized.includes("ras") || normalized.includes("einlager")) return "ras";
  if (normalized.includes("beleg") || normalized.includes("rechnung") || normalized.includes("quittung") || normalized.includes("zahlung")) return "beleg";
  if (normalized.includes("auftrag")) return "auftrag";
  return "unbekannt";
}

export function normalizePaymentStatus(value: string | null | undefined, documentType: DocumentType): PaymentStatus {
  const normalized = (value ?? "").toLowerCase().trim();
  if (!normalized && documentType !== "beleg") return "nicht_relevant";
  if (normalized.includes("bezahlt") || normalized.includes("paid") || normalized.includes("quittiert")) return "bezahlt";
  if (normalized.includes("überf") || normalized.includes("ueberf") || normalized.includes("mahn")) return "ueberfaellig";
  if (normalized.includes("offen") || normalized.includes("unbezahlt") || normalized.includes("open")) return "offen";
  return documentType === "beleg" ? "unbekannt" : "nicht_relevant";
}

export function normalizeLicensePlate(value: string | null | undefined): string {
  return (value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .trim();
}

export function normalizeSupplierKey(value: string | null | undefined): string {
  return sanitizeFileSegment(value, "")
    .toLowerCase()
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
}

export function verifySupplier(input: {
  supplierName?: string | null;
  extractedText?: string | null;
}): { supplierName: string | null; supplierKey: string | null; supplierVerificationStatus: SupplierVerificationStatus } {
  const rawSupplier = (input.supplierName ?? "").trim();
  const searchable = `${rawSupplier} ${input.extractedText ?? ""}`.toLowerCase();
  const profile = KNOWN_SUPPLIERS.find(supplier =>
    supplier.aliases.some(alias => searchable.includes(alias.toLowerCase())),
  );

  if (profile) {
    return {
      supplierName: profile.canonicalName,
      supplierKey: profile.key,
      supplierVerificationStatus: "verifiziert",
    };
  }

  if (rawSupplier) {
    return {
      supplierName: rawSupplier.slice(0, 255),
      supplierKey: normalizeSupplierKey(rawSupplier) || null,
      supplierVerificationStatus: "unsicher",
    };
  }

  return {
    supplierName: null,
    supplierKey: null,
    supplierVerificationStatus: "unbekannt",
  };
}

export function sanitizeFileSegment(value: string | null | undefined, fallback: string): string {
  const sanitized = (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/Ä/g, "Ae")
    .replace(/Ö/g, "Oe")
    .replace(/Ü/g, "Ue")
    .replace(/ß/g, "ss")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);

  return sanitized || fallback;
}

export function normalizeIsoDate(value: string | null | undefined): string {
  const raw = (value ?? "").trim();
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) return raw;

  const swissMatch = raw.match(/^(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{2,4})$/);
  if (swissMatch) {
    const day = swissMatch[1].padStart(2, "0");
    const month = swissMatch[2].padStart(2, "0");
    const year = swissMatch[3].length === 2 ? `20${swissMatch[3]}` : swissMatch[3];
    return `${year}-${month}-${day}`;
  }

  return DATE_FALLBACK;
}

function coerceText(value: unknown, maxLength = 255): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, maxLength) : null;
}

function coerceCents(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(String(value ?? "").replace(/[^0-9.-]/g, ""));
  if (!Number.isFinite(parsed)) return 0;
  const cents = Math.abs(parsed) < 100000 && !Number.isInteger(parsed) ? Math.round(parsed * 100) : Math.round(parsed);
  return Math.max(0, Math.min(2_000_000_000, cents));
}

function coerceQuantity(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(String(value ?? "").replace(/[^0-9.-]/g, ""));
  if (!Number.isFinite(parsed) || parsed <= 0) return 1;
  return Math.min(100_000, Math.round(parsed * 1000) / 1000);
}

function normalizeLineItemCategory(value: unknown): LineItemCategory {
  const normalized = typeof value === "string" ? value.toLowerCase().trim() : "";
  if (VALID_LINE_ITEM_CATEGORIES.has(normalized as LineItemCategory)) return normalized as LineItemCategory;
  if (normalized.includes("reifen") || normalized.includes("tire")) return "tires";
  if (normalized.includes("arbeit") || normalized.includes("labor") || normalized.includes("zeit")) return "labor";
  if (normalized.includes("fluid") || normalized.includes("öl") || normalized.includes("oel") || normalized.includes("flüss")) return "fluids";
  if (normalized.includes("teil") || normalized.includes("part") || normalized.includes("ersatz")) return "parts";
  return "other";
}

export function normalizeLineItems(value: unknown): ScanLineItem[] {
  if (!Array.isArray(value)) return [];

  return value
    .map(item => {
      if (!item || typeof item !== "object") return null;
      const record = item as Record<string, unknown>;
      const description = coerceText(record.description, 255);
      if (!description) return null;
      const quantity = coerceQuantity(record.quantity);
      const unitPriceCents = coerceCents(record.unitPriceCents);
      const explicitTotal = coerceCents(record.totalCents);
      const totalCents = explicitTotal > 0 ? explicitTotal : Math.round(unitPriceCents * quantity);

      return {
        description,
        quantity,
        unit: coerceText(record.unit, 32),
        unitPriceCents,
        totalCents: Math.max(0, Math.min(2_000_000_000, totalCents)),
        category: normalizeLineItemCategory(record.category),
        supplierArticleNumber: coerceText(record.supplierArticleNumber, 80),
        oeNumber: coerceText(record.oeNumber, 80),
      } satisfies ScanLineItem;
    })
    .filter((item): item is ScanLineItem => Boolean(item))
    .slice(0, 80);
}

export function parseLineItemsJson(value: string | null | undefined): ScanLineItem[] {
  if (!value?.trim()) return [];
  try {
    return normalizeLineItems(JSON.parse(value));
  } catch {
    return [];
  }
}

export function serializeLineItems(lineItems: ScanLineItem[]): string | null {
  const normalized = normalizeLineItems(lineItems);
  return normalized.length > 0 ? JSON.stringify(normalized) : null;
}

export function sumLineItemsTotal(lineItems: ScanLineItem[]): number {
  return normalizeLineItems(lineItems).reduce((sum, item) => sum + item.totalCents, 0);
}

export function buildCanonicalFileName(fields: {
  documentType: DocumentType;
  orderNumber: string | null;
  invoiceNumber?: string | null;
  rasNumber?: string | null;
  customerName: string | null;
  licensePlate: string | null;
  documentDate: string | null;
  supplierName?: string | null;
  paymentStatus?: PaymentStatus;
}): string {
  const labels: Record<DocumentType, string> = {
    auftrag: "Auftrag",
    lieferschein: "Lieferschein",
    ras: "RAS",
    beleg: "Beleg",
    unbekannt: "Unbekannt",
  };
  const label = labels[fields.documentType];
  const orderNumber = sanitizeFileSegment(fields.orderNumber, "ohne-auftrag");
  const customerName = sanitizeFileSegment(fields.customerName, "Unbekannt");
  const licensePlate = sanitizeFileSegment(normalizeLicensePlate(fields.licensePlate), "ohne-kontrollschild");
  const date = normalizeIsoDate(fields.documentDate);

  if (fields.documentType === "lieferschein") {
    const supplierName = sanitizeFileSegment(fields.supplierName, "unbekannter-lieferant");
    return `${label}_${orderNumber}_${supplierName}_${customerName}_${licensePlate}_${date}.pdf`;
  }

  if (fields.documentType === "ras") {
    const rasNumber = sanitizeFileSegment(fields.rasNumber, orderNumber);
    return `${label}_${rasNumber}_${customerName}_${licensePlate}_${date}.pdf`;
  }

  if (fields.documentType === "beleg") {
    const invoiceNumber = sanitizeFileSegment(fields.invoiceNumber, orderNumber);
    const paymentStatus = sanitizeFileSegment(fields.paymentStatus, "zahlung_unbekannt");
    return `${label}_${invoiceNumber}_${paymentStatus}_${customerName}_${licensePlate}_${date}.pdf`;
  }

  return `${label}_${orderNumber}_${customerName}_${licensePlate}_${date}.pdf`;
}

export function assessScanPlausibility(fields: ExtractedScanFields): PlausibilityResult {
  const missingFields: string[] = [];
  if (fields.documentType === "unbekannt") missingFields.push("Dokumenttyp");
  if (["auftrag", "lieferschein", "beleg"].includes(fields.documentType) && !fields.orderNumber?.trim()) missingFields.push("Auftragsnummer");
  if (fields.documentType === "beleg" && !fields.invoiceNumber?.trim()) missingFields.push("Rechnungs-/Belegnummer");
  if (fields.documentType === "ras" && !fields.rasNumber?.trim() && !fields.orderNumber?.trim()) missingFields.push("RAS- oder Auftragsnummer");
  if (!fields.customerName?.trim()) missingFields.push("Kundenname");
  if (!normalizeLicensePlate(fields.licensePlate)) missingFields.push("Kontrollschild");
  if (normalizeIsoDate(fields.documentDate) === DATE_FALLBACK) missingFields.push("Datum");
  const lineItems = Array.isArray(fields.lineItems) ? fields.lineItems : [];
  const amountTotalCents = Number.isFinite(fields.amountTotalCents) ? fields.amountTotalCents : 0;
  const purchaseAmountCents = Number.isFinite(fields.purchaseAmountCents) ? fields.purchaseAmountCents : 0;
  if (["auftrag", "lieferschein", "beleg"].includes(fields.documentType) && lineItems.length === 0 && amountTotalCents === 0 && purchaseAmountCents === 0) {
    missingFields.push("Positionen oder Betrag");
  }
  if (fields.documentType === "lieferschein") {
    if (!fields.supplierName?.trim()) missingFields.push("Lieferant");
    if (fields.supplierVerificationStatus !== "verifiziert") missingFields.push("Lieferant verifizieren");
  }
  if (fields.documentType === "beleg" && fields.paymentStatus === "unbekannt") missingFields.push("Zahlungsstatus prüfen");

  const isReliable = missingFields.length === 0 && fields.confidence >= 75;
  return {
    status: isReliable ? "archiviert" : "manuelle_kontrolle",
    missingFields,
    isReliable,
  };
}

function coerceConfidence(value: unknown): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return 0;
  return Math.max(0, Math.min(100, Math.round(parsed)));
}

function normalizeExtractedFields(value: Partial<ExtractedScanFields> | Record<string, unknown>): ExtractedScanFields {
  const extractedText = typeof value.extractedText === "string" ? value.extractedText.slice(0, 12000) : "";
  const documentType = normalizeDocumentType(String(value.documentType ?? ""));
  const supplier = documentType === "lieferschein"
    ? verifySupplier({ supplierName: typeof value.supplierName === "string" ? value.supplierName : null, extractedText })
    : { supplierName: null, supplierKey: null, supplierVerificationStatus: "nicht_erforderlich" as const };
  const lineItems = normalizeLineItems((value as Record<string, unknown>).lineItems);

  return {
    documentType,
    orderNumber: coerceText(value.orderNumber, 64),
    invoiceNumber: coerceText(value.invoiceNumber, 64),
    rasNumber: coerceText(value.rasNumber, 64),
    customerName: coerceText(value.customerName),
    licensePlate: typeof value.licensePlate === "string" && value.licensePlate.trim() ? normalizeLicensePlate(value.licensePlate) : null,
    documentDate: typeof value.documentDate === "string" && value.documentDate.trim() ? normalizeIsoDate(value.documentDate) : null,
    supplierName: supplier.supplierName,
    supplierKey: supplier.supplierKey,
    supplierVerificationStatus: supplier.supplierVerificationStatus,
    paymentStatus: normalizePaymentStatus(String(value.paymentStatus ?? ""), documentType),
    paymentReference: coerceText(value.paymentReference, 128),
    amountTotalCents: coerceCents(value.amountTotalCents),
    amountPartsCents: coerceCents(value.amountPartsCents),
    amountTiresCents: coerceCents(value.amountTiresCents),
    amountLaborCents: coerceCents(value.amountLaborCents),
    amountFluidsCents: coerceCents(value.amountFluidsCents),
    purchaseAmountCents: coerceCents(value.purchaseAmountCents),
    lineItems,
    confidence: coerceConfidence(value.confidence),
    extractedText,
    notes: coerceText(value.notes, 2000),
  };
}

export async function extractFieldsFromDocument(input: {
  fileUrl: string;
  mimeType: string;
  originalFileName: string;
}): Promise<ExtractedScanFields> {
  const isImage = input.mimeType.startsWith("image/");
  const isPdf = input.mimeType === "application/pdf";

  if (!isImage && !isPdf) {
    return normalizeExtractedFields({
      documentType: "unbekannt",
      confidence: 0,
      extractedText: "",
      notes: `Dateityp ${input.mimeType} wird nicht für die KI-Analyse unterstützt.`,
    });
  }

  try {
    const response = await invokeLLM({
      messages: [
        {
          role: "system",
          content:
            "Du extrahierst strukturierte Daten aus eingescannten Werkstattdokumenten der Züri Garage AG. Antworte ausschliesslich mit gültigem JSON gemäss Schema. Wenn ein Feld nicht sicher erkennbar ist, setze Textfelder auf null, Beträge auf 0, Positionslisten auf [] und senke confidence.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text:
                `Analysiere die Datei ${input.originalFileName}. Erkenne den Dokumenttyp: auftrag, lieferschein, ras für Reifeneinlagerungsschein, beleg für Rechnung/Quittung/Zahlungsbeleg oder unbekannt. Extrahiere Auftragsnummer, Rechnungs-/Belegnummer, RAS-Nummer, Kundenname, Kontrollschild, Dokumentdatum, Lieferant bei Lieferscheinen, Zahlungsstatus bei Belegen sowie Beträge in Rappen/Cents: Total, Teile, Reifen, Arbeit, Flüssigkeiten und Einkauf/Lieferantenbetrag. Extrahiere zusätzlich alle erkennbaren Positionen als lineItems mit Beschreibung, Menge, Einheit, Einzelpreis, Total, Kategorie, Lieferantenartikelnummer und OE-Nummer. Das Datum muss als YYYY-MM-DD zurückgegeben werden. Zahlungsstatus ist bezahlt, offen, ueberfaellig, unbekannt oder nicht_relevant. Kategorien sind parts, tires, labor, fluids oder other.`,
            },
            isImage
              ? { type: "image_url", image_url: { url: input.fileUrl, detail: "high" } }
              : { type: "file_url", file_url: { url: input.fileUrl, mime_type: "application/pdf" } },
          ],
        },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "scan_document_extraction",
          strict: true,
          schema: {
            type: "object",
            properties: {
              documentType: { type: "string", enum: ["auftrag", "lieferschein", "ras", "beleg", "unbekannt"] },
              orderNumber: { type: ["string", "null"] },
              invoiceNumber: { type: ["string", "null"] },
              rasNumber: { type: ["string", "null"] },
              customerName: { type: ["string", "null"] },
              licensePlate: { type: ["string", "null"] },
              documentDate: { type: ["string", "null"], description: "Datum im Format YYYY-MM-DD" },
              supplierName: { type: ["string", "null"], description: "Lieferantenname bei Lieferscheinen, sonst null" },
              paymentStatus: { type: "string", enum: ["nicht_relevant", "unbekannt", "offen", "bezahlt", "ueberfaellig"] },
              paymentReference: { type: ["string", "null"] },
              amountTotalCents: { type: "number" },
              amountPartsCents: { type: "number" },
              amountTiresCents: { type: "number" },
              amountLaborCents: { type: "number" },
              amountFluidsCents: { type: "number" },
              purchaseAmountCents: { type: "number" },
              lineItems: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    description: { type: "string" },
                    quantity: { type: "number" },
                    unit: { type: ["string", "null"] },
                    unitPriceCents: { type: "number" },
                    totalCents: { type: "number" },
                    category: { type: "string", enum: ["parts", "tires", "labor", "fluids", "other"] },
                    supplierArticleNumber: { type: ["string", "null"] },
                    oeNumber: { type: ["string", "null"] },
                  },
                  required: ["description", "quantity", "unit", "unitPriceCents", "totalCents", "category", "supplierArticleNumber", "oeNumber"],
                  additionalProperties: false,
                },
              },
              confidence: { type: "number", minimum: 0, maximum: 100 },
              extractedText: { type: "string" },
              notes: { type: ["string", "null"] },
            },
            required: ["documentType", "orderNumber", "invoiceNumber", "rasNumber", "customerName", "licensePlate", "documentDate", "supplierName", "paymentStatus", "paymentReference", "amountTotalCents", "amountPartsCents", "amountTiresCents", "amountLaborCents", "amountFluidsCents", "purchaseAmountCents", "lineItems", "confidence", "extractedText", "notes"],
            additionalProperties: false,
          },
        },
      },
    });

    const content = response.choices[0]?.message.content;
    const parsed = JSON.parse(typeof content === "string" ? content : JSON.stringify(content));
    return normalizeExtractedFields(parsed);
  } catch (error) {
    return normalizeExtractedFields({
      documentType: "unbekannt",
      confidence: 0,
      extractedText: "",
      notes: `KI-Analyse fehlgeschlagen: ${error instanceof Error ? error.message : "Unbekannter Fehler"}`,
    });
  }
}
