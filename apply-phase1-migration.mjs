import { readFileSync } from 'fs';
import { createConnection } from 'mysql2/promise';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL not set'); process.exit(1); }

const conn = await createConnection(url);

const sql = readFileSync('drizzle/0024_fearless_skrulls.sql', 'utf8');
const statements = sql.split('--> statement-breakpoint').map(s => s.trim()).filter(Boolean);

console.log(`Applying ${statements.length} statements...`);
for (const stmt of statements) {
  const tableName = stmt.match(/CREATE TABLE `(\w+)`/)?.[1] || 'unknown';
  try {
    await conn.execute(stmt);
    console.log(`  ✓ Created table: ${tableName}`);
  } catch (err) {
    if (err.code === 'ER_TABLE_EXISTS_ERROR') {
      console.log(`  ⊘ Table already exists: ${tableName}`);
    } else {
      console.error(`  ✗ Error creating ${tableName}:`, err.message);
    }
  }
}

// Also seed document_sequences with initial values
const seqs = [
  ['quotation', 'OFF', 2026],
  ['workorder', 'AUF', 2026],
  ['invoice', 'RE', 2026],
];
for (const [type, prefix, year] of seqs) {
  try {
    await conn.execute(
      `INSERT INTO document_sequences (documentType, currentNumber, prefix, year) VALUES (?, 0, ?, ?) ON DUPLICATE KEY UPDATE year = VALUES(year)`,
      [type, prefix, year]
    );
    console.log(`  ✓ Seeded sequence: ${type} (${prefix}-${year})`);
  } catch (err) {
    console.log(`  ⊘ Sequence ${type} already exists`);
  }
}

// Add CRM extension columns to customers table if not present
const crmColumns = [
  [`ALTER TABLE customers ADD COLUMN companyName varchar(255) NOT NULL DEFAULT '' AFTER lastName`, 'companyName'],
  [`ALTER TABLE customers ADD COLUMN customerType enum('privat','firma','flotte') NOT NULL DEFAULT 'privat' AFTER companyName`, 'customerType'],
  [`ALTER TABLE customers ADD COLUMN vatNumber varchar(50) NOT NULL DEFAULT '' AFTER customerType`, 'vatNumber'],
  [`ALTER TABLE customers ADD COLUMN paymentTerms varchar(100) NOT NULL DEFAULT '30 Tage netto' AFTER vatNumber`, 'paymentTerms'],
  [`ALTER TABLE customers ADD COLUMN preferredContact enum('telefon','email','whatsapp','sms') DEFAULT 'telefon' AFTER paymentTerms`, 'preferredContact'],
];
for (const [stmt, col] of crmColumns) {
  try {
    await conn.execute(stmt);
    console.log(`  ✓ Added column customers.${col}`);
  } catch (err) {
    if (err.code === 'ER_DUP_FIELDNAME') {
      console.log(`  ⊘ Column customers.${col} already exists`);
    } else {
      console.error(`  ✗ Error adding customers.${col}:`, err.message);
    }
  }
}

await conn.end();
console.log('Migration complete!');
