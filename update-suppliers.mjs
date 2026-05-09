import mysql from "mysql2/promise";
import crypto from "crypto";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) { console.error("No DATABASE_URL"); process.exit(1); }

const ENCRYPTION_KEY = (process.env.JWT_SECRET || "").slice(0, 32).padEnd(32, "0");

function encryptCredentials(data) {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-gcm", Buffer.from(ENCRYPTION_KEY), iv);
  let encrypted = cipher.update(JSON.stringify(data), "utf8", "hex");
  encrypted += cipher.final("hex");
  const tag = cipher.getAuthTag().toString("hex");
  return `${iv.toString("hex")}:${tag}:${encrypted}`;
}

async function main() {
  const conn = await mysql.createConnection(DATABASE_URL);
  
  // 1. Rename "Loch Autoersatzteile" to "Lorch Autoersatzteile" if it exists
  const [lochRows] = await conn.execute("SELECT id FROM suppliers WHERE name LIKE '%Loch%'");
  if (lochRows.length > 0) {
    await conn.execute("UPDATE suppliers SET name = 'Lorch Autoersatzteile', website = 'https://www.lorch.ch' WHERE name LIKE '%Loch%'");
    console.log("Renamed Loch -> Lorch Autoersatzteile");
  } else {
    console.log("No 'Loch' supplier found in DB (may not be seeded yet)");
  }

  // 2. Save ESA credentials
  const [esaRows] = await conn.execute("SELECT id FROM suppliers WHERE name LIKE '%ESA%' LIMIT 1");
  if (esaRows.length > 0) {
    const esaId = esaRows[0].id;
    const encrypted = encryptCredentials({
      username: "info@zuerigarage.ch",
      password: "0558006Garage",
      portalUrl: "https://www.esa.ch/de/vehicle/catalog",
    });
    await conn.execute(
      "UPDATE suppliers SET credentials = ?, connectionStatus = 'konfiguriert', apiUrl = ? WHERE id = ?",
      [encrypted, "https://www.esa.ch/de/vehicle/catalog", esaId]
    );
    console.log(`ESA credentials saved (supplier ID: ${esaId})`);
  } else {
    console.log("ESA supplier not found in DB - may need to seed first");
  }

  await conn.end();
  console.log("Done!");
}

main().catch(e => { console.error(e); process.exit(1); });
