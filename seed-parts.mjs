import { createConnection } from "mysql2/promise";

const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL not set"); process.exit(1); }

const conn = await createConnection(url);

// Check if suppliers already have the parts-relevant ones
const [existingSuppliers] = await conn.execute("SELECT id, name FROM suppliers WHERE supplierType = 'teilelieferant' OR supplierType = 'grosshandel' LIMIT 10");
console.log("Existing suppliers:", existingSuppliers.length);

// Ensure key suppliers exist
const supplierData = [
  { name: "Derendinger", type: "teilelieferant", website: "https://www.derendinger.ch", desc: "Grösster Autoteile-Grosshändler der Schweiz", account: "DER-001" },
  { name: "Technomag", type: "teilelieferant", website: "https://www.technomag.ch", desc: "Autoteile und Werkstattbedarf", account: "TEC-001" },
  { name: "Hostettler Autotechnik", type: "teilelieferant", website: "https://www.hostettler.com", desc: "Autoteile, Werkzeuge und Zubehör", account: "HOS-001" },
  { name: "ESA", type: "grosshandel", website: "https://www.esa.ch", desc: "Einkaufsorganisation des Schweizerischen Auto- und Motorfahrzeuggewerbes", account: "ESA-001" },
  { name: "SAG (Swiss Automotive Group)", type: "teilelieferant", website: "https://www.sag-ag.ch", desc: "Autoteile-Distribution Schweiz", account: "SAG-001" },
];

const supplierIds = {};
for (const s of supplierData) {
  const [existing] = await conn.execute("SELECT id FROM suppliers WHERE name = ?", [s.name]);
  if (existing.length > 0) {
    supplierIds[s.name] = existing[0].id;
    console.log(`Supplier ${s.name} already exists (ID: ${existing[0].id})`);
  } else {
    const [result] = await conn.execute(
      "INSERT INTO suppliers (name, supplierType, website, description, accountNumber, connectionStatus, isActive) VALUES (?, ?, ?, ?, ?, 'konfiguriert', true)",
      [s.name, s.type, s.website, s.desc, s.account]
    );
    supplierIds[s.name] = result.insertId;
    console.log(`Created supplier ${s.name} (ID: ${result.insertId})`);
  }
}

