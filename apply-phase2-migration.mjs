import mysql from 'mysql2/promise';
import fs from 'fs';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL not set'); process.exit(1); }

const conn = await mysql.createConnection(url);

const sql = fs.readFileSync('./drizzle/phase2-migration.sql', 'utf8');
const statements = sql.split(/;\s*\n/).filter(s => s.trim() && !s.trim().startsWith('--'));

for (const stmt of statements) {
  const trimmed = stmt.trim();
  if (!trimmed) continue;
  try {
    await conn.execute(trimmed);
    const match = trimmed.match(/CREATE TABLE IF NOT EXISTS `(\w+)`/);
    if (match) console.log(`✓ Table ${match[1]} created/exists`);
    else console.log(`✓ Statement executed`);
  } catch (err) {
    console.error(`✗ Error: ${err.message}`);
  }
}

// Also add the companyName, customerType, vatNumber, preferredContact columns to customers if they don't exist
const alterStatements = [
  "ALTER TABLE `customers` ADD COLUMN `companyName` varchar(255) DEFAULT '' NOT NULL",
  "ALTER TABLE `customers` ADD COLUMN `customerType` enum('privat','firma','flotte') DEFAULT 'privat' NOT NULL",
  "ALTER TABLE `customers` ADD COLUMN `vatNumber` varchar(50) DEFAULT '' NOT NULL",
  "ALTER TABLE `customers` ADD COLUMN `preferredContact` enum('telefon','email','whatsapp','sms') DEFAULT 'telefon'",
];

for (const stmt of alterStatements) {
  try {
    await conn.execute(stmt);
    console.log(`✓ ALTER: ${stmt.substring(0, 60)}...`);
  } catch (err) {
    if (err.code === 'ER_DUP_FIELDNAME') {
      console.log(`⊘ Column already exists: ${stmt.substring(0, 60)}...`);
    } else {
      console.error(`✗ ALTER Error: ${err.message}`);
    }
  }
}

// Mark migration as applied in __drizzle_migrations
try {
  await conn.execute(
    "INSERT INTO `__drizzle_migrations` (`hash`, `created_at`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `created_at` = VALUES(`created_at`)",
    ['0025_remarkable_human_fly', Date.now()]
  );
  console.log('✓ Migration 0025 recorded in __drizzle_migrations');
} catch (err) {
  console.log(`⊘ Could not record migration: ${err.message}`);
}

await conn.end();
console.log('\nPhase 2 migration complete!');
