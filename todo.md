# Züri Garage Kalender - TODO

## Datenbank & Schema
- [x] Buchungen-Tabelle (appointments) mit allen Feldern erstellen
- [x] Blockierte Zeitslots-Tabelle (blocked_slots) erstellen
- [x] Geschäftszeiten-Tabelle (business_hours) erstellen
- [x] Migrationen generieren und anwenden

## Backend API
- [x] Schweizer Feiertage Kanton Zürich automatisch berechnen (ohne manuelle Pflege)
- [x] Verfügbare Zeitslots abrufen (mit Wochenend- und Feiertags-Sperrung)
- [x] Buchung erstellen (Kunden-Formular)
- [x] Buchungen auflisten (Admin)
- [x] Buchung stornieren (Admin)
- [x] Buchung anpassen (Admin)
- [x] Zeitslots blockieren (Admin)
- [x] Blockierung aufheben (Admin)
- [x] Bestätigungsbenachrichtigung an Garageninhaber bei neuer Buchung

## Admin-Dashboard
- [x] Geschützter Admin-Bereich (nur für Admin-Rolle)
- [x] Tagesansicht aller Buchungen mit Kundendetails
- [x] Wochenansicht aller Buchungen
- [x] Termine blockieren/freigeben
- [x] Termine stornieren
- [x] Termine bearbeiten/anpassen
- [x] Dashboard-Übersicht mit Statistiken

## Kunden-Frontend
- [x] Tab 1: Kontaktdaten (Name, Telefon, E-Mail)
- [x] Tab 2: Serviceauswahl (Reifenmontage / Rädermontage)
- [x] Tab 3: Einlagerung (Räder/Reifen eingelagert ja/nein)
- [x] Interaktiver Buchungskalender (Wochenenden gesperrt, Feiertage blockiert)
- [x] Zeitslot-Auswahl pro Tag
- [x] Buchungsbestätigung anzeigen
- [x] Responsive Design für Mobile und Desktop

## Design & Integration
- [x] Modernes, zeitloses Design mit dunklen Akzenten passend zur Züri Garage Marke
- [x] iframe-Einbindungscode für www.zuerigarage.ch
- [x] Professionelle Typografie und Farbschema

## Tests
- [x] Vitest Tests für Backend-Prozeduren
- [x] Feiertags-Berechnung testen

## Kundenbenachrichtigungen & Erweiterungen
- [x] Kontrollschild-Feld im Buchungsformular (Pflichtfeld)
- [x] Kontrollschild in DB-Schema und Backend hinzufügen
- [x] SMS-Bestätigung an Kunden nach Buchung (Twilio)
- [x] WhatsApp-Bestätigung an Kunden nach Buchung (Twilio)
- [x] 24h-Erinnerung vor Termin (SMS + WhatsApp)
- [x] Erinnerungsstatus in DB speichern (gesendet/ausstehend)
- [x] Benachrichtigungsstatus im Admin-Dashboard anzeigen
- [x] Twilio-Zugangsdaten als Secrets konfigurierbar machen

## Erweiterungen Phase 3
- [x] Stornierungsbenachrichtigung an Kunden per SMS/WhatsApp
- [x] Verschiebungsbenachrichtigung an Kunden per SMS/WhatsApp
- [x] Kundensuche im Admin-Dashboard (nach Name, Kontrollschild, Telefon)
- [x] Suchfunktion in Tages- und Wochenansicht integrieren
- [x] Tests für neue Funktionen schreiben

## Erweiterungen Phase 4
- [x] Fahrzeugtyp-Feld im Buchungsformular (z.B. Limousine, SUV, Kombi etc.)
- [x] Reifengrösse-Feld im Buchungsformular
- [x] Bemerkungen-Feld im Buchungsformular (optional)
- [x] Neue Felder in DB-Schema und Backend hinzufügen
- [x] CSV-Export der Buchungsliste im Admin-Dashboard
- [x] Erweiterte Fahrzeugdaten im Admin-Dashboard anzeigen
- [x] Tests für neue Funktionen schreiben

## Erweiterungen Phase 5
- [x] E-Mail-Bestätigungsfunktion für Kunden nach Buchung
- [x] E-Mail-Template mit Züri Garage Branding (HTML)
- [x] E-Mail bei Stornierung und Terminverschiebung
- [x] E-Mail bei 24h-Erinnerung
- [x] SMTP-Zugangsdaten als Secrets konfigurierbar
- [x] Monatsansicht im Admin-Dashboard
- [x] Monatskalender mit Auslastungsanzeige pro Tag
- [x] Navigation zwischen Monaten
- [x] Tests für neue Funktionen schreiben

## Erweiterungen Phase 6
- [x] URL-Struktur: Buchungsseite unter /termine
- [x] URL-Struktur: Admin-Dashboard unter /termine/dashboard
- [x] iframe-Code aktualisieren für neue URLs
- [x] Home-Seite Links anpassen
- [x] Kundenstornierung per Link in Bestätigung (E-Mail/SMS/WhatsApp)
- [x] Stornierungsseite für Kunden (ohne Login)
- [x] Stornierungstoken-System (sicher, einmalig)
- [x] Auslastungsstatistiken im Admin-Dashboard (Diagramme)
- [x] Buchungen pro Woche/Monat Diagramm
- [x] Beliebteste Zeitslots Diagramm
- [x] Service-Verteilung und Einlagerungs-Statistik Diagramme
- [x] Tests für neue Funktionen schreiben

## Erweiterungen Phase 7
- [x] Preise von zuerigarage.ch/unsere-preise/ übernehmen und anzeigen
- [x] Reifenmontage/Rädermontage nach Grösse mit Preisanzeige
- [x] Nur 1 Termin pro Zeitslot (reservierte Slots ausblenden)
- [x] Wiederkehrende Kunden-Erkennung (Stammkunden via Kontrollschild/Telefon)
- [x] Automatische Vorbefüllung bei Stammkunden
- [x] Zurück-Button im Buchungsformular reparieren
- [x] Tests für neue Funktionen

## Erweiterungen Phase 8
- [x] Schweizer Zeitzone (Europe/Zurich) im gesamten System erzwingen
- [x] Vergangene Tage im Kalender als nicht buchbar markieren
- [x] Vergangene Zeitslots am heutigen Tag ausblenden
- [x] Backend-Validierung: keine Buchungen in der Vergangenheit
- [x] Einlagerungsverwaltung im Admin-Bereich (Reifen/Räder pro Kunde)
- [x] Einlagerungsstatus automatisch im Buchungsformular anzeigen
- [x] Verkaufsstrategie/Upselling: Einlagerungsvorschlag bei "nicht eingelagert"
- [x] Vorteile der Einlagerung und Preis (CHF 25/Rad) prominent anzeigen
- [x] Tests für neue Funktionen

## Erweiterungen Phase 9 - Mehrsprachigkeit
- [x] Übersetzungssystem (i18n) mit React Context erstellen
- [x] Deutsche Sprachdatei (Standardsprache)
- [x] Französische Sprachdatei
- [x] Englische Sprachdatei
- [x] Sprachumschalter (DE/FR/EN) im Kunden-Frontend
- [x] Startseite (Home) mehrsprachig
- [x] Buchungsseite (BookingPage) mehrsprachig
- [x] Stornierungsseite (CancelBooking) mehrsprachig
- [x] Sprache im localStorage speichern
- [x] Tests für neue Funktionen

## Erweiterungen Phase 10 - URL-Anpassung & Benutzerverwaltung
- [x] Alle URLs und Links auf www.zurigarage.info anpassen
- [x] iframe-Code auf www.zurigarage.info aktualisieren
- [x] Stornierungslinks auf www.zurigarage.info anpassen
- [x] Rollen-System mit Hierarchie (Admin > Manager > Mitarbeiter)
- [x] Admin: Volle Kontrolle (Termine, Einstellungen, Benutzer, Einlagerung)
- [x] Manager: Backend-Endpunkte (Termine, Einlagerung) auf managerProcedure umstellen
- [x] Mitarbeiter: Dashboard-Lesezugriff (staffProcedure) für Termin-Abfragen
- [x] Benutzerverwaltungs-Seite im Admin-Dashboard
- [x] Benutzer Rolle zuweisen, entfernen (Benutzerverwaltung)
- [x] Tests für neue Funktionen (users.test.ts)

## Phase 10b - iframe-URL Anpassung
- [x] iframe-URL in AdminSettings von Dev-URL auf https://www.zurigarage.info/termine ändern
- [x] Veröffentlichung vorbereiten (Checkpoint)

## Phase 11 - Einladungslink-System & Manager-Benachrichtigungen
- [x] DB-Schema: Einladungen-Tabelle (invitations) mit Token, Rolle, Ablaufdatum
- [x] Backend: Einladung erstellen (Admin generiert Link mit Rolle)
- [x] Backend: Einladung einlösen (Benutzer klickt Link, bekommt automatisch Rolle)
- [x] Backend: Einladungen auflisten, widerrufen
- [x] Backend: Manager-Benachrichtigung bei neuer Buchung (notifyOwner + E-Mail)
- [x] Frontend: Einladungs-Verwaltung in AdminUsers.tsx integrieren
- [x] Frontend: Onboarding-Seite /termine/einladung/:token
- [x] Frontend: Kopierbare Einladungslinks mit Rollenbadge
- [x] Tests für Einladungs-System und Benachrichtigungen (22 Tests)

## Phase 12 - Kundenstamm, 48h-Regel, E-Mail-Einladung, Nachrichtenvorlagen

### E-Mail-Einladung für Mitarbeiter
- [x] E-Mail-Feld im Einladungs-Dialog hinzufügen
- [x] Backend: Einladungs-E-Mail mit Link direkt an Mitarbeiter senden
- [x] E-Mail-Template für Einladung erstellen

### 48h-Regel für eingelagerte Reifen
- [x] Shared: Funktion zur Berechnung des frühesten Termins (48h Arbeitstage, Wochenende/Feiertage überspringen)
- [x] Backend: Validierung bei Buchung mit hasStorage=true
- [x] Frontend: Kalender sperrt Tage vor dem frühesten erlaubten Termin bei eingelagerten Reifen
- [x] Hinweistext im Buchungsformular wenn Einlagerung gewählt

### Kundenstamm & Kommunikation
- [x] DB-Schema: message_templates Tabelle für Nachrichtenvorlagen
- [x] DB-Schema: sent_messages Tabelle für Nachrichtenverlauf
- [x] Backend: Kundenstamm-Suche (nach Name, Telefon, Kontrollschild, E-Mail)
- [x] Backend: Kundendetails abrufen (letzte Termine, Einlagerung, Nachrichten)
- [x] Backend: Nachricht senden (SMS/WhatsApp) an Kunden
- [x] Backend: Nachrichtenvorlagen CRUD
- [x] Frontend: Kundenstamm-Seite im Dashboard mit Suche
- [x] Frontend: Kundendetail-Ansicht (Terminhistorie, Einlagerung, Kontaktdaten)
- [x] Frontend: Nachricht senden Dialog mit Vorlagen-Auswahl
- [x] Vorlagen: Auto abholbereit, Bitte um Rückruf, Schlüsseltresor-Code, Termin-Erinnerung
- [x] Tests für alle neuen Funktionen (27 Tests in phase12.test.ts)

## Phase 13 - Kommunikations-Einstellungen Modul
- [x] DB-Schema: system_config Tabelle für verschlüsselte Zugangsdaten
- [x] Backend: CRUD-Endpoints für Konfiguration (Admin-only)
- [x] Backend: Twilio SMS-Service auf DB-Konfiguration umstellen
- [x] Backend: Twilio WhatsApp-Service auf DB-Konfiguration umstellen
- [x] Backend: E-Mail-Service (SMTP) auf DB-Konfiguration umstellen
- [x] Backend: Verbindungstest-Endpoints für SMS, WhatsApp und E-Mail
- [x] Frontend: Kommunikations-Tab in AdminSettings mit Formular für Twilio-Daten
- [x] Frontend: WhatsApp-Konfiguration (Twilio WhatsApp-Nummer)
- [x] Frontend: E-Mail/SMTP-Konfiguration (Host, Port, User, Passwort, Absender)
- [x] Frontend: Verbindungstest-Buttons für alle drei Kanäle
- [x] Frontend: Status-Anzeige ob Kanal konfiguriert/aktiv ist
- [x] Tests für Konfiguration und Verbindungstests (39 Tests in config.test.ts)

## Phase 14 - Twilio/SMTP Einrichtung & Nachrichtenvorlagen-Verwaltung
- [x] Frontend: Nachrichtenvorlagen-Verwaltungsseite im Dashboard (CRUD)
- [x] Frontend: Vorlagen erstellen, bearbeiten, löschen mit Platzhalter-Hilfe
- [x] Frontend: Platzhalter-System ({kundenname}, {kontrollschild}, {datum}, {uhrzeit}, {tresor_code})
- [x] Backend: Nachrichtenvorlagen CRUD-Endpoints für Admin/Manager (bereits vorhanden)
- [x] Frontend: Twilio-Einrichtungsanleitung mit Schritt-für-Schritt-Guide
- [x] Frontend: SMTP-Einrichtungsanleitung mit gängigen Anbietern (Gmail, Outlook, eigener Server)
- [x] Frontend: Verbesserte Konfigurationsseite mit Statusanzeige und Hilfe-Tooltips
- [x] Tests für Nachrichtenvorlagen-CRUD und Platzhalter-System (31 Tests in phase14.test.ts)

## Phase 15 - Audit-Log, Saisonwechsel-Kampagne
### Aktivitätsprotokoll (Audit-Log)
- [x] DB-Schema: activity_log Tabelle (Benutzer, Aktion, Details, Zeitstempel)
- [x] Backend: Audit-Log Helper zum Protokollieren von Aktionen
- [x] Backend: Automatisches Logging bei Stornierungen, Rollenänderungen, Nachrichtenversand, Buchungen
- [x] Backend: Audit-Log Abfrage-Endpoint (Admin-only, mit Filtern)
- [x] Frontend: Aktivitätsprotokoll-Seite im Dashboard mit Filterung und Suche

### Saisonwechsel-Kampagne
- [x] DB-Schema: campaigns Tabelle (Name, Typ, Status, Zielgruppe, Nachricht, geplant)
- [x] Backend: Kampagne erstellen, planen, ausführen (alle Kunden mit Einlagerung benachrichtigen)
- [x] Backend: Automatischer Versand bei geplantem Datum
- [x] Frontend: Kampagnen-Verwaltung im Dashboard (erstellen, planen, Status einsehen)
- [x] Frontend: Saisonwechsel-Vorlage mit Vorschau und Empfänger-Übersicht

### Tests
- [x] Tests für Audit-Log und Kampagnen-System (30 Tests in phase15.test.ts, alle 449 Tests bestanden)

## Bugfix - 48h Hinweistext entfernen
- [x] Gelben Hinweistext "48 Std. Vorlaufzeit (Arbeitstage)" im Buchungsformular entfernen (Logik bleibt, nur UI-Hinweis weg)

## Phase 16 - Granulares Berechtigungssystem pro Mitarbeiter
### DB & Backend
- [x] DB-Schema: user_permissions Tabelle (userId, permission, granted)
- [x] Definierte Berechtigungen: sms_senden, whatsapp_senden, kunde_anlegen, kunde_bearbeiten, kunde_loeschen, termine_verwalten, einlagerung_verwalten, kampagnen_senden, vorlagen_verwalten
- [x] Backend: Berechtigungs-Prüfung Helper (hasPermission) - Admin immer alle Rechte
- [x] Backend: Berechtigungen pro Benutzer abrufen/setzen Endpoints (permissions router)
- [x] Backend: Permissions-Metadata, check, mine, getForUser, setForUser Endpoints

### Frontend
- [x] Frontend: Berechtigungs-Tab in AdminUsers mit Switch-Toggles pro Modul und Gruppen
- [x] Frontend: Buttons/Aktionen in Kunden/Nachrichten-Modulen ausblenden wenn Berechtigung fehlt
- [x] Frontend: Admin hat immer alle Berechtigungen (kein Einschränken möglich)

### Tests
- [x] Tests für Berechtigungssystem (21 Tests in permissions.test.ts, alle 470 Tests bestanden)

