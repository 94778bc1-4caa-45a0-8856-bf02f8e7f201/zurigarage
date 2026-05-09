/**
 * Update Manager (Jetmir Kurtisi, ID 120354) permissions:
 * Manager darf nur Dashboard, Kunden und Einlagerung sehen.
 * 
 * Permissions needed:
 * - kunde_anlegen, kunde_bearbeiten, kunde_loeschen (Kunden CRUD)
 * - einlagerung_verwalten (Einlagerung)
 * - termine_verwalten (Dashboard Termine anzeigen)
 * 
 * All other permissions should be revoked (set to false).
 */

import mysql from "mysql2/promise";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL not set");
  process.exit(1);
}

const MANAGER_USER_ID = 120354; // Jetmir Kurtisi

// Only these permissions should be granted
const ALLOWED_PERMISSIONS = [
  "kunde_anlegen",
  "kunde_bearbeiten",
  "kunde_loeschen",
  "einlagerung_verwalten",
  "termine_verwalten",
];

// All permissions that should be explicitly revoked
const ALL_PERMISSIONS = [
  "sms_senden",
  "whatsapp_senden",
  "email_senden",
  "kunde_anlegen",
  "kunde_bearbeiten",
  "kunde_loeschen",
  "termine_verwalten",
  "einlagerung_verwalten",
  "kampagnen_senden",
  "vorlagen_verwalten",
  "mahnwesen_einsehen",
  "mahnwesen_versenden",
  "mahnwesen_einstellungen",
  "ferien_einsehen",
  "ferien_verwalten",
  "monatsabschluss_einsehen",
  "lohnabrechnung_einsehen",
  "bank_import",
  "debitoren_einsehen",
  "finanzen_einsehen",
];

async function main() {
  const conn = await mysql.createConnection(DATABASE_URL);
  
  console.log("Updating permissions for Manager (Jetmir Kurtisi, ID", MANAGER_USER_ID, ")...");
  
  // First, delete all existing permissions for this user
  await conn.execute("DELETE FROM user_permissions WHERE userId = ?", [MANAGER_USER_ID]);
  console.log("  Cleared all existing permissions");
  
  // Insert only allowed permissions
  for (const perm of ALLOWED_PERMISSIONS) {
    await conn.execute(
      "INSERT INTO user_permissions (userId, permission, granted, grantedBy) VALUES (?, ?, true, ?)",
      [MANAGER_USER_ID, perm, MANAGER_USER_ID]
    );
    console.log(`  ✓ Granted: ${perm}`);
  }
  
  // Insert revoked permissions for the rest
  for (const perm of ALL_PERMISSIONS) {
    if (!ALLOWED_PERMISSIONS.includes(perm)) {
      await conn.execute(
        "INSERT INTO user_permissions (userId, permission, granted, grantedBy) VALUES (?, ?, false, ?)",
        [MANAGER_USER_ID, perm, MANAGER_USER_ID]
      );
      console.log(`  ✗ Revoked: ${perm}`);
    }
  }
  
  // Verify
  const [rows] = await conn.execute(
    "SELECT permission, granted FROM user_permissions WHERE userId = ? ORDER BY permission",
    [MANAGER_USER_ID]
  );
  console.log("\nFinal permissions:");
  for (const row of rows) {
    console.log(`  ${row.granted ? '✓' : '✗'} ${row.permission}`);
  }
  
  await conn.end();
  console.log("\nDone!");
}

main().catch(console.error);
