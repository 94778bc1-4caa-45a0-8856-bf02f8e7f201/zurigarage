import mysql from "mysql2/promise";

const url = process.env.DATABASE_URL;
if (!url) { console.error("No DATABASE_URL"); process.exit(1); }

const conn = await mysql.createConnection(url);

// 1. Create service_catalog table
const [tables] = await conn.execute("SHOW TABLES LIKE 'service_catalog'");
if (tables.length === 0) {
  await conn.execute(`
    CREATE TABLE service_catalog (
      id INT AUTO_INCREMENT PRIMARY KEY,
      category ENUM('reifen','service','bremsen','karosserie','elektrik','motor','getriebe','fahrwerk','klima','inspektion','sonstiges') NOT NULL DEFAULT 'sonstiges',
      name VARCHAR(500) NOT NULL,
      description TEXT,
      itemType ENUM('arbeit','material','fremdleistung') NOT NULL DEFAULT 'arbeit',
      unit VARCHAR(20) NOT NULL DEFAULT 'Stk.',
      unitPrice INT NOT NULL DEFAULT 0,
      laborMinutes INT NOT NULL DEFAULT 0,
      isFixedPrice BOOLEAN NOT NULL DEFAULT true,
      isActive BOOLEAN NOT NULL DEFAULT true,
      sortOrder INT NOT NULL DEFAULT 0,
      articleNumber VARCHAR(50) NOT NULL DEFAULT '',
      createdAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  console.log("Created service_catalog table");
} else {
  console.log("service_catalog already exists");
}

// 2. Add paymentLinkToken to invoices
try {
  await conn.execute("ALTER TABLE invoices ADD COLUMN paymentLinkToken VARCHAR(64) DEFAULT '' NOT NULL");
  console.log("Added paymentLinkToken to invoices");
} catch(e) { console.log("paymentLinkToken:", e.message.includes("Duplicate") ? "already exists" : e.message); }

// 3. Add source to work_order_items
try {
  await conn.execute("ALTER TABLE work_order_items ADD COLUMN source ENUM('stammdaten','freiposition','lieferant','werkstattdb') NOT NULL DEFAULT 'freiposition' AFTER itemType");
  console.log("Added source to work_order_items");
} catch(e) { console.log("source:", e.message.includes("Duplicate") ? "already exists" : e.message); }

// 4. Add catalogItemId to work_order_items
try {
  await conn.execute("ALTER TABLE work_order_items ADD COLUMN catalogItemId INT DEFAULT NULL AFTER source");
  console.log("Added catalogItemId to work_order_items");
} catch(e) { console.log("catalogItemId:", e.message.includes("Duplicate") ? "already exists" : e.message); }

// 5. Add supplierName to work_order_items
try {
  await conn.execute("ALTER TABLE work_order_items ADD COLUMN supplierName VARCHAR(100) DEFAULT '' NOT NULL AFTER catalogItemId");
  console.log("Added supplierName to work_order_items");
} catch(e) { console.log("supplierName:", e.message.includes("Duplicate") ? "already exists" : e.message); }

// 6. Add articleNumber to work_order_items
try {
  await conn.execute("ALTER TABLE work_order_items ADD COLUMN articleNumber VARCHAR(100) DEFAULT '' NOT NULL AFTER supplierName");
  console.log("Added articleNumber to work_order_items");
} catch(e) { console.log("articleNumber:", e.message.includes("Duplicate") ? "already exists" : e.message); }

// 7. Seed some default service catalog items for Züri Garage
const [existing] = await conn.execute("SELECT COUNT(*) as cnt FROM service_catalog");
if (existing[0].cnt === 0) {
  const items = [
    ["reifen", "Reifenwechsel 4 Räder (am Fahrzeug)", "arbeit", "Pauschale", 8000, 30, true, 1],
    ["reifen", "Rädermontage 4 Räder (Kompletträder)", "arbeit", "Pauschale", 6000, 20, true, 2],
    ["reifen", "Reifenmontage auf Felge (pro Rad)", "arbeit", "Stk.", 2500, 15, true, 3],
    ["reifen", "Auswuchten (pro Rad)", "arbeit", "Stk.", 1500, 10, true, 4],
    ["reifen", "Ventil ersetzen (pro Rad)", "material", "Stk.", 800, 5, true, 5],
    ["reifen", "RDKS-Sensor programmieren (pro Rad)", "arbeit", "Stk.", 2000, 10, true, 6],
    ["reifen", "Reifeneinlagerung (pro Saison, 4 Räder)", "fremdleistung", "Pauschale", 10000, 0, true, 7],
    ["service", "Ölwechsel inkl. Filter", "arbeit", "Pauschale", 12000, 30, true, 1],
    ["service", "Bremsflüssigkeit wechseln", "arbeit", "Pauschale", 8000, 30, true, 2],
    ["service", "Klimaservice (Kältemittel nachfüllen)", "arbeit", "Pauschale", 15000, 45, true, 3],
    ["service", "Fahrzeugcheck / Sicherheitscheck", "arbeit", "Pauschale", 9500, 30, true, 4],
    ["service", "MFK-Vorbereitung", "arbeit", "Std.", 18964, 60, false, 5],
    ["bremsen", "Bremsbeläge vorne wechseln", "arbeit", "Pauschale", 25000, 60, true, 1],
    ["bremsen", "Bremsbeläge hinten wechseln", "arbeit", "Pauschale", 22000, 60, true, 2],
    ["bremsen", "Bremsscheiben + Beläge vorne", "arbeit", "Pauschale", 45000, 90, true, 3],
    ["bremsen", "Bremsscheiben + Beläge hinten", "arbeit", "Pauschale", 40000, 90, true, 4],
    ["inspektion", "Kleine Inspektion", "arbeit", "Pauschale", 25000, 60, true, 1],
    ["inspektion", "Grosse Inspektion", "arbeit", "Pauschale", 45000, 120, true, 2],
    ["sonstiges", "Diagnose / Fehlerauslese", "arbeit", "Pauschale", 9500, 30, true, 1],
    ["sonstiges", "Werkstattarbeit (pro Stunde)", "arbeit", "Std.", 18964, 60, false, 2],
  ];
  
  for (const [cat, name, type, unit, price, minutes, fixed, sort] of items) {
    await conn.execute(
      "INSERT INTO service_catalog (category, name, itemType, unit, unitPrice, laborMinutes, isFixedPrice, sortOrder) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [cat, name, type, unit, price, minutes, fixed, sort]
    );
  }
  console.log(`Seeded ${items.length} default service catalog items`);
}

await conn.end();
console.log("Migration complete!");
