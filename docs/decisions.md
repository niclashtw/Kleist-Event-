
# Decisions – Kleist Event

## Entscheidungsprotokoll

| Datum | Entscheidung | Begründung |
|---|---|---|
| 10.12.2026 | Next.js als Framework | Grundlage für eine moderne browserbasierte Anwendung. |
| 10.12.2026 | SQLite mit Prisma 7 | Lokale Datenhaltung entsprechend der Kursvorgabe. |
| 10.12.2026 | Tailwind CSS | Einheitliche Gestaltung entsprechend der AGENTS.md. |
| 10.12.2026 | Sabine als alleinige Nutzerin in V1 | Entspricht den Anforderungen aus dem Kundeninterview. |
| 10.12.2026 | Entwicklung in drei Phasen mit elf Features | Schrittweise Umsetzung entsprechend den Kundenprioritäten. |
| 10.12.2026 | Eventverwaltung, Buchungen und Budgettracking zuerst | Höchste Priorität laut Kundeninterview. |
| 10.12.2026 | Vertrags- und Rechnungsablage in einer späteren Phase | Entspricht der Priorisierung des Kunden. |
| 10.12.2026 | Next.js App Router mit TypeScript, Tailwind CSS v4 und Prisma 7 (SQLite) | Moderner, wartbarer Stack entsprechend der Kursvorgabe. |
| 10.12.2026 | Geldbeträge werden ganzzahlig in Cent gespeichert (`budgetCent`) | Vermeidet Rundungsfehler von Gleitkommazahlen. |
| 10.12.2026 | Statuswerte als Text mit fester Auswahlliste statt Datenbank-Enum | SQLite unterstützt keine Enums; die gültigen Werte werden im Code geprüft (`lib/options.ts`). |
| 10.12.2026 | Sicherheitsabfrage vor dem Löschen und Sperre über den Fremdschlüssel | Verhindert versehentlichen Datenverlust; ein Kunde mit Veranstaltungen kann nicht gelöscht werden. |
| 10.12.2026 | Vendor-Cutoff wird standardmäßig 21 Tage vor das Veranstaltungsdatum gesetzt | Annahme aus BR04; im Formular überschreibbar. |
| 10.12.2026 | Beispieldaten ausschließlich fiktiv über `prisma/seed.ts` | Entspricht der Vorgabe, keine echten Personendaten ins Repo zu schreiben. |
| 10.12.2026 | `.env` ist ignoriert, `.env.example` wird versioniert | Keine Zugangsdaten im Repo, die lokale SQLite-URL bleibt reproduzierbar. |
| 10.12.2026 | Next.js-Agentendatei-Erzeugung deaktiviert (`agentRules: false`) | `next dev` darf die projekteigene `AGENTS.md` nicht verändern. |
| 10.12.2026 | Business Rules BR01–BR05 werden erst in F-002 bis F-005 umgesetzt | F-001 liefert nur die Grunddaten Kunde und Veranstaltung. |
| 10.12.2026 | Datumsvalidierung prüft den echten Kalendertag (Round-Trip) | Ungültige Tage wie 31.02. dürfen nicht still weiterrollen. |
| 10.12.2026 | Vendor-Cutoff muss vor dem Veranstaltungsdatum liegen | Vermeidet widersprüchliche Fristangaben schon bei der Eingabe. |
| 10.12.2026 | Löschen von Kunden zusätzlich mit try/catch abgesichert | Bei einem unerwarteten Datenbankfehler erscheint eine Meldung statt eines Serverfehlers. |
| 10.12.2026 | Index auf `Veranstaltung.kundeId` | Beschleunigt die Zuordnung der Veranstaltungen zu einem Kunden. |
| 10.12.2026 | Eigenes Icon (`app/icon.svg`) und einheitliche `.select`-Klasse | Kein 404 auf das Favicon; Dropdowns sehen überall gleich aus. |
| 10.12.2026 | Seitenleiste ab `lg`, mobil ein einklappbares Menü | Auf Smartphones bleibt genug Platz für den Inhalt. |
| 10.12.2026 | Gewerke als eigene Tabelle `Gewerk` mit m:n zu `Dienstleister` | Erlaubt Mehrfachauswahl und spätere Erweiterung der Liste ohne Datenverlust; Startliste mit 13 Gewerken. |
| 10.12.2026 | Zuverlässigkeit als optionales Feld 1–5, `null` = nicht bewertet | Nicht bewertete Dienstleister erhalten keine automatische (schlechte) Bewertung. |
| 10.12.2026 | Zusätzliches Feld `erfahrungsnotizen` beim Dienstleister | Trennt die numerische Bewertung von freien Beobachtungen. |
| 10.12.2026 | Buchungsstatus als feste Liste (angefragt, zugesagt, bestätigt, durchgeführt, bezahlt) | Entspricht der SPEC.md; in F-002 sind nur die unverbindlichen Werte angefragt/zugesagt erlaubt. |
| 10.12.2026 | Neue Anfragen beginnen immer als „angefragt"; Wechsel angefragt↔zugesagt nur über Bearbeiten | Setzt BR01 um: keine verbindliche Buchung vor der Anzahlung; die Zusage bleibt unverbindlich. |
| 10.12.2026 | Statuswechsel werden in `BuchungStatusEreignis` mit Zeitpunkt gespeichert | Erfüllt die Anforderung der nachvollziehbaren Statushistorie (F-002 schreibt Start- und Zusage-Einträge). |
| 10.12.2026 | Geplante Kosten als `geplantCent` in Cent; `bestaetigtCent` bleibt bis F-003 leer | Centgenaue Speicherung; unverbindliche Prognose getrennt von verbindlichen Kosten. |
| 10.12.2026 | Löschsperre für Dienstleister und Veranstaltungen mit Anfragen | Verhindert versehentlichen Datenverlust; konsistent zur Kunden-Löschsperre aus F-001. |
| 10.12.2026 | `serverExternalPackages` für `better-sqlite3` und den Prisma-Adapter | Das native Modul darf nicht ins Server-Bundle; sonst schlägt der Produktions-Build zur Laufzeit fehl. |
| 10.12.2026 | Gewerke werden zentral und idempotent initialisiert (`ensureGewerke`, `lib/gewerke.ts`) | Grund: In bestehenden Datenbanken fehlten die Gewerke, weil sie zuvor nur das Seed-Skript anlegte. Fehlende Gewerke werden ergänzt, vorhandene bleiben unverändert, keine Duplikate, kein Datenverlust. |
| 10.12.2026 | `ensureGewerke` läuft beim Serverstart (`instrumentation.ts`) und beim Laden der Dienstleister-Seiten (`ladeGewerke`) | So sind die Gewerke sowohl in bestehenden als auch in neuen Datenbanken verfügbar – unabhängig von Beispieldaten. Der Seed nutzt dieselbe Funktion. |
| 10.12.2026 | Zusätzlicher Befehl `npm run db:init` | Erlaubt das nachträgliche, gefahrlose Anlegen fehlender Stammdaten ohne Seed und ohne bestehende Daten zu verändern. |
| 10.12.2026 | End-to-End-Tests mit Playwright gegen eine isolierte e2e-Datenbank | Echte Browser-Tests decken die Benutzeroberfläche ab (Gewerke-Auswahl, Anfrage, Statuswechsel, Prognose, Suche/Filter); HTTP-Status allein genügt nicht. Start über `npm run e2e`. |
| 10.12.2026 | e2e-Build über `next build --webpack` (`npm run build:webpack`) | Turbopack bricht in der lokalen Ausführungsumgebung beim Binden eines Hilfsports mit `EPERM` ab; das ist eine Umgebungs-, kein Code-Einschränkung. Die produktive Konfiguration bleibt unverändert. |