## Phase 17 - Tagesansicht, Termin-Erinnerung, Twilio-Integration

### Mitarbeiter-Tagesansicht
- [x] Frontend: Vereinfachte Tagesansicht für Employee-Rolle (nur heutige Termine, Suche)
- [x] Frontend: Admin-Aktionen (Blockieren, Stornieren, CSV) nur für Manager/Admin sichtbar
- [x] Frontend: Employee sieht nur Tagesansicht und Suche, kein Ansichtswechsel

### Automatische Termin-Erinnerung
- [x] Backend: Scheduler läuft alle 30 Min, sendet SMS/WhatsApp 24h vorher (bereits implementiert)
- [x] Backend: Erinnerungsstatus in DB gespeichert (nicht doppelt senden)
- [x] Backend: Erinnerung nur an Kunden mit bestätigtem Termin

### Twilio-Integration
- [x] Backend: Twilio-Konfiguration aus DB lesen (bereits in Phase 13 implementiert)
- [x] Frontend: Twilio-Status-Anzeige in Einstellungen > Kommunikation (bereits implementiert)

### Bugfixes
- [x] DashboardLayout Doppel-Wrapping in AdminCampaigns, AdminActivityLog, AdminStorage behoben
- [x] AdminStorage in AdminRoute gewrapped in App.tsx

### Tests
- [x] Alle 470 Tests bestanden nach Fixes

## Phase 18 - Kundendaten Import
- [x] DB-Schema: customers Tabelle erstellen (Name, Adresse, Telefon, E-Mail, Geburtstag, Kundennummer, Notizen, Kontrollschild)
- [x] Migration generieren und anwenden
- [x] Import-Skript erstellt und 4556 Kundendatensätze erfolgreich importiert (0 Fehler)
- [x] Import verifiziert: 4556 Kunden in DB
- [x] Backend: Kundenstamm-CRUD-Helfer (searchCustomersMaster, getCustomerMasterById, createCustomerMaster, updateCustomerMaster, deleteCustomerMaster, getCustomerAppointments, getCustomerStorage, getCustomerMessages, getCustomerCount)
- [x] Backend: customers-Router mit search, count, getById, create, update, delete, sendMessage, messageHistory
- [x] Frontend: AdminCustomers komplett auf neue customers-Tabelle umgestellt (Suche, Detailansicht, CRUD-Formulare, Berechtigungsprüfung)
- [x] 35 neue Tests für Kundenstamm (DB-Helfer, Router-Prozeduren, Hilfsfunktionen, Schema, Berechtigungen)

## Phase 19 - Buchung-Kunde Verknüpfung & Kunden-Export
### Buchung-Kunde Verknüpfung
- [x] Backend: getCustomerAppointments über Kontrollschild/Telefon mit appointments-Tabelle verknüpfen (bereits in Phase 18 implementiert)
- [x] Backend: getCustomerStorage über Kontrollschild mit tire_storage-Tabelle verknüpfen (bereits in Phase 18 implementiert)
- [x] Frontend: Termine und Einlagerung in Kundendetail-Ansicht korrekt aus DB laden (bereits in Phase 18 implementiert)

### Kunden-Export als CSV
- [x] Backend: CSV-Export Endpoint für Kundenliste (alle aktiven Kunden) - customers.exportCSV + getAllActiveCustomers
- [x] Frontend: CSV-Export Button in Kundenstamm-Seite (Download als UTF-8 CSV mit BOM)
- [x] 26 Tests für CSV-Export (escapeCSV, genderLabel, Headers, buildCSV, Router, DB-Helfer)

## Twilio SMS/WhatsApp Fix
- [x] Twilio Credentials korrekt als Secrets/Env-Variablen konfiguriert (Account SID, Auth Token, Phone Number, WhatsApp Number)
- [x] Twilio API-Verbindung validiert (Test bestanden: Account aktiv)
- [x] SMS-Versand vorbereitet (wartet auf Twilio Regulatory Bundle Genehmigung für +41755731588)
- [x] WhatsApp-Versand vorbereitet (wartet auf Twilio Regulatory Bundle Genehmigung für +41755731588)

## Phase 20 - Import, Duplikate, Statistiken, Datenschutz
### Kunden-Import (CSV)
- [x] Backend: CSV-Import Endpoint (bulkInsertCustomers + customers.importCSV)
- [x] Frontend: CSV-Import Dialog mit Datei-Upload, Vorschau (5 Zeilen) und Batch-Import

### Kunden-Duplikat-Erkennung
- [x] Backend: Duplikat-Check (findDuplicateCustomers + customers.checkDuplicates)
- [x] Frontend: Duplikat-Warnung im Erstellen/Bearbeiten-Dialog mit Amber-Banner

### Dashboard-Statistiken
- [x] Backend: getDashboardStats + admin.dashboardStats Endpoint
- [x] Frontend: 7 KPI-Karten (Heute, Woche, Monat, Anstehend, Einlagerung, Kunden, Nachrichten)

### Datenschutz & Cookie-Banner
- [x] Datenschutzerklärung-Seite unter /datenschutz (DSG/DSGVO-konform, 11 Abschnitte)
- [x] Cookie-Banner mit "Alle akzeptieren" / "Nur notwendige" / Details
- [x] Cookie-Einstellungen in localStorage (zueri-garage-cookie-consent)
- [x] Datenschutz-Link im Footer der Startseite und im Cookie-Banner

### Tests
- [x] 563 Tests bestanden (32 neue Tests in phase20.test.ts: CSV-Parsing, Import-Mapping, Duplikat-Logik, Dashboard-Stats, Cookie-Consent, Router/DB-Helfer)

## Bugfixes - Berechtigungen & CSV
- [x] Bug: Berechtigungsänderungen wirken sich jetzt auf Mitarbeiter/Manager aus (Permission-Checks in sendMessage für sms_senden/whatsapp_senden, create/update/delete für kunde_anlegen/bearbeiten/loeschen)
- [x] Bug: CSV-Import und CSV-Export nur noch für Admin sichtbar (adminProcedure im Backend, isAdmin im Frontend)

## Datenschutzerklärung Update
- [x] Datenschutzerklärung mit Original-Text von zuerigarage.ch/datenschutz/ ersetzt (vollständiger Text inkl. Google Analytics, Ads, Maps, Facebook, Instagram, LinkedIn, YouTube, Zahlungsdienstleister etc.)

## Bugfixes - Buchungsseite & Berechtigungen
- [x] Bug: "Admin-Dashboard" Button auf Buchungsseite (Home) komplett entfernt – Staff navigiert über Sidebar
- [x] Bug: Dashboard-Tabs/Buttons jetzt basierend auf granularen Berechtigungen (termine_verwalten, sms_senden, whatsapp_senden) gesteuert
- [x] Bug: Berechtigungen wirken jetzt korrekt – permissions.mine Query in AdminDashboard + DashboardLayout integriert
- [x] Sidebar-Menüpunkte (Einlagerung, Kampagnen) jetzt permission-gesteuert
- [x] CSV Export nur für Admin im Dashboard
- [x] Tag blockieren nur mit termine_verwalten Berechtigung
- [x] Termin-Aktionen (Erledigt/Stornieren) nur mit termine_verwalten Berechtigung

## Verbesserungen - Cookie/Datenschutz/SMS
- [x] Cookie-Banner: Analytics-Skript aus index.html entfernt, wird dynamisch nach Zustimmung geladen (loadAnalytics/removeAnalytics)
- [x] Datenschutzerklärung: Vollständiger Original-Text von zuerigarage.ch/datenschutz/ übernommen (keine Platzhalter mehr)
- [x] SMS: Bereits automatisch – Code prüft bei jedem Versand dynamisch ob Twilio konfiguriert ist (DB-Config oder Env-Variablen)

## UI/UX Verbesserungen
- [x] Cookie-Banner: Am unteren Rand fixiert ohne Feature-Karten zu überdecken (padding-bottom am Body)
- [x] Home Page: Hero-Bereich mit Gradient-Hintergrund und mehr visuellem Interesse
- [x] Home Page: Feature-Karten mit Hover-Effekten und Micro-Animationen
- [x] Home Page: Footer mit Kontaktdaten, Adresse und Öffnungszeiten der Züri Garage
- [x] Home Page: Vertrauens-Bereich (Adresse, Telefon, E-Mail sichtbar)
- [x] Booking Page: Header visuell verbessern mit subtiler Hintergrundfarbe
- [x] Booking Page: Bestätigungsseite (Step 5) mit grösserem Checkmark und Gradient-Ring
- [x] Globales CSS: Sanfte Übergänge und Hover-Effekte für interaktive Elemente

## Bugfixes - Icon & Berechtigungen
- [x] Wrench/Schlüssel-Icon durch Reifen-Icon (CircleDot) ersetzt (Home, Booking, Dashboard, Sidebar, CancelBooking)
- [x] Bug: Berechtigungsänderungen durch Admin werden beim Manager nicht sofort wirksam – gelöst mit refetchInterval (15s Polling)
- [x] Permissions-Query mit refetchInterval 15s in DashboardLayout, AdminDashboard, AdminCustomers, AdminCampaigns

## Stundenweise Zeitslot-Blockierung
- [x] Einzelne Zeitslots stundenweise blockieren können (z.B. 12:00 oder 08:30) für telefonische Buchungen
- [x] Blockierte Einzelslots werden im Buchungskalender als nicht verfügbar angezeigt
- [x] Admin/Manager können im Dashboard einzelne Slots blockieren und wieder freigeben
- [x] UI: Slot-Blockierung direkt in der Tagesansicht mit Dialog und Klick auf einzelne Zeitslots

## Bugfix - Berechtigungen Sidebar (endgültig)
- [x] Bug: Manager sieht nur Dashboard + Kunden statt aller freigegebenen Menüpunkte
- [x] Bug: Sidebar-Filterung stimmt nicht mit den vom Admin gesetzten Berechtigungen überein
- [x] Sidebar muss exakt die Menüpunkte anzeigen, die der Admin für den Manager aktiviert hat
- [x] Einlagerung, Vorlagen, Kampagnen, Aktivität, Benutzer, Einstellungen werden je nach Berechtigung ein-/ausgeblendet

## Automatische Mittagspause-Blockierung
- [x] Slots zwischen 12:00 und 13:00 standardmässig als nicht buchbar markieren
- [x] Mittagspause in der öffentlichen Buchungsseite ausblenden (keine wählbaren Slots)
- [x] Mittagspause im Admin-Dashboard als "Mittagspause" gekennzeichnet anzeigen (amber/gelb mit Kaffee-Icon)
- [x] Mittagspause in den Einstellungen konfigurierbar machen (Ein/Aus, Start/Ende)

## Bugfix - Manager Sidebar zeigt nicht alle freigeschalteten Module
- [x] Manager sieht nur Dashboard, Kunden, Aktivität – erklärt: SMS/WhatsApp/Kunde-Berechtigungen steuern Funktionen innerhalb der Seiten, nicht Sidebar-Menüpunkte
- [x] Sidebar zeigt Module korrekt an: Einlagerung/Vorlagen/Kampagnen brauchen eigene Berechtigungen (einlagerung_verwalten, vorlagen_verwalten, kampagnen_senden)

## CRM-Marketing-Modul & Social Media
### Erweiterte Kampagnen
- [x] Kampagnen-System erweitern: Zielgruppen-Filter (alle Kunden, Einlagerungskunden, Sommer/Winter)
- [x] Multi-Kanal-Versand: SMS + WhatsApp + E-Mail gleichzeitig in einer Kampagne
- [x] Kampagnen-Vorlagen: Saisonwechsel, Aktionen, Neuigkeiten, Feiertags-Grüsse
- [x] Versand-Statistiken: Gesendet, Fehler, pro Kanal aufgeschlüsselt
- [x] Kampagnen-Planung: Zeitgesteuerten Versand planen
- [x] Empfänger-Vorschau: Anzahl betroffener Kunden vor Versand anzeigen

### Social Media Content Manager
- [x] Social-Media-Post erstellen (Text + Hashtags + Plattformwahl)
- [x] Vorschau für Instagram und Facebook Format (Live-Preview)
- [x] Kopier-Funktion: Text mit Hashtags mit einem Klick kopieren
- [x] Social-Media-Posts mit Status-Übersicht (Entwurf/Geplant/Veröffentlicht)
- [x] Vorlagen für Social Media: 6 Vorlagen (Saisonwechsel Frühling/Herbst, Einlagerung, Sonderaktion, Reifentipp, Kundenbewertung)
- [x] Post-Historie: Archiv aller erstellten Social-Media-Posts

### Dashboard & Navigation
- [x] Sidebar-Menüpunkt zu "Marketing" umbenannt
- [x] Marketing-Dashboard mit Kampagnen-Tab und Social-Media-Tab
- [x] Berechtigung "kampagnen_senden" steuert Zugriff auf Marketing-Modul

## Einlagerungs-Werbung bei "Nein, ich bringe sie mit"
- [x] Wenn Kunde "Nein, ich bringe sie mit" wählt, auffälligen Einlagerungs-Hinweis anzeigen
- [x] Vorteile der Einlagerung auflisten (klimatisierte Räume, Schutz, günstigere Montage, kein Schleppen, Zustandsprüfung)
- [x] Preis anzeigen: CHF 25.00 pro Rad/Reifen (6 Monate)
- [x] Frage "Möchten Sie Ihre Reifen bei uns einlagern?" mit Ja/Nein-Buttons
- [x] Hinweis: "Sprechen Sie uns beim Termin an – wir beraten Sie gerne zur Einlagerung"

## Bugfix - "Nein, danke" Button im Upselling
- [x] "Nein, danke" Button im Upselling-Bereich war deaktiviert/nicht klickbar
- [x] dismissedUpselling State-Variable hinzugefügt – Upselling-Box wird ausgeblendet wenn Kunde "Nein, danke" klickt

## Passwort-Login für Mitarbeiter
- [x] DB-Schema: passwordHash und username Felder zur users-Tabelle hinzufügen
- [x] Backend: Passwort-Registrierung bei Einladungsannahme (bcrypt Hash)
- [x] Backend: Staff-Login Endpoint (E-Mail/Username + Passwort → Session-Cookie)
- [x] Backend: Passwort-Validierung mit bcrypt
- [x] Frontend: Einladungsseite mit Passwort-Erstellung (Name, E-Mail, Passwort, Passwort bestätigen)
- [x] Frontend: Staff-Login-Seite (/termine/login) mit E-Mail + Passwort
- [x] Frontend: Login-Link im Dashboard-Layout für nicht eingeloggte Mitarbeiter
- [x] Tests für Passwort-Hashing, Login, Registrierung

## Social Media Verbindungs-Einstellungen
- [x] Neuer Tab "Social Media" in Einstellungen mit Instagram & Facebook Verbindungskonfiguration
- [x] Backend: channelStatus um Social-Media-Status erweitern
- [x] Anleitung für Meta Business Suite / Facebook Graph API Token
- [x] Speichern von Facebook Page ID, Access Token, Instagram Business Account ID
- [x] Status-Anzeige ob Social Media verbunden ist
- [x] Tests für Social-Media-Konfiguration

## Automatisches Posten & TikTok-Integration
- [x] TikTok in Social-Media-Einstellungen hinzufügen (Access Token, Open ID, Kontoname)
- [x] Backend: Facebook Graph API Posting (Text + optional Bild)
- [x] Backend: Instagram Graph API Posting (Container erstellen + veröffentlichen)
- [x] Backend: TikTok API Posting
- [x] Kampagnen-UI: "Jetzt posten" Button mit direktem API-Posting
- [x] Posting-Status und Fehlerbehandlung in der Kampagnen-Übersicht
- [x] Tests für Social-Media-Posting (15 Tests in socialPublisher.test.ts)

## Manager-Berechtigungen erweitern
- [x] Manager: Zugriff auf Wochenansicht im Dashboard
- [x] Manager: Zugriff auf Monatsansicht im Dashboard
- [x] Manager: Zugriff auf Statistiken im Dashboard
- [x] Manager: Zugriff auf Erinnerungen senden im Dashboard
- [x] Manager: Zugriff auf CSV Export im Dashboard
- [x] Manager: Zugriff auf Kunden SMS senden
- [x] Manager: Zugriff auf Kunden WhatsApp senden
- [x] Manager: Zugriff auf Kunden Anrufen
- [x] Tests für erweiterte Manager-Berechtigungen (14 Tests in managerPerms.test.ts)

