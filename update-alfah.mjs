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
  
  // 1. Rename "Alpha Autoersatzteile" to "ALFAH" if it exists
  const [alphaRows] = await conn.execute("SELECT id FROM suppliers WHERE name LIKE '%Alpha%'");
  if (alphaRows.length > 0) {
    await conn.execute(
      "UPDATE suppliers SET name = 'ALFAH', website = 'https://alfah.de', description = 'Deutscher Ersatzteil-Händler mit breitem Online-Sortiment für PKW und Nutzfahrzeuge. Schnelle Lieferung in die Schweiz.' WHERE name LIKE '%Alpha%'"
    );
    console.log("Renamed Alpha -> ALFAH");
  } else {
    console.log("No 'Alpha' supplier found in DB");
  }

  // 2. Save ALFAH credentials
  const [alfahRows] = await conn.execute("SELECT id FROM suppliers WHERE name = 'ALFAH' LIMIT 1");
  if (alfahRows.length > 0) {
    const alfahId = alfahRows[0].id;
    const encrypted = encryptCredentials({
      username: "info@zuerigarage.ch",
      password: "Level42ZZ",
      portalUrl: "https://alfah.de/shop/search",
    });
    await conn.execute(
      "UPDATE suppliers SET credentials = ?, connectionStatus = 'konfiguriert', apiUrl = ? WHERE id = ?",
      [encrypted, "https://alfah.de/shop/search", alfahId]
    );
    console.log(`ALFAH credentials saved (supplier ID: ${alfahId})`);
  } else {
    console.log("ALFAH supplier not found in DB");
  }

  await conn.end();
  console.log("Done!");
}

main().catch(e => { console.error(e); process.exit(1); });