// Seed Typenschein data (Swiss vehicle type certificates)
const typenscheine = [
  { nr: "1VD123", marke: "VW", modell: "Golf", ausf: "Golf VIII 2.0 TDI", bj: 2020, bjBis: 2024, motor: "2.0 TDI", code: "DFYA", treib: "diesel", kw: 110, ps: 150, hub: 1968, karo: "Limousine", tuer: 5, antrieb: "Vorderrad", getriebe: "Schaltgetriebe" },
  { nr: "1VD456", marke: "VW", modell: "Golf", ausf: "Golf VIII 1.5 TSI", bj: 2020, bjBis: 2024, motor: "1.5 TSI", code: "DADA", treib: "benzin", kw: 110, ps: 150, hub: 1498, karo: "Limousine", tuer: 5, antrieb: "Vorderrad", getriebe: "DSG" },
  { nr: "1BM789", marke: "BMW", modell: "3er", ausf: "320d xDrive (G20)", bj: 2019, bjBis: 2024, motor: "2.0d", code: "B47D20", treib: "diesel", kw: 140, ps: 190, hub: 1995, karo: "Limousine", tuer: 4, antrieb: "Allrad", getriebe: "Automatik" },
  { nr: "1BM012", marke: "BMW", modell: "3er", ausf: "330i (G20)", bj: 2019, bjBis: 2024, motor: "2.0 Turbo", code: "B48B20", treib: "benzin", kw: 190, ps: 258, hub: 1998, karo: "Limousine", tuer: 4, antrieb: "Hinterrad", getriebe: "Automatik" },
  { nr: "1MB345", marke: "Mercedes-Benz", modell: "C-Klasse", ausf: "C 220 d (W206)", bj: 2021, bjBis: 2025, motor: "2.0d + Mild-Hybrid", code: "OM654", treib: "diesel", kw: 147, ps: 200, hub: 1993, karo: "Limousine", tuer: 4, antrieb: "Hinterrad", getriebe: "Automatik" },
  { nr: "1AD678", marke: "Audi", modell: "A4", ausf: "A4 Avant 40 TDI quattro (B9)", bj: 2019, bjBis: 2024, motor: "2.0 TDI", code: "DTUA", treib: "diesel", kw: 140, ps: 190, hub: 1968, karo: "Kombi", tuer: 5, antrieb: "Allrad", getriebe: "S tronic" },
  { nr: "1SK901", marke: "Skoda", modell: "Octavia", ausf: "Octavia Combi 2.0 TDI", bj: 2020, bjBis: 2024, motor: "2.0 TDI", code: "DFYA", treib: "diesel", kw: 110, ps: 150, hub: 1968, karo: "Kombi", tuer: 5, antrieb: "Vorderrad", getriebe: "DSG" },
  { nr: "1TY234", marke: "Toyota", modell: "Corolla", ausf: "Corolla Touring Sports Hybrid", bj: 2019, bjBis: 2024, motor: "1.8 Hybrid", code: "2ZR-FXE", treib: "hybrid", kw: 90, ps: 122, hub: 1798, karo: "Kombi", tuer: 5, antrieb: "Vorderrad", getriebe: "CVT" },
  { nr: "1TS567", marke: "Tesla", modell: "Model 3", ausf: "Model 3 Long Range", bj: 2021, bjBis: 2025, motor: "Dual Motor", code: "EV", treib: "elektro", kw: 324, ps: 441, hub: null, karo: "Limousine", tuer: 4, antrieb: "Allrad", getriebe: "Automatik" },
  { nr: "1FR890", marke: "Ford", modell: "Focus", ausf: "Focus Turnier 1.5 EcoBlue", bj: 2018, bjBis: 2023, motor: "1.5 EcoBlue", code: "XWDB", treib: "diesel", kw: 88, ps: 120, hub: 1499, karo: "Kombi", tuer: 5, antrieb: "Vorderrad", getriebe: "Schaltgetriebe" },
  { nr: "1OP123", marke: "Opel", modell: "Astra", ausf: "Astra L 1.2 Turbo", bj: 2022, bjBis: 2025, motor: "1.2 Turbo", code: "F12XHL", treib: "benzin", kw: 96, ps: 130, hub: 1199, karo: "Limousine", tuer: 5, antrieb: "Vorderrad", getriebe: "Automatik" },
  { nr: "1SE456", marke: "Seat", modell: "Leon", ausf: "Leon ST 1.5 TSI", bj: 2020, bjBis: 2024, motor: "1.5 TSI", code: "DADA", treib: "benzin", kw: 110, ps: 150, hub: 1498, karo: "Kombi", tuer: 5, antrieb: "Vorderrad", getriebe: "DSG" },
];