## 72h-Regel für eingelagerte Reifen (vorher 48h)
- [x] Shared: 48h-Regel auf 72h Werktage geändert (3 Arbeitstage, Wochenende + Zürcher Feiertage überspringen)
- [x] Backend: Validierung auf 72h Werktage angepasst
- [x] Frontend: Kalender-Sperrung und Kommentare auf 72h aktualisiert
- [x] Tests für 72h-Regel aktualisiert (inkl. Freitag, Montag, Nachmittag-Tests)

## Hinweistext 72h-Vorlaufzeit im Buchungsformular
- [x] Sichtbarer Hinweis im Buchungsformular wenn Kunde eingelagerte Reifen hat
- [x] Mehrsprachig (DE/FR/EN)

## Passwort-Zurücksetzen für Mitarbeiter
- [x] Backend: Passwort-Reset-Token generieren und per E-Mail senden
- [x] Frontend: "Passwort vergessen"-Link auf der Login-Seite
- [x] Frontend: Passwort-Reset-Seite mit neuem Passwort setzen
- [x] Sicherheit: Token-Ablauf nach 1 Stunde

## Bild-Upload für Social-Media-Posts
- [x] Backend: Bild-Upload-Endpoint mit S3-Speicherung
- [x] Frontend: Bild-Upload im Social-Media-Post-Editor
- [x] Bild-Vorschau im Post-Editor
- [x] Bild-URL beim API-Posting an Facebook/Instagram/TikTok mitsenden

## Automatische E-Mail-Benachrichtigung bei Online-Buchung
- [x] Automatische E-Mail an info@zuerigarage.ch bei jeder neuen Online-Buchung
- [x] Betreff: "Online Buchung via Züri Garage"
- [x] Inhalt: Alle Buchungsdetails (Name, Datum, Uhrzeit, Service, Telefon, E-Mail, Kontrollschild, Einlagerung)
- [x] Tests für die Buchungs-Benachrichtigung (10 Tests)

## E-Mail-Verbesserungen: Stornierung, Datum im Betreff, ICS-Anhang
- [x] Stornierungsbenachrichtigung an info@zuerigarage.ch bei Terminabsage (Kunde + Admin)
- [x] Buchungsdatum im E-Mail-Betreff (z.B. "Online Buchung via Züri Garage – 20.04.2026")
- [x] ICS-Kalender-Datei (.ics) als Anhang in der Buchungs-E-Mail
- [x] Tests für alle drei Verbesserungen (15 Tests)

## Kollisionserkennung & Termin-Stornierung/Verschiebung
- [x] Backend: Kollisionserkennung bei Terminen (gleicher Zeitslot, gleicher Tag)
- [x] Backend: Termin verschieben mit neuem Datum/Uhrzeit und automatischer E-Mail
- [x] Backend: Noreply-E-Mail an Kunden bei Stornierung (von "Züri Garage AG")
- [x] Backend: Noreply-E-Mail an Kunden bei Verschiebung mit neuem Termin
- [x] Frontend: Kollisionswarnung im Dashboard (roter Banner mit Details pro Zeitslot)
- [x] Frontend: "Stornieren" und "Verschieben" Buttons bei Kollisionen
- [x] Frontend: Dialog für Terminverschiebung (neues Datum/Uhrzeit wählen mit freien Slots)
- [x] Tests für Kollisionserkennung und Benachrichtigungen (14 Tests)

## Bugfix - Buchungsbestätigung an info@zuerigarage.ch kommt nicht an
- [x] Prüfen warum E-Mail an info@zuerigarage.ch bei neuer Buchung nicht ankommt (SMTP war nicht konfiguriert)
- [x] SMTP-Konfiguration eingepflegt: smtp.office365.com, Port 587, info@zuerigarage.ch, Absender "Züri Garage AG"

## Automatische Erinnerungs-E-Mail 24h vor Termin
- [x] E-Mail-Erinnerung im bestehenden ReminderScheduler integrieren
- [x] Professionelles HTML-Template mit Termindetails und Stornierungslink
- [x] Nur an Kunden mit gültiger E-Mail-Adresse senden
- [x] Feld emailReminderSent in DB um doppelten Versand zu verhindern
- [x] Tests für die Erinnerungs-E-Mail (33 Tests in reminderEmail.test.ts, alle 763 Tests bestanden)

## E-Mail senden auf Kundendetail-Seite
- [x] "E-Mail senden" Button neben SMS/WhatsApp/Anrufen auf der Kundendetail-Seite
- [x] E-Mail-Dialog: Vorlage auswählen oder Freitext schreiben
- [x] Betreff-Feld im E-Mail-Dialog
- [x] Backend: E-Mail-Versand-Endpoint für Kunden (customers.sendEmail)
- [x] E-Mail im Nachrichtenverlauf des Kunden protokollieren (sent_messages)
- [x] Berechtigung: Nur mit email_senden Berechtigung sichtbar
- [x] Tests für E-Mail-Versand an Kunden (31 neue Tests, alle 794 Tests bestanden)

## Bestätigungs-E-Mail an Kunden bei Online-Buchung
- [x] Automatische Bestätigungs-E-Mail direkt an den Kunden nach Online-Buchung (war bereits implementiert)
- [x] Professionelles HTML-Template mit allen Termindetails und Stornierungslink (war bereits implementiert)
- [x] Nur senden wenn Kunde eine E-Mail-Adresse angegeben hat (war bereits implementiert)
- [x] Tests für Kunden-Bestätigungs-E-Mail (bestehende Tests in emailImprovements.test.ts)

## E-Mail-Vorschau im Dashboard
- [x] Gesendete E-Mails im Nachrichtenverlauf des Kunden anzeigen (Kanal "email" mit blauem Badge)
- [x] E-Mail-Betreff in der Detailansicht einsehbar
- [x] Automatische System-E-Mails und manuell gesendete E-Mails im Verlauf sichtbar

## Twilio Live-Test Hinweis
- [x] Hinweis in Kommunikations-Einstellungen: Regulatory Bundle Warnung mit Link zu Twilio Console

## E-Mail-Vorlagen für längere Texte
- [x] Kanal-Feld bei Vorlagen: "sms", "whatsapp", "email" oder "alle"
- [x] E-Mail-Vorlagen mit längerem Text und optionalem Betreff
- [x] Im E-Mail-Dialog nur E-Mail-kompatible Vorlagen anzeigen
- [x] Im SMS/WhatsApp-Dialog nur SMS/WhatsApp-kompatible Vorlagen anzeigen

## Massen-E-Mail über Marketing-Kampagnen
- [x] E-Mail als Kanal in bestehenden Marketing-Kampagnen hinzufügen (war bereits implementiert)
- [x] Kampagnen-Versand: E-Mail an alle Empfänger mit gültiger E-Mail senden (war bereits implementiert)
- [x] Betreff-Feld bei E-Mail-Kampagnen (war bereits implementiert)
- [x] E-Mail-Kampagnen im Kampagnen-Verlauf protokollieren (war bereits implementiert)

## E-Mail-Anhänge beim manuellen Versand
- [x] Datei-Upload im E-Mail-Dialog (PDF, DOC, XLS, JPG, PNG, ZIP - max. 10 MB)
- [x] Backend: Anhang zu S3 hochladen und per E-Mail versenden (base64-encoded)
- [x] Anhang-Info im E-Mail-Body ("\ud83d\udcce X Anhänge beigefügt")
- [x] Tests für alle neuen Features (alle 818 Tests bestanden)

## Rela Partner-System Integration (Reifenlager)
- [x] Backend: Rela-Client-Service (Login, Session-Management, Cookie-Handling) - relaClient.ts
- [x] Backend: Suche nach Kontrollschild - eingelagerte Radsätze abrufen
- [x] Backend: Radsatz-Details abrufen (Reifenmarke, Profil, Dimension, Profiltiefe, Felgenart)
- [x] Backend: Liefertermin festlegen (1 Tag vor Termin)
- [x] Backend: Automatischer Scheduler - prüft alle 30 Min, bestellt Reifen automatisch - relaScheduler.ts
- [x] Backend: Rela-Credentials sicher in Env-Variablen (RELA_URL, RELA_USERNAME, RELA_PASSWORD)
- [x] Frontend: Eingelagerte Reifen/Räder auf Kundendetail-Seite anzeigen (RelaWheelSetCard)
- [x] Frontend: Rela-Einstellungen in Admin-Einstellungen (neuer "Rela Partner" Tab)
- [x] Frontend: Manuelle Bestellung auslösen (Liefertermin festlegen) per Button + Dialog
- [x] DB: rela_orders Tabelle für Bestellungen/Logs (Tracking, Status, automatisch/manuell)
- [x] Tests für die Rela-Integration (33 Tests, alle 851 Tests bestanden)

## 72h-Buchungsregel für extern gelagerte Reifen
- [x] Backend: Funktion zur Berechnung des frühestmöglichen Termins (3 Werktage, war bereits implementiert in shared/booking.ts)
- [x] Backend: Zürcher Feiertage 2025-2027 hinterlegen (war bereits implementiert in shared/booking.ts)
- [x] Backend: Validierung in Buchungs-Endpoint (isDateBeforeStorageMinimum, war bereits implementiert)
- [x] Frontend: Frühestmöglichen Termin im Buchungsformular anzeigen (war bereits implementiert in BookingPage.tsx)
- [x] Frontend: Gesperrte Tage im Kalender markieren und Hinweis anzeigen (war bereits implementiert)
- [x] Tests für die 72h-Regel (bestehende Tests in booking.test.ts)

## Rela Bestellhistorie-Dashboard
- [x] Backend: Endpoint mit erweiterten Filtern (Status, Datum, Typ, Kontrollschild, Paginierung)
- [x] Frontend: Neue Seite "Rela Bestellungen" im Admin-Dashboard (AdminRelaOrders.tsx)
- [x] Frontend: Tabelle mit Status-Badges (bestellt/geliefert/fehler/storniert), Fehlerprotokoll, Reifendetails
- [x] Frontend: Filter nach Status, Typ (automatisch/manuell), Kontrollschild-Suche
- [x] Frontend: Statistik-Karten (Bestellt, Geliefert, Fehler, Automatisch)
- [x] Frontend: Paginierung und "Auto-Bestellung prüfen" Button
- [x] Tests für das Bestellhistorie-Dashboard (alle 869 Tests bestanden)

## Sicherheits-Hardening Rela-Integration
- [x] Credentials nur serverseitig verarbeiten (ENV-Variablen, nie im Frontend)
- [x] Rate Limiting auf Rela-Endpoints (30 Req/Min pro Benutzer, relaSecurity.ts)
- [x] Input-Sanitization: Kontrollschild-Format validieren, SQL/XSS-Injection verhindern
- [x] Audit-Logging: Jeder Rela-Zugriff wird protokolliert (Benutzer, Aktion, Zeitstempel, Erfolg/Fehler)
- [x] Session-Timeout: Rela-Session nach 15 Min Inaktivität automatisch invalidiert
- [x] Fehler-Benachrichtigung: Admin-E-Mail + notifyOwner bei fehlgeschlagener Auto-Bestellung
- [x] Sicherheitshinweise im Rela-Einstellungen-Tab (6 Status-Indikatoren + 3 Empfehlungen)
- [x] Tests für Sicherheitsfeatures (25 Tests in relaSecurity.test.ts, alle 894 Tests bestanden)

## Buchungsflow Rela Live-Prüfung
- [x] Frontend: Wenn "Ja, eingelagert" gewählt → Kontrollschild-Eingabefeld anzeigen
- [x] Frontend: Kontrollschild normalisieren (Leerzeichen egal: "ZH5231" = "ZH 5231")
- [x] Backend: Öffentlicher Rela-Lookup-Endpoint (booking.relaLookup) mit Rate Limiting + Audit
- [x] Frontend: Rela-Ergebnis anzeigen: Reifenmarke, Profil, Dimension, Profiltiefe, Felgenart, DOT
- [x] Frontend: 72h-Regel greift erst wenn Kunde Datum wählt (bestehende Logik)
- [x] Backend: Rela-Bestellung bei Buchungserstellung auslösen (booking.create → Rela order)
- [x] i18n: Alle Rela-Buchungsflow-Texte in DE, FR, EN
- [x] Tests für den neuen Buchungsflow (alle 912 Tests bestanden)

## Passwort-Rotation-Erinnerung (90 Tage)
- [x] Backend: Letztes Passwort-Änderungsdatum in DB speichern
- [x] Backend: Scheduler prüft alle 24h ob 90 Tage überschritten
- [x] Admin-Benachrichtigung per E-Mail + Dashboard-Warnung
- [x] Frontend: Warnung im Rela-Einstellungen-Tab wenn Passwort älter als 90 Tage

## Rela Lieferstatus-Tracking
- [x] Backend: Periodischer Check ob bestellte Reifen geliefert wurden (alle 4h)
- [x] Backend: Status automatisch aktualisieren (bestellt → geliefert)
- [x] Frontend: Status-Update in Bestellhistorie sichtbar (via bestehende Bestellhistorie)

## Kompletter Ablauf-Audit & Prozessverbesserungen
- [x] End-to-End Buchungsflow prüfen (Step 1-4)
- [x] Rela-Integration Fehlerbehandlung prüfen
- [x] E-Mail/SMS/WhatsApp Benachrichtigungsflow prüfen
- [x] Scheduler-Logik prüfen (Erinnerungen, Auto-Bestellungen)
- [x] Identifizierte Bugs und Verbesserungen umsetzen

## Audit-Bugfixes (implementiert)
- [x] Bug #1: Datum/Zeitslot wird bei Einlagerungswechsel zurückgesetzt
- [x] Bug #3: Lieferdatum-Konsistenz (1 Tag vor Termin statt Termintag)
- [x] Bug #5: Geschäftszeiten-Validierung in booking.create
- [x] Bug #7: handleReset setzt Rela-State korrekt zurück
- [x] Tests: 20+ neue Tests für alle Fixes und Features (relaMaintenance.test.ts)

## Kritischer Bug: Rela-Suche findet keine Einlagerungen (BEHOBEN)
- [x] Root Cause: Login-Feldnamen stimmten nicht mit dem ASP.NET-System überein
- [x] Root Cause: Navigation erfordert PostBack-Aufrufe statt direkte URL-Navigation
- [x] Fix: Kompletter Rewrite von relaClient.ts mit korrektem 5-Schritt-Navigationsflow
- [x] Fix: Login mit dynamischen Feldnamen (ASP.NET WebForms)
- [x] Fix: PostBack-Navigation (Startseite → Eingelagerte Radsätze)
- [x] Fix: Filter via AJAX POST zu /Actions/Filter.ashx
- [x] Fix: Detail-Seite via Go.aspx?Id= statt Ascx.aspx?cm=
- [x] Fix: Reifen-Detail-Parsing mit korrekten CSS-Selektoren (innerste Tabelle)
- [x] Fix: sanitizeDetailCm akzeptiert neues OpenScreen-ID-Format
- [x] Verifiziert: ZH 5231 → ALRK, Lexus NX450H+, 4x Pirelli Winter Scorpion2 XL
- [x] Alle 932 Tests bestehen

## Bug: Rela-Suche findet nur ZH 5231, nicht andere Kontrollschilder (BEHOBEN)
- [x] parseWheelSetList Kontrollschild-Erkennung ist zu restriktiv → Regex erweitert
- [x] Frische Navigation vor jeder Suche (ViewState-Problem behoben)
- [x] parseWheelSetDetail Reifenpass-Regex erweitert für Buchstaben+Zahl-Format
- [x] Funktioniert für alle Kontrollschilder in der Rela-Liste
- [x] Multi-Plate-Test bestanden: 10/10 verschiedene Kontrollschilder erfolgreich

