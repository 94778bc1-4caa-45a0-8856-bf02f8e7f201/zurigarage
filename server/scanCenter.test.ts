import { describe, expect, it } from "vitest";
import { buildCanonicalFileName, normalizeLicensePlate, parseLineItemsJson, verifySupplier } from "./scanDocuments";
import { reconcileOrderDocuments, summarizeRevenue } from "./db";
import type { ScanDocument } from "../drizzle/schema";

const baseDocument: ScanDocument = {
  id: 1,
  ownerId: 1,
  originalFileName: "scan.pdf",
  storedFileKey: "scan-center/test.pdf",
  storedFileUrl: "/manus-storage/scan-center/test.pdf",
  downloadFileName: "auftrag_A-100_ZH12345_2026-05-09.pdf",
  mimeType: "application/pdf",
  size: 1024,
  documentType: "auftrag",
  status: "archiviert",
  orderNumber: "A-100",
  invoiceNumber: null,
  rasNumber: null,
  customerName: "Max Muster",
  licensePlate: "ZH12345",
  documentDate: "2026-05-09",
  supplierName: null,
  supplierKey: null,
  supplierVerificationStatus: "nicht_erforderlich",
  paymentStatus: "offen",
  paymentReference: null,
  amountTotalCents: 24000,
  amountPartsCents: 10000,
  amountTiresCents: 8000,
  amountLaborCents: 6000,
  amountFluidsCents: 0,
  purchaseAmountCents: 0,
  lineItemsJson: JSON.stringify([
    { description: "Sommerreifen 225/45 R17", category: "tires", quantity: 4, unitPriceCents: 2000, totalCents: 8000 },
    { description: "Bremsbelag vorne", category: "parts", quantity: 1, unitPriceCents: 10000, totalCents: 10000 },
  ]),
  lineItemsTotalCents: 18000,
  confidence: 0.94,
  extractionJson: null,
  notes: null,
  createdAt: new Date("2026-05-09T08:00:00.000Z"),
  updatedAt: new Date("2026-05-09T08:00:00.000Z"),
};

function documentWith(overrides: Partial<ScanDocument>): ScanDocument {
  return { ...baseDocument, ...overrides };
}

describe("Scan-Zentrale", () => {
  it("normalisiert Kontrollschilder und erstellt kanonische Dateinamen", () => {
    expect(normalizeLicensePlate("ZH 123 45")).toBe("ZH12345");
    expect(buildCanonicalFileName({
      documentType: "lieferschein",
      orderNumber: "A-100",
      licensePlate: "ZH 123 45",
      customerName: "Max Muster",
      supplierName: "ESA",
      documentDate: "2026-05-09",
    })).toBe("Lieferschein_A_100_ESA_Max_Muster_ZH12345_2026-05-09.pdf");
  });

  it("verifiziert bekannte Lieferanten und bereinigt Positionsdaten", () => {
    expect(verifySupplier({ supplierName: "ESA Burgdorf AG" }).supplierVerificationStatus).toBe("verifiziert");
    const items = parseLineItemsJson(JSON.stringify([
      { description: "Motoröl 5W30", category: "fluids", quantity: 2, unitPriceCents: 1250, totalCents: 2500 },
      { description: "", category: "parts", quantity: 0, unitPriceCents: 100, totalCents: 0 },
    ]));
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ category: "fluids", totalCents: 2500 });
  });

  it("berechnet Dossier-Abgleich und Umsatzreport für Verkaufs- und Einkaufsbelege", () => {
    const purchase = documentWith({
      id: 2,
      documentType: "lieferschein",
      supplierName: "ESA",
      supplierKey: "esa",
      supplierVerificationStatus: "verifiziert",
      paymentStatus: "nicht_relevant",
      amountTotalCents: 0,
      amountPartsCents: 0,
      amountTiresCents: 0,
      amountLaborCents: 0,
      purchaseAmountCents: 15000,
      lineItemsJson: JSON.stringify([
        { description: "Sommerreifen 225/45 R17", category: "tires", quantity: 4, unitPriceCents: 1500, totalCents: 6000 },
        { description: "Bremsbelag vorne", category: "parts", quantity: 1, unitPriceCents: 9000, totalCents: 9000 },
      ]),
      lineItemsTotalCents: 15000,
    });

    const reconciliation = reconcileOrderDocuments([baseDocument, purchase]);
    expect(reconciliation.purchaseTotalCents).toBe(15000);
    expect(reconciliation.salesTotalCents).toBe(18000);
    expect(reconciliation.status).toBe("abweichung");
    expect(reconciliation.matchedLineItemCount).toBe(2);
    expect(reconciliation.findings.some(finding => finding.includes("Differenz"))).toBe(true);

    const report = summarizeRevenue([baseDocument, purchase]);
    expect(report.totalRevenueCents).toBe(24000);
    expect(report.purchaseCostCents).toBe(15000);
    expect(report.grossMarginCents).toBe(9000);
    expect(report.openDocumentCount).toBe(1);
  });
});
