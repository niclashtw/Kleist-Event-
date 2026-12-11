# Kleist Event

Zentrale Eventmanagement-Anwendung für die Eventagentur Kleist Event. Die App bündelt die
Verwaltung von Veranstaltungen, Kunden, Dienstleistern, Buchungen, Budgets, Verträgen,
Rechnungen und Zahlungen an einer Stelle. Fachliche Grundlage ist `SPEC.md`.

## Kundenproblem und Ziel

Die Informationen einer Veranstaltung verteilen sich heute auf E-Mails, Tabellen und Notizen.
Dadurch gehen Fristen verloren, Kosten werden doppelt oder gar nicht erfasst und der Überblick
über das Budget fehlt.

Ziel der Anwendung ist eine zentrale, nachvollziehbare Ablage: jede Veranstaltung mit ihrem
Kunden, ihren Dienstleisterbuchungen, dem Budget, den Finanzbewegungen sowie anstehenden
Aufgaben und Terminen. Fünf fachliche Geschäftsregeln (BR01–BR05) werden serverseitig erzwungen,
nicht nur über die Oberfläche.

## Wichtigste Funktionen

- Veranstaltungen, Kunden, Dienstleister und Gewerke verwalten
- Dienstleisterbuchungen mit Status und getrennten Kosten (geplant vs. verbindlich bestätigt)
- Anzahlungen erfassen (BR01: verbindliche Buchung erst nach tatsächlichem Eingang der 30-%-Anzahlung)
- Budgetüberwachung mit Warnung ab 85 % und ausdrücklicher Freigabe bei Überschreitung von 100 % (BR03)
- Verträge, Vertragsnachträge und Unterlagen als Bestätigungsgrundlage (BR02)
- Rechnungen, Zahlungen und Restrechnungsfrist (BR05)
- Vendor-Cutoff 21 Tage vor der Veranstaltung (BR04)
- Veranstaltungsänderungen, Absagen, Stornierungen und Wiederaufnahme
- Aufgaben, Termine, Dashboard und wiederverwendbare Veranstaltungsvorlagen

## Technologien

- Next.js 16 (App Router) mit React 19 und TypeScript
- Tailwind CSS v4
- Prisma 7 mit SQLite (lokale Datei, kein Datenbankserver)
- Vitest (Unit- und Integrationstests) und Playwright (Browser-Tests)

## Voraussetzungen

- **Node.js**: getestet mit v26.13.1. Erforderlich ist eine Version, die Prisma 7 und Vitest 5
  unterstützen: 22.12+ (LTS 22), 24 oder 26+.
- **npm**: getestet mit 11.20.0 (npm 10 oder neuer).
- Für die Browser-Tests zusätzlich: Chromium über Playwright (`npx playwright install chromium`).

## Installation

```bash
git clone <repository-url> Kleist-Event-
cd Kleist-Event-
npm install
```

`npm install` generiert den Prisma-Client automatisch (`postinstall`). Eine `.env`-Datei ist
für die lokale Entwicklung **nicht zwingend erforderlich**: Ohne `DATABASE_URL` verwenden
Prisma-Konfiguration und Anwendung denselben lokalen Fallback `file:./prisma/dev.db`.

### `.env` (optional)

Zum Anpassen der Datenbank oder für spätere Umgebungen:

```bash
cp .env.example .env
```

Inhalt (keine Zugangsdaten, SQLite ist eine lokale Datei):

```env
DATABASE_URL="file:./prisma/dev.db"
```

### Datenbank initialisieren

```bash
npm run db:migrate   # legt prisma/dev.db an und wendet alle Migrationen an
npm run db:init      # ergänzt fehlende Stammdaten (Gewerke), ohne bestehende Daten zu verändern
npm run db:seed      # optional: fiktive Beispieldaten – siehe Warnung unten
```

> **Warnung zu `npm run db:seed`:** Der Seed-Befehl ist **destruktiv**. Er löscht zuvor alle
> Veranstaltungen, Kunden, Dienstleister und Buchungen in der Datenbank und ersetzt sie durch
> fiktive Beispieldaten. Verwende ihn nur auf einer leeren oder entbehrlichen Datenbank – niemals,
> wenn bereits echte Arbeitsdaten erfasst wurden. `npm run db:migrate` und `npm run db:init`
> verändern bestehende Daten nicht.

### Anwendung starten

```bash
npm run dev
```

Danach im Browser öffnen: **http://localhost:3000**

Der Entwicklungsserver bindet nur an `127.0.0.1` und ist damit nicht aus dem lokalen Netzwerk
erreichbar.

## Automatisierte Tests

```bash
npm test                       # Vitest (nutzt eine eigene Testdatenbank tests/test.db)
npx playwright install chromium
npm run e2e                    # Produktions-Build + Playwright (nutzt e2e/e2e.db)
```

Einzelne Zeitzonen-Tests lassen sich gezielt ausführen, z. B.:

```bash
TZ=UTC npm test
TZ=Europe/Berlin npm test
```

## Produktions-Build

```bash
npm run build:webpack   # verifizierter Produktions-Build (Webpack)
npm run start           # Start des Builds auf http://127.0.0.1:3000
```

## Dokumentation

- `SPEC.md` – verbindliche fachliche Grundlage
- `AGENTS.md` – Arbeitsanweisungen für den Coding-Agenten
- `docs/backlog.md` – Feature-Liste (F-001 … F-011) und Status
- `docs/decisions.md` – Entscheidungsprotokoll (u. a. Abschnitt FINAL-QA-01)

## Bekannte Einschränkungen (Hochschulprototyp)

- **Keine Authentifizierung** und keine Benutzerverwaltung. Es ist genau eine Hauptnutzerin
  (Sabine) vorgesehen; Rollen und Rechte gibt es nicht.
- **Keine Freigabe für einen öffentlich erreichbaren oder produktiven Betrieb.** Die App ist
  ausschließlich für den lokalen Betrieb gedacht (Bindung an `127.0.0.1`).
- **Ausschließlich fiktive Daten verwenden.** Bitte keine echten Kunden-, Personen- oder
  Finanzdaten eingeben.
- Datenschutz, Berechtigungen und eine produktionsfähige Mehrbenutzerfähigkeit bleiben offene
  Anforderungen einer möglichen Weiterentwicklung.