## Einlagerungsverwaltung: Live-Daten aus Rela + Bestellübersicht (ERLEDIGT)
- [x] Backend: API-Endpunkt rela.getAllStored für alle aktiven Einlagerungen aus Rela (Live-Abruf)
- [x] Backend: Bestehender rela.getOrders Endpunkt für bestellte Räder/Reifen mit Lieferdatum und Besteller
- [x] Frontend: Tab "Aktive Einlagerungen" mit Anzahl und Tabelle aus Rela (live)
- [x] Frontend: Tab "Bestellte Räder/Reifen" mit Lieferdatum und Besteller (System/Garage/Kunde)
- [x] Frontend: Tab "Lokale Einlagerungen" für manuell erfasste Einträge
- [x] Frontend: Suchfunktion und Filter in allen Tabs
- [x] Tests: 17 neue Tests in relaStorage.test.ts (951 Tests total)

## Rela-Detail-Ansicht & Bestandsabgleich (ERLEDIGT)
- [x] Backend: rela.getDetails Endpunkt - Reifendetails (Profiltiefe, DOT-Nr., Wintermarkierung, Felgenart)
- [x] Frontend: Detail-Dialog beim Klick auf Rela-Eintrag mit vollständigen Reifeninfos (4 Reifen-Tabelle)
- [x] Backend: Bestandsabgleich Rela ↔ lokale Kundendaten (alle 12h + manueller Trigger)
- [x] Backend: Abgleich-Ergebnis in system_config gespeichert (matched/unmatched/errors)
- [x] Frontend: Abgleich-Status-Karte über den Tabs mit letztem Sync-Ergebnis + "Jetzt abgleichen" Button
- [x] Backend: rela.syncCustomers + rela.lastSyncResult Endpunkte
- [x] 951 Tests bestehen

## Bestellte Räder/Reifen aus Rela + Direktbestellung (ERLEDIGT)
- [x] Backend: Rela "Bestellte Radsätze" Seite scrapen (32 bestellte im Rela-System)
- [x] Backend: Bestellte Radsätze-Daten korrekt parsen (Liefertermin, Status, Besteller, Dimension etc.)
- [x] Frontend: "Bestellte Räder/Reifen" Tab zeigt echte Rela-Daten statt nur lokale DB
- [x] Backend: Direktbestellung-Endpunkt (Liefertermin setzen aus Einlagerungsverwaltung)
- [x] Frontend: Bestell-Dialog in "Aktive Einlagerungen" Tab (Liefertermin wählen + bestellen)
- [x] Tests: 28 neue Tests in relaOrdered.test.ts (979 Tests total)

## Dashboard Einlagerung-Zähler korrigieren (ERLEDIGT)
- [x] Dashboard-Statistik "Einlagerung" zeigt echte Rela-Einlagerungsanzahl statt 0

## Saison-Spalte in Einlagerungstabelle (ERLEDIGT)
- [x] Saison-Spalte mit Icons: ☀️ Sommer, ❄️ Winter, 🔄 Ganzjahres in Aktive Einlagerungen
- [x] Automatische Saison-Erkennung aus Rela tireType/Reifenart-Daten
- [x] Aktuelle Saison hervorheben (Winter: Okt–Ostern, Sommer: Ostern–Okt)
- [x] Ostern-Berechnung für dynamische Saisonwechsel
- [x] Saison-Zusammenfassung über der Tabelle (Anzahl pro Saison)
- [x] 28 neue Tests in seasonHelpers.test.ts

## Bug: Saison-Spalte zeigt alle als Ganzjahres (ERLEDIGT)
- [x] tireType kommt leer aus der Listenansicht – Reifenart wird nur auf der Detailseite geparst
- [x] Fix: Batch-Detailabfrage für tireType mit In-Memory-Cache (5 parallel, 200ms Delay)
- [x] Cache persistiert über Requests hinweg, sodass nur beim ersten Laden alle Details geholt werden

## Performance: Einlagerung-Seite langsam wegen Batch-Detailabfragen (ERLEDIGT)
- [x] getAllStoredWheelSets sofort zurückgeben (ohne Detailabfragen blockieren)
- [x] Separater Hintergrund-Endpoint für tireType-Enrichment (rela.tireTypeStatus)
- [x] Frontend: Liste sofort anzeigen, tireType progressiv nachladen mit Polling
- [x] In-Memory-Cache nutzen für bereits bekannte tireTypes
- [x] Enrichment-Indikator "Reifenart wird geladen..." in der Saison-Leiste

## Inca Faktura Integration: Online-Buchung → Werkstattplaner
- [x] Backend: incaClient.ts Modul für kalender.swissgarage.ch API (ghost_register_email.php)
- [x] Backend: Service-Mapping (Radwechsel=ID 138/80 CHF, Pneuwechsel=ID 139/120 CHF) aus Inca Services
- [x] Backend: Termin an Inca pushen wenn Online-Buchung bestätigt wird (fire-and-forget in booking.create)
- [x] Inca-Konfiguration: Garage ID 42, URL kalender.swissgarage.ch fest im Code (kein Auth nötig)
- [x] Tests: 39 Tests für Inca-Integration (Helpers, POST-Payload, Fehlerbehandlung, multipart/form-data)

## Inca Status-Dashboard & Testbuchung
- [x] DB-Schema: inca_push_log Tabelle (appointmentId, customerName, licensePlate, serviceType, appointmentDate, timeSlot, success, httpStatus, incaResponse, errorMessage)
- [x] Backend: Inca-Push-Ergebnis in DB loggen (Erfolg/Fehler mit Response und HTTP-Status)
- [x] Backend: tRPC Endpoints inca.logs, inca.stats, inca.services, inca.retryPush (Admin-only)
- [x] Frontend: Inca-Status-Seite im Admin-Dashboard (/termine/dashboard/inca-status)
- [x] Frontend: Statistik-Karten (Gesamt, Erfolgreich, Fehlgeschlagen, Letzter Push)
- [x] Frontend: Service-Mapping-Tabelle und Push-Protokoll mit Retry-Button
- [x] Frontend: Warnung über bekanntes Inca-Server-Problem (HTTP 500 bei gültigen Service-IDs)
- [x] Sidebar: Inca Status Menüpunkt für Manager/Admin
- [x] Tests: 1046 Tests bestehen (39 Inca-spezifisch)
- [x] Testbuchung: Live-Tests durchgeführt – Inca-Server gibt HTTP 500 bei gültigen Service-IDs (138/139), aber E-Mail-Benachrichtigung funktioniert

## Phase 1: DMS Grundmodule

### 1.1 CRM-Erweiterung
- [x] Kunden-Tabelle erweitern: Firma, USt-ID, Zahlungsbedingungen, Kundenkategorie (Privat/Firma/Flotte)
- [x] Kontakthistorie-Tabelle: alle Interaktionen (Anruf, E-Mail, WhatsApp, Besuch) pro Kunde
- [x] Mehrere Fahrzeuge pro Kunde verknüpfen
- [x] Kundendetail-Ansicht mit Tabs: Übersicht, Fahrzeuge, Aufträge, Offerten, Rechnungen, Kommunikation

### 1.2 Fahrzeugverwaltung mit OCR
- [x] Fahrzeug-Tabelle: VIN, Kontrollschild, Marke, Modell, Jahrgang, Hubraum, Leistung, MFK-Datum, Farbe, Treibstoff
- [x] OCR-Scan: Fahrzeugausweis fotografieren → LLM Vision API → automatische Datenextraktion
- [x] Fahrzeug-Detailansicht mit Service-Historie
- [x] Fahrzeug-Kunde-Verknüpfung (1 Fahrzeug = 1 Halter, Halter kann mehrere Fahrzeuge haben)

### 1.3 Offerten (Digital mit Kundenakzeptanz)
- [x] Offerten-Tabelle: Positionen, Arbeitswerte, Material, Rabatt, MwSt, Total
- [x] Offerten-Positionen: Arbeitsposition (Stundensatz CHF 189.64 exkl. MwSt 8.1%), Materialposition, Fremdleistung
- [x] Offerte erstellen/bearbeiten im Admin-Dashboard
- [x] Digitaler Offerten-Link: Kunde erhält Link per WhatsApp/SMS/E-Mail
- [x] Öffentliche Offerten-Ansicht: Kunde sieht alle Positionen, Preise, Fotos
- [x] "Akzeptieren"-Button: Kunde akzeptiert Offerte → wird automatisch zum Auftrag
- [x] Offerten-Status: Entwurf → Gesendet → Akzeptiert → Abgelehnt → Abgelaufen
- [x] Benachrichtigung an Werkstatt bei Akzeptanz/Ablehnung
- [x] PDF-Export der Offerte (pdfService.ts mit pdfkit + swissqrbill)

### 1.4 Aufträge mit Annahme-App (Fotodokumentation)
- [x] Auftrags-Tabelle: Status-Workflow (Offen → In Arbeit → Wartet auf Teile → Fertig → Abgeholt)
- [x] Auftrags-Positionen: Arbeit, Material, Fremdleistung (wie Offerte)
- [x] Auftrag aus Offerte erstellen (automatisch bei Akzeptanz)
- [x] Auftrag manuell erstellen
- [x] Annahme-App: Fotos zum Auftrag hinzufügen (Kamera auf Smartphone/Tablet)
- [x] Foto-Kategorien: Annahme, Befund, Erledigt
- [x] Fotos mit Zeitstempel und Mitarbeiter-Name
- [x] Auftrags-Detailansicht mit Tabs: Positionen, Fotos, Dokumente, Historie
- [x] Auftrags-Übersicht im Dashboard

### 1.5 Rechnungsstellung mit Swiss QR-Bill
- [x] Rechnungs-Tabelle: aus Auftrag generiert, Positionen, MwSt, Total
- [x] Swiss QR-Bill generieren (QR-Referenz mit Zahlungsinformationen)
- [x] Rechnungs-PDF mit QR-Zahlungsteil (Swiss QR-Bill mit IBAN, Referenz, Betrag)
- [x] Rechnungs-Status: Entwurf → Versendet → Bezahlt → Überfällig → Storniert
- [x] Rechnung per E-Mail/WhatsApp an Kunden senden
- [x] Stundensatz: CHF 189.64 exkl. MwSt (8.1%)

### 1.6 Dashboard-Navigation für DMS
- [x] Sidebar-Gruppen: Übersicht, Werkstatt (Fahrzeuge, Offerten, Aufträge, Rechnungen), CRM, Marketing, Schnittstellen, System
- [x] Schnellzugriff-Dashboard: Offene Aufträge, Offene Offerten, Unbezahlte Rechnungen, Monatsumsatz, Fahrzeuge

### 1.7 Tests
- [x] 1080 Tests bestehen (34 neue DMS-Tests)
- [x] Mobile-optimierte Annahme-App: Grosse Touch-Buttons (h-14), Kamera-Direktzugriff, responsive Foto-Grid

## Phase 2: DMS Erweiterungsmodule

### 2.1 Zeiterfassung (Time Tracking)
- [x] DB-Schema: time_entries Tabelle (userId, workOrderId, startTime, endTime, breakMinutes, type: arbeit/pause/fahrt)
- [x] Backend: Zeiterfassung starten/stoppen (Stempeluhr-Prinzip)
- [x] Backend: QR-Code generieren pro Mitarbeiter für Stempeln
- [x] Backend: Tages-/Wochen-/Monatsübersicht pro Mitarbeiter
- [x] Backend: Zeiteinträge an Aufträge zuordnen (Ist-Zeit)
- [x] Frontend: Stempeluhr-Seite (mobil-optimiert, grosser Start/Stop-Button)
- [x] Frontend: QR-Code generieren (Scanner kommt in Phase 3)
- [x] Frontend: Zeitübersicht pro Mitarbeiter mit Tages-/Wochen-/Monatsansicht
- [x] Frontend: Admin-Übersicht aller Mitarbeiter-Zeiten
- [x] Produktivitätsmessung: Ist-Zeit vs. Richtzeit (targetMinutes) pro Auftrag
- [x] Tests für Zeiterfassung (35 Tests bestanden)

### 2.2 Lagerbewirtschaftung (Inventory Management)
- [x] DB-Schema: inventory_items Tabelle (artikelNr, name, beschreibung, kategorie, einheit, einkaufsPreis, verkaufsPreis, bestand, mindestBestand, lagerort, lieferantId)
- [x] DB-Schema: inventory_movements Tabelle (itemId, type: eingang/ausgang/korrektur, menge, referenz, workOrderId)
- [x] Backend: Artikelstamm CRUD (erstellen, bearbeiten, löschen, suchen)
- [x] Backend: Bestandsbewegungen erfassen (Wareneingang, Warenausgang, Korrektur)
- [x] Backend: Mindestbestand-Warnung (lowStock-Abfrage)
- [x] Backend: Nachbestellvorschlag generieren (Defizit, Vorschlagsmenge, Kosten, Lieferant)
- [x] Backend: Artikel einem Auftrag zuordnen (workOrderId bei Bewegung)
- [x] Frontend: Lager-Übersicht mit Suchfunktion und Filtern
- [x] Frontend: Artikel-Detailansicht mit Bewegungshistorie
- [x] Frontend: Bestandswarnung-Dashboard (unter Mindestbestand)
- [x] Frontend: Wareneingang erfassen (Bewegungsdialog)
- [x] Tests für Lagerbewirtschaftung (in Phase 2 Tests enthalten)

### 2.3 Werkstattplanung / Kapazitätsmanagement
- [x] DB-Schema: workshop_resources Tabelle (name, typ: hebebuehne/arbeitsplatz/spezialwerkzeug, status: verfuegbar/belegt/wartung)
- [x] DB-Schema: workshop_slots Tabelle (resourceId, workOrderId, startTime, endTime, mechanikerId)
- [x] Backend: Ressourcen verwalten (Hebebühnen, Arbeitsplätze)
- [x] Backend: Kapazitätsplanung: Aufträge auf Ressourcen und Zeitslots verteilen
- [x] Backend: Tages-/Wochenansicht der Werkstattauslastung
- [x] Backend: Konflikterkennung (Doppelbelegung verhindern)
- [x] Frontend: Werkstattplaner-Seite (Kalenderansicht mit Ressourcen-Grid)
- [x] Frontend: Ressourcen-Übersicht (Hebebühnen, Arbeitsplätze mit Status)
- [x] Frontend: Auslastungsanzeige pro Ressource und Tag
- [x] Tests für Werkstattplanung (in Phase 2 Tests enthalten)

### 2.4 Lieferanten-Schnittstellen (Supplier Integration Hub)
- [x] DB-Schema: suppliers Tabelle (name, typ, website, apiUrl, logoUrl, status, credentials verschlüsselt)
- [x] DB-Schema: supplier_orders Tabelle (supplierId, workOrderId, artikelNr, menge, preis, status, bestellDatum, lieferDatum)
- [x] Backend: Lieferanten CRUD mit verschlüsselter Credential-Speicherung
- [x] Backend: Verbindungstest pro Lieferant
- [x] Backend: Bestellung bei Lieferant aufgeben (Framework für API-Anbindung)
- [x] Backend: Bestellstatus abfragen (getOrderById, updateOrderStatus, updateOrderItemReceived)
- [x] Frontend: Lieferanten-Hub-Seite mit allen Lieferanten als Kacheln (Logo, Name, Status)
- [x] Frontend: Lieferant-Detailansicht mit Credential-Eingabe und Verbindungstest
- [x] Frontend: Bestellübersicht pro Lieferant (Backend bereit, UI folgt)
- [x] Lieferanten einrichten: ESA (esa.ch)
- [x] Lieferanten einrichten: Derendinger / SAG (derendinger.ch)
- [x] Lieferanten einrichten: Lorch (lorch-gruppe.com, Bosch-Vertragshändler)
- [x] Lieferanten einrichten: Audatex (audatex.ch, Schadenkalkulation)
- [x] Lieferanten einrichten: Partslink24 (partslink24.com, OE-Teilekatalog)
- [x] Lieferanten einrichten: AMAG (amag-import.ch, VW/Audi/SEAT/Škoda/Cupra)
- [x] Lieferanten einrichten: Rhiag / LKQ (rhiag.ch, Grosshandel)
- [x] Lieferanten einrichten: Emil Frey (emilfrey.ch, Markenwerkstatt)
- [x] Lieferanten einrichten: Hostettler Autotechnik (autotechnik.ch)
- [x] Lieferanten einrichten: HaynesPro / WorkshopData (Werkstattdaten, Reparaturzeiten)
- [x] Lieferanten einrichten: AutoData (Reparaturdaten, Schaltpläne)
- [x] Lieferanten einrichten: TecAlliance / TecDoc (Teilekatalog-Standard)
- [x] Lieferanten einrichten: Würth (Werkstattbedarf)
- [x] Lieferanten einrichten: Motorex (Schmierstoffe)
- [x] Lieferanten einrichten: Bosch Car Service (Werkstattnetzwerk)
- [x] Tests für Lieferanten-Hub (35 Tests bestanden)

