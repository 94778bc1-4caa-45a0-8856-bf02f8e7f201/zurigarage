/**
 * Bank Statement Parser for Swiss Banks
 * Supports: camt.053 (ISO 20022), ZKB CSV, PostFinance CSV
 */

export interface ParsedTransaction {
  bookingDate: string; // YYYY-MM-DD
  valueDate?: string;  // YYYY-MM-DD
  amount: string;      // decimal string (positive = credit, negative = debit)
  creditDebit: "credit" | "debit";
  currency: string;
  counterpartyName?: string;
  counterpartyIban?: string;
  paymentReference?: string;
  remittanceInfo?: string;
  endToEndId?: string;
  bankTransactionCode?: string;
}

export interface ParseResult {
  transactions: ParsedTransaction[];
  errors: string[];
  format: "camt053" | "csv_zkb" | "csv_postfinance" | "csv_generic";
}

// ─── camt.053 XML Parser ─────────────────────────────────────────────────────

/**
 * Parse camt.053 XML (ISO 20022 Bank-to-Customer Statement)
 * Supports versions 001.02, 001.04, 001.08
 */
export function parseCamt053(xmlContent: string): ParseResult {
  const errors: string[] = [];
  const transactions: ParsedTransaction[] = [];

  try {
    // Extract all Ntry (entry) elements
    const entries = extractElements(xmlContent, "Ntry");

    for (let i = 0; i < entries.length; i++) {
      try {
        const entry = entries[i];
        const txn = parseCamtEntry(entry);
        if (txn) transactions.push(txn);
      } catch (e: any) {
        errors.push(`Entry ${i + 1}: ${e.message}`);
      }
    }
  } catch (e: any) {
    errors.push(`XML Parse Error: ${e.message}`);
  }

  return { transactions, errors, format: "camt053" };
}

function parseCamtEntry(entry: string): ParsedTransaction | null {
  // Booking date
  const bookingDate = extractText(entry, "BookgDt>Dt") || extractText(entry, "BookgDt");
  if (!bookingDate) return null;

  // Value date
  const valueDate = extractText(entry, "ValDt>Dt") || extractText(entry, "ValDt");

  // Amount
  const amtElement = extractElement(entry, "Amt");
  const amountStr = amtElement ? extractTextContent(amtElement) : null;
  if (!amountStr) return null;

  // Currency from Amt attribute
  const currencyMatch = amtElement?.match(/Ccy="([^"]+)"/);
  const currency = currencyMatch ? currencyMatch[1] : "CHF";

  // Credit/Debit indicator
  const cdtDbtInd = extractText(entry, "CdtDbtInd");
  const creditDebit: "credit" | "debit" = cdtDbtInd === "CRDT" ? "credit" : "debit";

  // Signed amount
  const amount = creditDebit === "debit" ? `-${amountStr}` : amountStr;

  // Transaction details (may be nested in TxDtls)
  const txDtls = extractElement(entry, "TxDtls") || entry;

  // Counterparty
  let counterpartyName: string | undefined;
  let counterpartyIban: string | undefined;
  if (creditDebit === "debit") {
    // We paid someone - look in Cdtr (creditor)
    counterpartyName = extractText(txDtls, "Cdtr>Nm") || extractText(txDtls, "RltdPties>Cdtr>Nm") || undefined;
    counterpartyIban = extractText(txDtls, "CdtrAcct>Id>IBAN") || extractText(txDtls, "RltdPties>CdtrAcct>Id>IBAN") || undefined;
  } else {
    // We received money - look in Dbtr (debtor)
    counterpartyName = extractText(txDtls, "Dbtr>Nm") || extractText(txDtls, "RltdPties>Dbtr>Nm") || undefined;
    counterpartyIban = extractText(txDtls, "DbtrAcct>Id>IBAN") || extractText(txDtls, "RltdPties>DbtrAcct>Id>IBAN") || undefined;
  }

  // Payment reference (QR reference, ISR reference, structured)
  const paymentReference =
    extractText(txDtls, "RmtInf>Strd>CdtrRefInf>Ref") ||
    extractText(txDtls, "Refs>EndToEndId") ||
    extractText(txDtls, "RmtInf>Strd>Ref") ||
    undefined;

  // Remittance info (unstructured)
  const remittanceInfo = extractText(txDtls, "RmtInf>Ustrd") || undefined;

  // End-to-end ID
  const endToEndId = extractText(txDtls, "Refs>EndToEndId") || undefined;

  // Bank transaction code
  const bankTransactionCode =
    extractText(entry, "BkTxCd>Domn>Cd") ||
    extractText(entry, "BkTxCd>Prtry>Cd") ||
    undefined;

  return {
    bookingDate: normalizeDate(bookingDate),
    valueDate: valueDate ? normalizeDate(valueDate) : undefined,
    amount,
    creditDebit,
    currency,
    counterpartyName,
    counterpartyIban,
    paymentReference,
    remittanceInfo,
    endToEndId,
    bankTransactionCode,
  };
}