## Designentscheidungen

Richtung: **ruhig und editorial**. Ruhige, hochwertige Optik wie eine professionelle Eventmanagement-Software.

- Grundfläche: warmes Off-White (`#faf7f2`), Karten in Weiß, weiche Stein-Töne für Flächen.
- Akzentfarbe: Terrakotta (`#bf5b38`) nur für Hauptaktionen und den aktiven Menüpunkt.
- Schriften: Fraunces für Überschriften, Inter für Fließtext (über `next/font`, selbst gehostet).
- Hierarchie über Größe, Gewicht und Abstand; Zahlen und Daten mit `tabular-nums`.
- Tabellen mit ruhiger Zeilenhöhe, dezenten Trennlinien und Hover; Status als farbige Badges.
- Formulare: Labels über den Feldern, sichtbarer Fokus, Pflichtfelder markiert, Fehler direkt am Feld.
- Leere Listen, Ladezustände und Fehler haben eine eigene, freundliche Darstellung.
- Icons aus `lucide`, einheitlich; keine Emojis als Icons.

## Annahmen zu F-001

- Kundentypen: Firma, Privatperson, Verein, Öffentliche Stelle.
- Angebotsstatus: Offen, Angebot versendet, Angenommen, Abgelehnt.
- Veranstaltungsstatus: Geplant, Bestätigt, Durchgeführt, Abgesagt.
- Anzahlungsstatus: Offen, Angezahlt, Bezahlt.
- V1 hat keinen Login; Sabine ist die einzige Nutzerin.
- Das Budget ist ein einzelner Planwert pro Veranstaltung (in Cent).