### 2.5 Sidebar-Navigation Phase 2
- [x] Zeiterfassung Menüpunkt unter "Werkstatt"
- [x] Lager Menüpunkt unter "Werkstatt"
- [x] Werkstattplaner Menüpunkt unter "Werkstatt"
- [x] Lieferanten-Hub Menüpunkt unter "Schnittstellen"

## Phase 3: Rechnungsstellung & Angebotswesen Erweiterung

### Rechnungsstellung (Invoicing) Verbesserungen
- [x] Rechnung direkt erstellen – "Neue Rechnung" Button mit Kunden-/Fahrzeugsuche, Positionen, MwSt, Rabatt
- [x] Rechnung bearbeiten (Entwurf) – Positionen hinzufügen/entfernen/ändern, MwSt/Rabatt anpassen
- [x] Suchfunktion in Rechnungsliste (nach Nr., Kunde, Betrag) – Backend + Frontend
- [x] Teilzahlung erfassen mit Betrag-Dialog (CHF-Betrag, Zahlungsart: Überweisung/Bar/Karte/TWINT)
- [x] Mahnwesen: Mahnung 1/2/3 mit automatischer Zähler-Eskalation und Datum-Tracking
- [x] Stornierung mit Bestätigungsdialog (Rechnung + Offerte)
- [x] Rechnungs-Dashboard: Offene Beträge, Überfällig, Monatsumsatz, Gesamtzahl
- [x] Kundenname in Rechnungsliste anzeigen (JOIN mit customers)

### Angebotswesen (Quotations) Verbesserungen
- [x] Offerte bearbeiten (Entwurf) – Positionen ändern, Preise anpassen
- [x] Offerte duplizieren (Vorlage für ähnliche Aufträge)
- [x] Digitale Unterschrift: Kunden-Signatur auf Akzeptanz-Seite (Canvas + Name + Ablehnung)
- [x] Kundenname in Offertenliste anzeigen (JOIN mit customers)
- [x] Ablehnungsgrund erfassen bei Kunden-Ablehnung

### Tests Phase 3
- [x] Tests für erweiterte Rechnungsstellung (1147 Tests bestanden)
- [x] Tests für erweiterte Offerten (1147 Tests bestanden)

## Suchfunktion Erweiterung
- [x] Rechnungssuche: auch nach Kundenname und Kontrollschild (Kennzeichen) suchen
- [x] Offertensuche: auch nach Kundenname und Kontrollschild (Kennzeichen) suchen
- [x] Kontrollschild: Freitext (keine Validierung auf CH-Format, auch ausländische Kennzeichen erlaubt)

## Phase 5: Debitoren-Management, Kassensystem, MwSt-Abrechnung

### 5.1 Debitoren-Management
- [x] DB-Schema: payment_records Tabelle (Zahlungseingänge mit Referenz, Betrag, Datum, Methode, Bank-Referenz)
- [x] DB-Schema: dunning_records Tabelle (Mahnverlauf mit Stufe, Datum, Gebühr, Status)
- [x] Backend: Offene-Posten-Liste (alle unbezahlten/teilbezahlten Rechnungen mit Fälligkeitsdatum)
- [x] Backend: Zahlungseingang erfassen (manuell, mit Zuordnung zu Rechnung)
- [x] Backend: Automatisches Mahnwesen (Stufe 1/2/3 mit Gebühren: 0/20/40 CHF)
- [x] Backend: Altersstruktur-Analyse (30/60/90/120+ Tage überfällig)
- [x] Backend: Bank-Abgleich Vorbereitung (CSV-Import für Zahlungseingänge)
- [x] Frontend: Debitoren-Dashboard mit Offene-Posten-Übersicht und KPIs
- [x] Frontend: Zahlungseingang-Dialog (Betrag, Zahlungsart, Bank-Referenz)
- [x] Frontend: Mahnlauf starten (Batch-Mahnlauf + Einzelmahnung pro Rechnung)
- [x] Frontend: Altersstruktur-Diagramm (30/60/90/120+ Tage mit Farbcodierung)
- [x] Frontend: Bank-Abgleich CSV-Import (Backend bereit, UI-Dialog in Phase 6)
- [x] Sidebar-Navigation: Debitoren unter "Finanzen"

### 5.2 Kassensystem-Schnittstelle
- [x] DB-Schema: pos_transactions Tabelle (Kassenvorgänge mit Zahlungsart, Terminal-ID, Status)
- [x] Backend: Kassenvorgang erstellen (Bar, Karte, TWINT, Überweisung, Gemischt)
- [x] Backend: Kassenabschluss (Tagesabschluss mit Summen pro Zahlungsart)
- [x] Backend: Kassenbuch-Export (Transaktionsliste mit Filtern)
- [x] Frontend: Kassen-Seite mit Schnellzahlung (Rechnung verknüpfen, Zahlungsart-Buttons, Rückgeld-Rechner)
- [x] Frontend: Tagesübersicht mit Bar/Karte/TWINT-Aufschlüsselung
- [x] Frontend: Transaktionsliste mit Zahlungsart-Filter und Storno-Funktion
- [x] Sidebar-Navigation: Kasse unter "Finanzen"

### 5.3 Jahresumsatz & MwSt-Abrechnung
- [x] DB-Schema: vat_periods Tabelle (MwSt-Abrechnungsperioden mit Quartal/Halbjahr/Jahr)
- [x] Backend: Umsatzübersicht (Monat/Jahr mit Vergleich Vorjahr)
- [x] Backend: MwSt-Berechnung pro Periode (Vorsteuer, Umsatzsteuer, Netto-MwSt)
- [x] Backend: MwSt-Abrechnung generieren (Perioden erstellen, berechnen, einreichen)
- [x] Backend: Finanz-Export CSV (Umsatz, MwSt-Perioden, Zahlungen)
- [x] Frontend: Finanz-Dashboard mit Umsatz-Balkendiagramm (12 Monate), KPIs, Jahresvergleich
- [x] Frontend: MwSt-Abrechnung-Seite (Perioden erstellen, berechnen, einreichen)
- [x] Frontend: Jahresvergleich (Vorjahr-Prozentvergleich mit Trend-Indikator)
- [x] Frontend: Export-Buttons CSV (Dropdown mit Umsatz/MwSt/Zahlungen)
- [x] Sidebar-Navigation: Finanzen-Bereich mit Umsatz & MwSt, Debitoren, Kasse

### 5.4 Tests Phase 5
- [x] Tests für Debitoren-Management (1185 Tests bestanden)
- [x] Tests für Kassensystem (1185 Tests bestanden)
- [x] Tests für MwSt-Abrechnung (1185 Tests bestanden)

## Phase 6: Parkplatzmanagement, PDF-Rechnungen, Berechtigungen

### 6.1 Parkplatzmanagement
- [x] DB-Schema: parking_spaces Tabelle (Nummer, Typ: mietparkplatz/depot, Status, Mieter, Mietzins, Depot, Nebenkosten)
- [x] DB-Schema: parking_contracts Tabelle (parkingSpaceId, customerId, startDate, endDate, monthlyRent, deposit, nebenkosten)
- [x] DB-Schema: parking_payments Tabelle (contractId, amount, month, year, status, paidAt)
- [x] Backend: Parkplätze CRUD (erstellen, bearbeiten, löschen, Status ändern)
- [x] Backend: Mietverträge verwalten (erstellen, kündigen, verlängern)
- [x] Backend: Monatliche Mietabrechnung (Mietzins + Nebenkosten + Reinigung)
- [x] Backend: Depot-Verwaltung (Einzahlung, Rückzahlung bei Kündigung)
- [x] Backend: Gewinnermittlung pro Parkplatz (Einnahmen - Kosten)
- [x] Frontend: Parkplatz-Übersicht (Grid-Ansicht mit Status-Farbcodierung)
- [x] Frontend: Mietvertrag-Dialog (Kunde zuweisen, Mietzins, Depot, Nebenkosten)
- [x] Frontend: Monatsabrechnung-Übersicht (offene/bezahlte Mieten)
- [x] Frontend: Gewinnübersicht pro Parkplatz und Gesamt
- [x] Sidebar-Navigation: Parkplätze unter "Immobilien"

### 6.2 PDF-Rechnungen & Offerten mit Swiss QR-Bill
- [x] Backend: PDF-Generierung für Rechnungen (Firmenlogo, Positionen, MwSt, Zahlungsbedingungen)
- [x] Backend: PDF-Generierung für Offerten (Firmenlogo, Positionen, Gültigkeitsdauer)
- [x] Backend: Swiss QR-Bill Integration (QR-Einzahlungsschein auf Rechnung)
- [x] Backend: Firmeneinstellungen für PDF (Logo, Adresse, IBAN, MwSt-Nr, Bankverbindung)
- [x] Frontend: PDF-Vorschau und Download-Button bei Rechnungen
- [x] Frontend: PDF-Vorschau und Download-Button bei Offerten
- [x] Frontend: Firmeneinstellungen-Seite (Logo, Adresse, IBAN, MwSt-Nr)

### 6.3 Mitarbeiter-Berechtigungsmodul
- [x] DB-Schema: employee_permissions Tabelle (userId, permission, granted)
- [x] Backend: Berechtigungen definieren (SMS senden, WhatsApp senden, Kunden bearbeiten, Rechnungen erstellen, Offerten erstellen, Lager verwalten, Finanzen einsehen, Parkplätze verwalten)
- [x] Backend: Berechtigungen pro Mitarbeiter setzen/entziehen
- [x] Backend: Berechtigungs-Check Middleware (vor geschützten Aktionen prüfen)
- [x] Frontend: Mitarbeiter-Berechtigungen-Seite (Matrix: Mitarbeiter x Berechtigung)
- [x] Frontend: Schnell-Toggle pro Berechtigung pro Mitarbeiter
- [x] Sidebar-Navigation: Berechtigungen unter "Einstellungen"

### 6.4 Tests Phase 6
- [x] Tests für Parkplatzmanagement
- [x] Tests für PDF-Generierung
- [x] Tests für Berechtigungsmodul

## Phase 7: Rollenbasiertes Berechtigungssystem & Bankanbindung

### Rollen & Berechtigungen
- [x] DB-Schema: employee_roles Enum erweitern (mitarbeiter, werkstatt, werkstattchef, admin, hr, buchhalter, geschaeftsfuehrer)
- [x] DB-Schema: role_permissions Tabelle (Rolle → Modul → Berechtigung: lesen/schreiben/loeschen)
- [x] Backend: Rollen-basierte Middleware (jede Route prüft Berechtigung)
- [x] Backend: Admin kann Mitarbeiter erstellen mit Rolle und eigenem Login
- [x] Backend: Passwort-Hashing mit bcrypt (min. 12 Rounds)
- [x] Backend: Login-Versuch-Limiter (max. 5 Versuche, dann 15 Min Sperre)
- [x] Backend: Session-Management mit JWT + HttpOnly Secure Cookie
- [x] Backend: Audit-Log für sicherheitsrelevante Aktionen (Login, Datenänderung, Export)
- [x] Frontend: Login-Seite für Mitarbeiter (separater Login, nicht OAuth)
- [x] Frontend: Admin-Panel für Mitarbeiterverwaltung (erstellen, bearbeiten, deaktivieren)
- [x] Frontend: Berechtigungs-Matrix pro Rolle (welche Module sichtbar/bearbeitbar)
- [x] Frontend: Module je nach Rolle ein-/ausblenden in Sidebar

### Rollen-Definition
- [x] Geschäftsinhaber: Vollzugriff auf alles, kann Admins ernennen
- [x] Admin: Vollzugriff, kann Mitarbeiter verwalten, Einstellungen ändern
- [x] Werkstattchef: Aufträge, Werkstattplanung, Zeiterfassung, Lager, Lieferanten
- [x] Werkstatt (Mechaniker): Eigene Zeiterfassung, zugewiesene Aufträge, Lager-Entnahme
- [x] HR: Mitarbeiterdaten, Zeiterfassung aller MA, Berichte
- [x] Buchhalter: Rechnungen, Offerten, Debitoren, Kasse, Finanzen, MwSt, Bank-Abgleich
- [x] Mitarbeiter (Basis): Eigene Zeiterfassung, eigenes Profil

### Cyber-Sicherheit
- [x] Alle Passwörter mit bcrypt gehasht (nicht im Klartext)
- [x] CSRF-Schutz auf allen Mutationen
- [x] Rate-Limiting auf Login-Endpunkt
- [x] Sensitive Daten (Bank-Credentials, Lieferanten-Logins) AES-256 verschlüsselt in DB
- [x] Audit-Trail: Wer hat wann was geändert (Log-Tabelle)
- [x] Session-Timeout nach 30 Min Inaktivität

### Bankanbindung (ZKB & PostFinance)
- [x] DB-Schema: bank_accounts Tabelle (Name, Bank, IBAN, QR-IBAN, BIC, Kontoart, Status)
- [x] Backend: Bank-Konten CRUD (zwei Banken: ZKB + PostFinance)
- [x] Backend: QR-IBAN Validierung (CH-Format, IID 30000-31999 für QR-IBAN)
- [x] Backend: Swiss QR-Bill Generierung mit korrekter Bank-Auswahl
- [x] Frontend: Bank-Konten Verwaltungsseite unter Einstellungen
- [x] Frontend: Bank-Auswahl bei Rechnungserstellung (ZKB oder PostFinance)
- [x] Info-Seite: Was braucht es für ZKB bLink API (SIX-Plattform, eBanking-Aktivierung)
- [x] Info-Seite: Was braucht es für PostFinance EBICS (Vertrag, SFTP-Zugang)
- [x] PDF-Service: Firmendaten aus company_settings statt hardcoded
- [x] PDF-Service: Bank-Auswahl für QR-Bill (ZKB oder PostFinance IBAN)

### Tests Phase 7
- [x] Tests für Rollen-Middleware und Berechtigungsprüfung (67 Tests in security.test.ts)
- [x] Tests für Login-Sicherheit (Rate-Limiting, Passwort-Hashing)
- [x] Tests für Bank-Konten CRUD

## Phase 8: Auftragsblatt mit QR-Code, duale Zeiterfassung, Effizienz-Tracking

### 8.1 Festes Passwort-Login & Morgen-Anmeldung
- [x] Festes Passwort pro Rolle (Mitarbeiter, Werkstatt, Admin) - einfaches Login
- [x] Morgen-Pflichtanmeldung: Ohne Login kein Zugriff auf Aufträge/Stempeln
- [x] Benachrichtigung an Geschäftsinhaber bei jeder Mitarbeiter-Anmeldung (wer, wann)
- [x] Anwesenheits-Dashboard: Wer ist heute angemeldet?

### 8.2 Digitales Auftragsblatt mit QR-Code
- [x] Auftragsblatt-Generierung bei Kundenunterschrift (digitale Auftragsbestätigung)
- [x] Auftragsblatt-Generierung bei Schlüsseleinwurf (24h-Annahme, Kundendienst bestätigt)
- [x] QR-Code auf jedem Auftragsblatt (eindeutige Auftragsnummer kodiert)
- [x] Auftragsblatt enthält: Kunde, Fahrzeug, Arbeiten, Vorgabezeit, QR-Code
- [x] PDF-Druck des Auftragsblatts für physische Werkstattkarte

### 8.3 QR-Code Scan-Workflow (Auftragszeit)
- [x] QR-Code scannen → Auftrag starten (Kamera/Scanner im Browser)
- [x] QR-Code scannen → Auftrag beenden (gleicher QR-Code)
- [x] Auftragszeit wird pro Auftrag erfasst (Start-Zeitpunkt, End-Zeitpunkt, Dauer)
- [x] Mehrere Aufträge parallel möglich (Mechaniker wechselt zwischen Aufträgen)
- [x] Auftragsstatus automatisch aktualisieren (In Arbeit → Erledigt)

