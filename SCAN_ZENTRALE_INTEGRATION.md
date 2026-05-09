# Scan-Zentrale Integration für Züri Garage Kalender

## Zusammenfassung

Die **Scan-Zentrale** wurde in den exportierten Quellcode des bestehenden Manus-Projekts **„Züri Garage Kalender“** integriert. Die Integration ist kein externer Link, sondern ein echtes Dashboard-Modul unter den bestehenden Admin-Routen.

| Bereich | Ergebnis |
|---|---|
| Dashboard-Route | Neue Routen unter `/termine/dashboard/scans`, `/termine/dashboard/scans/manual`, `/termine/dashboard/scans/archive` und `/termine/dashboard/scans/reporting` |
| Sidebar | Neuer Menüpunkt **Scan-Zentrale** in der Werkstatt-Gruppe |
| Berechtigungen | Neues Einzelrecht `scan_zentrale_verwalten`; Finanz-/Reportingdaten zusätzlich auf `admin`, `buchhalter` und `geschaeftsfuehrer` beschränkt |
| Backend | Neuer tRPC-Router `documents` für Upload, Archiv, Dossierliste, Reporting und manuelle Prüfung |
| Datenbank | Neue Tabelle `scan_documents` plus manuelle Migration `drizzle/0040_scan_documents.sql` |
| Dateiablage | Uploads werden über die bestehende Storage-Schicht unter `scanncenter-zg/...` abgelegt |

## Wichtige geänderte oder neue Dateien

| Datei | Zweck |
|---|---|
| `client/src/App.tsx` | Lazy-Import und Routen für die Scan-Zentrale ergänzt |
| `client/src/components/DashboardLayout.tsx` | Sidebar-Menüpunkt **Scan-Zentrale** mit Rollen-/Berechtigungslogik ergänzt |
| `client/src/lib/i18n.tsx` | Mehrsprachiger Sidebar-Schlüssel `sidebar.scanCenter` ergänzt |
| `client/src/pages/ScanCenter.tsx` | Neue Scan-Zentrale-Oberfläche mit Upload, manueller Kontrolle, Archiv/Dossiers und Reporting |
| `server/routers.ts` | `documents`-Router registriert |
| `server/routers/documents.ts` | Backend-Endpunkte für Dokumente, Uploads, manuelle Prüfung und Reporting |
| `server/scanDocuments.ts` | Dokumenttyp-Erkennung, Lieferantenprüfung, Plausibilitätsprüfung und Dateinamenslogik |
| `server/db.ts` | Datenbankhelfer, Reporting, Dossierabgleich und neues Einzelrecht `scan_zentrale_verwalten` |
| `drizzle/schema.ts` | Tabelle `scan_documents` ergänzt |
| `drizzle/0040_scan_documents.sql` | Manuelle SQL-Migration für die neue Tabelle |
| `server/scanCenter.test.ts` | Fokussierte Vitest-Regressionstests für die Scan-Zentrale |

## Durchgeführte Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `pnpm check` | Erfolgreich, TypeScript kompiliert ohne Fehler |
| `pnpm exec vitest run server/scanCenter.test.ts --reporter=dot` | Erfolgreich, 3 Tests bestanden |
| `pnpm build` | Erfolgreich, Produktionsbuild enthält `ScanCenter-*.js` |
| Vollständige bestehende Testsuite | Nicht erfolgreich wegen bereits vorhandener datenbanknaher Alt-Testprobleme, insbesondere fehlender Tabellen wie `system_config` in der lokalen Testdatenbank. Der fokussierte Scan-Zentrale-Test läuft isoliert erfolgreich. |

## Rollen- und Zugriffskonzept

Die Scan-Zentrale ist im Sidebar-Menü grundsätzlich für berechtigte Mitarbeitende sichtbar. Zusätzlich wurde das Einzelrecht `scan_zentrale_verwalten` in die bestehende Rechteverwaltung aufgenommen. Manager behalten die im bestehenden Dashboard vorhandene eingeschränkte Sonderansicht, inklusive Dashboard, Kunden, Einlagerung und Scan-Zentrale.

> Zahlungs- und Umsatz-Reporting-Endpunkte sind backendseitig zusätzlich auf `admin`, `buchhalter` und `geschaeftsfuehrer` beschränkt. Dadurch reicht eine rein sichtbare UI-Navigation nicht aus, um Finanzdaten unberechtigt abzurufen.

## Nächste Schritte zur Veröffentlichung

1. Das beigefügte ZIP-Paket in das Manus-Projekt **„Züri Garage Kalender“** zurückspielen beziehungsweise über den Manus-Code-/GitHub-Workflow synchronisieren.
2. Die Migration `drizzle/0040_scan_documents.sql` auf die Produktionsdatenbank anwenden, falls Manus die Migrationen nicht automatisch ausführt.
3. Das Projekt in Manus neu bauen und veröffentlichen.
4. Nach Veröffentlichung unter `https://zurigarage.info/termine/dashboard` mit einem berechtigten Konto prüfen, ob **Scan-Zentrale** in der Sidebar erscheint.
5. Rollenprüfung im Browser nachholen: berechtigte Werkstatt-/Manager-Rollen sollen Upload und Archiv sehen; Finanz-/Reportingdaten sollen nur Admin, Buchhaltung und Geschäftsführung öffnen können.

## Hinweis

Ich habe das Live-Deployment nicht selbst durchgeführt. Die Umsetzung liegt im exportierten und geprüften Quellcodepaket vor; die Live-Domain zeigt den neuen Menüpunkt erst nach dem Zurückspielen und Veröffentlichen des geänderten Projekts in Manus.
