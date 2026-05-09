import { createConnection } from "mysql2/promise";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const conn = await createConnection(url);

const statements = [
  `CREATE TABLE IF NOT EXISTS vehicle_type_certs (
    id int AUTO_INCREMENT NOT NULL,
    typenscheinNr varchar(50) NOT NULL,
    marke varchar(100) NOT NULL,
    modell varchar(200) NOT NULL,
    ausfuehrung varchar(300) NOT NULL DEFAULT '',
    baujahr int,
    baujahrBis int,
    motortyp varchar(200) NOT NULL DEFAULT '',
    motorcode varchar(50) NOT NULL DEFAULT '',
    treibstoff enum('benzin','diesel','hybrid','elektro','gas') NOT NULL DEFAULT 'benzin',
    leistungKw int,
    leistungPs int,
    hubraum int,
    karosserieform varchar(100) NOT NULL DEFAULT '',
    tueren int,
    antrieb varchar(50) NOT NULL DEFAULT '',
    getriebe varchar(50) NOT NULL DEFAULT '',
    createdAt timestamp NOT NULL DEFAULT (now()),
    updatedAt timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT vehicle_type_certs_id PRIMARY KEY(id)
  )`,
  // Also ensure parts_catalog, supplier_prices, parts_cart, parts_search_log exist
  `CREATE TABLE IF NOT EXISTS parts_catalog (
    id int AUTO_INCREMENT NOT NULL,
    artikelNr varchar(100) NOT NULL,
    oeNummer varchar(100) NOT NULL DEFAULT '',
    bezeichnung varchar(500) NOT NULL,
    kategorie varchar(100) NOT NULL DEFAULT '',
    hersteller varchar(200) NOT NULL DEFAULT '',
    fahrzeugtyp varchar(500) NOT NULL DEFAULT '',
    ean varchar(50) NOT NULL DEFAULT '',
    imageUrl text,
    teilTyp enum('original','ident','universal') NOT NULL DEFAULT 'ident',
    createdAt timestamp NOT NULL DEFAULT (now()),
    updatedAt timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT parts_catalog_id PRIMARY KEY(id)
  )`,
  `CREATE TABLE IF NOT EXISTS supplier_prices (
    id int AUTO_INCREMENT NOT NULL,
    partId int NOT NULL,
    supplierId int NOT NULL,
    supplierArtikelNr varchar(100) NOT NULL DEFAULT '',
    preis int NOT NULL DEFAULT 0,
    listenpreis int NOT NULL DEFAULT 0,
    rabatt int NOT NULL DEFAULT 0,
    verfuegbarkeit enum('sofort','lager','1-2_tage','3-5_tage','auf_anfrage','nicht_verfuegbar') NOT NULL DEFAULT 'auf_anfrage',
    lieferzeitStunden int NOT NULL DEFAULT 0,
    lagerbestand int NOT NULL DEFAULT 0,
    lastUpdated bigint,
    isActive boolean NOT NULL DEFAULT true,
    createdAt timestamp NOT NULL DEFAULT (now()),
    updatedAt timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT supplier_prices_id PRIMARY KEY(id)
  )`,
  `CREATE TABLE IF NOT EXISTS parts_cart (
    id int AUTO_INCREMENT NOT NULL,
    userId int NOT NULL,
    partId int NOT NULL,
    supplierId int NOT NULL,
    menge int NOT NULL DEFAULT 1,
    preis int NOT NULL DEFAULT 0,
    referenzNr varchar(100) NOT NULL DEFAULT '',
    notiz text,
    createdAt timestamp NOT NULL DEFAULT (now()),
    CONSTRAINT parts_cart_id PRIMARY KEY(id)
  )`,
  `CREATE TABLE IF NOT EXISTS parts_search_log (
    id int AUTO_INCREMENT NOT NULL,
    userId int NOT NULL,
    suchbegriff varchar(255) NOT NULL,
    suchtyp enum('artikelnr','oe_nummer','bezeichnung') NOT NULL DEFAULT 'artikelnr',
    resultCount int NOT NULL DEFAULT 0,
    supplierCount int NOT NULL DEFAULT 0,
    cheapestPrice int NOT NULL DEFAULT 0,
    createdAt timestamp NOT NULL DEFAULT (now()),
    CONSTRAINT parts_search_log_id PRIMARY KEY(id)
  )`,
];

for (const stmt of statements) {
  try {
    await conn.execute(stmt);
    console.log("OK:", stmt.substring(0, 60) + "...");
  } catch (err) {
    if (err.code === "ER_TABLE_EXISTS_ERROR") {
      console.log("SKIP (already exists):", stmt.substring(0, 60) + "...");
    } else {
      console.error("ERROR:", err.message);
    }
  }
}

await conn.end();
console.log("Migration complete!");