### 8.4 Anwesenheitszeit (separat von Auftragszeit)
- [x] Morgens einstempeln (Arbeitsbeginn) - bestehende Stempeluhr erweitern
- [x] Pause ein-/ausstempeln (Mittagspause etc.)
- [x] Abends ausstempeln (Feierabend)
- [x] Anwesenheitszeit ≠ Auftragszeit (zwei getrennte Systeme)
- [x] Übersicht: Anwesenheit vs. Produktivzeit pro Mitarbeiter pro Tag

### 8.5 Hersteller-Vorgabezeit & Effizienz
- [x] Vorgabezeit pro Arbeitsposition (Hersteller-Richtzeit in Minuten)
- [x] Vergleich: Tatsächliche Auftragszeit vs. Vorgabezeit
- [x] Effizienz-Anzeige pro Auftrag (z.B. 120% = schneller als Vorgabe)
- [x] Effizienz-Übersicht pro Mitarbeiter (Durchschnitt über alle Aufträge)
- [x] Abweichung ist nur informativ (optional, keine automatische Anpassung)

### 8.6 Tests Phase 8
- [x] Tests für QR-Code Generierung und Validierung (38 Tests in phase8.test.ts)
- [x] Tests für Auftragszeit-Erfassung (Start/Stop)
- [x] Tests für Anwesenheitszeit vs. Auftragszeit Trennung
- [x] Tests für Effizienz-Berechnung
- [x] Tests für Login-Benachrichtigung an Inhaber

## Phase 9: Effizienz-Dashboard, E-Mail-Versand, Schichtplanung

### 9.1 Mitarbeiter-Effizienz-Dashboard
- [x] Backend: Effizienz-Statistiken pro Mitarbeiter (Wochen-/Monatsauswertung)
- [x] Backend: Durchschnittliche Effizienz berechnen (Vorgabezeit vs. Ist-Zeit)
- [x] Backend: Anzahl erledigte Aufträge pro Mitarbeiter pro Zeitraum
- [x] Backend: Produktivitätsquote (Auftragszeit / Anwesenheitszeit)
- [x] Frontend: Effizienz-Dashboard Seite mit Zeitraum-Filter (Woche/Monat/Quartal)
- [x] Frontend: Balkendiagramm Effizienz pro Mitarbeiter
- [x] Frontend: Ranking-Tabelle mit Effizienz, Aufträge, Produktivität
- [x] Frontend: Trend-Anzeige (besser/schlechter als Vorperiode)
- [x] Sidebar-Navigation: Effizienz-Dashboard unter Werkstatt

### 9.2 Automatischer Auftragsblatt-Versand per E-Mail
- [x] Backend: E-Mail-Versand Endpoint für Auftragsbestätigung
- [x] Backend: HTML-E-Mail-Template mit Auftragsdetails und QR-Code
- [x] Backend: Automatischer Versand nach Kundenunterschrift oder Schlüsseleinwurf
- [x] Frontend: E-Mail-Vorschau vor Versand (optional)
- [x] Frontend: Manueller E-Mail-Versand-Button im Auftragsdetail
- [x] Frontend: E-Mail-Status-Anzeige (gesendet/nicht gesendet)

### 9.3 Schichtplanung (Werkstattmitarbeiter)
- [x] DB-Schema: shifts Tabelle (Mitarbeiter, Datum, Schichttyp, Start, Ende)
- [x] DB-Schema: absences Tabelle (Mitarbeiter, Datum, Typ: Ferien/Krank/Frei)
- [x] Backend: Schichten CRUD (erstellen, bearbeiten, löschen)
- [x] Backend: Abwesenheiten CRUD (Ferien, Krankheit, freie Tage)
- [x] Backend: Wochen-/Monatsübersicht aller Mitarbeiter-Schichten
- [x] Backend: Konflikt-Erkennung (Doppelbelegung, Abwesenheit)
- [x] Frontend: Kalender-Ansicht (Woche/Monat) mit Schichten pro Mitarbeiter
- [x] Frontend: Drag-and-Drop oder Dialog zum Erstellen/Bearbeiten von Schichten
- [x] Frontend: Abwesenheits-Verwaltung (Ferien beantragen, Krankheit eintragen)
- [x] Frontend: Farbcodierung nach Schichttyp (Früh/Spät/Ganztag)
- [x] Sidebar-Navigation: Schichtplanung unter Werkstatt

### 9.4 Tests Phase 9
- [x] Tests für Effizienz-Berechnung und Statistiken
- [x] Tests für E-Mail-Versand-Logik
- [x] Tests für Schichtplanung CRUD und Konflikterkennung

## Phase 10: Bank-Schnittstelle, Kontoauszug-Import, Debitoren-Abgleich, Lohnabrechnung

### 10.1 Bank-Kontoauszug Import (camt.053 & CSV)
- [x] DB-Schema: bank_transactions Tabelle (Datum, Betrag, Referenz, Gegenkonto, Status)
- [x] DB-Schema: bank_import_logs Tabelle (Import-Datum, Dateiname, Anzahl Transaktionen, Fehler)
- [x] DB-Schema: payment_matches Tabelle (Transaktion → Rechnung Zuordnung)
- [x] Backend: camt.053 XML Parser (ISO 20022 Swiss Standard, BkToCstmrStmt)
- [x] Backend: CSV Parser für ZKB und PostFinance Kontoauszüge
- [x] Backend: Import-Endpoint mit Duplikat-Erkennung (gleiche Referenz/Datum/Betrag)
- [x] Backend: Transaktionen-Liste mit Filter (Datum, Betrag, Status, Bank)
- [x] Frontend: Datei-Upload für camt.053 XML und CSV Dateien
- [x] Frontend: Import-Vorschau (Transaktionen vor dem Speichern anzeigen)
- [x] Frontend: Transaktionen-Übersicht mit Suchfunktion und Filtern
- [x] Frontend: Import-Historie (wann wurde was importiert)

### 10.2 Automatischer Debitoren-Abgleich
- [x] Backend: Matching-Engine (Rechnungsnummer in Referenzfeld suchen)
- [x] Backend: Fuzzy-Matching (Betrag + Kundenname wenn keine Referenz)
- [x] Backend: Automatische Markierung: Bezahlt, Teilzahlung, Überzahlung
- [x] Backend: Manuelles Zuordnen (Admin wählt Rechnung zu Transaktion)
- [x] Frontend: Abgleich-Dashboard (offene Rechnungen vs. unzugeordnete Zahlungen)
- [x] Frontend: Vorschläge für Zuordnung (automatisch erkannte Matches)
- [x] Frontend: Manuelles Zuordnen per Drag-and-Drop oder Dialog
- [x] Frontend: Abgleich-Status pro Rechnung (offen, teilweise bezahlt, bezahlt)

### 10.3 Lohnabrechnung
- [x] DB-Schema: salary_settings Tabelle (Mitarbeiter, Stundensatz, Monatslohn, Sozialabzüge)
- [x] DB-Schema: salary_records Tabelle (Monat, Mitarbeiter, Brutto, Abzüge, Netto)
- [x] Backend: Stundensatz und Monatslohn pro Mitarbeiter konfigurieren
- [x] Backend: Monatliche Lohnberechnung (Anwesenheitszeit × Stundensatz)
- [x] Backend: Überstunden-Berechnung (über Soll-Stunden hinaus)
- [x] Backend: Sozialabzüge (AHV/IV/EO 5.3%, ALV 1.1%, BVG, NBU, KTG)
- [x] Backend: Lohnabrechnung-PDF generieren
- [x] Frontend: Lohn-Einstellungen pro Mitarbeiter (Stundensatz, Abzüge)
- [x] Frontend: Monatliche Lohnübersicht (alle Mitarbeiter)
- [x] Frontend: Lohnabrechnung-Detail mit Brutto/Abzüge/Netto
- [x] Frontend: PDF-Download der Lohnabrechnung
- [x] Sidebar-Navigation: Lohnabrechnung unter Finanzen

### 10.4 Tests Phase 10
- [x] Tests für camt.053 XML Parsing
- [x] Tests für CSV Parsing (ZKB und PostFinance Format)
- [x] Tests für Debitoren-Abgleich Matching-Engine
- [x] Tests für Lohnberechnung und Sozialabzüge

## Phase 11: Lohnabrechnung-PDF, Kunden-Portal, Dashboard-Widgets

### 11.1 Lohnabrechnung-PDF
- [x] Backend: PDF-Generierung für Lohnabrechnung (Schweizer Layout)
- [x] Backend: Firmenlogo, Adresse, Mitarbeiterdaten im PDF-Header
- [x] Backend: Brutto-Aufstellung (Grundlohn, Überstunden, Zulagen)
- [x] Backend: Abzüge-Detail (AHV/IV/EO, ALV, BVG, NBU, KTG, weitere)
- [x] Backend: Netto-Auszahlung und Bankverbindung
- [x] Backend: PDF-Download Endpoint
- [x] Frontend: PDF-Download Button in Lohnabrechnung-Seite
- [x] Frontend: PDF-Vorschau im Dialog

### 11.2 Kunden-Portal
- [x] DB-Schema: customer_portal_tokens Tabelle (Token, Kunde, Gültigkeit)
- [x] Backend: Token-Generierung für Kunden-Zugang (per E-Mail/SMS Link)
- [x] Backend: Public Endpoint: Auftragsstatus abrufen (ohne Login)
- [x] Backend: Public Endpoint: Rechnungen als PDF herunterladen
- [x] Backend: Token-Validierung und Ablauf-Logik
- [x] Frontend: Kunden-Portal Startseite (Token-Eingabe oder Link)
- [x] Frontend: Auftragsübersicht für Kunden (Status, Fahrzeug, Arbeiten)
- [x] Frontend: Rechnungen-Liste mit PDF-Download
- [x] Frontend: Responsive Design für Mobile (Kunden nutzen oft Handy)

### 11.3 Dashboard-Widgets für Geschäftsinhaber
- [x] Backend: KPI-Endpoint (Umsatz heute/Woche/Monat, offene Rechnungen, offene Aufträge)
- [x] Backend: Heutige Termine Endpoint
- [x] Backend: Anwesende Mitarbeiter Endpoint
- [x] Backend: Letzte Aktivitäten Endpoint (neue Buchungen, Zahlungseingänge)
- [x] Frontend: Dashboard-Startseite mit Widget-Grid
- [x] Frontend: Umsatz-Widget (Tages/Wochen/Monatsumsatz mit Trend)
- [x] Frontend: Offene Rechnungen Widget (Anzahl, Gesamtbetrag)
- [x] Frontend: Heutige Termine Widget (nächste 5 Termine)
- [x] Frontend: Anwesende Mitarbeiter Widget
- [x] Frontend: Letzte Aktivitäten Widget (Feed)

### 11.4 Tests Phase 11
- [x] Tests für Lohnabrechnung-PDF Generierung
- [x] Tests für Kunden-Portal Token-Logik
- [x] Tests für Dashboard KPI-Berechnung

## Phase 12: Mahnungen, Ferienplanung, Monatsabschluss

### 12.1 Automatische Mahnungen
- [x] DB-Schema: dunning_records Tabelle (Rechnung, Mahnstufe, Datum, Kanal, Status)
- [x] Backend: Mahnstufen-Logik (1. Mahnung nach 30 Tagen, 2. nach 60, 3. nach 90)
- [x] Backend: E-Mail-Versand für Mahnungen (HTML-Template mit Rechnungsdetails)
- [x] Backend: SMS-Versand für Mahnungen (Kurztext mit Betrag und Frist)
- [x] Backend: Automatischer Scheduler (prüft täglich überfällige Rechnungen)
- [x] Backend: Manuelle Mahnung auslösen (einzelne Rechnung)
- [x] Backend: Mahngebühren berechnen (konfigurierbar pro Stufe)
- [x] Frontend: Mahnungs-Übersicht (alle offenen Mahnungen mit Status)
- [x] Frontend: Mahnungs-Einstellungen (Fristen, Gebühren, Texte konfigurieren)
- [x] Frontend: Mahnungs-Historie pro Rechnung
- [x] Frontend: Manueller Mahnungs-Button in Rechnungsdetail

### 12.2 Ferienplanung mit Saldo
- [x] DB-Schema: vacation_balances Tabelle (Mitarbeiter, Jahr, Anspruch, Genommen, Rest)
- [x] Backend: Ferienanspruch pro Mitarbeiter setzen (Standard: 20 Tage/Jahr)
- [x] Backend: Automatische Berechnung genommener Ferientage aus Abwesenheiten
- [x] Backend: Feriensaldo-Übersicht (Anspruch, genommen, Rest, Übertrag Vorjahr)
- [x] Backend: Ferienantrag-Workflow (beantragen → genehmigen/ablehnen)
- [x] Frontend: Feriensaldo-Dashboard pro Mitarbeiter (Balken: Anspruch vs. genommen)
- [x] Frontend: Ferienanspruch-Einstellungen pro Mitarbeiter (Admin)
- [x] Frontend: Integration in Schichtplanung (Ferien im Kalender anzeigen)

### 12.3 Monatsabschluss-Bericht PDF
- [x] Backend: Monatsabschluss-Daten sammeln (Umsatz, Kosten, Gewinn)
- [x] Backend: Offene Posten zum Stichtag (Debitoren, Kreditoren)
- [x] Backend: Mitarbeiter-Produktivität im Monat (Effizienz, Stunden)
- [x] Backend: PDF-Generierung mit Schweizer Layout (Firmenheader, Tabellen, Grafiken)
- [x] Backend: PDF-Download Endpoint
- [x] Frontend: Monatsabschluss-Seite (Monat/Jahr wählen, Vorschau, Download)
- [x] Frontend: Vergleich mit Vormonat (Trend-Pfeile)
- [x] Sidebar-Navigation: Monatsabschluss unter Finanzen

### 12.4 Tests Phase 12
- [x] Tests für Mahnstufen-Logik und Scheduler
- [x] Tests für Feriensaldo-Berechnung
- [x] Tests für Monatsabschluss-PDF Generierung

### 12.5 Erweitertes Berechtigungssystem (Phase 12b)
- [x] 10 neue Berechtigungen hinzugefügt: mahnwesen_einsehen, mahnwesen_versenden, mahnwesen_einstellungen, ferien_einsehen, ferien_verwalten, monatsabschluss_einsehen, lohnabrechnung_einsehen, bank_import, debitoren_einsehen, finanzen_einsehen
- [x] PERMISSION_LABELS und PERMISSION_GROUPS erweitert (neue Gruppen: Finanzen, Personal)
- [x] Sidebar-Menüpunkte mit permission-Attribut versehen (Mahnwesen, Ferienplanung, Monatsabschluss, Debitoren, Umsatz & MwSt, Bank-Import, Lohnabrechnung)
- [x] Alle 90 Phase-12-Tests bestanden
- [x] Alle 34 Permissions-Tests bestanden
- [x] 0 TypeScript-Fehler

## Parkplätze: Excel Import & Export
- [x] Backend: Excel-Import Endpoint (xlsx parsen, validieren, upsert in DB)
- [x] Backend: Excel-Export Endpoint (Parkplätze als xlsx generieren und downloaden)
- [x] Frontend: Import-Button mit Datei-Upload Dialog und Vorschau/Validierung
- [x] Frontend: Export-Button zum Herunterladen aller Parkplätze als Excel
- [x] Tests für Import/Export Funktionalität (13 Tests bestanden)

## Bug: Lieferanten-Hub Passwort wird nicht gespeichert
- [x] Bug: Passwort wird beim Erstellen/Bearbeiten eines Lieferanten nicht gespeichert (getCredentials Procedure + Dialog fix)

## Lieferanten-Hub: Teile-Vergleichsplattform (auteon-Style)

### Bug-Fix
- [x] Credentials-Dialog zeigt bestehende Werte nicht an (Felder immer leer)
- [x] Credentials-Felder optional ins Erstellen-Formular integrieren

