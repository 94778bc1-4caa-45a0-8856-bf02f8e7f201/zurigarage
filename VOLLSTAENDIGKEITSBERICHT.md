# Vollständigkeitsbericht: Lieferanten-Vergleich & ESA Integration

**Stand: 21. April 2026**

---

## 1. Zusammenfassung

Die Teile-Vergleichsplattform ist **funktional vollständig** für die Lieferanten **Derendinger** und **Rhiag**. Der **ESA-Connector** ist technisch implementiert, aber die **Authentifizierung schlägt fehl** – die hinterlegten Zugangsdaten werden weder vom PartCat (401) noch vom ESA-Shop (Login fehlgeschlagen) akzeptiert.

Die Vergleichs-UI zeigt jetzt sowohl den **günstigsten** (grünes Badge) als auch den **schnellsten** (blaues Badge) Lieferanten an, plus eine neue **Lieferzeit-Spalte**.

---

## 2. Was funktioniert

| Feature | Status | Details |
|---------|--------|---------|
| **Derendinger Connector** | Funktioniert | OAuth2 Login, Typenschein-Suche, Artikelsuche, Preise, Lagerbestand |
| **Rhiag Connector** | Funktioniert | JWT Login, Typenschein-Suche, Artikelsuche (OE + Keyword) |
| **ESA Connector (Code)** | Implementiert | 3 Login-Strategien, Typenschein, Kategorien, OE-Suche, Keyword-Suche |
| **Live-Vergleich** | Funktioniert | Parallele Suche bei allen aktiven Lieferanten |
| **"Günstigster" Badge** | Funktioniert | Grünes Badge beim günstigsten Angebot pro Artikelgruppe |
| **"Schnellster" Badge** | Neu implementiert | Blaues Badge beim schnellsten Lieferanten (nach Lieferzeit + Verfügbarkeit) |
| **Lieferzeit-Spalte** | Neu implementiert | Zeigt Lieferzeit in Stunden (h) oder Tagen (d) |
| **Fehler-Surfacing** | Verbessert | Detaillierte ESA-Fehlermeldungen werden im ConnectorManager geloggt |
| **37 Vitest Tests** | Alle bestanden | Connector Types, Grouping, Dedup, ESA, Fastest Detection, Live Integration |

---

## 3. Was NICHT funktioniert

### ESA-Authentifizierung (Blocker)

Die ESA-Zugangsdaten `info@zuerigarage.ch` / `0558006Garage` funktionieren **bei keiner der drei Strategien**:

| Strategie | Ergebnis | Fehler |
|-----------|----------|--------|
| Direct PartCat Login (GetAuthToken) | 401 | `AuthenticationException` – Credentials werden nicht akzeptiert |
| SSO via ESA-Shop (www.esa.ch) | Redirect zurück zu /login | Anmeldung fehlgeschlagen – Credentials falsch für den Shop |
| CustomerNo-Split (0558006 + Garage) | 401 | Gleicher Fehler wie Direct Login |

**Nächster Schritt:** Du musst bei ESA die korrekten Zugangsdaten für den PartCat (TM2) erfragen. Möglicherweise gibt es separate API-Zugangsdaten, die sich von den Shop-Zugangsdaten unterscheiden.

### Derendinger (temporär)

Derendinger gibt aktuell einen **500-Fehler** zurück: `"User is inactive."` – Das bedeutet, der Derendinger-Account ist vorübergehend deaktiviert. Das ist kein Code-Problem, sondern ein Account-Problem bei Derendinger.

---

## 4. Offene Punkte (Lieferanten-Hub)

| Aufgabe | Priorität |
|---------|-----------|
| ESA: Korrekte Zugangsdaten erhalten | Hoch |
| Derendinger: Account reaktivieren lassen | Hoch |
| Lorch Centro Connector | Mittel |
| Krautli Connector | Mittel |
| Warenkorb pro Lieferant (Sammelbestellung) | Mittel |
| Bestellung bei Lieferanten aufgeben | Niedrig |
| Bestellhistorie | Niedrig |
| VIN-Suche (Partslink24/Audatex) | Optional |

---

## 5. Technische Details ESA-Connector

Der ESA-Connector (`server/connectors/esa.ts`) ist vollständig implementiert:

- **Plattform:** TM2 CarParts-Cat (tm2.carparts-cat.com)
- **AuthId:** `qdjq` (ESA-spezifisch)
- **AppId:** 86
- **API-Endpunkte:** Identisch mit Rhiag (TM.Next), nur andere Basis-URL und Auth-Parameter
- **Funktionen:** Login (3 Strategien), Typenschein-Suche, Kategorien, Artikel, OE-Suche, Keyword-Suche
- **Fehlerbehandlung:** `getLastError()` gibt detaillierte Fehlermeldungen zurück

Sobald die korrekten Credentials vorliegen, sollte der Connector sofort funktionieren – der Code ist bereit.

---

## 6. Neue UI-Features

### "Schnellster" Badge
- Blaues Badge neben dem Lieferantennamen
- Berechnung: Primär nach `lieferzeitStunden` (niedrigster Wert), sekundär nach `verfuegbarkeit` (sofort > lager > 1-2 Tage > ...)
- Wird nur angezeigt, wenn mehrere Lieferanten in einer Gruppe sind

### Lieferzeit-Spalte
- Neue Spalte in der Vergleichstabelle
- Format: `2h` (Stunden) oder `1d` (Tage, wenn >= 24h)
- Zeigt `-` wenn keine Lieferzeitdaten verfügbar

---

## 7. Test-Abdeckung

```
37 Tests bestanden:
├── Connector Types (8)
├── Article Grouping Logic (4)
├── Vehicle Deduplication (4)
├── ESA Connector Unit Tests (6)
├── ESA in ConnectorManager (4)
├── Fastest Supplier Detection (4)
├── Live Supplier Integration (3)
└── Parts Tests (4+)
```