// ─── CSV Parser: ZKB (Zürcher Kantonalbank) ──────────────────────────────────

/**
 * Parse ZKB CSV export
 * Typical columns: Datum, Valuta, Buchungstext, Betrag, Saldo
 * or: Buchungsdatum, Valutadatum, Text, Betrag CHF, Saldo CHF
 */
export function parseZkbCsv(csvContent: string): ParseResult {
  const errors: string[] = [];
  const transactions: ParsedTransaction[] = [];
  const lines = csvContent.split(/\r?\n/).filter(l => l.trim());

  if (lines.length < 2) {
    return { transactions: [], errors: ["CSV file is empty or has no data rows"], format: "csv_zkb" };
  }

  // Parse header to find column indices
  const header = parseCSVLine(lines[0]);
  const colMap = mapColumns(header, {
    date: ["Datum", "Buchungsdatum", "Booking Date", "Date"],
    valueDate: ["Valuta", "Valutadatum", "Value Date"],
    text: ["Buchungstext", "Text", "Beschreibung", "Description"],
    amount: ["Betrag", "Betrag CHF", "Amount", "Amount CHF"],
    balance: ["Saldo", "Saldo CHF", "Balance"],
    reference: ["Referenz", "Reference", "Ref"],
    counterparty: ["Empfänger/Auftraggeber", "Gegenpartei", "Counterparty"],
  });

  if (colMap.date === -1) {
    errors.push("Could not find date column in CSV header");
    return { transactions, errors, format: "csv_zkb" };
  }

  for (let i = 1; i < lines.length; i++) {
    try {
      const cols = parseCSVLine(lines[i]);
      if (cols.length < 3) continue;

      const dateStr = cols[colMap.date]?.trim();
      if (!dateStr) continue;

      const amountStr = cols[colMap.amount]?.trim().replace(/'/g, "").replace(/,/g, ".");
      if (!amountStr) continue;

      const amount = parseFloat(amountStr);
      if (isNaN(amount)) continue;

      const txn: ParsedTransaction = {
        bookingDate: normalizeDate(dateStr),
        valueDate: colMap.valueDate >= 0 ? normalizeDate(cols[colMap.valueDate]?.trim()) : undefined,
        amount: amount.toFixed(2),
        creditDebit: amount >= 0 ? "credit" : "debit",
        currency: "CHF",
        counterpartyName: colMap.counterparty >= 0 ? cols[colMap.counterparty]?.trim() : undefined,
        remittanceInfo: colMap.text >= 0 ? cols[colMap.text]?.trim() : undefined,
        paymentReference: colMap.reference >= 0 ? cols[colMap.reference]?.trim() || undefined : undefined,
      };

      transactions.push(txn);
    } catch (e: any) {
      errors.push(`Row ${i + 1}: ${e.message}`);
    }
  }

  return { transactions, errors, format: "csv_zkb" };
}

// ─── CSV Parser: PostFinance ─────────────────────────────────────────────────

/**
 * Parse PostFinance CSV export
 * Typical columns: Buchungsdatum, Avisierungstext, Gutschrift in CHF, Lastschrift in CHF
 */
export function parsePostFinanceCsv(csvContent: string): ParseResult {
  const errors: string[] = [];
  const transactions: ParsedTransaction[] = [];
  const lines = csvContent.split(/\r?\n/).filter(l => l.trim());

  if (lines.length < 2) {
    return { transactions: [], errors: ["CSV file is empty or has no data rows"], format: "csv_postfinance" };
  }

  // Skip metadata lines (PostFinance often has header info before actual data)
  let headerIdx = 0;
  for (let i = 0; i < lines.length; i++) {
    const lower = lines[i].toLowerCase();
    if (lower.includes("buchungsdatum") || lower.includes("datum") || lower.includes("date")) {
      headerIdx = i;
      break;
    }
  }

  const header = parseCSVLine(lines[headerIdx]);
  const colMap = mapColumns(header, {
    date: ["Buchungsdatum", "Datum", "Date"],
    valueDate: ["Valuta", "Valutadatum"],
    text: ["Avisierungstext", "Buchungstext", "Text", "Beschreibung"],
    credit: ["Gutschrift in CHF", "Gutschrift", "Credit"],
    debit: ["Lastschrift in CHF", "Lastschrift", "Debit"],
    amount: ["Betrag", "Amount"],
    reference: ["Referenz", "Reference"],
    counterparty: ["Empfänger", "Auftraggeber", "Gegenpartei"],
  });

  if (colMap.date === -1) {
    errors.push("Could not find date column in CSV header");
    return { transactions, errors, format: "csv_postfinance" };
  }

  for (let i = headerIdx + 1; i < lines.length; i++) {
    try {
      const cols = parseCSVLine(lines[i]);
      if (cols.length < 3) continue;

      const dateStr = cols[colMap.date]?.trim();
      if (!dateStr) continue;

      let amount: number;
      let creditDebit: "credit" | "debit";

      if (colMap.credit >= 0 && colMap.debit >= 0) {
        // Separate credit/debit columns
        const creditStr = cols[colMap.credit]?.trim().replace(/'/g, "").replace(/,/g, ".");
        const debitStr = cols[colMap.debit]?.trim().replace(/'/g, "").replace(/,/g, ".");
        const creditAmt = creditStr ? parseFloat(creditStr) : 0;
        const debitAmt = debitStr ? parseFloat(debitStr) : 0;

        if (creditAmt > 0) {
          amount = creditAmt;
          creditDebit = "credit";
        } else if (debitAmt > 0) {
          amount = -debitAmt;
          creditDebit = "debit";
        } else {
          continue;
        }
      } else if (colMap.amount >= 0) {
        // Single amount column
        const amtStr = cols[colMap.amount]?.trim().replace(/'/g, "").replace(/,/g, ".");
        amount = parseFloat(amtStr || "0");
        if (isNaN(amount) || amount === 0) continue;
        creditDebit = amount >= 0 ? "credit" : "debit";
      } else {
        continue;
      }

      const txn: ParsedTransaction = {
        bookingDate: normalizeDate(dateStr),
        valueDate: colMap.valueDate >= 0 ? normalizeDate(cols[colMap.valueDate]?.trim()) : undefined,
        amount: amount.toFixed(2),
        creditDebit,
        currency: "CHF",
        counterpartyName: colMap.counterparty >= 0 ? cols[colMap.counterparty]?.trim() || undefined : undefined,
        remittanceInfo: colMap.text >= 0 ? cols[colMap.text]?.trim() || undefined : undefined,
        paymentReference: colMap.reference >= 0 ? cols[colMap.reference]?.trim() || undefined : undefined,
      };

      transactions.push(txn);
    } catch (e: any) {
      errors.push(`Row ${i + 1}: ${e.message}`);
    }
  }

  return { transactions, errors, format: "csv_postfinance" };
}

// ─── Generic CSV Parser ──────────────────────────────────────────────────────

export function parseGenericCsv(csvContent: string): ParseResult {
  // Try ZKB format first, then PostFinance
  const zkbResult = parseZkbCsv(csvContent);
  if (zkbResult.transactions.length > 0) return { ...zkbResult, format: "csv_generic" };

  const pfResult = parsePostFinanceCsv(csvContent);
  if (pfResult.transactions.length > 0) return { ...pfResult, format: "csv_generic" };

  return { transactions: [], errors: ["Could not detect CSV format"], format: "csv_generic" };
}

// ─── Auto-detect format ──────────────────────────────────────────────────────

export function detectAndParse(content: string, fileName: string): ParseResult {
  const trimmed = content.trim();

  // Check if XML (camt.053)
  if (trimmed.startsWith("<?xml") || trimmed.startsWith("<Document")) {
    return parseCamt053(trimmed);
  }

  // Check filename hints
  const lowerName = fileName.toLowerCase();
  if (lowerName.includes("zkb") || lowerName.includes("kantonalbank")) {
    return parseZkbCsv(trimmed);
  }
  if (lowerName.includes("postfinance") || lowerName.includes("pf_")) {
    return parsePostFinanceCsv(trimmed);
  }

  // Try generic CSV
  return parseGenericCsv(trimmed);
}

// ─── XML Helpers (lightweight, no dependency) ────────────────────────────────

function extractElements(xml: string, tagName: string): string[] {
  const results: string[] = [];
  // Handle both <Ntry> and <ns:Ntry> style tags
  const regex = new RegExp(`<(?:[a-zA-Z0-9]+:)?${tagName}[^>]*>([\\s\\S]*?)<\\/(?:[a-zA-Z0-9]+:)?${tagName}>`, "g");
  let match;
  while ((match = regex.exec(xml)) !== null) {
    results.push(match[0]);
  }
  return results;
}

function extractElement(xml: string, tagName: string): string | null {
  const results = extractElements(xml, tagName);
  return results[0] || null;
}

function extractText(xml: string, path: string): string | null {
  // Handle nested paths like "BookgDt>Dt"
  const parts = path.split(">");
  let current = xml;
  for (const part of parts) {
    const el = extractElement(current, part.trim());
    if (!el) return null;
    current = el;
  }
  return extractTextContent(current);
}

function extractTextContent(element: string): string | null {
  // Get text between last > and first </ (the innermost text)
  const match = element.match(/>([^<]+)</);
  return match ? match[1].trim() : null;
}

// ─── CSV Helpers ─────────────────────────────────────────────────────────────

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  const sep = line.includes(";") ? ";" : ",";

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === sep && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

function mapColumns(header: string[], mapping: Record<string, string[]>): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [key, aliases] of Object.entries(mapping)) {
    result[key] = -1;
    for (const alias of aliases) {
      const idx = header.findIndex(h => h.trim().toLowerCase() === alias.toLowerCase());
      if (idx >= 0) {
        result[key] = idx;
        break;
      }
    }
  }
  return result;
}

function normalizeDate(dateStr: string): string {
  if (!dateStr) return "";
  // Already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  // DD.MM.YYYY (Swiss format)
  const dotMatch = dateStr.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
  if (dotMatch) return `${dotMatch[3]}-${dotMatch[2].padStart(2, "0")}-${dotMatch[1].padStart(2, "0")}`;
  // DD/MM/YYYY
  const slashMatch = dateStr.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) return `${slashMatch[3]}-${slashMatch[2].padStart(2, "0")}-${slashMatch[1].padStart(2, "0")}`;
  // YYYYMMDD
  const compactMatch = dateStr.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compactMatch) return `${compactMatch[1]}-${compactMatch[2]}-${compactMatch[3]}`;
  return dateStr;
}