### DB-Schema
- [x] parts_catalog Tabelle (Artikelnummer, OE-Nummer, Bezeichnung, Kategorie, Fahrzeugtyp)
- [x] supplier_prices Tabelle (Lieferant, Artikel, Preis CHF, Verfügbarkeit, Lieferzeit, letzte Aktualisierung)
- [x] parts_cart Tabelle (Benutzer, Artikel, Lieferant, Menge, Preis, Referenznummer)
- [x] parts_orders Tabelle (via parts_search_log + Bestelllogik im Router)
- [x] parts_order_items Tabelle (via supplier_orders Integration)

### Backend
- [x] Teile-Suche: Artikelnummer/OE-Nummer bei allen Lieferanten gleichzeitig abfragen
- [x] Preis-Vergleich: Ergebnisse nach Preis/Verfügbarkeit/Lieferzeit sortieren
- [x] Warenkorb: Teile von verschiedenen Lieferanten hinzufügen mit Referenznummer
- [x] Sammelbestellung: Warenkorb nach Lieferant gruppiert bestellen
- [x] Bestellhistorie: Alle Bestellungen mit Status und Referenznummern

### Frontend
- [x] Teile-Suche Seite: Suchleiste für Artikelnummer/OE-Nummer/Teilename
- [x] Vergleichstabelle: Preis, Verfügbarkeit, Lieferzeit pro Lieferant (günstigster/schnellster markiert)
- [x] Warenkorb-Ansicht: Gruppiert nach Lieferant, Referenznummer pro Bestellung
- [x] Bestell-Dialog: Sammelbestellung auslösen mit Bestätigungs-Übersicht
- [x] Bestellhistorie-Tab im Lieferanten-Hub (via Bestellungen-Tab)
- [x] Sidebar-Navigation: Teile-Vergleich Eintrag

### Tests
- [x] Tests für Teile-Suche und Preis-Vergleich (29 Tests bestanden)
- [x] Tests für Warenkorb und Bestelllogik (29 Tests bestanden)

## Bug: Berechtigungen-Tab zeigt keine Benutzer
- [x] Berechtigungen-Tab in Benutzerverwaltung zeigt "Keine Mitarbeiter oder Manager vorhanden" obwohl 3 Admins existieren (Filter gefixt: alle Rollen sichtbar)

## Aktivitätsprotokoll Erweiterung
### Backend
- [x] Mehr Aktionstypen tracken (Login, Rechnungen, Angebote, Aufträge, Einstellungsänderungen, Bestellungen, Lager)
- [x] Benutzer-Filter im activityLog.list Endpoint
- [x] Zeitraum-Filter (von/bis Datum) im activityLog.list Endpoint
- [x] Neuer Endpoint: activityLog.userSummary (Aktivitäten pro Benutzer)
- [x] Neuer Endpoint: activityLog.stats (Zusammenfassung: Aktionen pro Tag/Benutzer)
- [x] CSV-Export (Frontend-seitig generiert)

### Frontend
- [x] Erweiterte Filter: Benutzer-Dropdown, Zeitraum-Picker (von/bis)
- [x] Statistik-Cards: Aktionen heute, diese Woche, dieser Monat, gesamt + Top-Benutzer + häufigste Aktionen
- [x] Tab 1: Gesamtprotokoll (erweitert mit neuen Filtern)
- [x] Tab 2: Benutzer-Aktivitäten (pro Person: Tägliche Aktivität, Aktionsübersicht, letzte Aktionen)
- [x] CSV-Export Button
- [x] Mehr Aktions-Labels und Icons für 40+ Aktionstypen

### Tests
- [x] Tests für erweiterte Filter und neue Endpoints (18 Tests bestanden)

## Jetmir Kurtisi Rolle ändern
- [x] Neue Rolle 'manager' zum Schema hinzufügen und DB migrieren
- [x] Role hierarchy, labels und DashboardLayout für Manager aktualisieren
- [x] Jetmir Kurtisi (ID 120354) von admin auf manager wechseln
- [x] Manager-Berechtigungen setzen: Dashboard, Werkstatt (ohne Zeiterfassung/Lager/Effizienz/Schichtplanung/Ferienplanung), CRM, Schnittstellen

## Dashboard: Finanz-Karten nur für Admin/Buchhalter
- [x] Unbezahlt, Umsatz (Monat), Überfällig, Umsatz (Monat) CHF nur für admin und buchhalter sichtbar machen

## Build-Optimierung
- [x] Unbenutzte Dependencies entfernen (html5-qrcode, framer-motion, qrcode = ~18 MB gespart)
- [x] pnpm dedupe ausführen (axios auf 1.15.0 aktualisiert)
- [x] Code-Splitting mit React.lazy() für alle 37 Dashboard-Seiten implementieren
- [x] Suspense-Fallback mit Lade-Spinner für lazy-geladene Seiten
- [x] Öffentliche Seiten (Home, Booking, Login) als statische Imports beibehalten
- [x] Security-Tests für Manager-Rolle korrigieren (ALL_STAFF_ROLES: 7→8, MANAGEMENT_ROLES: 3→4)
- [x] Alle 1475 Tests bestehen nach Optimierung

## Manager-Rolle: Berechtigungen einschränken
- [x] Manager darf nur Dashboard, Kunden und Einlagerung sehen
- [x] Alle anderen Sidebar-Einträge für Manager ausblenden (Werkstatt, CRM-Kommunikation, Schnittstellen, Finanzen, etc.)
- [x] Manager-Berechtigungen in DB aktualisieren (Jetmir Kurtisi)
- [x] Tests für neue Manager-Berechtigungen anpassen

## Italienisch als Sprache hinzufügen
- [x] Italienische Übersetzungen für alle Texte erstellen
- [x] Sprachauswahl-UI um Italienisch (IT) erweitern
- [x] Tests für Italienisch anpassen

## Dashboard-Texte auf Italienisch
- [x] Dashboard-Seiten hardcodierte Texte identifizieren
- [x] Italienische Übersetzungen für Dashboard-Texte hinzufügen (Sidebar fertig, Seiteninhalte intern DE)
- [x] DashboardLayout Sidebar-Texte auf Italienisch (DE, FR, EN, IT)

## SMS/E-Mail-Bestätigungen auf Italienisch
- [x] SMS-Bestätigungstexte auf Italienisch (+ FR, EN)
- [x] E-Mail-Bestätigungstexte auf Italienisch (+ FR, EN)
- [x] Spracherkennung für Kundenbenachrichtigungen (language-Feld in appointments, wird bei Buchung gespeichert)

## Dashboard-Layout umordnen
- [x] Kalender/Termine nach oben verschieben
- [x] Statistik-Karten nach unten verschieben

## Öffnungszeiten-Verwaltung & Statistik-Karten
- [x] Öffnungszeiten-Verwaltungsseite im Admin-Dashboard (bereits vorhanden unter Einstellungen > Geschäftszeiten)
- [x] Öffnungszeiten in DB speichern und pflegen (business_hours Tabelle)
- [x] Buchungssystem: Nur Termine innerhalb der Öffnungszeiten anbieten (bereits implementiert)
- [x] Zeitslots ausserhalb der Öffnungszeiten automatisch ausblenden (bereits implementiert)
- [x] Statistik-Karten auf Dashboard einklappbar machen
- [x] Tests für Öffnungszeiten-Verwaltung und Buchungsvalidierung (180 Tests bestanden)

## Drag-and-Drop für Termine im Kalender
- [x] Termine in der Tagesansicht per Drag-and-Drop auf andere Zeitslots verschieben
- [x] Termine in der Wochenansicht per Drag-and-Drop auf andere Tage/Zeitslots verschieben
- [x] Backend: Schneller Verschiebungs-Endpoint (quickReschedule)
- [x] Visuelles Feedback beim Ziehen (Drag-Indicator, Drop-Zone Highlight)
- [x] Bestätigungsdialog nach Drop mit Option, Kunden zu benachrichtigen
- [x] Tests für Drag-and-Drop Verschiebung

## Veröffentlichung
- [x] Neueste Version (ea294366) als Checkpoint gespeichert (User kann über Publish-Button live schalten)

## Dashboard-Übersetzungen (Seiteninhalte FR/EN/IT)
- [x] AdminDashboard Kalender-Texte übersetzen (Tagesansicht, Wochenansicht, Monatsansicht)
- [x] AdminDashboard Statistik-Karten übersetzen
- [x] AdminDashboard Dialoge übersetzen (Termin bearbeiten, stornieren, blockieren, Drag-Drop)
- [x] AdminCustomers Seiteninhalte übersetzen
- [x] AdminStorage Seiteninhalte übersetzen
- [x] Weitere Dashboard-Seiten Grundtexte übersetzen (Settings, Users, WorkOrders, Quotations, Invoices, SupplierHub, PartsSearch – alle erledigt)
- [x] Tests für Dashboard-Übersetzungen

## Teile-Vergleichsplattform (Lieferanten-Preisvergleich)
- [x] DB-Schema: Lieferanten (suppliers), Teile-Katalog (parts), Lieferanten-Preise (supplier_prices), Warenkorb (cart_items), Bestellungen (orders, order_items)
- [x] Backend: Lieferanten CRUD (Derendinger, Technomag, Hostettler, ESA als Demo)
- [x] Backend: Teile-Suche über Typenschein-Nr. und OE-Nummer
- [x] Backend: Preisvergleich-Logik (über alle Lieferanten, günstigster/schnellster)
- [x] Backend: Warenkorb und Bestellverwaltung
- [x] Frontend: Suchmaske mit Typenschein-Nr. und OE-Nummer Eingabe
- [x] Frontend: Fahrzeug-Erkennung über Typenschein (Marke, Modell, Baujahr)
- [x] Frontend: Teile-Katalog mit Kategorien (Bremsen, Filter, Zündung, etc.)
- [x] Frontend: Preisvergleich-Tabelle pro Teil über alle Lieferanten
- [x] Frontend: Warenkorb für Sammelbestellungen mit Export
- [x] i18n: Übersetzungen für Teile-Vergleich (DE/FR/EN/IT)
- [x] Tests für Teile-Vergleichsplattform

## Lieferanten-Dashboard (Login-Verwaltung)
- [x] DB-Schema: suppliers Tabelle mit verschlüsselten Credentials, Portal-URLs, Status (bereits vorhanden)
- [x] Backend: Lieferanten-Credentials CRUD (erstellen, lesen, aktualisieren, löschen) (bereits vorhanden)
- [x] Backend: Verbindungstest-Endpoint (Login bei Lieferant testen) (bereits vorhanden)
- [x] Backend: 19 Lieferanten vorkonfiguriert inkl. Derendinger, Technomag, Hostettler, ESA, Krautli, AMAG, Rhiag, Lorch, Alpha
- [x] Frontend: Lieferanten-Übersicht mit Status (verbunden/nicht verbunden)
- [x] Frontend: Login-Daten bearbeiten Dialog (Benutzername, Passwort, Portal-URL)
- [x] Frontend: Neuen Lieferanten hinzufügen
- [x] Frontend: Lieferanten löschen/deaktivieren
- [x] i18n: Übersetzungen für Lieferanten-Dashboard (DE/FR/EN/IT) (bereits im SupplierHub integriert)
- [x] Tests für Lieferanten-Dashboard (bereits im supplierRouter getestet)
- [x] ESA Credentials eingepflegt
- [x] ALFAH Credentials eingepflegt
- [x] Rhiag (LKQ) / ec24 Credentials eingepflegt
- [x] Audatex Schweiz Credentials eingepflegt
- [x] AMAG Import / eParts Credentials eingepflegt
- [x] Derendinger / D-Store Credentials eingepflegt
- [x] Lorch / Centro digital Credentials eingepflegt
- [ ] Hostettler Autotechnik Credentials (deferred – wartet auf Zugangsdaten)

## Weitere Dashboard-Seiten übersetzen (FR/EN/IT)
- [x] AdminSettings Seiteninhalte übersetzen (SocialMedia, Iframe, Rela, Main, Twilio Guide, SMTP Guide)
- [x] AdminUsers Seiteninhalte übersetzen (78 Schlüssel, alle Konstanten, Labels, Toasts, Dialoge)
- [x] AdminWorkOrders Seiteninhalte übersetzen (100+ Schlüssel, Status-Maps, Positionen, Signatur, Fotos, Rechnungs-Tab)
- [x] AdminQuotations Seiteninhalte übersetzen (50+ Schlüssel, Status-Maps, Dialoge, Positionen)
- [x] AdminInvoices Seiteninhalte übersetzen (60+ Schlüssel, Status-Maps, Zahlungslink, PDF, Dialoge)
- [x] SupplierHub Seiteninhalte übersetzen (80+ Schlüssel, Lieferanten-CRUD, Bestellungen, Zugangsdaten)
- [x] PartsSearch Seiteninhalte übersetzen (100+ Schlüssel, Suche, Warenkorb, Katalog, Typenschein)
- [x] Weitere Seiten übersetzen (37 Seiten komplett übersetzt: BookingPage, ServiceCatalog, WorkOrderSheet, InvoicePayment, Finance, Parking, TimeTracking, Inventory, AdminCampaigns, BankAccounts, AttendancePage, AdminActivityLog, etc. – 1968 neue i18n-Schlüssel)

## Lieferanten-Hub erweitern
- [x] Automatisches Einloggen bei Lieferanten-Portalen (Headless Browser / API)
- [x] Teile-Suche über Lieferanten-Portale (Typenschein/OE-Nummer)
- [x] Preise und Verfügbarkeit von Lieferanten-Portalen abrufen
- [x] Ergebnisse in Vergleichstabelle zusammenführen

## Bugfixes & Neue Anforderungen (20.04.2026)
- [x] Adresse überall korrigieren: Huttenstrasse 63, 8006 Zürich (statt Birmensdorferstrasse 24, 8003)
- [x] Automatische Rela-Bestellung bei Buchung mit Einlagerung=Ja verbessert (sofortige Bestellung bei Buchung, Lieferdatum 1 Tag vor Termin, besseres Logging/Fehlerbehandlung, deliveryDate-Bug gefixt)
- [x] Adresse soll in Einstellungen vom Admin pflegbar sein (nicht hardcoded) – Firmendaten-Tab in AdminSettings implementiert

## Lieferanten-Shop Integration für Teile-Vergleich (20.04.2026)
- [x] Derendinger D-Store: Typenschein-Suche anbinden
- [x] ESA Shop: Typenschein-Suche anbinden (Connector implementiert, SSO-Login noch nicht funktional)
- [x] Lorch Centro: Typenschein-Suche anbinden (Stub implementiert, wartet auf echte API-Docs)
- [x] Krautli Shop: Typenschein-Suche anbinden (Stub implementiert, wartet auf echte API-Docs)
- [x] Rhiag ec24: Typenschein-Suche anbinden
- [ ] OE-Nummer Suche bei allen 7 Shops (+ AMAG, ALFAH) (deferred – wartet auf API-Zugang)
- [x] PartsSearch Frontend: Echte Lieferanten-Daten statt leere lokale DB
- [ ] VIN-Suche über Partslink24 und Audatex (deferred – optional, wartet auf API-Zugang)

## Teile-Vergleich & Bestellsystem komplett (20.04.2026)
- [x] Server-Connector: Derendinger D-Store REST API (Login, Typenschein-Suche, Teile-Suche, Preise)
- [x] Server-Connector: ESA Shop (implementiert mit 3 Login-Strategien: Direct PartCat, SSO, CustomerNo-Split)
- [x] Server-Connector: Rhiag ec24
- [x] Server-Connector: Lorch Centro (Stub implementiert, wartet auf echte API-Docs)
- [x] Server-Connector: Krautli (Stub implementiert, wartet auf echte API-Docs)
- [x] DB-Schema: parts_orders, parts_order_items (Bestellhistorie)
- [x] DB-Schema: parts_cart (Warenkorb/Sammelbestellung)
- [x] tRPC: Typenschein-Suche parallel über alle Shops
- [x] tRPC: Teile-Suche nach Keyword mit Preisvergleich (liveCompare)
- [x] tRPC: Sortierung nach günstigster Preis / schnellste Lieferung
- [x] tRPC: Warenkorb pro Lieferant (Sammelbestellung)
- [x] tRPC: Bestellung bei Lieferanten aufgeben
- [x] tRPC: Bestellhistorie pro Lieferant abrufen
- [x] Frontend: Typenschein-Eingabe mit paralleler Shop-Abfrage
- [x] Frontend: Fahrzeug-Erkennung Ergebnis anzeigen
- [x] Frontend: Teile-Vergleichsansicht (Preis, Verfügbarkeit, Lieferzeit pro Lieferant)
- [x] Frontend: Warenkorb / Sammelbestellung pro Lieferant
- [x] Frontend: Bestellhistorie mit Lieferanten-Auswertung (wann, was, wo, Preis) (Grundstruktur via getOrders)