## Einschränkungen in F-001 (bewusst)

Die drei Statusfelder der Veranstaltung (Angebots-, Veranstaltungs- und Anzahlungsstatus) sind in F-001 **frei editierbar**.
Die zugehörigen Geschäftsregeln werden erst in späteren Features geprüft:

- `veranstaltungsstatus = BESTAETIGT` ist ohne Anzahlung möglich → **BR01** wird erst in F-003 erzwungen.
- `anzahlungsstatus` ist nicht an Betrag oder Vertrag gekoppelt → **BR02** folgt mit F-008.
- `budget` löst keine 85-%-Warnung und keine Freigabe aus → **BR03** folgt mit F-004.
- `vendorCutoff` wird gespeichert, aber nicht überwacht → **BR04/NA01** folgt mit F-005.

Solange diese Regeln fehlen, kann F-001 widersprüchliche Zustände speichern (z. B. Angebot „Abgelehnt“ und
Veranstaltungsstatus „Bestätigt“). Das ist bewusst so, damit F-001 nicht mehrere Features auf einmal umsetzt;
F-003 bis F-005 müssen die Prüfungen ergänzen und die Felder entsprechend absichern.

## Annahmen und Entscheidungen zu F-002

- **Gewerke:** normalisierte Tabelle `Gewerk` mit m:n-Beziehung zum Dienstleister. Startliste:
  Catering, Location, Veranstaltungstechnik, Servicepersonal, Fotografie, Videografie, Dekoration,
  Floristik, Musik & Entertainment, Moderation, Security, Transport & Logistik, Sonstiges.
  Die Liste ist über neue Datensätze erweiterbar.
- **Bewertung:** Zuverlässigkeit ist optional (1–5). `null` bedeutet „nicht bewertet" und wird auch so
  angezeigt; es entsteht keine automatische Bewertung. Erfahrungsnotizen sind ein separates Freitextfeld.
- **Status:** Die Buchung kennt die SPEC-Status. F-002 erlaubt ausschließlich die unverbindlichen Werte
  `ANGEFRAGT` und `ZUGESAGT`. Verbindliche Status (`BESTAETIGT`, `DURCHGEFUEHRT`, `BEZAHLT`) werden
  serverseitig abgelehnt (BR01). Neue Anfragen starten immer als `ANGEFRAGT`.
- **Prognose:** „Voraussichtliche/geplante Kosten" sind `geplantCent` und werden als unverbindliche
  Prognose dargestellt; Summen sind entsprechend gekennzeichnet.
- **Wiederverwendung:** Ein Dienstleister kann beliebig vielen Veranstaltungen über Buchungen zugeordnet
  werden (n:m); die Dienstleister-Detailseite zeigt alle Anfragen über Veranstaltungen hinweg.
- **Abgrenzung:** F-002 legt keine Anzahlung an, bestätigt keine Buchungen und zeigt keine
  Budgetwarnung (F-003/F-004) und keine Vendor-Cutoff-Überwachung (F-005).
- **Umgebung:** `next build` läuft standardmäßig mit Turbopack; in der lokalen Sandbox verweigert
  Turbopack das Binden eines Hilfsports. Der Build und der Laufzeittest wurden daher mit
  `next build --webpack` bzw. `next start` erfolgreich durchgeführt.

## Nachtrag zu F-002 (Qualitätsprüfung)

- **Ursache fehlender Gewerke:** Die `Gewerk`-Tabelle wurde ausschließlich im Seed befüllt. Da der
  Seed die vorhandenen F-001-Daten nicht überschreiben darf, blieb sie in bestehenden Datenbanken leer.
- **Behebung:** `ensureGewerke()` ergänzt fehlende Gewerke idempotent (Upsert über den eindeutigen
  Namen). Aufruf beim Serverstart und beim Laden der Dienstleister-Formulare; `npm run db:init` als
  expliziter Weg. Vorhandene Kunden, Veranstaltungen, Dienstleister und Buchungen bleiben unberührt.
- **Prognose:** Die voraussichtlichen Dienstleisterkosten werden auf der Veranstaltungsdetailseite als
  eigener, hervorgehobener Block mit „Prognose"-Kennzeichnung dargestellt und ausdrücklich von
  bestätigten/bezahlten Kosten abgegrenzt. Budgetwarnungen folgen weiterhin erst mit F-004.
- **Tests:** Ergänzt wurden Tests für die Gewerke-Initialisierung (Idempotenz, kein Datenverlust) und für
  Suche/Gewerk-Filter sowie zwei Playwright-Browser-Tests für den vollständigen Ablauf.

## Weitere Entscheidungen

Weitere fachliche und technische Entscheidungen werden während der Entwicklung mit Datum und Begründung ergänzt.
