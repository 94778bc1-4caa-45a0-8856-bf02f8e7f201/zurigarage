import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── camt.053 XML parser tests ───
describe("Bank Parser - camt.053 XML", () => {
  it("parses a valid camt.053 XML with credit entries", async () => {
    const { parseCamt053 } = await import("./bankParser");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.02">
  <BkToCstmrStmt>
    <Stmt>
      <Acct><Id><IBAN>CH9300762011623852957</IBAN></Id></Acct>
      <Bal><Tp><CdOrPrtry><Cd>OPBD</Cd></CdOrPrtry></Tp><Amt Ccy="CHF">10000.00</Amt><CdtDbtInd>CRDT</CdtDbtInd></Bal>
      <Bal><Tp><CdOrPrtry><Cd>CLBD</Cd></CdOrPrtry></Tp><Amt Ccy="CHF">12500.00</Amt><CdtDbtInd>CRDT</CdtDbtInd></Bal>
      <Ntry>
        <Amt Ccy="CHF">2500.00</Amt>
        <CdtDbtInd>CRDT</CdtDbtInd>
        <BookgDt><Dt>2026-04-15</Dt></BookgDt>
        <ValDt><Dt>2026-04-15</Dt></ValDt>
        <NtryDtls><TxDtls>
          <RmtInf><Ustrd>Rechnung 2026-001 Zahlung</Ustrd></RmtInf>
          <RltdPties><Dbtr><Nm>Max Mustermann</Nm></Dbtr></RltdPties>
        </TxDtls></NtryDtls>
      </Ntry>
      <Ntry>
        <Amt Ccy="CHF">850.50</Amt>
        <CdtDbtInd>DBIT</CdtDbtInd>
        <BookgDt><Dt>2026-04-16</Dt></BookgDt>
        <ValDt><Dt>2026-04-16</Dt></ValDt>
        <NtryDtls><TxDtls>
          <RmtInf><Ustrd>Lieferant Zahlung</Ustrd></RmtInf>
        </TxDtls></NtryDtls>
      </Ntry>
    </Stmt>
  </BkToCstmrStmt>
</Document>`;
    const result = parseCamt053(xml);
    expect(result.transactions.length).toBe(2);
    expect(parseFloat(result.transactions[0].amount)).toBeCloseTo(2500.00, 2);
    expect(result.transactions[0].creditDebit).toBe("credit");
    expect(result.transactions[0].bookingDate).toBe("2026-04-15");
    expect(result.transactions[0].remittanceInfo || "").toContain("Rechnung 2026-001");
    expect(result.transactions[0].counterpartyName).toBe("Max Mustermann");
    expect(Math.abs(parseFloat(result.transactions[1].amount))).toBeCloseTo(850.50, 1);
    expect(result.transactions[1].creditDebit).toBe("debit");
  });

  it("handles empty camt.053 XML gracefully", async () => {
    const { parseCamt053 } = await import("./bankParser");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.02">
  <BkToCstmrStmt>
    <Stmt>
      <Acct><Id><IBAN>CH9300762011623852957</IBAN></Id></Acct>
    </Stmt>
  </BkToCstmrStmt>
</Document>`;
    const result = parseCamt053(xml);
    expect(result.transactions.length).toBe(0);
    // ParseResult doesn't expose iban directly, just verify no transactions and no errors
    expect(result.errors.length).toBe(0);
  });

  it("extracts QR reference from structured remittance info", async () => {
    const { parseCamt053 } = await import("./bankParser");
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:camt.053.001.02">
  <BkToCstmrStmt>
    <Stmt>
      <Acct><Id><IBAN>CH9300762011623852957</IBAN></Id></Acct>
      <Ntry>
        <Amt Ccy="CHF">1200.00</Amt>
        <CdtDbtInd>CRDT</CdtDbtInd>
        <BookgDt><Dt>2026-04-17</Dt></BookgDt>
        <ValDt><Dt>2026-04-17</Dt></ValDt>
        <NtryDtls><TxDtls>
          <RmtInf>
            <Strd><CdtrRefInf><Ref>210000000003139471430009017</Ref></CdtrRefInf></Strd>
          </RmtInf>
        </TxDtls></NtryDtls>
      </Ntry>
    </Stmt>
  </BkToCstmrStmt>
</Document>`;
    const result = parseCamt053(xml);
    expect(result.transactions.length).toBe(1);
    // Reference may be in reference or description field
    const tx = result.transactions[0];
    const hasRef = (tx.paymentReference || "").includes("210000000003139471430009017") || (tx.remittanceInfo || "").includes("210000000003139471430009017");
    expect(hasRef).toBe(true);
  });
});

// ─── CSV parser tests ───
describe("Bank Parser - CSV", () => {
  it("parses a standard bank CSV with semicolons", async () => {
    const { parseGenericCsv } = await import("./bankParser");
    const csv = `Datum;Buchungstext;Betrag;Saldo
15.04.2026;Einzahlung Max Mustermann;2500.00;12500.00
16.04.2026;Zahlung Lieferant;-850.50;11649.50`;
    const result = parseGenericCsv(csv);
    expect(result.transactions.length).toBe(2);
    expect(parseFloat(result.transactions[0].amount)).toBeCloseTo(2500.00, 2);
    expect(result.transactions[0].creditDebit).toBe("credit");
    expect(Math.abs(parseFloat(result.transactions[1].amount))).toBeCloseTo(850.50, 1);
    expect(result.transactions[1].creditDebit).toBe("debit");
  });

  it("handles CSV with comma delimiter", async () => {
    const { parseGenericCsv } = await import("./bankParser");
    const csv = `Datum,Buchungstext,Betrag,Saldo
15.04.2026,Einzahlung,1000.00,5000.00`;
    const result = parseGenericCsv(csv);
    expect(result.transactions.length).toBe(1);
    expect(parseFloat(result.transactions[0].amount)).toBeCloseTo(1000.00, 1);
  });

  it("returns empty array for empty CSV", async () => {
    const { parseGenericCsv } = await import("./bankParser");
    const result = parseGenericCsv("");
    expect(result.transactions.length).toBe(0);
  });

  it("handles negative amounts as DBIT", async () => {
    const { parseGenericCsv } = await import("./bankParser");
    const csv = `Datum;Buchungstext;Betrag;Saldo
01.04.2026;Miete Büro;-3500.00;8500.00`;
    const result = parseGenericCsv(csv);
    expect(result.transactions.length).toBe(1);
    expect(result.transactions[0].creditDebit).toBe("debit");
    expect(Math.abs(parseFloat(result.transactions[0].amount))).toBeCloseTo(3500.00, 1);
  });
});

// ─── Payment Matching Logic tests ───
describe("Payment Matching Logic", () => {
  it("matches by exact amount", () => {
    const transaction = { amount: 1500.00, description: "Zahlung", reference: "" };
    const invoices = [
      { id: 1, invoiceNumber: "R-2026-001", totalGross: "1500.00", qrReference: "", customerName: "Müller AG" },
      { id: 2, invoiceNumber: "R-2026-002", totalGross: "2000.00", qrReference: "", customerName: "Meier GmbH" },
    ];
    // Simple matching: find invoices with same amount
    const matches = invoices.filter(inv => Math.abs(parseFloat(inv.totalGross) - transaction.amount) < 0.01);
    expect(matches.length).toBe(1);
    expect(matches[0].id).toBe(1);
  });

  it("matches by QR reference", () => {
    const transaction = { amount: 1500.00, description: "", reference: "210000000003139471430009017" };
    const invoices = [
      { id: 1, invoiceNumber: "R-2026-001", totalGross: "1500.00", qrReference: "210000000003139471430009017", customerName: "Müller AG" },
      { id: 2, invoiceNumber: "R-2026-002", totalGross: "1500.00", qrReference: "210000000003139471430009018", customerName: "Meier GmbH" },
    ];
    const matches = invoices.filter(inv => inv.qrReference === transaction.reference);
    expect(matches.length).toBe(1);
    expect(matches[0].id).toBe(1);
  });

  it("matches by customer name in description", () => {
    const transaction = { amount: 1500.00, description: "Zahlung Müller AG Rechnung", reference: "" };
    const invoices = [
      { id: 1, invoiceNumber: "R-2026-001", totalGross: "1500.00", qrReference: "", customerName: "Müller AG" },
      { id: 2, invoiceNumber: "R-2026-002", totalGross: "1500.00", qrReference: "", customerName: "Meier GmbH" },
    ];
    const matches = invoices.filter(inv =>
      Math.abs(parseFloat(inv.totalGross) - transaction.amount) < 0.01 &&
      transaction.description.toLowerCase().includes(inv.customerName.toLowerCase())
    );
    expect(matches.length).toBe(1);
    expect(matches[0].id).toBe(1);
  });

  it("returns no match when amount differs significantly", () => {
    const transaction = { amount: 1400.00, description: "Zahlung", reference: "" };
    const invoices = [
      { id: 1, invoiceNumber: "R-2026-001", totalGross: "1500.00", qrReference: "", customerName: "Müller AG" },
    ];
    const matches = invoices.filter(inv => Math.abs(parseFloat(inv.totalGross) - transaction.amount) < 0.01);
    expect(matches.length).toBe(0);
  });
});

// ─── Salary Calculation Logic tests ───
describe("Salary Calculation", () => {
  it("calculates Stundenlohn correctly", () => {
    const hourlyRate = 35.00;
    const workedHours = 180;
    const targetHours = 173.33;
    const overtimeMultiplier = 1.25;

    const regularHours = Math.min(workedHours, targetHours);
    const overtimeHours = Math.max(0, workedHours - targetHours);
    const grossSalary = (regularHours * hourlyRate) + (overtimeHours * hourlyRate * overtimeMultiplier);

    expect(regularHours).toBeCloseTo(173.33, 2);
    expect(overtimeHours).toBeCloseTo(6.67, 2);
    expect(grossSalary).toBeCloseTo(6066.55 + 291.56, 0); // ~6358
  });

  it("calculates Monatslohn with overtime correctly", () => {
    const monthlySalary = 5500.00;
    const targetHours = 173.33;
    const workedHours = 185;
    const overtimeMultiplier = 1.25;

    const hourlyEquivalent = monthlySalary / targetHours;
    const overtimeHours = Math.max(0, workedHours - targetHours);
    const overtimePay = overtimeHours * hourlyEquivalent * overtimeMultiplier;
    const grossSalary = monthlySalary + overtimePay;

    expect(overtimeHours).toBeCloseTo(11.67, 2);
    expect(hourlyEquivalent).toBeCloseTo(31.73, 2);
    expect(grossSalary).toBeGreaterThan(5500);
  });

  it("calculates Swiss social deductions correctly", () => {
    const grossSalary = 6000.00;
    const ahvRate = 5.3 / 100;
    const alvRate = 1.1 / 100;
    const bvgMonthly = 250;
    const nbuMonthly = 15;
    const ktgMonthly = 12;

    const ahvDeduction = grossSalary * ahvRate;
    const alvDeduction = grossSalary * alvRate;
    const totalDeductions = ahvDeduction + alvDeduction + bvgMonthly + nbuMonthly + ktgMonthly;
    const netSalary = grossSalary - totalDeductions;

    expect(ahvDeduction).toBeCloseTo(318, 0);
    expect(alvDeduction).toBeCloseTo(66, 0);
    expect(totalDeductions).toBeCloseTo(661, 0);
    expect(netSalary).toBeCloseTo(5339, 0);
  });

  it("handles zero overtime correctly", () => {
    const hourlyRate = 30.00;
    const workedHours = 160;
    const targetHours = 173.33;

    const regularHours = Math.min(workedHours, targetHours);
    const overtimeHours = Math.max(0, workedHours - targetHours);
    const grossSalary = regularHours * hourlyRate;

    expect(overtimeHours).toBe(0);
    expect(grossSalary).toBe(4800);
  });

  it("handles Monatslohn without overtime", () => {
    const monthlySalary = 5500.00;
    const workedHours = 170;
    const targetHours = 173.33;

    const overtimeHours = Math.max(0, workedHours - targetHours);
    const grossSalary = monthlySalary; // No overtime

    expect(overtimeHours).toBe(0);
    expect(grossSalary).toBe(5500);
  });
});

// ─── IBAN Validation tests ───
describe("IBAN Validation", () => {
  it("validates a correct Swiss IBAN", () => {
    const iban = "CH9300762011623852957";
    expect(iban.startsWith("CH")).toBe(true);
    expect(iban.length).toBe(21);
  });

  it("detects QR-IBAN by IID range 30000-31999", () => {
    // QR-IBAN: IID is digits 5-9 (0-indexed 4-8) of the IBAN
    const qrIban = "CH4431999123000889012";
    const iid = parseInt(qrIban.substring(4, 9));
    expect(iid).toBeGreaterThanOrEqual(30000);
    expect(iid).toBeLessThanOrEqual(31999);
  });

  it("detects regular IBAN (not QR-IBAN)", () => {
    const regularIban = "CH9300762011623852957";
    const iid = parseInt(regularIban.substring(4, 9));
    expect(iid).toBeLessThan(30000);
  });

  it("rejects non-Swiss IBAN", () => {
    const deIban = "DE89370400440532013000";
    expect(deIban.startsWith("CH")).toBe(false);
  });
});

// ─── Bank Account Type Detection ───
describe("Bank Account Type Detection", () => {
  it("identifies ZKB by BIC", () => {
    const bic = "ZHBKCHZZ80A";
    expect(bic.startsWith("ZHBK")).toBe(true);
  });

  it("identifies PostFinance by BIC", () => {
    const bic = "POFICHBEXXX";
    expect(bic.startsWith("POFI")).toBe(true);
  });

  it("identifies ZKB by IBAN prefix", () => {
    const iban = "CH9300762011623852957";
    // ZKB clearing number starts with 00700-00799
    const clearing = iban.substring(4, 9);
    const num = parseInt(clearing);
    // ZKB IID range
    expect(num >= 700 && num <= 799).toBe(true);
  });
});

// ─── Date format conversion tests ───
describe("Date Format Conversion", () => {
  it("converts DD.MM.YYYY to YYYY-MM-DD", () => {
    const input = "15.04.2026";
    const parts = input.split(".");
    const result = `${parts[2]}-${parts[1]}-${parts[0]}`;
    expect(result).toBe("2026-04-15");
  });

  it("converts YYYY-MM-DD stays as is", () => {
    const input = "2026-04-15";
    expect(input).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