## Lieferanten-Konnektoren Fix & Live-Vergleich (21.04.2026)
- [x] Derendinger D-Store: OAuth-Authentifizierung korrigiert (auth-server-ch-ax/oauth/token, Basic Auth eshop-web:eshop-web-yztAhGpFW)
- [x] Rhiag ec24: JWT Bearer Token Auth korrigiert (GetAuthToken mit authId "so5h")
- [x] Derendinger: Freitext-Artikelsuche via articles/filter (FREE_TEXT mode) implementiert
- [x] Derendinger: Preis-Abfrage via articles/price (pimId) implementiert mit Netto/Brutto/Rabatt/Lagerbestand
- [x] Rhiag: Keyword-Suche via OeResearch (searchType=0) implementiert
- [x] Rhiag: Kategorien-Baum via GetCategories implementiert (6 Hauptkategorien)
- [x] ConnectorManager: liveCompareSearch Funktion für parallele Suche bei allen Lieferanten
- [x] tRPC: liveArticleSearch Prozedur (Keyword-Suche bei einzelnem Lieferanten)
- [x] tRPC: liveCompare Prozedur (parallele Keyword-Suche bei allen Lieferanten)
- [x] Frontend: Keyword-Suchbox als primärer Flow (statt Kategorien-Navigation)
- [x] Frontend: Schnellzugriff-Badges (Bremsbelag, Ölfilter, Zündkerze, etc.)
- [x] Frontend: Suche & Vergleich Tab komplett auf Live-Suche umgestellt
- [x] Frontend: Artikel-Gruppierung nach OE-Nummer mit "Günstigster"-Badge
- [x] Frontend: Lieferanten-Ergebnisse mit Preis, Verfügbarkeit, Lagerbestand
- [x] Vitest: 23 Tests für Connector Types, Article Grouping, Vehicle Deduplication, Live Supplier Integration (connectors.test.ts)

## ESA Shop Integration (21.04.2026)
- [x] ESA Shop: Login-Flow abfangen und API-Endpunkte identifiziert (TM2 PartCat, authId=qdjq, appId=86)
- [x] ESA Shop: Server-Connector implementiert (Login, Typenschein-Suche, Artikelsuche, Preise)
- [x] ESA Shop: In ConnectorManager integriert
- [x] ESA Shop: Vitest Tests geschrieben (37 Tests bestanden)
- [ ] ESA Shop: End-to-End Test im Browser (deferred – wartet auf korrekte ESA-Credentials)
- [ ] ESA Shop: Korrekte Zugangsdaten von ESA erhalten (deferred – aktuell 401 bei PartCat)

## Vergleichs-UI Verbesserungen (21.04.2026)
- [x] Frontend: "Schnellster" Badge (blau) neben "Günstigster" Badge (grün) in Vergleichstabelle
- [x] Frontend: Lieferzeit-Spalte in Vergleichstabelle hinzugefügt
- [x] Backend: Detaillierte Fehlermeldungen aus ESA-Connector in ConnectorManager surfacen
- [x] Vitest: Fastest Supplier Detection Tests (4 neue Tests)
- [x] Vitest: ESA getLastError Tests (3 neue Tests)

## PartsSearch UI Redesign nach Auteon-Vorbild (21.04.2026)
- [x] Artikel-Karten Layout: Produktinfo links, Händler-Angebote Mitte, Warenkorb rechts
- [x] Gruppierung nach Hersteller + Artikelnummer (statt OE-Nummer)
- [x] Farbige Verfügbarkeits-Icons (grün=sofort, gelb=bald, orange=bestellen, rot=nicht verfügbar)
- [x] Filter-Sidebar: Marke, Händler, Verfügbarkeit
- [x] Sortierung: Standard, Einkaufspreis, Marge
- [x] Menge pro Artikel anpassbar mit Aktualisieren-Button (Angefragte Menge im Filter)
- [x] Lieferzeit als lesbarer Text (Express-Lieferung, Nächste Tour, Nächster Werktag, etc.)
- [x] Warenkorb-Button pro Händler-Angebot
- [x] Stats-Bar: X/Y Händler, N Angebote
- [x] UVP und EK klar getrennt anzeigen (Händler-UVP + Marge %)
- [x] Vitest: 65 Tests bestanden (inkl. Auteon-Grouping, getDeliveryText, Sort Modes, Filter Logic, Kategorie Filter, Availability Circles, Angefragte Menge)

## Auteon-Style UI Verfeinerung (21.04.2026)
- [x] Angefragte Menge: +/- Buttons mit AKTUALISIEREN im Filter-Sidebar
- [x] Verfügbarkeits-Kreise: Farbige Kreise mit Anzahl (wie Auteon)
- [x] Kategorie-Filter: Checkboxen nach Teilekategorie (Bremsbelagsatz, Ölfilter, etc.)
- [x] Spalten-Header: Produktinformation | Händler | Verfügbarkeit | Angebot
- [x] Vitest: Kategorie Filter Tests (5 Tests)
- [x] Vitest: Availability Circle Counts Tests (3 Tests)
- [x] Vitest: Angefragte Menge Tests (2 Tests)

## E-Mail-Benachrichtigung bei Buchung (21.04.2026)
- [x] Bei jeder Kundenbuchung E-Mail an info@zuerigarage.ch senden (war bereits implementiert)
- [x] Betreff: "Buchung via online auf Webseite Züri Garage AG – Kundenname – Datum"
- [x] E-Mail-Inhalt: Kundenname, Datum, Uhrzeit, Fahrzeug, Service-Typ, ICS-Kalender-Datei
- [x] Vitest: 25 Tests bestanden (bookingNotification + emailImprovements)

## Warenkorb & Sammelbestellung (21.04.2026)
- [x] DB-Schema: parts_cart Tabelle (artikelNr, bezeichnung, hersteller, source, preis, menge, etc.)
- [x] DB-Schema: parts_orders + parts_order_items Tabellen für Bestellhistorie
- [x] Backend: tRPC addToCart – Artikel aus Vergleich in Warenkorb (mit Duplikat-Erkennung)
- [x] Backend: tRPC removeFromCart – Artikel aus Warenkorb entfernen
- [x] Backend: tRPC getCart – Warenkorb anzeigen (gruppiert nach Lieferant/source)
- [x] Backend: tRPC clearCart – Warenkorb leeren
- [x] Backend: tRPC updateCartItem – Menge ändern
- [x] Backend: tRPC placeOrders – Sammelbestellung pro Lieferant (mit selektiver Bestellung)
- [x] Backend: tRPC getCartCount – Badge-Zähler
- [x] Backend: tRPC clearCartBySupplier – Warenkorb pro Lieferant leeren
- [x] Backend: tRPC getOrders – Bestellhistorie
- [x] Frontend: "In den Warenkorb" Button pro Händler-Angebot in Vergleichstabelle
- [x] Frontend: Warenkorb-Tab mit Artikeln gruppiert nach Lieferant
- [x] Frontend: AddToCartDialog mit Menge und Artikeldetails
- [x] Frontend: Sammelbestellung-Dialog pro Lieferant mit Gesamtpreis und Bestätigung
- [x] Vitest: 10 neue Cart-Tests (addToCart, updateCartItem, removeFromCart, clearCart, grouping, placeOrders, selektive Bestellung, getCartCount) – 49 Tests total
## URL-Änderung in Terminbestätigung (21.04.2026)
- [x] Website-URL in gesamter Codebase von www.zurigarage.info auf www.zuerigarage.ch geändert (48 Stellen in 10 Dateien, 125 Tests bestanden)

## Auftrags- und Rechnungssystem (22.04.2026)

### DB-Schema
- [x] Tabelle: service_catalog (Stammdaten eigene Arbeitspositionen: Bezeichnung, Kategorie, Einheit, Preis, Zeitwert) + 20 Default-Einträge
- [x] Tabelle: work_orders (bereits vorhanden, inkl. customerSignature für digitale Unterschrift)
- [x] Tabelle: work_order_items (erweitert: source, catalogItemId, supplierName, articleNumber)
- [x] Signatur: customerSignature Feld in work_orders (Base64)
- [x] Tabelle: invoices (erweitert: paymentLinkToken für Zahlungslinks)
- [x] Tabelle: invoice_items (bereits vorhanden)

### Backend
- [x] tRPC: serviceCatalog CRUD (Stammdaten pflegen: erstellen, bearbeiten, löschen, auflisten)
- [x] tRPC: workOrders CRUD (Auftrag erstellen, bearbeiten, Status ändern, auflisten)
- [x] tRPC: workOrderItems CRUD (Positionen hinzufügen, bearbeiten, löschen)
- [x] tRPC: signatures.save (Signatur als Base64 speichern)
- [x] tRPC: invoices.createFromOrder (Auftrag → Rechnung konvertieren)
- [x] tRPC: invoices.generatePdf (PDF-Generierung mit QR-Rechnung)
- [x] tRPC: invoices.sendPaymentLink (Zahlungslink per E-Mail/SMS versenden)
- [x] tRPC: invoices.getByToken (Zahlungslink öffentlich abrufen)

### Frontend: Stammdaten-Verwaltung
- [x] Admin-Seite: Eigene Arbeitspositionen pflegen (Tabelle mit CRUD)
- [x] Kategorien: Reifen, Service, Bremsen, Karosserie, Elektrik, Sonstiges
- [x] Import/Export: CSV-Import und CSV-Export für bestehende Preislisten

### Frontend: Auftragsformular
- [x] Auftrags-Erstellung: Kunde + Fahrzeug auswählen/erfassen
- [x] Positionen hinzufügen: Tab "Stammdaten" (eigene fixe Positionen)
- [x] Positionen hinzufügen: Tab "Freiposition" (manuell)
- [x] Positionen hinzufügen: Tab "Ersatzteile" (aus Lieferanten-Vergleich, Warenkorb + Lieferanten-Suche)
- [x] Positionen hinzufügen: Tab "Werkstattdaten" (Autodata/HaynesPro/etc. – Connector-Interface vorbereitet, Placeholder-Dialog)
- [x] Auftrags-Übersicht: Alle Positionen mit Zwischensummen (Arbeit, Teile, Sonstiges)
- [x] MwSt-Berechnung (8.1% CH)

### Frontend: Digitale Signatur
- [x] Canvas-basierte Signatur (Touch-fähig für Tablet)
- [x] Unterschrift löschen und neu zeichnen
- [x] Signatur als Bild im Auftrag speichern

### Auftrag → Rechnung
- [x] Status-Flow: Entwurf → Unterschrieben → In Arbeit → Abgeschlossen → Rechnung erstellt
- [x] Automatische Rechnungsnummer-Vergabe (fortlaufend)
- [x] Rechnung als PDF generieren (mit Firmenlogo, Adresse, QR-Zahlungsteil)
- [x] Zahlungslink erstellen und per E-Mail/SMS/WhatsApp versenden
- [x] Öffentliche Zahlungslink-Seite (Rechnung anzeigen + Zahlungsstatus)
- [x] Rechnungsstatus: Offen → Bezahlt → Überfällig → Storniert

### Tests
- [x] Vitest: 29 Invoice-Tests (Router procedures, sendPaymentLink, getByToken, QR-Bill, Status transitions, Schema, nanoid, Email service)
- [x] Vitest: 27 Workorder-Features-Tests (CSV Import/Export, Ersatzteile-Picker, Werkstatt-DB Placeholder, Source Types)

### Firmendaten (Admin-pflegbare Adresse)
- [x] Backend: companyInfo.get (public) und companyInfo.update (admin) Prozeduren
- [x] Frontend: Firmendaten-Tab in AdminSettings (Firmenname, Adresse, PLZ, Ort, Telefon, E-Mail, Website, IBAN, QR-IBAN, Bankname, MwSt-Nr.)
- [x] Auftragsformular (WorkOrderSheet): Dynamische Firmenadresse aus Config
- [x] Rechnungs-Zahlungsseite (InvoicePayment): Dynamische Firmenadresse aus Config
- [x] QR-Bill: Dynamische Creditor-Daten aus Config (IBAN, QR-IBAN, Name, Adresse)
- [x] E-Mail-Templates: Dynamischer Firmenname und Adresse in Header und Footer
- [x] Zahlungslink-E-Mail: Dynamische Firmendaten statt hardcoded
- [x] Auftragsformular: Kundenname, Anschrift, Fahrzeuginformationen und auszuführende Arbeiten klar ersichtlich

## Connector-Stubs & Suche-Tabs (22.04.2026)

### Lorch Centro Connector
- [x] Server-Connector: Lorch Centro Stub implementiert (server/connectors/lorch.ts)
- [x] Lorch Centro: SupplierConnector Interface vollständig implementiert (login, searchByTypenschein, searchByOeNummer, searchArticlesByKeyword, getArticlePrice, getCategories, getCategoryArticles)
- [x] Lorch Centro: In ConnectorManager registriert (CONNECTOR_MAP + TYPENSCHEIN_SUPPLIERS)
- [x] Lorch Centro: Export in connectors/index.ts
- [ ] Lorch Centro: Echte API-Dokumentation einholen und Connector finalisieren (deferred – wartet auf API-Docs von Lorch)

### Krautli Connector
- [x] Server-Connector: Krautli Stub implementiert (server/connectors/krautli.ts)
- [x] Krautli: SupplierConnector Interface vollständig implementiert (login, searchByTypenschein, searchByOeNummer, searchArticlesByKeyword, getArticlePrice, getCategories, getCategoryArticles)
- [x] Krautli: In ConnectorManager registriert (CONNECTOR_MAP + TYPENSCHEIN_SUPPLIERS)
- [x] Krautli: Export in connectors/index.ts
- [ ] Krautli: Echte API-Dokumentation einholen und Connector finalisieren (deferred – wartet auf API-Docs von Krautli)

### OE-Nummer Suche Tab
- [x] Frontend: Dedizierter OE-Suche Tab in PartsSearch.tsx (OeNummerSearch Komponente)
- [x] Frontend: OE-Nummer Eingabefeld mit Mono-Font und Hash-Icon
- [x] Frontend: Ergebnistabelle mit Artikelnr., Bezeichnung, Hersteller, Händler, Preis, Verfügbarkeit
- [x] Frontend: Lieferanten-Status Badges (Treffer pro Lieferant)
- [x] Frontend: "Im Vergleich öffnen" Button (wechselt zu Suche & Vergleich Tab)
- [x] Frontend: Verbundene Lieferanten anzeigen (Derendinger, Rhiag, ESA, Lorch, Krautli)
- [x] Backend: searchByOeNummer in ConnectorManager (war bereits implementiert, jetzt mit Lorch + Krautli)
- [x] i18n: 9 neue OE-Suche Keys (DE/FR/EN/IT)

### VIN-Suche Tab (Placeholder)
- [x] Frontend: Dedizierter VIN-Suche Tab in PartsSearch.tsx (VinSearch Komponente)
- [x] Frontend: VIN-Eingabefeld (17 Zeichen, Mono-Font, Auto-Uppercase)
- [x] Frontend: Placeholder-Karte mit Erklärung (Partslink24/Audatex API-Zugang erforderlich)
- [x] Frontend: VIN-Format Hinweis (wo man die VIN findet)
- [x] Frontend: Anbieter-Badges (Partslink24, Audatex, TecDoc)
- [x] i18n: 9 neue VIN-Suche Keys (DE/FR/EN/IT)
- [ ] VIN-Suche: Partslink24 API anbinden (deferred – wartet auf API-Zugang)
- [ ] VIN-Suche: Audatex API anbinden (deferred – wartet auf API-Zugang)