for (const t of typenscheine) {
  const [existing] = await conn.execute("SELECT id FROM vehicle_type_certs WHERE typenscheinNr = ?", [t.nr]);
  if (existing.length > 0) {
    console.log(`Typenschein ${t.nr} already exists`);
    continue;
  }
  await conn.execute(
    `INSERT INTO vehicle_type_certs (typenscheinNr, marke, modell, ausfuehrung, baujahr, baujahrBis, motortyp, motorcode, treibstoff, leistungKw, leistungPs, hubraum, karosserieform, tueren, antrieb, getriebe)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [t.nr, t.marke, t.modell, t.ausf, t.bj, t.bjBis, t.motor, t.code, t.treib, t.kw, t.ps, t.hub, t.karo, t.tuer, t.antrieb, t.getriebe]
  );
  console.log(`Created Typenschein ${t.nr} (${t.marke} ${t.modell})`);
}

// Seed parts catalog with realistic auto parts
const parts = [
  // Bremsen
  { art: "BP-VW-001", oe: "5Q0698151", bez: "Bremsbeläge vorne VW Golf VII/VIII", kat: "Bremsen", herst: "TRW", fz: "VW Golf, Audi A3, Skoda Octavia, Seat Leon", typ: "ident" },
  { art: "BP-VW-002", oe: "5Q0698451", bez: "Bremsbeläge hinten VW Golf VII/VIII", kat: "Bremsen", herst: "TRW", fz: "VW Golf, Audi A3, Skoda Octavia, Seat Leon", typ: "ident" },
  { art: "BD-VW-001", oe: "5Q0615301F", bez: "Bremsscheiben vorne VW Golf VIII 312mm", kat: "Bremsen", herst: "Brembo", fz: "VW Golf, Audi A3, Skoda Octavia", typ: "ident" },
  { art: "BD-VW-002", oe: "5Q0615601G", bez: "Bremsscheiben hinten VW Golf VIII 272mm", kat: "Bremsen", herst: "ATE", fz: "VW Golf, Audi A3, Skoda Octavia", typ: "ident" },
  { art: "BP-BMW-001", oe: "34106888459", bez: "Bremsbeläge vorne BMW 3er G20/G21", kat: "Bremsen", herst: "Textar", fz: "BMW 3er, BMW 4er", typ: "ident" },
  { art: "BD-BMW-001", oe: "34116860912", bez: "Bremsscheiben vorne BMW 3er G20 330mm", kat: "Bremsen", herst: "Zimmermann", fz: "BMW 3er, BMW 4er", typ: "ident" },
  { art: "BP-MB-001", oe: "A0004207800", bez: "Bremsbeläge vorne Mercedes C-Klasse W206", kat: "Bremsen", herst: "Jurid", fz: "Mercedes-Benz C-Klasse, E-Klasse", typ: "ident" },
  // Filter
  { art: "OF-VW-001", oe: "04E115561H", bez: "Ölfilter VW/Audi 1.4/1.5 TSI", kat: "Filter", herst: "MANN-FILTER", fz: "VW Golf, Audi A3, Skoda Octavia, Seat Leon", typ: "ident" },
  { art: "AF-VW-001", oe: "5Q0129620B", bez: "Luftfilter VW Golf VIII 1.5 TSI", kat: "Filter", herst: "MAHLE", fz: "VW Golf, Audi A3, Skoda Octavia", typ: "ident" },
  { art: "KF-VW-001", oe: "5Q0819653", bez: "Innenraumfilter/Pollenfilter VW Golf VIII", kat: "Filter", herst: "BOSCH", fz: "VW Golf, Audi A3, Skoda Octavia, Seat Leon", typ: "ident" },
  { art: "OF-BMW-001", oe: "11428507683", bez: "Ölfilter BMW 3er/5er B47/B48", kat: "Filter", herst: "MANN-FILTER", fz: "BMW 3er, BMW 5er", typ: "ident" },
  { art: "FF-VW-001", oe: "5Q0127401B", bez: "Kraftstofffilter VW Golf VIII 2.0 TDI", kat: "Filter", herst: "HENGST", fz: "VW Golf, Audi A3, Skoda Octavia", typ: "ident" },
  // Zündung
  { art: "ZK-VW-001", oe: "04E905612C", bez: "Zündkerze VW/Audi 1.5 TSI (4 Stück)", kat: "Zündung", herst: "NGK", fz: "VW Golf, Audi A3, Skoda Octavia, Seat Leon", typ: "ident" },
  { art: "ZS-VW-001", oe: "04E905110K", bez: "Zündspule VW/Audi 1.5 TSI", kat: "Zündung", herst: "BERU", fz: "VW Golf, Audi A3, Skoda Octavia", typ: "ident" },
  // Fahrwerk
  { art: "SA-VW-001", oe: "5Q0413031GJ", bez: "Stossdämpfer vorne VW Golf VIII", kat: "Fahrwerk", herst: "SACHS", fz: "VW Golf, Audi A3, Skoda Octavia", typ: "ident" },
  { art: "SA-VW-002", oe: "5Q0513049EP", bez: "Stossdämpfer hinten VW Golf VIII", kat: "Fahrwerk", herst: "BILSTEIN", fz: "VW Golf, Audi A3, Skoda Octavia", typ: "ident" },
  { art: "KL-VW-001", oe: "5Q0411303R", bez: "Koppelstange vorne VW Golf VIII", kat: "Fahrwerk", herst: "LEMFÖRDER", fz: "VW Golf, Audi A3, Skoda Octavia", typ: "ident" },
  // Beleuchtung
  { art: "HL-VW-001", oe: "5H0941005", bez: "Scheinwerfer links VW Golf VIII LED", kat: "Beleuchtung", herst: "HELLA", fz: "VW Golf", typ: "ident" },
  { art: "BL-VW-001", oe: "H7", bez: "Glühlampe H7 55W (2er Set)", kat: "Beleuchtung", herst: "OSRAM", fz: "Universal", typ: "universal" },
  // Kühlung
  { art: "WP-VW-001", oe: "04E121600P", bez: "Wasserpumpe VW/Audi 1.5 TSI", kat: "Kühlung", herst: "INA", fz: "VW Golf, Audi A3, Skoda Octavia", typ: "ident" },
  { art: "TH-VW-001", oe: "04E121113D", bez: "Thermostat VW/Audi 1.5 TSI", kat: "Kühlung", herst: "WAHLER", fz: "VW Golf, Audi A3, Skoda Octavia", typ: "ident" },
  // Antrieb
  { art: "ZR-VW-001", oe: "04E198119", bez: "Zahnriemensatz VW/Audi 1.5 TSI", kat: "Antrieb", herst: "CONTITECH", fz: "VW Golf, Audi A3, Skoda Octavia", typ: "ident" },
  { art: "KU-VW-001", oe: "02Q141025N", bez: "Kupplungssatz VW Golf VIII 1.5 TSI", kat: "Antrieb", herst: "LUK", fz: "VW Golf, Skoda Octavia", typ: "ident" },
  // Auspuff
  { art: "KA-VW-001", oe: "5Q0254500QX", bez: "Katalysator VW Golf VIII 1.5 TSI", kat: "Auspuff", herst: "WALKER", fz: "VW Golf", typ: "ident" },
  { art: "DPF-VW-001", oe: "04L131765BQ", bez: "Dieselpartikelfilter VW Golf VIII 2.0 TDI", kat: "Auspuff", herst: "HJS", fz: "VW Golf, Audi A3, Skoda Octavia", typ: "ident" },
];

const partIds = {};
for (const p of parts) {
  const [existing] = await conn.execute("SELECT id FROM parts_catalog WHERE artikelNr = ?", [p.art]);
  if (existing.length > 0) {
    partIds[p.art] = existing[0].id;
    console.log(`Part ${p.art} already exists`);
  } else {
    const [result] = await conn.execute(
      "INSERT INTO parts_catalog (artikelNr, oeNummer, bezeichnung, kategorie, hersteller, fahrzeugtyp, teilTyp) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [p.art, p.oe, p.bez, p.kat, p.herst, p.fz, p.typ]
    );
    partIds[p.art] = result.insertId;
    console.log(`Created part ${p.art} (${p.bez})`);
  }
}

// Seed supplier prices (realistic Swiss prices in Rappen)
const priceData = [
  // Bremsbeläge vorne VW - different prices per supplier
  { art: "BP-VW-001", supplier: "Derendinger", preis: 6890, liste: 8500, rabatt: 19, verf: "sofort", lz: 4, bestand: 25 },
  { art: "BP-VW-001", supplier: "Technomag", preis: 7250, liste: 8500, rabatt: 15, verf: "lager", lz: 8, bestand: 12 },
  { art: "BP-VW-001", supplier: "Hostettler Autotechnik", preis: 7100, liste: 8500, rabatt: 16, verf: "sofort", lz: 6, bestand: 8 },
  { art: "BP-VW-001", supplier: "ESA", preis: 6750, liste: 8500, rabatt: 21, verf: "1-2_tage", lz: 24, bestand: 50 },
  { art: "BP-VW-001", supplier: "SAG (Swiss Automotive Group)", preis: 7400, liste: 8500, rabatt: 13, verf: "sofort", lz: 4, bestand: 15 },
  // Bremsbeläge hinten VW
  { art: "BP-VW-002", supplier: "Derendinger", preis: 5490, liste: 6800, rabatt: 19, verf: "sofort", lz: 4, bestand: 18 },
  { art: "BP-VW-002", supplier: "Technomag", preis: 5800, liste: 6800, rabatt: 15, verf: "lager", lz: 8, bestand: 10 },
  { art: "BP-VW-002", supplier: "ESA", preis: 5350, liste: 6800, rabatt: 21, verf: "1-2_tage", lz: 24, bestand: 30 },
  // Bremsscheiben vorne VW
  { art: "BD-VW-001", supplier: "Derendinger", preis: 14500, liste: 18900, rabatt: 23, verf: "sofort", lz: 4, bestand: 6 },
  { art: "BD-VW-001", supplier: "Technomag", preis: 15200, liste: 18900, rabatt: 20, verf: "lager", lz: 12, bestand: 4 },
  { art: "BD-VW-001", supplier: "Hostettler Autotechnik", preis: 14800, liste: 18900, rabatt: 22, verf: "1-2_tage", lz: 24, bestand: 2 },
  { art: "BD-VW-001", supplier: "ESA", preis: 13900, liste: 18900, rabatt: 26, verf: "3-5_tage", lz: 72, bestand: 0 },
  // Bremsscheiben hinten VW
  { art: "BD-VW-002", supplier: "Derendinger", preis: 9800, liste: 12500, rabatt: 22, verf: "sofort", lz: 4, bestand: 8 },
  { art: "BD-VW-002", supplier: "Technomag", preis: 10200, liste: 12500, rabatt: 18, verf: "lager", lz: 12, bestand: 5 },
  // BMW Bremsbeläge
  { art: "BP-BMW-001", supplier: "Derendinger", preis: 8900, liste: 11200, rabatt: 21, verf: "sofort", lz: 4, bestand: 10 },
  { art: "BP-BMW-001", supplier: "Technomag", preis: 9200, liste: 11200, rabatt: 18, verf: "lager", lz: 12, bestand: 6 },
  { art: "BP-BMW-001", supplier: "Hostettler Autotechnik", preis: 8750, liste: 11200, rabatt: 22, verf: "1-2_tage", lz: 24, bestand: 3 },
  // BMW Bremsscheiben
  { art: "BD-BMW-001", supplier: "Derendinger", preis: 18500, liste: 24000, rabatt: 23, verf: "1-2_tage", lz: 24, bestand: 2 },
  { art: "BD-BMW-001", supplier: "Technomag", preis: 19200, liste: 24000, rabatt: 20, verf: "3-5_tage", lz: 72, bestand: 0 },
  // Mercedes Bremsbeläge
  { art: "BP-MB-001", supplier: "Derendinger", preis: 9500, liste: 12000, rabatt: 21, verf: "sofort", lz: 4, bestand: 7 },
  { art: "BP-MB-001", supplier: "ESA", preis: 9100, liste: 12000, rabatt: 24, verf: "1-2_tage", lz: 24, bestand: 15 },
  // Ölfilter VW
  { art: "OF-VW-001", supplier: "Derendinger", preis: 1290, liste: 1800, rabatt: 28, verf: "sofort", lz: 4, bestand: 50 },
  { art: "OF-VW-001", supplier: "Technomag", preis: 1350, liste: 1800, rabatt: 25, verf: "sofort", lz: 4, bestand: 35 },
  { art: "OF-VW-001", supplier: "Hostettler Autotechnik", preis: 1250, liste: 1800, rabatt: 31, verf: "sofort", lz: 6, bestand: 40 },
  { art: "OF-VW-001", supplier: "ESA", preis: 1190, liste: 1800, rabatt: 34, verf: "lager", lz: 8, bestand: 100 },
  // Luftfilter VW
  { art: "AF-VW-001", supplier: "Derendinger", preis: 2890, liste: 3800, rabatt: 24, verf: "sofort", lz: 4, bestand: 20 },
  { art: "AF-VW-001", supplier: "Technomag", preis: 3100, liste: 3800, rabatt: 18, verf: "lager", lz: 12, bestand: 8 },
  { art: "AF-VW-001", supplier: "ESA", preis: 2750, liste: 3800, rabatt: 28, verf: "1-2_tage", lz: 24, bestand: 30 },
  // Pollenfilter
  { art: "KF-VW-001", supplier: "Derendinger", preis: 2190, liste: 2900, rabatt: 24, verf: "sofort", lz: 4, bestand: 30 },
  { art: "KF-VW-001", supplier: "Technomag", preis: 2350, liste: 2900, rabatt: 19, verf: "sofort", lz: 4, bestand: 20 },
  { art: "KF-VW-001", supplier: "ESA", preis: 2050, liste: 2900, rabatt: 29, verf: "lager", lz: 8, bestand: 45 },
  // BMW Ölfilter
  { art: "OF-BMW-001", supplier: "Derendinger", preis: 1590, liste: 2200, rabatt: 28, verf: "sofort", lz: 4, bestand: 25 },
  { art: "OF-BMW-001", supplier: "Technomag", preis: 1650, liste: 2200, rabatt: 25, verf: "lager", lz: 12, bestand: 15 },
  // Kraftstofffilter
  { art: "FF-VW-001", supplier: "Derendinger", preis: 3490, liste: 4500, rabatt: 22, verf: "sofort", lz: 4, bestand: 12 },
  { art: "FF-VW-001", supplier: "Technomag", preis: 3700, liste: 4500, rabatt: 18, verf: "1-2_tage", lz: 24, bestand: 5 },
  { art: "FF-VW-001", supplier: "ESA", preis: 3350, liste: 4500, rabatt: 26, verf: "lager", lz: 8, bestand: 20 },
  // Zündkerzen
  { art: "ZK-VW-001", supplier: "Derendinger", preis: 4890, liste: 6200, rabatt: 21, verf: "sofort", lz: 4, bestand: 20 },
  { art: "ZK-VW-001", supplier: "Technomag", preis: 5100, liste: 6200, rabatt: 18, verf: "sofort", lz: 4, bestand: 15 },
  { art: "ZK-VW-001", supplier: "Hostettler Autotechnik", preis: 4750, liste: 6200, rabatt: 23, verf: "lager", lz: 8, bestand: 10 },
  // Zündspule
  { art: "ZS-VW-001", supplier: "Derendinger", preis: 5890, liste: 7500, rabatt: 21, verf: "sofort", lz: 4, bestand: 8 },
  { art: "ZS-VW-001", supplier: "Technomag", preis: 6200, liste: 7500, rabatt: 17, verf: "1-2_tage", lz: 24, bestand: 4 },
  // Stossdämpfer vorne
  { art: "SA-VW-001", supplier: "Derendinger", preis: 15900, liste: 21000, rabatt: 24, verf: "sofort", lz: 4, bestand: 4 },
  { art: "SA-VW-001", supplier: "Technomag", preis: 16500, liste: 21000, rabatt: 21, verf: "1-2_tage", lz: 24, bestand: 2 },
  { art: "SA-VW-001", supplier: "ESA", preis: 15200, liste: 21000, rabatt: 28, verf: "3-5_tage", lz: 72, bestand: 0 },
  // Stossdämpfer hinten
  { art: "SA-VW-002", supplier: "Derendinger", preis: 12900, liste: 17000, rabatt: 24, verf: "sofort", lz: 4, bestand: 6 },
  { art: "SA-VW-002", supplier: "Technomag", preis: 13500, liste: 17000, rabatt: 21, verf: "1-2_tage", lz: 24, bestand: 3 },
  // Koppelstange
  { art: "KL-VW-001", supplier: "Derendinger", preis: 3290, liste: 4200, rabatt: 22, verf: "sofort", lz: 4, bestand: 15 },
  { art: "KL-VW-001", supplier: "ESA", preis: 3100, liste: 4200, rabatt: 26, verf: "lager", lz: 8, bestand: 25 },
  // Wasserpumpe
  { art: "WP-VW-001", supplier: "Derendinger", preis: 8900, liste: 11500, rabatt: 23, verf: "sofort", lz: 4, bestand: 5 },
  { art: "WP-VW-001", supplier: "Technomag", preis: 9200, liste: 11500, rabatt: 20, verf: "1-2_tage", lz: 24, bestand: 3 },
  { art: "WP-VW-001", supplier: "ESA", preis: 8500, liste: 11500, rabatt: 26, verf: "3-5_tage", lz: 72, bestand: 0 },
  // Thermostat
  { art: "TH-VW-001", supplier: "Derendinger", preis: 4500, liste: 5800, rabatt: 22, verf: "sofort", lz: 4, bestand: 10 },
  { art: "TH-VW-001", supplier: "Technomag", preis: 4800, liste: 5800, rabatt: 17, verf: "lager", lz: 12, bestand: 6 },
  // Zahnriemensatz
  { art: "ZR-VW-001", supplier: "Derendinger", preis: 28900, liste: 38000, rabatt: 24, verf: "sofort", lz: 4, bestand: 3 },
  { art: "ZR-VW-001", supplier: "Technomag", preis: 30500, liste: 38000, rabatt: 20, verf: "1-2_tage", lz: 24, bestand: 2 },
  { art: "ZR-VW-001", supplier: "ESA", preis: 27500, liste: 38000, rabatt: 28, verf: "3-5_tage", lz: 72, bestand: 0 },
  // Kupplungssatz
  { art: "KU-VW-001", supplier: "Derendinger", preis: 45000, liste: 58000, rabatt: 22, verf: "1-2_tage", lz: 24, bestand: 1 },
  { art: "KU-VW-001", supplier: "Technomag", preis: 47500, liste: 58000, rabatt: 18, verf: "3-5_tage", lz: 72, bestand: 0 },
  // Glühlampe H7
  { art: "BL-VW-001", supplier: "Derendinger", preis: 1890, liste: 2400, rabatt: 21, verf: "sofort", lz: 4, bestand: 100 },
  { art: "BL-VW-001", supplier: "Technomag", preis: 1950, liste: 2400, rabatt: 19, verf: "sofort", lz: 4, bestand: 80 },
  { art: "BL-VW-001", supplier: "Hostettler Autotechnik", preis: 1800, liste: 2400, rabatt: 25, verf: "sofort", lz: 6, bestand: 60 },
  { art: "BL-VW-001", supplier: "ESA", preis: 1750, liste: 2400, rabatt: 27, verf: "lager", lz: 8, bestand: 200 },
];

let priceCreated = 0;
let priceSkipped = 0;
for (const p of priceData) {
  const partId = partIds[p.art];
  const suppId = supplierIds[p.supplier];
  if (!partId || !suppId) {
    console.log(`Skipping price: part=${p.art} (${partId}), supplier=${p.supplier} (${suppId})`);
    continue;
  }
  const [existing] = await conn.execute(
    "SELECT id FROM supplier_prices WHERE partId = ? AND supplierId = ?",
    [partId, suppId]
  );
  if (existing.length > 0) {
    priceSkipped++;
    continue;
  }
  await conn.execute(
    `INSERT INTO supplier_prices (partId, supplierId, preis, listenpreis, rabatt, verfuegbarkeit, lieferzeitStunden, lagerbestand, lastUpdated, isActive)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, true)`,
    [partId, suppId, p.preis, p.liste, p.rabatt, p.verf, p.lz, p.bestand, Date.now()]
  );
  priceCreated++;
}

console.log(`\nPrices: ${priceCreated} created, ${priceSkipped} skipped (already exist)`);

await conn.end();
console.log("\nSeed complete!");
