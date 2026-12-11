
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
| 10.12.2026 | **Auftragswert = Veranstaltungsbudget** (`budgetCent`) | Die SPEC.md nennt „30 % des Auftragswerts", definiert den Auftragswert aber nicht. Das Budget ist der einzige gespeicherte Planwert der Veranstaltung; die Summe bestätigter Buchungen wäre zirkulär (setzt die Anzahlung voraus). |
| 10.12.2026 | F-003 erfasst **tatsächliche Zahlungseingänge** als eigene Tabelle `Anzahlung` | Eine Kundenzusage oder eine ausgestellte Anzahlungsrechnung ist kein Zahlungseingang. Rechnungen folgen erst mit F-009. Teilzahlungen werden addiert. |
| 10.12.2026 | `anzahlungsstatus` wird **abgeleitet** und ist nicht mehr frei editierbar | Offen/Angezahlt/Bezahlt ergibt sich aus Budget und eingegangenen Zahlungen; so kann die Oberfläche die Geschäftsregel nicht umgehen. Änderung gegenüber F-001 (dort frei editierbar). |
| 10.12.2026 | Erforderliche Anzahlung = 30 % des Auftragswerts, kaufmännisch auf Cent gerundet | Centgenaue Speicherung; `Math.round`, z. B. 333 → 100. Ohne gültiges (positives) Budget ist keine verbindliche Buchung möglich. |
| 10.12.2026 | Bestätigungsgrundlage in F-003 nur „beidseitig unterschriebener Vertrag" | BR02 verlangt im regulären Ablauf einen beidseitig unterschriebenen Vertrag und lässt offen, ob eine schriftliche Bestätigung für die Erstbuchung genügt. Um keine Regel zu erfinden, wird sie nicht zugelassen; Nachtragsverträge/schriftliche Bestätigungen folgen mit F-008. |
| 10.12.2026 | Statuswechsel-Matrix für F-003; `BESTAETIGT` ist in F-003 endgültig | `ANGEFRAGT`/`ZUGESAGT` → `BESTAETIGT` (nur mit Anzahlung + Vertrag). Rückstufung und die Status `DURCHGEFUEHRT`/`BEZAHLT` folgen mit F-004/F-010. |
| 10.12.2026 | Anzahlungshistorie in `AnzahlungEreignis` (erfasst/korrigiert/gelöscht) | Macht Korrekturen nachvollziehbar; die Kennung wird ohne Fremdschlüssel gespeichert, damit die Historie das Löschen überlebt. |
| 10.12.2026 | Konfliktverhalten bei Budgetsenkung oder Zahlungskorrektur | Fällt die Anzahlung unter 30 %, werden bestehende verbindliche Buchungen **nicht** aufgehoben; weitere werden gesperrt und die Veranstaltungsseite zeigt einen deutlichen Konflikt-Hinweis. Dokumentierte Implementierungsentscheidung, keine neue Kundenanforderung. |
| 10.12.2026 | Auch `veranstaltungsstatus = BESTAETIGT` ist BR01-gated | Verhindert die Umgehung über die Veranstaltungsbearbeitung (F-001). Eine bereits bestätigte Veranstaltung bleibt bestätigt und wird nicht automatisch zurückgesetzt. |
| 10.12.2026 | Status „Bezahlt" bezieht sich ausschließlich auf die Anzahlung | Vermeidet die Suggestion, alle Kundenrechnungen seien beglichen; die Rechnungsverwaltung folgt mit F-009. |
| 10.12.2026 | Zahlungseingänge mit zukünftigem Datum werden abgelehnt; bestehende werden erst ab dem Eingangstag angerechnet | Geld kann nicht vor dem tatsächlichen Eingang gezählt werden. Serverseitige Prüfung plus `max` im Datumsfeld; Datum einheitlich als TT.MM.JJJJ. |
| 11.12.2026 | Termine speichern Datum (deutscher Kalendertag) und Uhrzeit (Minuten seit Mitternacht) getrennt; echte UTC-Zeitpunkte werden daraus berechnet | Unabhängig von der Server-Zeitzone; Sommer-/Winterzeit wird über `Intl`/Europe/Berlin geprüft. Fehlende Uhrzeiten beim Wechsel zur Sommerzeit werden abgelehnt, mehrdeutige auf das erste Vorkommen aufgelöst. |

## Designentscheidungen

> **Hinweis:** Diese ursprüngliche Richtung (Terrakotta/Fraunces, „ruhig und editorial") ist durch
> **DESIGN-01** abgelöst. Verbindlich ist die unten dokumentierte neue Designsprache. Die folgenden
> Punkte bleiben nur als historischer Verlauf erhalten.

Richtung (historisch): **ruhig und editorial**. Ruhige, hochwertige Optik wie eine professionelle Eventmanagement-Software.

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

## Annahmen und Entscheidungen zu F-003

- **Auftragswert (Annahme):** Als Auftragswert gilt das Veranstaltungsbudget (`budgetCent`). Die SPEC.md
  verwendet den Begriff „Auftragswert", definiert ihn aber nicht. Ohne gültiges Budget (fehlend, 0 oder
  negativ) ist die erforderliche Anzahlung nicht bestimmbar; verbindliche Buchungen bleiben gesperrt.
- **Zahlungseingänge statt Rechnungen:** F-003 speichert ausschließlich tatsächlich eingegangenes Geld
  (`Anzahlung`: Betrag in Cent, Eingangsdatum, Notiz). Kundenzusage und ausgestellte Anzahlungsrechnung sind
  ausdrücklich kein Zahlungseingang. Die Rechnungsverwaltung folgt mit F-009.
- **Teilzahlungen:** Mehrere Zahlungseingänge werden addiert. Der abgeleitete `anzahlungsstatus` ist
  `OFFEN` (0), `ANGEZAHLT` (unter 30 %) oder `BEZAHLT` (≥ 30 %). Die Bezeichnung „Bezahlt" betrifft nur die
  Anzahlung, nicht alle Kundenrechnungen.
- **Serverseitige Sperre (BR01):** Verbindliche Buchungen (`BESTAETIGT`) sind nur möglich, wenn die
  erforderliche Anzahlung eingegangen ist. Geprüft wird in der Server-Action, nicht nur in der Oberfläche.
  Zusätzlich ist der Wechsel des Veranstaltungsstatus *in* `BESTAETIGT` gesperrt, solange die Anzahlung fehlt
  (Absicherung gegen die Bearbeitungsmaske aus F-001).
- **Verbindliche Buchung (BR02):** Eine mündliche Zusage genügt nicht. Für die erstmalige Bestätigung wird der
  beidseitig unterschriebene Vertrag als `bestaetigungsgrundlage` ausdrücklich erfasst; Datum (`bestaetigtAm`)
  und die tatsächlich vereinbarten Kosten (`bestaetigtCent`) werden gespeichert. Geplante und bestätigte Kosten
  bleiben getrennt. Schriftliche Bestätigungen/Nachtragsverträge folgen mit F-008.
- **Statuswechsel:** Erlaubt sind in F-003 `ANGEFRAGT` ↔ `ZUGESAGT` sowie `ANGEFRAGT`/`ZUGESAGT` → `BESTAETIGT`.
  `BESTAETIGT` ist in F-003 endgültig; `DURCHGEFUEHRT`/`BEZAHLT` folgen mit F-004. Jeder Wechsel wird in
  `BuchungStatusEreignis` mit Zeitpunkt protokolliert.
- **Korrekturen und Budgetänderungen:** Fällt die Anzahlung durch eine Budgetsenkung oder Zahlungskorrektur
  unter 30 %, werden bestehende verbindliche Buchungen nicht aufgehoben oder gelöscht. Weitere verbindliche
  Buchungen sind gesperrt, und die Veranstaltungsseite zeigt einen deutlichen Konflikt-Hinweis. Zahlungskorrekturen
  werden in `AnzahlungEreignis` (erfasst/korrigiert/gelöscht, mit Vorher-/Nachher-Betrag) dokumentiert. Dies ist
  eine dokumentierte Implementierungsentscheidung, keine zusätzliche Kundenanforderung.
- **Abgrenzung:** Budgetwarnungen (BR03) bleiben F-004, Vendor-Cutoff (BR04) F-005, Verträge F-008 und
  Rechnungen F-009. Es wurden keine zusätzlichen Buchungsstatus eingeführt.

## Nachtrag zu F-003 (Fehlerbehebung und Qualitätsprüfung)

- **Mehrere Teilzahlungen:** Jeder Zahlungseingang ist ein eigener `Anzahlung`-Datensatz. Die Seite
  „Zahlungseingang erfassen“ legt immer einen **neuen** Eintrag an; die Bearbeitungsseite ändert genau
  einen Eintrag. Über die zusätzliche Schaltfläche „Weitere Zahlung erfassen“ unter der Zahlungsliste ist
  das Erfassen weiterer Teilzahlungen eindeutig von „Bearbeiten“ getrennt (vorher hieß die Zeilenaktion
  „Korrigieren“).
- **Ursache des gemeldeten Verhaltens:** Der Pfad „neue Zahlung“ funktioniert (durch den Browsertest mit
  genau diesem Ablauf belegt). Wahrscheinlichste Ursache für das beobachtete „nur bearbeiten“ war der
  veraltete Prisma-Client (siehe unten), durch den die Zahlungs-Action fehlschlug, während nur die
  vorhandene Zahlung bearbeitbar blieb.
- **Formular-Reset nach Server-Action (echter Fehler):** Nach einer fehlgeschlagenen Bestätigung setzte
  React das Buchungsformular zurück. Das Status-Feld (`<select>`) sprang dabei auf den veralteten
  Standardwert „Angefragt“ zurück, während der React-Zustand „Bestätigt“ blieb – ein erneutes Speichern
  veränderte dadurch unbemerkt nichts. Ursache war ein **kontrolliertes** `<select>` in einem sonst
  unkontrollierten Formular. Behebung: Das Formular wird nach jedem Aktionsergebnis neu aufgebaut und aus
  den zurückgegebenen Werten initialisiert (`key` je Ergebnis), sodass Status, bestätigte Kosten und
  Bestätigungsgrundlage erhalten bleiben.
- **Laufzeitfehler `Cannot read properties of undefined (reading 'findMany')`:** Der laufende
  Entwicklungsserver hielt einen **veralteten generierten Prisma-Client** (ohne das neue Modell
  `Anzahlung`) im Speicher. Nach einer Schemaänderung muss der Client neu erzeugt und der Server neu
  gestartet werden.
- **Vorbeugung für künftige Datenbankänderungen:** `prisma migrate dev` erzeugt den Client automatisch,
  `postinstall` führt `prisma generate` aus, und der neue Skript-Eintrag `predev` sorgt dafür, dass
  `npm run dev` den Client vor dem Start neu generiert. Nach Schemaänderungen zusätzlich den laufenden
  Dev-Server neu starten. Die Datenbankdatei selbst wird nie von Hand verändert.
- **Oberfläche bereinigt:** Interne Bezeichnungen (BR01/BR02, F-00x) sind aus der sichtbaren Oberfläche
  entfernt. Deutsche Umlaute sind korrigiert. Die Anzahlungsstatus heißen jetzt „Offen“, „Teilweise
  eingegangen“ und „Anzahlung vollständig eingegangen“. Das Feld für die optionale Zahlungsreferenz
  heißt „Zahlungsreferenz (optional)“ und nimmt keine Rechnungsverwaltung vorweg (F-009).
- **Playwright-Abdeckung erweitert:** Der F-003-Test bildet den vollständigen Ablauf ab (20.000 €,
  Teilzahlungen 4.000 € + 2.000 €, einzelne Anzeige beider Zahlungen, Sperre, Bestätigung ohne und mit
  Vertragsnachweis, Korrektur einer Teilzahlung nach unten, Erhalt der bestätigten Buchung). Der frühere
  Test prüfte nur die Summe, nicht die einzelnen Zahlungszeilen.
- **Kein Zahlungseingang in der Zukunft:** Ein Zahlungsdatum nach dem heutigen Tag wird abgelehnt – sowohl
  serverseitig (`validateAnzahlung`) als auch im Formular (Datumsfeld mit `max` = heute). Heutige und
  vergangene Daten bleiben erlaubt; die Fehlermeldung erscheint direkt am Feld. Bereits vorhandene
  Zahlungen mit zukünftigem Datum werden **nicht** verändert oder gelöscht, aber erst ab dem tatsächlichen
  Eingangstag auf die erforderliche Anzahlung angerechnet (Summenbildung schließt zukünftige Daten aus).
  Solche Einträge sind in der Liste mit „Noch nicht angerechnet“ gekennzeichnet. Die Datumsanzeige erfolgt
  einheitlich als TT.MM.JJJJ.

## Annahmen und Entscheidungen zu F-004

- **Warnschwelle 85 % (inklusive):** Ab genau 85 % verbindlicher Budgetauslastung erscheint eine deutliche
  Warnung. Maßgeblich sind ausschließlich die verbindlich bestätigten Dienstleisterkosten.
- **Freigabe erst über 100 % (strikt):** Exakt 100 % ist keine Überschreitung und benötigt keine Freigabe.
  Nur wenn die verbindlichen Kosten das Budget echte überschreiten (> 100 %), verlangt die Bestätigung eine
  ausdrückliche Freigabe. Dies folgt der Formulierung „Über 100 %“ in BR03.
- **Kostenarten ohne Doppelzählung:** Unverbindlich geplante Kosten (Anfragen/Zusagen) werden als Prognose
  geführt, verbindlich bestätigte Kosten getrennt. Durchgeführte und bezahlte Buchungen zählen weiter zu den
  verbindlichen Kosten, werden aber nicht zusätzlich addiert. Bezahlte Kosten sind eine Teilmenge der
  verbindlichen Kosten.
- **Prognostizierte Überschreitung:** Zusätzlich zur verbindlichen Auslastung wird eine informative
  Prognose-Überschreitung (offene Anfragen + bestätigte Kosten) angezeigt. Sie löst keine Freigabepflicht aus.
- **Statuswechsel Durchgeführt/Bezahlt (minimal):** F-004 erlaubt `BESTAETIGT → DURCHGEFUEHRT → BEZAHLT`.
  Diese reinen Fortschrittswechsel erhöhen die verbindlichen Kosten nicht und lösen daher keine erneute
  Freigabe aus. Eine vollständige Rechnungs- und Zahlungsverwaltung bleibt F-009. Der Zahlungsstatus „bezahlt“
  wird in der Oberfläche ausdrücklich als manuell erfasster Status gekennzeichnet (keine Bank-/Rechnungsprüfung).
- **Freigabe-Dokumentation:** Neue Tabelle `BudgetFreigabe` speichert je Freigabe die verbindliche Summe
  vorher/nachher, den freigegebenen Betrag, das Budget, die Überschreitung, einen optionalen Begründungstext
  und den Zeitpunkt.
- **Erneute Freigabe:** Jede Bestätigung, die die verbindlichen Kosten über das Budget hebt, benötigt eine
  eigene Freigabe – auch wenn zuvor schon einmal freigegeben wurde.
- **Atomare Prüfung:** Die maßgebliche Kostensumme wird serverseitig in derselben Datenbanktransaktion
  berechnet, in der Buchung und Freigabe gespeichert werden. Veraltete Formularwerte oder parallele
  Änderungen können dadurch keine inkonsistente Freigabe erzeugen.
- **Budgetsenkung:** Eine nachträgliche Senkung des Budgets hebt bestehende verbindliche Buchungen und
  bereits erteilte Freigaben nicht auf. Die Seite zeigt die neue Überschreitung; neue Bestätigungen werden
  erneut geprüft.
- **Bestätigte Kosten unveränderlich:** Nach der Bestätigung bleiben die bestätigten Kosten unverändert.
  Nachträge und Änderungen bestätigter Kosten folgen in späteren Features (F-008/F-010).
- **BR01/BR02 bleiben wirksam:** Eine Budgetfreigabe ersetzt weder die erforderliche Anzahlung noch den
  Vertragsnachweis. Beide werden weiterhin vor jeder verbindlichen Bestätigung geprüft.

## Nachtrag zu F-004 (Feinschliff nach Praxistest)

- **Kundenüberzahlung:** Übersteigen die erfassten Kundenzahlungen den Auftragswert, erscheint ein informativer
  Hinweis mit dem überzahlten Betrag. Die Zahlung wird weiterhin erfasst; das Veranstaltungsbudget wird dadurch
  nicht automatisch erhöht.
- **Datumsdarstellung:** Alle Datumsangaben werden einheitlich mit vierstelligem Jahr ausgegeben (TT.MM.JJJJ).
  Ursache der gemeldeten „09.12.26“-Anzeige war ein mit dem Jahr **0026** gespeicherter Datensatz (vermutlich
  eine versehentlich zweistellig eingegebene Jahreszahl) in Kombination mit `Intl`, das Jahre unter 100 nur
  zweistellig ausgibt. Die Formatierung erfolgt nun manuell und vierstellig. Bestehende Daten wurden **nicht**
  verändert. Zusätzlich lehnt die Datumsvalidierung unplausible Jahre (außerhalb 1900–2200) ab, damit der Fehler
  nicht erneut entsteht.
- **Fortschrittsbalken:** Die Beschriftung der 85-%-Warnschwelle sitzt direkt unter der Markierung; die
  Darstellung wurde für mobile Breiten geprüft.
- **Fehlender Betrag:** Beträgt der fehlende Anzahlungsbetrag 0,00 €, wird er neutral/grün statt rot dargestellt.
- **Prognose-Überschreitung:** Die informative prognostizierte Überschreitung wird nur angezeigt, wenn es
  tatsächlich offene Anfragen gibt. Ohne offene Anfragen entspräche sie der bereits angezeigten verbindlichen
  Überschreitung und wird daher nicht doppelt dargestellt.

## Entscheidungen zu F-005 (Vendor-Cutoff und offene Dienstleisterbuchungen)

- **Vendor-Cutoff automatisch:** Der Cutoff liegt immer exakt 21 Kalendertage vor dem
  Veranstaltungsdatum und wird ausschliesslich daraus berechnet. Das manuelle Feld wurde
  aus dem Formular entfernt; bei einer Datumsaenderung wird der Cutoff neu berechnet.
- **Vorwarnfrist 7 Kalendertage (Projektentscheidung):** Ab sieben verbleibenden Kalendertagen
  bis zum Cutoff erscheint die Warnung „Buchungsfrist nähert sich“. Die SPEC.md laesst die Frage
  „Wann genau vor dem Vendor-Cutoff soll gewarnt werden?“ ausdruecklich offen; die Zahl 7 ist
  daher **keine ausdruecklich erhobene Kundenanforderung**, sondern eine dokumentierte
  Projektentscheidung und kann vom Auftraggeber angepasst werden.
- **Cutoff-Tag:** Der Cutoff-Tag selbst gilt noch nicht als ueberschritten (verbleibende Tage = 0,
  Status „Buchungsfrist heute erreicht“). Erst danach greift „Buchungsfrist überschritten“.
- **Keine Buchungssperre:** Der Cutoff ist eine Frist zur Ueberwachung. Verbindliche Buchungen
  bleiben auch nach Fristablauf moeglich; die Regeln BR01 (Anzahlung), BR02 (Vertragsnachweis)
  und BR03 (Budget/Freigabe) werden dadurch nicht umgangen.
- **Inaktive Veranstaltungen:** Abgesagte, abgeschlossene und vergangene Veranstaltungen loesen
  keine aktive Fristwarnung aus (Status „Keine Fristueberwachung“).
- **Veranstaltungen ohne Dienstleister:** Werden ausdruecklich nicht als „fertig“ dargestellt
  (Status „Keine Dienstleister erfasst“). Es wird nur beurteilt, was tatsaechlich erfasst ist.
- **Warnlogik:** Offen = angefragt/zugesagt, verbindlich = bestaetigt/durchgefuehrt/bezahlt.
  Durchgefuehrte und bezahlte Buchungen zaehlen nicht als offen. Bei gemischten Buchungen bleibt
  jede offene Buchung ohne gueltige Akzeptanz aktiver Handlungsbedarf.
- **Risikoakzeptanz (neue Tabelle `Risikoakzeptanz`):** Bewusste Entscheidung je offener Buchung
  mit ausdruecklicher Bestaetigung und kurzer Pflichtbegruendung. Die Buchung bleibt unverbindlich;
  der offene Status und das Restrisiko bleiben sichtbar. Auch wenn alle offenen Buchungen
  risikoakzeptiert sind, erscheint **kein gruener Fertig-Status**, sondern ein Warnhinweis.
- **Gueltigkeit der Risikoakzeptanz:** Sie verliert ihre Gueltigkeit, wenn die Buchung seither
  geaendert wurde (`geaendertAm > zeitpunkt`) oder sich der Cutoff (Veranstaltungsdatum) geaendert
  hat (`cutoffAm`-Schnappschuss). Sie wird dann als „abgelaufen“ gekennzeichnet und die Buchung
  wieder als offener Handlungsbedarf gefuehrt.
- **Risikoentscheidung zuruecknehmen:** Sabine kann eine Risikoakzeptanz bewusst zuruecknehmen;
  die Buchung erscheint danach wieder als offener Handlungsbedarf.
- **Historie bleibt erhalten:** Fruehere Risikoentscheidungen werden nicht geloescht; eine neue
  Entscheidung ersetzt nur die Gueltigkeit der vorherigen (neueste gueltige Entscheidung gilt).
- **Dienstleister ersetzen:** Ueber die bestehende Buchungsbearbeitung aenderbar. Beim Wechsel
  eines unverbindlichen Dienstleisters wird die Zusage zurueckgesetzt: der neue Dienstleister
  startet als „Angefragt“. Der Wechsel wird in der Statushistorie dokumentiert. Da derselbe
  Buchungsdatensatz geaendert wird, entstehen keine doppelten Kosten. Verbindlich bestaetigte
  Buchungen koennen nicht eigenmaechtig auf einen anderen Dienstleister umgebucht werden.
- **Zeitzonenunabhaengige Datumslogik:** Kalenderdaten werden explizit auf dem deutschen
  Kalendertag (Europe/Berlin) interpretiert und auf UTC-Basis verrechnet. Der zuvor entdeckte
  Sommerzeitfehler in `subtractDays` (Millisekunden-Arithmetik, ein Tag zu wenig) ist behoben.
  Eingabedaten werden als UTC-Mitternacht gespeichert. Die Tests laufen unter `TZ=UTC` und
  `TZ=Europe/Berlin` identisch.
- **Altdaten:** Das Read-only-Skript `prisma/check-cutoff.ts` vergleicht gespeicherte Cutoff-Werte
  mit der 21-Tage-Regel. Ergebnis im Entwicklungsstand: 1 Abweichung („Probeevent“, gespeichert
  04.06.2027 statt berechnet 03.06.2027). Bestehende abweichende Werte werden **nicht** automatisch
  ueberschrieben; fuer Anzeige und Warnung ist das berechnete Datum massgeblich. Beim naechsten
  ausdruecklichen Speichern einer Veranstaltung wird der Cutoff korrekt neu gesetzt. Die konkrete
  Korrektur des Altwerts wird mit dem Auftraggeber abgestimmt.
- **Oberflaeche:** Karte „Dienstleister-Buchungsfrist“ auf der Detailseite (Datum, Cutoff,
  verbleibende/ueberschrittene Tage, Zaehler, Fortschritt, Warnung, Direktzugriff). Kompakte
  Frist-Kennzeichnung zusaetzlich in der Veranstaltungsliste und im Dashboard.

## Korrektur der Dashboard-Kennzahlen (Auftragsvolumen nach Status)

- **Ursache:** Das Dashboard summierte `budgetCent` ueber *alle* Veranstaltungen ohne
  Statusfilter („Geplantes Budget“) und listete unter „Naechste Veranstaltungen“ auch abgesagte
  Termine. Dadurch zaehlten unverbindliche und abgesagte Veranstaltungen faelschlich mit.
- **Zentralisierte Logik:** Die Berechnung liegt jetzt in `lib/dashboard.ts`
  (`berechneDashboardKennzahlen`, `waehleNaechsteVeranstaltungen`). Das Dashboard nutzt eine
  einzige Datenabfrage; es entstehen keine doppelten Berechnungen.
- **Massgeblich ist der Veranstaltungsstatus** (Vorrang vor dem Angebotsstatus):
  - `BESTAETIGT` → **Gesichertes Auftragsvolumen**.
  - `GEPLANT` mit Angebotsstatus `OFFEN`/`VERSENDET`/`ANGENOMMEN` → **Unverbindliches Potenzial**.
  - `GEPLANT` mit Angebotsstatus `ABGELEHNT` → weder gesichert noch Potenzial (kein Volumen)
    und zusaetzlich **nicht** als aktive Veranstaltung gezaehlt. Die Veranstaltung bleibt
    vollstaendig in Verwaltung und Historie erhalten und gilt wieder als aktiv, sobald das
    Angebot erneut geoeffnet ist (Angebotsstatus nicht mehr `ABGELEHNT`).
  - `DURCHGEFUEHRT` → **abgeschlossenes Auftragsvolumen** (separat, ausdruecklich **nicht** als
    „realisierter Umsatz“ bezeichnet).
  - `ABGESAGT` → aus allen aktiven Kennzahlen ausgeschlossen.
- **Vier zentrale Kennzahlen:** Kunden, Aktive Veranstaltungen, Gesichertes Auftragsvolumen,
  Unverbindliches Potenzial. Abgeschlossene und abgesagte Veranstaltungen stehen kompakt darunter.
  Keine zusaetzlichen Diagramme.
- **Naechste Veranstaltungen:** Es erscheinen keine abgesagten, durchgefuehrten oder abgelehnten
  Projekte mehr; die Vendor-Cutoff-Warnungen bleiben erhalten.
- **Keine Kennzahl fuer erhaltene Zahlungen:** Die finanzielle Darstellung folgt mit F-009/F-010.
  Tatsaechlich eingegangene Zahlungen werden durch eine Veranstaltungsabsage **nicht** als nicht
  erhalten behandelt; bestehende Zahlungsdaten bleiben unveraendert.
- **Widerspruechliche Statuskombinationen** (z. B. `BESTAETIGT` mit abgelehntem Angebot) werden nur
  gemeldet und **nicht** automatisch aufgeloest; der Veranstaltungsstatus bleibt massgeblich. Der
  bestehende Konflikt-Hinweis „Anzahlung unter 30 % bei bereits bestaetigten Buchungen“ auf der
  Veranstaltungsseite bleibt unveraendert. Verbleibende Einschraenkung: Das Dashboard erkennt nur
  den Statuskonflikt, nicht den Anzahlungskonflikt (dieser bleibt der Detailseite vorbehalten).
- **Keine Datenveraenderung:** Es werden weder Veranstaltungs-, Angebots- noch Zahlungsdaten
  automatisch geaendert oder geloescht; abgesagte Veranstaltungen und ihre Historie bleiben erhalten.
- **Implementierungsentscheidung (nicht SPEC-vorgegeben):** Die Zuordnung der Statuswerte zu den
  Kennzahlen ist nicht ausdruecklich in der SPEC.md geregelt und daher eine dokumentierte Annahme.

## F-006 – Veranstaltungsbezogene Aufgabenverwaltung

- **Einfacher Erledigungsstatus:** Aufgaben kennen nur „Offen" und „Erledigt" (Boolean
  `erledigt`). Die SPEC.md nennt „Erledigungsstatus", lässt die genauen Werte aber ausdrücklich
  offen; ein zweiter Status wäre unnötige Komplexität. Beim Erledigen wird `erledigtAm`
  gespeichert, beim Wiederöffnen auf `null` gesetzt. Erneutes Erledigen überschreibt einen
  bestehenden Erledigungszeitpunkt nicht (idempotent, keine widersprüchlichen Zustände).
- **Optionales Fälligkeitsdatum:** `faelligkeit` ist optional (SPEC-Attribut „Frist"). Es dient
  als einfaches Dringlichkeitsmaß; ein Datum nach dem Veranstaltungsdatum ist zulässig, weil auch
  nach einer Veranstaltung noch Aufgaben entstehen (z. B. Nachbereitung).
- **7-Tage-Grenze:** „Demnächst fällig" gilt für 1–7 Kalendertage; danach „Später". Kategorien:
  Überfällig, Heute fällig, Demnächst fällig, Später fällig, Ohne Fälligkeit, Erledigt. Eine heute
  fällige Aufgabe gilt nicht als überfällig; erledigte Aufgaben werden nie als überfällig geführt.
  Datumsvergleiche nutzen die bestehende Europe/Berlin-Kalenderlogik aus F-005.
- **Verzicht auf Prioritäten:** Es gibt bewusst kein Prioritätsfeld, auch nicht vorsorglich. Die
  Fälligkeit übernimmt die Priorisierung. Standard-Sortierung: überfällig → heute → demnächst →
  später → ohne Fälligkeit → erledigt; innerhalb einer Kategorie stabil nach Fälligkeit, dann
  Erstellungszeitpunkt.
- **Zentrale Aufgabenübersicht (Implementierungsvorschlag, nicht SPEC-vorgegeben):** Eigener
  Navigationspunkt „Aufgaben" mit Kennzahlen, Filtern (offen/überfällig/heute/erledigt), Filter
  nach Veranstaltung, Suche im Titel, sichtbarer Zuordnung zur Veranstaltung und Direktlink.
  Die Kennzahlen beschreiben den gesamten aktiven Aufgabenbestand, nicht die gefilterte Liste.
- **Kein Dashboard-Bereich und keine automatischen Aufgaben:** Das Dashboard bleibt unverändert;
  aus Budget- oder Vendor-Cutoff-Warnungen werden keine Aufgaben erzeugt. Aufgaben lösen keine
  fachlichen Statuswechsel aus und umgehen keine Business Rules.
- **Löschschutz:** `Aufgabe.veranstaltung` nutzt `onDelete: Restrict`. Eine Veranstaltung mit
  erfassten Aufgaben kann nicht gelöscht werden (verständliche deutsche Fehlermeldung, analog zum
  bestehenden Buchungsschutz). Einzelne Aufgaben dürfen nach ausdrücklicher Bestätigung gelöscht
  werden. Eine Veranstaltungsabsage ist keine Löschung und wird durch Aufgaben nicht blockiert.
- **Behandlung besonderer Veranstaltungsstatus:** Keine automatische Löschung/Erledigung von
  Aufgaben bei Statuswechsel. `GEPLANT`/`BESTAETIGT`/`DURCHGEFUEHRT`: offene Aufgaben erscheinen in
  der regulären Übersicht. `ABGESAGT` sowie `GEPLANT` mit abgelehntem Angebot: offene Aufgaben
  werden aus der Standardansicht herausgenommen, bleiben aber über einen Filter erreichbar; ein
  sichtbarer Hinweis zählt sie und verlinkt sie. Auf der Detailseite bleiben alle Aufgaben
  unabhängig vom Status sichtbar und bearbeitbar. Wird eine Veranstaltung wieder aktiv, erscheinen
  ihre offenen Aufgaben automatisch wieder in der regulären Übersicht.
- **Migration:** Additive Migration `20261210215929_add_aufgabe`; bestehende Daten bleiben erhalten.

## F-007 – Veranstaltungsbezogene Terminverwaltung

- **Entität `Termin` (SPEC-Attribute):** Die SPEC.md nennt „Termin-ID, Art, Datum, Uhrzeit,
  Beschreibung". Umgesetzt als `id`, `bezeichnung` (freie Texteingabe, bildet „Art" ab, da die
  SPEC keine feste Kategorienliste vorgibt), `beschreibung` (optional), `datum`, `beginnMinuten`,
  `endeMinuten` (optional) und `ort` (optional, nicht SPEC-vorgegeben). Jeder Termin gehört
  zwingend zu genau einer Veranstaltung (`veranstaltungId`, `onDelete: Restrict`).
- **Zeitmodell (Implementierungsentscheidung):** Datum wird als deutscher Kalendertag
  (UTC-Mitternacht) gespeichert, Uhrzeiten als Minuten seit lokaler Mitternacht (Europe/Berlin).
  Das ist unabhängig von der Server-Zeitzone und vermeidet Gleitkommazahlen. Für Vergleiche
  (vergangen, laufend, Sortierung, Überschneidungen) wird aus Datum + Uhrzeit ein echter
  UTC-Zeitpunkt berechnet (`berlinerWanduhrZuUtc` in `lib/format.ts`). Der rechnerische
  Sortierschlüssel wird also nicht als UTC-Zeitpunkt missverstanden.
- **Sommerzeitbehandlung:** Beim Wechsel zur Sommerzeit fehlende lokale Uhrzeiten (02:00–02:59)
  werden erkannt und mit verständlicher deutscher Fehlermeldung abgelehnt. Beim Wechsel zur
  Winterzeit mehrdeutige Uhrzeiten (02:00–02:59) werden dokumentiert auf das **erste Vorkommen**
  (Sommerzeit, UTC+2) aufgelöst. Grundlage ist `Intl.DateTimeFormat` mit `timeZone: "Europe/Berlin"`;
  keine zusätzliche Bibliothek.
- **Termine über Mitternacht:** Optionales Kontrollkästchen „Endet am nächsten Tag" (Feld
  `endeTagesversatz`). Ohne diese Option wird eine Endzeit vor dem Beginn abgelehnt. Beispiel:
  31.12.2026 22:00 bis 01.01.2027 02:00. Ein Termin ohne Endzeit wird nicht als ganztägig
  behandelt; er wird nur nicht als zeitliches Intervall für Überschneidungen herangezogen.
- **Verzicht auf Terminstatus:** Es gibt bewusst keinen eigenen Terminstatus und keinen
  Terminabsagestatus. Vergangen/zukünftig wird aus Datum und Uhrzeit abgeleitet. Bewusste
  Einschränkung; ein Absagestatus kann später ergänzt werden.
- **Zentrale Übersicht und Navigationspunkt (Implementierungsvorschlag):** Eigener Menüpunkt
  „Termine" mit umschaltbaren Ansichten Liste/Kalender, Kennzahlen „Heute" und „Nächste 7 Tage"
  (ausschließlich Termine, nur aktive Veranstaltungen, keine Doppelzählung), Suche, Veranstaltungs-
  und Zeitraumfilter. Ein vergangener Termin wird nicht als „überfällig" bezeichnet.
- **Monatskalender (Implementierungsvorschlag):** Montag als Wochenbeginn, deutsches Datumsformat,
  Monatsnavigation und „Heute", Tagesauswahl mit chronologischer Tagesübersicht, „+N weitere" bei
  vielen Einträgen. Keine Drag-and-drop-, Wochen- oder Sync-Funktionen und keine externen
  Kalenderbibliotheken.
- **Veranstaltungsdaten als abgeleitete Kalendereinträge:** Im Kalender werden die Veranstaltungs-
  daten (ohne Uhrzeit) zusätzlich als schreibgeschützte, optisch getrennte Einträge angezeigt.
  Es entstehen dafür **keine** Termindatensätze; die Veranstaltung bleibt die einzige Datenquelle.
  Änderungen am Veranstaltungsdatum erscheinen automatisch. Veranstaltungseinträge sind im
  Terminbereich nicht direkt bearbeitbar und verlinken auf die Detailseite. Ein Veranstaltungsdatum
  ohne Uhrzeit wird nicht als Termin mit künstlichem Beginn um 00:00 Uhr dargestellt.
- **Überschneidungswarnungen (optional, nicht blockierend):** Termine werden veranstaltungs-
  übergreifend verglichen, aber nur, wenn Beginn und Ende vorliegen. Direkt aufeinanderfolgende
  Termine gelten nicht als Überschneidung; beim Bearbeiten wird ein Termin nicht mit sich selbst
  verglichen. Die Warnung ist rein informativ: Speichern bleibt möglich, nichts wird verschoben
  oder gelöscht.
- **Löschschutz:** `Termin.veranstaltung` nutzt `onDelete: Restrict`. Eine Veranstaltung mit
  erfassten Terminen kann nicht gelöscht werden (verständliche deutsche Meldung, analog zu
  Buchungen und Aufgaben). Einzelne Termine dürfen nach ausdrücklicher Bestätigung gelöscht werden.
  Eine Veranstaltungsabsage wird durch Termine nicht blockiert.
- **Behandlung besonderer Veranstaltungsstatus:** Übernommen aus F-006. `GEPLANT`/`BESTAETIGT`
  und `DURCHGEFUEHRT` (Nachbereitung) erscheinen in der regulären Übersicht. `ABGESAGT` sowie
  `GEPLANT` mit abgelehntem Angebot werden aus der Standardansicht herausgenommen, bleiben aber
  über einen Filter erreichbar; ein Hinweis zählt anstehende Termine. Auf der Detailseite bleiben
  alle Termine sichtbar und bearbeitbar. Bei Reaktivierung erscheinen sie automatisch wieder.
- **Verzicht auf Dashboard-Erweiterungen:** Das Dashboard bleibt unverändert. Termine lösen keine
  fachlichen Statuswechsel aus und erzeugen keine automatischen Termine aus Aufgaben, Budget- oder
  Vendor-Cutoff-Warnungen.
- **Ausstehender manueller Praxistest (bewusst zurückgestellt):** F-007 ist automatisiert
  vollständig geprüft (Vitest, Playwright-Browserablauf, TypeScript, Webpack-Build und ein
  Dev-Server-Smoke-Test). Ein vollständiger persönlicher Praxistest durch Sabine wird bewusst auf
  die abschließende Qualitätsphase **nach F-011** verschoben und dort nachgeholt. Als Abnahme für
  F-007 gelten bis dahin die automatisierten Tests.
- **Migration:** Additive Migration `20261210233901_add_termin`; bestehende Daten bleiben erhalten.

## DESIGN-01 – Visuelles Redesign (11.12.2026)

Dieser Zwischenschritt liegt zwischen F-007 und F-008 und ist **rein gestalterisch**. Es wurden
**keine** Geschäftsregeln, Berechnungen, Statuslogiken, das Prisma-Datenmodell oder bestehende
Daten verändert. Es gab **keine Migration** und es wurden **keine** Funktionen entfernt. F-008 bis
F-011 bleiben unangetastet. SPEC.md und AGENTS.md bleiben unverändert, die Feature-Nummerierung
F-001 bis F-011 und der Fertigstellungsstatus von F-001 bis F-007 bleiben erhalten.

- **Designsprache und Referenz:** Eine hochwertige, kompakte, kreative SaaS-Oberfläche mit dunkler
  Sidebar, warmer Grundfläche, pastellfarbenen Informationskarten und unterschiedlichen Kartengrößen
  (Bento-Grid). Die Gestaltung orientiert sich an den bereitgestellten Designreferenzen; übernommen
  wurden ausschließlich Designsprache, Farbwelt, visuelle Hierarchie, Typografie, Karten-, Sidebar-,
  Kalender- und Tabellenästhetik. Es wurden **keine** fachlichen Inhalte oder branchenfremden
  Funktionen übernommen. Kleist Event bleibt eine Eventmanagement-Anwendung für Sabine Kleist.
- **Farbwelt (zentrale Design-Tokens in `app/globals.css`):** Graphit `#181818` für Sidebar und
  Primäraktionen, warmer cremefarbener Hintergrund (`--color-canvas`), getönte Oberflächen, Pastelltöne
  Rosé `#ECB6D5`, Gelb `#F3D76F`, Salbeigrün `#B7C58D`, Hellblau `#B6CDEB`, Lavendel `#CFB5E8`,
  Apricot `#F3B59D` als Soft-/Strong-Varianten für Informationskarten. Semantische Statusfarben
  (`ok`/`info`/`warn`/`danger`) mit Soft-, Linien- und Textton; Warnungen und kritische Zustände
  bleiben eindeutig. Statusinformationen werden weiterhin zusätzlich durch Text/Badges vermittelt,
  nie ausschließlich durch Farbe. Akzentfarbe: Magenta (`--color-brand`) für Akzente und Fokus,
  Primärbutton-Variante A: graphitfarben mit weißer Schrift.
- **Typografie:** Space Grotesk (über `next/font/google`, selbst gehostet) für Überschriften und
  Kennzahlen (`--font-display`), Inter für Fließtext und Bedienelemente. Beide Schriften fallen bei
  technischen Problemen aufeinander bzw. auf die Systemschrift zurück. Keine zusätzlichen externen
  Abhängigkeiten. Zahlen und Datumswerte nutzen `tabular-nums`.
- **Sidebar und Grundlayout:** Dunkle, abgerundete graphitfarbene Sidebar mit gruppierten
  Navigationspunkten (Arbeit: Übersicht; Planung: Veranstaltungen, Termine, Aufgaben; Kontakte:
  Kunden, Dienstleister), einheitlichen Icons (lucide), klar hervorgehobenem aktivem Menüpunkt und
  hochwertigem Kleist-Event-Schriftzug. Die Struktur ist auf spätere Punkte (Verträge, Rechnungen)
  vorbereitet, es wurden jedoch **keine** funktionslosen Navigationspunkte angelegt. Auf mobilen
  Geräten ersetzt ein dunkles Drawer-Menü die Sidebar (öffnen/schließen per Button, Escape, Backdrop
  und automatisch beim Seitenwechsel). Die Sidebar ist eine reine UI-Komponente; die Navigationsdaten
  liegen in `components/navigation.ts`.
- **Dashboard als zentraler Arbeitsplatz (`app/page.tsx`):** Persönliche Begrüßung, aktuelles Datum
  und Schnellzugang „Neue Veranstaltung“; die vier bereits fachlich implementierten Kennzahlen
  (Kunden, Aktive Veranstaltungen, Gesichertes Auftragsvolumen, Unverbindliches Potenzial) als
  unterschiedlich große Pastellkarten. Die Berechnungslogik (`berechneDashboardKennzahlen`) bleibt
  vollständig unverändert; es wurden **keine** Wachstumsraten, Umsätze, Gewinne oder Fortschrittswerte
  erfunden.
- **Dashboard – Aufgaben (F-006):** Die bestehende Aufgabenverwaltung ist direkt integriert
  (`AufgabenListe` in der Variante `compact`): überfällige und heute fällige Aufgaben zuerst, mit
  Veranstaltungszuordnung, Fälligkeit und direktem Abhaken über die vorhandenen Server Actions
  (`erledigeAufgabe`/`oeffneAufgabe`). Es gibt **keine** zweite Aufgabenverwaltung und **keine**
  duplizierte Statuslogik. Bei vielen Aufgaben greift eine Begrenzung auf die wichtigsten Einträge
  plus Zugang zur vollständigen Übersicht („Alle Aufgaben“).
- **Dashboard – Kalender und Tagesagenda (F-007):** Ein kompakter Mini-Monatskalender
  (`components/mini-kalender.tsx`) nutzt ausschließlich die vorhandene Kalenderlogik
  (`monatsRaster`, `verschiebeMonat`, `monatLabel`) und vorhandene Termin-/Veranstaltungsdaten.
  Monatsnavigation, „Heute“ und Tagesauswahl mit Tagesagenda sind enthalten; Termine und
  Veranstaltungsdaten bleiben optisch unterscheidbar. Es werden **keine** neuen Termindatensätze aus
  Veranstaltungen erzeugt.
- **Dashboard – Veranstaltungen und Warnungen:** Anstehende Veranstaltungen kompakt mit Name, Datum,
  Kunde, Status, relevanten bestehenden Warnungen und Direktzugang zur Detailseite; die fachliche
  Auswahl nutzt die bestehende Filterung (`waehleNaechsteVeranstaltungen`). Der Bereich „Hinweise“
  zeigt ausschließlich vorhandene Warnsignale (Vendor-Cutoff, offene Dienstleisterbuchungen,
  Budgetwarnungen, fehlende Anzahlung, Statuskonflikte), priorisiert und begrenzt, ohne das Dashboard
  zu dominieren. Es wurden **keine** neuen Warnregeln erfunden.
- **Veranstaltungsübersicht (`app/veranstaltungen/page.tsx`):** Moderne Projektkarten mit Name,
  Kunde, Datum, Ort, Status, Budget, Buchungs-/Aufgabeninformationen und relevanten Warnungen. Der
  Aufgabenfortschritt wird ausschließlich als „Aufgabenfortschritt“ bezeichnet; ein allgemeiner
  Veranstaltungsfortschritt wird nicht erfunden.
- **Veranstaltungsdetailseite (`app/veranstaltungen/[id]/page.tsx`):** Kompakte Kopfzeile mit
  zentralen Informationen und Badges sowie Tabs (Übersicht, Buchungen, Aufgaben, Termine) über
  `?tab=`. Wichtige Warnungen (z. B. „Keine Dienstleister erfasst“, Buchungsfrist, Anzahlungskonflikt)
  bleiben **unabhängig vom Tab sichtbar** (immer sichtbarer Hinweisstreifen mit direktem Zugang zur
  Buchungsfrist bzw. „Anfrage erfassen“). Alle bestehenden Informationen, Formulare und Aktionen
  bleiben vollständig erreichbar; bestehende Redirects (z. B. nach dem Speichern einer Buchung) zeigen
  auf den passenden Tab. Die Struktur ist auf spätere Vertrags-/Rechnungsbereiche vorbereitet, ohne
  diese zu implementieren.
- **Aufgaben- und Terminverwaltung:** Visuelle Überarbeitung der bestehenden Übersichten
  (kompakte Zeilen/Karten, Checkboxen, klare Fälligkeitsanzeigen, Filter, dezente Statusfarben). Die
  Statuslogik bleibt unverändert (nur offen/erledigt, kein „In Bearbeitung“/„In Prüfung“, kein Kanban).
  Zeit-, Zeitzonen- und Sommerzeitlogik der Termine bleibt unverändert.
- **Kunden, Dienstleister, Formulare, Tabellen:** Einheitliches Designsystem mit modernen Suchfeldern,
  kompakten Filtern, dezenten Badges und konsistenten Bearbeitungsaktionen. Formulare mit Labels über
  dem Feld, sichtbarem Fokus, Fehlermeldungen direkt am Feld; Tabellen mit kompakten Zeilen, dezenten
  Trennlinien und rechtsbündigen Zahlen/Beträgen. Validierungslogik, Formularwerte-Erhalt und Schutz
  vor Mehrfachübermittlung bleiben erhalten.
- **Responsive Strategie:** Flüssige Grids (`grid-cols-12`/`sm:`/`lg:`), die Sidebar wird unter `lg`
  durch das Drawer-Menü ersetzt. Geprüft bei 1440×900, 1280×800, 768×1024 und 390×844. Auf 1280×800
  sind Kennzahlen, mehrere offene Aufgaben und der Kalender ohne Scrollen sichtbar.
- **Wiederverwendbare Komponenten:** Zentrale UI-Bausteine in `components/ui.tsx`
  (`StatCard`, `Card`/`CardHeader`, `PageHeader`, `PageTabs`, `Badge`, `EmptyState`, `ProgressBar`,
  `Field`, `DetailItem`, `cn`) und die Navigation in `components/navigation.ts`. Es entstand **kein**
  paralleles Designsystem; die vorhandenen zentralen Komponenten und Tokens wurden überarbeitet.
- **Tests:** Alle 259 Vitest-Tests und die 8 bestehenden Playwright-Tests bleiben erfolgreich. Ergänzt
  wurde `e2e/z-design.spec.ts` mit gezielten Browser-Tests für Dashboard-Kennzahlen, direktes Abhaken
  auf dem Dashboard, Kalender-Navigation und Tagesauswahl, Tab-Navigation inkl. tabübergreifender
  Warnungen, mobile Navigation, responsive Sidebar und Formular-Validierung. Bestehende Testselektoren
  wurden nur dort angepasst, wo die visuelle Struktur dies erforderte (Detailseiten-Tabs); die
  fachliche Aussagekraft der Tests blieb erhalten.
- **Verbindliche Designgrundlage (ersetzt die Terrakotta-Richtung):** Diese Designsprache ist ab
  DESIGN-01 die **aktuelle und verbindliche gestalterische Grundlage für alle weiteren Features
  (F-008 bis F-011)** und für sämtliche künftigen Oberflächen. Sie **ersetzt** die bisherige
  Terrakotta-/Fraunces-Richtung vollständig, **ohne** fachliche Anforderungen zu verändern. Neue
  Seiten und Komponenten verwenden die zentralen Tokens und wiederverwendbaren Bausteine aus
  `app/globals.css` und `components/ui.tsx`; es entsteht **kein** paralleles Designsystem. Die
  Detailseite und die Sidebar sind strukturell auf die späteren Vertrags- und Rechnungsfunktionen
  vorbereitet, ohne diese bereits umzusetzen.

## F-008 – Verträge, Nachträge und Stornobedingungen (11.12.2026)

- **Vertragsmodell (nur Dienstleisterverträge):** Umgesetzt ist ausschließlich der
  Dienstleistervertrag. Jeder `Vertrag` gehört zwingend zu genau einer `Buchung`
  (`buchungId`, `onDelete: Restrict`). Eine Buchung kann mehrere Verträge besitzen (1:n).
  Veranstaltung und Dienstleister werden **über die Buchung abgeleitet** und nicht am Vertrag
  gespeichert – so gibt es keine redundanten, widersprüchlichen Zuordnungen. Kundenverträge sind
  bewusst nicht Teil von F-008.
- **Entität `Vertrag` (Attribute):** `bezeichnung`, `referenz` (optional), `status`,
  `vertragsdatum` (optional), `unterzeichnungsdatum` (optional), `urspruenglichCent` (optional),
  `beschreibung` (optional), `stornobedingungen` (Freitext, optional), `erstelltAm`, `geaendertAm`
  sowie `ersetztDurchId`/`ersetztDurch`/`ersetzt` für die dokumentierte Ersetzung.
- **Vertragsstatus (feste Liste, `lib/options.ts`):** `ENTWURF`, `UNTERSCHRIFT_AUSSTEHEND`,
  `UNTERSCHRIEBEN`, `ERSETZT`. Der Vertragsstatus ist strikt vom Buchungsstatus, vom
  Veranstaltungsstatus und vom Zahlungsstatus getrennt. `UNTERSCHRIEBEN` und `ERSETZT` gelten als
  geschützte Status (Löschschutz). Ein hochgeladenes Dokument allein setzt den Vertrag **nicht** auf
  „Unterzeichnet“ – die Unterzeichnung wird ausschließlich über das explizite Setzen von Status und
  Unterzeichnungsdatum erfasst.
- **Verbindliche Verknüpfung Vertrag ↔ Buchung:** Neue Feldreferenz `Buchung.bestaetigenderVertragId`
  (optional, `onDelete: Restrict`). Wird eine Buchung bestätigt und existieren zu ihr Verträge, muss
  serverseitig genau ein Vertrag als Bestätigungsgrundlage ausgewählt werden; geprüft werden: Vertrag
  gehört zur Buchung, ist `UNTERSCHRIEBEN`, hat ein gültiges Unterzeichnungsdatum und besitzt eine
  hinterlegte Vertragsunterlage. BR01 und BR03 werden weiterhin in der bestehenden
  Buchungsbestätigung erzwungen. Ein PDF-Upload allein erzeugt **keine** verbindliche Buchung.
- **Umgang mit Bestandsbuchungen (Grandfathering):** Bereits bestätigte Buchungen ohne Vertragsdatensatz
  bleiben vollständig gültig. Die Pflicht zur Vertragsgrundlage greift nur, wenn zur Buchung Verträge
  existieren. Für Bestandsbuchungen können Vertragsunterlagen **nachträglich** ergänzt werden, ohne
  historische Daten zu erfinden (z. B. als Vertrag mit Status „Unterzeichnet“ und Unterzeichnungsdatum).
- **Dokumente (`VertragDokument`):** Eigene Entität, die wahlweise einem `Vertrag` oder einem
  `Nachtrag` zugeordnet ist (jeweils optionaler Fremdschlüssel, `onDelete: Restrict`; mindestens eine
  Zuordnung ist per Serverregel verpflichtend). Unterstützt echten **PDF-Upload** und einen optionalen
  **externen Verweis**. Dateien liegen lokal unter `storage/vertragsdokumente` (per `UPLOAD_DIR`
  konfigurierbar), **außerhalb** des öffentlichen Verzeichnisses und außerhalb von Git.
- **Upload-Sicherheit (`lib/upload.ts`):** Maximale Größe 10 MB, serverseitige Prüfung von Dateiendung,
  MIME-Typ und **PDF-Signatur** (`%PDF-`), generierte interne Dateinamen, Originalname nur als sicher
  bereinigter Anzeigetext, Schutz vor Pfadmanipulation, Schreiben über temporäre Datei + `rename`
  (kein Teil-Dokument), kontrollierte Fehlerbehandlung und Löschen der Datei bei DB-Fehler. Externe
  Verweise nur mit `http`/`https` und **ohne** serverseitigen Abruf. Bereitstellung ausschließlich über
  den Route Handler `app/vertraege/dokumente/[id]/route.ts` (Inline-Anzeige für PDF, Redirect für
  externe Verweise, `X-Content-Type-Options: nosniff`).
- **Upload-Limit des Setups:** Das Next.js-Standardlimit für Server-Action-Bodies liegt bei 1 MB. Da
  Vertragsdokumente bis 10 MB erlaubt sind, ist in `next.config.ts` `experimental.serverActions.bodySizeLimit`
  auf `12mb` gesetzt. Ein Browser-Test lädt bewusst ein PDF **über 1 MB** hoch, um zu belegen, dass ein
  gültiges PDF innerhalb des freigegebenen Limits tatsächlich gespeichert wird.
- **Dateisystem und Datenbank ohne gemeinsame Transaktion (bewusst):** Es gibt keine atomare Kopplung
  von Datei und DB. Deshalb: erst temporäre Datei schreiben, dann `rename` ins Ziel, dann DB-Eintrag;
  scheitert der DB-Schreibvorgang, wird die Datei wieder entfernt. Beim Löschen werden erst die
  DB-Verweise entfernt, danach die Dateien (keine verwaisten Dateien/Verweise).
- **Nachträge (`Nachtrag`):** Eigene Entität je Vertrag (mehrere möglich). Attribute: `bezeichnung`,
  `beschreibung`, `datum`, `aenderungCent` (positiv, negativ oder 0), `status`
  (`UNVERBINDLICH`/`VERBINDLICH`), `bestaetigungsgrundlage`, `bestaetigtAm`, `stornobedingungen` sowie
  Dokumente. Verbindliche Nachträge sind **unveränderlich**: sie werden nicht überschrieben oder
  gelöscht; Korrekturen erfolgen über einen neuen, dokumentierten Nachtrag.
- **Bestätigungsgrundlagen für Nachträge:** Auswahl zwischen `NACHTRAGSVERTRAG` und
  `SCHRIFTLICHE_BESTAETIGUNG`. Eine rein mündliche Zusage ist nicht zulässig (serverseitig abgelehnt).
  Für die **erstmalige** verbindliche Buchung bleibt die strengere Regel des beidseitig unterzeichneten
  Vertrags bestehen; die schriftliche Bestätigung gilt nur für Nachträge zu einer bereits verbindlichen
  Buchung.
- **Finanzmodell (Delta-Ansatz, `lib/nachtraege.ts`):** Die ursprünglich bestätigten Buchungskosten
  (`Buchung.bestaetigtCent`) bleiben unverändert erhalten. Ein Nachtrag speichert nur seine
  **Änderung** (`aenderungCent`). Die aktuellen verbindlichen Buchungskosten sind
  `bestaetigtCent + Summe der Deltas aller verbindlich bestätigten Nachträge`. So werden weder der
  Grundwert noch ein einzelner Nachtrag doppelt gezählt, und Ersatzverträge oder mehrere Verträge
  erzeugen keine zusätzlichen Verpflichtungen. Unverbindliche Nachträge erscheinen ausschließlich in
  der Prognose. Negative effektive Buchungskosten werden bei der Bestätigung serverseitig abgelehnt.
- **Zentrale Kostenberechnung:** Alle Budgetverbraucher (Veranstaltungsdetailseite, -übersicht,
  Buchungsbestätigung, Budgetfreigaben, Dashboard-Warnungen) nutzen dieselbe effektive Berechnung
  (`effektiveBuchungskostenCent` über `zuBuchungKosten`/`BUCHUNG_KOSTEN_SELECT`). Es gibt keine
  unterschiedlichen Budgetwerte zwischen den Ansichten.
- **Budgetfreigabe (BR03) und Nachträge:** Die bestehende Entität `BudgetFreigabe` wurde additiv um
  `nachtragId` ergänzt; `buchungId` bleibt gesetzt. Bei einer **kostenerhöhenden** Nachtragsbestätigung
  werden die aktuellen Kosten serverseitig neu berechnet, die Auswirkung angezeigt und – bei
  Überschreitung des Budgets – eine **ausdrückliche** Freigabe verlangt (nie vorausgewählt).
  Kostensenkende und neutrale Nachträge benötigen keine neue Freigabe. Nachtrag und Budgetfreigabe
  werden in einer Transaktion gespeichert; wiederholte Bestätigungen sind idempotent. Die
  Warnschwelle von 85 % und die ausdrückliche Freigabe über 100 % bleiben unverändert erhalten.
- **BR01 und Nachträge:** Bei **zusätzlichen** finanziellen Verpflichtungen (positiver Änderungsbetrag)
  wird die erforderliche Kundenanzahlung weiterhin geprüft. Kostensenkende Korrekturen werden nicht
  durch eine fehlende Anzahlung blockiert.
- **Nachträge zu bezahlten Buchungen:** Nachträge sind auch zu bereits bezahlten Buchungen erlaubt.
  Der ursprünglich bezahlte Betrag bleibt nachvollziehbar, neue verbindliche Mehrkosten gelten **nicht**
  automatisch als bezahlt, und Kostensenkungen erzeugen **keine** automatische Rückzahlung. Die
  Vertragsdetailseite weist eine noch zu klärende Differenz aus („Der Zahlungsausgleich für diesen
  Nachtrag ist noch zu klären.“). Die vollständige Rechnungs- und Zahlungsabwicklung folgt in einer
  späteren Ausbaustufe.
- **Stornobedingungen (kombiniert):** Freitext (`Vertrag.stornobedingungen`, `Nachtrag.stornobedingungen`)
  plus strukturierte Stufen (`StornoStufe` mit `fristTage`, `gebuehrProzent` **oder** `gebuehrCent`,
  `bezugsgroesse`, `beschreibung`, `reihenfolge`). Mehrere zeitabhängige Stufen pro Vertrag sind möglich.
  Es gibt **keine** vorgegebenen Standardgebühren, keine automatische rechtliche Bewertung und keine
  automatische Berechnung tatsächlich geschuldeter Gebühren. Vertragliche Stornofristen bleiben klar
  vom Vendor-Cutoff (BR04) getrennt. Änderungen der Stornobedingungen nach der Unterzeichnung erfolgen
  über Nachträge (Stufen unterzeichneter Verträge sind gesperrt).
- **Zentrale Übersicht und Navigationspunkt:** Neuer Menüpunkt „Verträge“ (Gruppe „Verwaltung“).
  Kompakte Übersicht mit Kennzahlen „Verträge gesamt“, „Unterzeichnet“, „Unterschrift ausstehend“ und
  „Ohne Unterlagen“ (ausschließlich aus echten Daten), Suche (Bezeichnung/Referenz/Dienstleister/
  Veranstaltung) sowie Status- und Veranstaltungsfilter. Keine erfundenen Finanzkennzahlen; der
  Vertragswert wird nie als bezahlter Betrag, Umsatz oder Gewinn bezeichnet.
- **Vertragsdetailseite:** Kopf mit Bezeichnung, Status und Kontext (Dienstleister, Veranstaltung),
  Vertragsinformationen, getrennte Darstellung von **ursprünglichem Vertragswert**, **bestätigten
  Nachträgen** und **aktuellem Vertragswert**, Dokumente, Nachträge, Stornobedingungen und Historie
  (Erstellt/Geändert/Bestätigungsgrundlage). Bearbeiten/Ersetzen und Löschschutz sind integriert.
- **Integration in Veranstaltung und Buchung:** Neuer Tab „Verträge“ auf der Veranstaltungsdetailseite
  (lädt die Verträge über die Buchungen) und direkte Verlinkung aus der Buchungsübersicht. Der
  Buchungsdialog erlaubt bei vorhandenen Verträgen die Auswahl des bestätigenden Vertrags. Keine
  doppelten Formulare, keine redundanten Darstellungen; das Haupt-Dashboard wurde **nicht** erweitert.
- **Historische und abgesagte Veranstaltungen:** Verträge, Nachträge, Dokumente und Stornobedingungen
  bleiben nach Absage oder Durchführung vollständig erhalten. Eine Veranstaltungsabsage storniert
  keinen Vertrag automatisch. Der eigentliche Stornierungsprozess folgt später.
- **Löschschutz und Datenintegrität:** Unterzeichnete und ersetzte Verträge sowie verbindliche
  Nachträge sind vor Löschung geschützt. Ein unverbindlicher Entwurf darf nur nach ausdrücklicher
  Bestätigung gelöscht werden, einschließlich seiner ausschließlich ihm zugeordneten unverbindlichen
  Dokumente, sofern keine geschützte Referenz besteht. Verträge mit Nachträgen und Dokumente, die als
  Bestätigungsgrundlage dienen, sind geschützt. Buchungen und Veranstaltungen mit Verträgen können
  nicht gelöscht werden. Zirkuläre Ersetzungen und Ersetzungen über unterschiedliche Buchungen hinweg
  werden verhindert. Unterzeichnete Vertragsinhalte werden nie stillschweigend überschrieben.
- **Datenmodelländerungen / Migration:** Additive Migration
  `20261211093938_add_vertrag_nachtrag_storno` (neue Tabellen `Vertrag`, `StornoStufe`,
  `VertragDokument`, `Nachtrag`; neue Spalten `Buchung.bestaetigenderVertragId` und
  `BudgetFreigabe.nachtragId`). Bestehende Daten bleiben vollständig erhalten.
- **Tests:** Ergänzt wurden `tests/vertraege-logik.test.ts`, `tests/upload.test.ts`,
  `tests/vertraege-actions.test.ts`, `tests/nachtraege-actions.test.ts`, `tests/vertraege-datum.test.ts`
  sowie der Browser-Ablauf `e2e/f-008.spec.ts`. Der Upload wird im Browser zusätzlich mit einem
  **gültigen PDF knapp unter 10 MB** (wird gespeichert) und einem PDF über 10 MB (wird serverseitig
  abgelehnt) geprüft; ein Unit-Test sichert die exakte Grenze (10 MB akzeptiert, 10 MB + 1 Byte
  abgelehnt) ab. Die bisherigen 259 Vitest- und 16 Playwright-Tests bleiben erfolgreich. Stand nach
  F-008: **312 Vitest-Tests** und **24 Playwright-Tests** erfolgreich, TypeScript-Check sauber,
  Webpack-Produktions-Build erfolgreich.
- **Lokaler Prototyp:** Die Anwendung besitzt weiterhin **keine** Authentifizierung und bleibt ein
  lokaler Prototyp für ausschließlich fiktive Daten. Es werden keine echten Vertragsunterlagen
  verwendet; es findet keine Übermittlung an externe KI-Dienste und keine OCR-/Signaturfunktion statt.
- **Offene fachliche Fragen (nicht eigenmächtig entschieden):** (1) Ob für die **erstmalige**
  verbindliche Buchung auch eine schriftliche Bestätigung genügen soll – bis zur Klärung gilt die
  strengere Regel (beidseitig unterzeichneter Vertrag). (2) Ob Vertragswerte netto oder brutto zu
  verstehen sind. (3) Der Zahlungsausgleich für Nachträge zu bezahlten Buchungen wird erst mit der
  späteren Rechnungs-/Zahlungsverwaltung vollständig abgebildet.

## Weitere Entscheidungen

Weitere fachliche und technische Entscheidungen werden während der Entwicklung mit Datum und Begründung ergänzt.

## F-009 – Rechnungen, Zahlungen und BR05 (11.12.2026)

- **Rechnungsmodell (additiv):** Neue Entität `Rechnung` (Ausgangs-/Eingangsrechnung) mit
  `rechnungsnummer` (optional, manuell), `richtung` (`AUSGANG`/`EINGANG`), `art`
  (`ANZAHLUNG`/`REST`/`DIENSTLEISTER`), `status` (`ENTWURF`/`FESTGESCHRIEBEN`), `betragCent`,
  `rechnungsdatum`, `versandAm` (Ausgang), `eingangAm` (Eingang), `faelligkeit` (optional),
  `beschreibung`, `erstelltAm`/`geaendertAm`. Jede Rechnung gehört genau einer Veranstaltung
  (`onDelete: Restrict`). Ausgangsrechnungen beziehen sich auf den Kunden der Veranstaltung;
  Dienstleisterrechnungen gehören zusätzlich zu genau einer Buchung. Kunde/Dienstleister werden
  über Veranstaltung/Buchung abgeleitet – keine redundanten, widersprüchlichen Zuordnungen.
- **Konsistenzregeln (serverseitig):** Anzahlung/Rest sind ausschließlich Ausgangsrechnungen ohne
  Buchung; Dienstleisterrechnungen sind ausschließlich Eingangsrechnungen mit Buchung. Die Buchung
  muss zur Veranstaltung gehören. Widersprüchliche Kombinationen werden abgelehnt.
- **Zahlungsmodell:** Neue Entität `Zahlung` (Teilzahlungen möglich) mit `betragCent`,
  `zahlungsdatum`, `referenz`, `notiz`. Korrekturen werden in `ZahlungEreignis` dokumentiert
  (ERFASST/KORRIGIERT/GELOESCHT mit Vorher-/Nachher-Betrag; `zahlungId` ohne Fremdschlüssel, damit
  die Historie erhalten bleibt). Beträge ganzzahlig in Cent; Betrag > 0; zukünftige Zahlungsdaten
  werden serverseitig abgelehnt; einfacher Token-Schutz verhindert versehentliche Mehrfachübermittlung
  (mehrere legitime Zahlungen mit gleichem Betrag/Datum bleiben erlaubt).
- **Abgeleiteter Zahlungsstatus:** Nicht gespeichert, sondern aus den tatsächlich zugeordneten
  Zahlungen abgeleitet (`OFFEN`, `TEILWEISE_BEZAHLT`, `BEZAHLT`, `UEBERZAHLT`). Überfälligkeit wird
  separat aus tatsächlich hinterlegter, überschrittener Fälligkeit und offenem Betrag abgeleitet.
  Keine erfundenen Standardzahlungsfristen. Ein Entwurf zählt nicht als Forderung/Verbindlichkeit.
- **Integration bestehender Anzahlungen (Strategie C, risikoärmste Lösung):** `Anzahlung` bleibt die
  zentrale Quelle für tatsächlich eingegangene Anzahlungen und für BR01; `lib/anzahlung.ts` bleibt
  unverändert. Für alle übrigen Rechnungen ist `Zahlung` die zentrale Quelle. Additive Spalte
  `Anzahlung.rechnungId` (optional, `onDelete: SetNull`) verknüpft eine bestehende Anzahlung mit einer
  Anzahlungsrechnung, ohne eine neue Geldbewegung zu erzeugen. Bestehende Anzahlungen und ihre
  Historie bleiben vollständig erhalten; es werden keine erfundenen Rechnungen/Zahlungsdaten angelegt.
  Eine Anzahlungsrechnung allein erfüllt BR01 nicht; nur tatsächlich eingegangene Anzahlungen zählen.
  Zahlungen auf Anzahlungsrechnungen werden ausschließlich über die bestehende Anzahlungslogik erfasst.
  Zuordnungen lassen sich aufheben, ohne die ursprüngliche Geldbewegung zu löschen; Zuordnungen zu
  fremden Veranstaltungen oder falschen Rechnungsarten werden verhindert. Nicht zugeordnete Anzahlungen
  bleiben in der Finanzübersicht sichtbar (getrennt von offenen Rechnungsforderungen).
- **Zentraler Finanz-Lesehelfer (`lib/finanzen.ts`):** Vereinigt Anzahlungen und Zahlungen
  doppelzählungsfrei (jede Geldbewegung liegt in genau einer Quelle). Kennzahlen: Kundenauftragswert,
  gestellte Kundenrechnungen, erhaltene Kundenzahlungen, nicht zugeordnete Kundenzahlungen, offene
  Kundenrechnungen, verbindliche Dienstleisterkosten, eingegangene Dienstleisterrechnungen,
  dokumentierte Dienstleisterzahlungen, historische manuelle Zahlungsstände, offene
  Dienstleisterrechnungen, noch nicht abgerechnete verbindliche Kosten, kalkulatorische Marge
  (Auftragswert minus verbindliche Dienstleisterkosten, kein Gewinn) und dokumentierter
  Zahlungsüberschuss (dokumentierte Kundenzahlungen minus dokumentierte Dienstleisterzahlungen).
  Bezugszeitraum der zentralen Zahlungssummen: „gesamter erfasster Zeitraum".
- **Behandlung historisch bezahlter Buchungen:** Manuell als `BEZAHLT` markierte Buchungen (F-004)
  bleiben gültig und werden nicht mit erfundenen Zahlungen unterlegt. Der historische Stand entspricht
  den ursprünglich bestätigten Kosten und wird ausdrücklich als „historisch manuell erfasster
  Zahlungsstand" gekennzeichnet (keine nachgewiesene Bankzahlung). Sobald dokumentierte Zahlungen den
  historischen Stand erreichen, gilt er als durch Belege abgelöst (keine Doppelzählung – verhindert
  z. B. 10.500 € statt 5.500 €). Der operative Buchungsstatus und der finanzielle Zahlungsstand bleiben
  getrennt; BR01–BR04 bleiben unverändert.
- **BR05 (Restrechnung):** Geprüft wird ausschließlich der **Versand** einer festgeschriebenen
  Restrechnung, nicht der Zahlungseingang. Stichtag = Veranstaltungsdatum minus 14 Kalendertage
  (Europe/Berlin). Versand am Stichtag ist fristgerecht; ein Entwurf oder eine festgeschriebene
  Restrechnung ohne Versanddatum erfüllt BR05 nicht; zukünftige Versanddaten zählen nicht. Status:
  `KEIN_DATUM`, `INAKTIV`, `LAEUFT`, `FRISTGERECHT`, `FEHLT`, `NICHT_VERSENDET`, `VERSPAETET`.
  Bei abgesagten Veranstaltungen und abgelehnten Angeboten keine aktiven Warnungen; bei durchgeführten
  Veranstaltungen historische Anzeige. Neuberechnung erfolgt automatisch bei Datumsänderung (abgeleitet,
  nichts gespeichert). Keine automatische E-Mail-Versendung, keine Pflicht zur Zahlung vor dem Event.
- **Restrechnungsbetrag:** Regulärer Vorschlag 70 % des Auftragswerts; angezeigt werden zusätzlich der
  fakturierte und der noch nicht fakturierte Auftragswert. Die Restrechnung ist ausdrücklich nicht
  automatisch der offene Zahlungsbetrag. Abweichende Beträge (z. B. bei abweichender Anzahlungsrechnung
  oder geändertem Auftragswert) sind möglich, müssen aber im Formular **ausdrücklich bestätigt** werden
  (Checkbox, serverseitig erzwungen). Die Abweichung wird als `RechnungEreignis` (`ABWEICHUNG_BESTAETIGT`)
  mit regulärem und erfasstem Betrag dokumentiert. Es werden keine bestehenden Rechnungen automatisch
  überschrieben. Keine Umsatzsteuerberechnung (netto/brutto bleibt offene Kundenfrage).
- **Dienstleisterrechnungen und Budget:** Rechnungsbeträge erzeugen keine zusätzlichen verbindlichen
  Buchungskosten. Die Budgetüberwachung (BR03) bleibt auf ursprünglichen bestätigten Kosten plus
  verbindlichen Nachtrags-Deltas. Abweichungen zwischen Vertragswert und Rechnungsbetrag sind sichtbar,
  ändern den Vertrag aber nicht automatisch (dafür gilt die Nachtragslogik). Zahlungsausgleich zu
  bezahlten Buchungen (F-008) erfolgt über zusätzliche Rechnung + tatsächliche Zahlung; negative
  Nachträge lösen keine automatische Rückzahlung aus.
- **Dokumentenverwaltung:** Neue Entität `RechnungDokument` mit Wiederverwendung von `lib/upload.ts`
  (PDF bis 10 MB, Signaturprüfung, sicherer Anzeigename, temp+rename, keine verwaisten Dateien,
  externer Verweis nur http/https ohne serverseitigen Abruf). Bereitstellung über den Route Handler
  `app/rechnungen/dokumente/[id]/route.ts`. Die bestehende Next.js-Upload-Konfiguration
  (`bodySizeLimit: 12mb`) wird mitgenutzt.
- **Löschschutz und Historie:** Entwürfe dürfen nach Bestätigung gelöscht werden; festgeschriebene
  Rechnungen sind vor Löschung geschützt (auch ohne Zahlung/Dokument). Zahlungskorrekturen bleiben
  historisch nachvollziehbar; nichtfinanzielle Rechnungsänderungen werden in `RechnungEreignis`
  dokumentiert. Veranstaltungen/Buchungen mit Rechnungen sind vor Löschung geschützt (`Restrict`).
  Eine Veranstaltungsabsage löscht keine Rechnungen/Zahlungen/Dokumente. Keine Gutschriften-,
  Stornorechnungs- oder Rückerstattungslogik (→ F-010).
- **Benutzeroberfläche (DESIGN-01):** Neuer Menüpunkt „Rechnungen" (Gruppe Verwaltung), zentrale
  Übersicht mit vier Kennzahlen (offene Kundenforderungen, offene Dienstleisterrechnungen, erhaltene
  Zahlungen, geleistete Zahlungen), Suche und Filtern (Richtung, Status, Zahlungsstatus, Veranstaltung),
  Rechnungsdetailseite mit direkter Zahlungserfassung, Dokumenten und Historie sowie neuer Tab
  „Finanzen" auf der Veranstaltungsdetailseite (inkl. Anzahlungsstand, BR05-Frist, Marge und
  Abweichungen). Rechnungen sind aus der Buchungsübersicht erreichbar. Das Dashboard wurde um
  BR05-Hinweise ergänzt; keine internen Codes in der Oberfläche.
- **Datenmodelländerung / Migration:** Additive Migration
  `20261211102906_add_rechnung_zahlung_dokument` (neue Tabellen `Rechnung`, `Zahlung`,
  `ZahlungEreignis`, `RechnungEreignis`, `RechnungDokument`; neue Spalte `Anzahlung.rechnungId`).
  Bestehende Daten bleiben vollständig erhalten.
- **Formular-Reset (Bugfix nach manuellem Test):** React setzt ein Formular nach jeder Server-Action
  zurück. Dadurch gingen bei einem Validierungsfehler Veranstaltung, Richtung und Dienstleisterbuchung
  verloren (Pflichtfeld-Meldung trotz Auswahl). `components/rechnung-form.tsx` nutzt jetzt das
  `prevState`/`formVersion`-Muster (Formular-Neuaufbau aus den zurückgegebenen Werten, wie
  `components/buchung-form.tsx`); die Buchungsliste wird auf die gewählte Veranstaltung gefiltert.
  Abgesichert durch einen zweiten Browserablauf in `e2e/f-009.spec.ts`.
- **Tests:** Ergänzt wurden `tests/rechnungen-logik.test.ts`, `tests/br05.test.ts`,
  `tests/finanzen.test.ts`, `tests/rechnungen-actions.test.ts`, `tests/rechnungen-zeitzone.test.ts`
  sowie die Browserabläufe in `e2e/f-009.spec.ts`. Stand nach F-009: **383 Vitest-Tests** und
  **26 Playwright-Tests** erfolgreich, TypeScript-Check sauber, Webpack-Produktions-Build erfolgreich.
  Die Zeitzonentests laufen unter `TZ=UTC`, `TZ=Europe/Berlin` und `TZ=America/New_York` identisch.
  Hinweis: Das neue DB-Test-File räumt nach jedem Test auf, weil `Rechnung`/`Zahlung` Veranstaltung
  und Buchung mit `onDelete: Restrict` referenzieren und sonst die Aufräum-Helfer der Bestandstests an
  einer Fremdschlüsselverletzung scheitern würden.
- **Technische Erweiterungen (Implementierungsentscheidungen, keine neuen Kundenanforderungen):**
  Teilzahlungen, eigenes Zahlungsmodell und die abgeleiteten Kennzahlen. Die SPEC führt Teilzahlungen
  und Sammelrechnungen weiterhin als offene Frage; veranstaltungsübergreifende Sammelrechnungen sind
  bewusst nicht umgesetzt.
- **Offene fachliche Fragen (nicht eigenmächtig entschieden):** (1) Teilzahlungen/Sammelrechnungen.
  (2) Wann genau die Restzahlung eingehen muss (SPEC offen; keine Pflicht vor dem Event erfunden).
  (3) Netto/brutto (keine Umsatzsteuerberechnung). (4) Abweichender Restrechnungsbetrag bei abweichender
  Anzahlung/Auftragswert (umgesetzt: regulär 70 % bzw. nicht fakturierter Auftragswert, Abweichung nur mit
  ausdrücklicher Bestätigung und Dokumentation; die grundsätzliche fachliche Freigabe von Abweichungen
  bleibt offen).
  (5) Eingeschränkter Rechnungszugriff des Ehemanns (bleibt bis Klärung zurückgestellt; V1 nur Sabine).
- **Abgrenzung zu F-010:** Nicht Bestandteil: vollständiger Stornoprozess, Stornogebühren/Rückerstattung,
  Gutschriften/Stornorechnungen, Mahnwesen, automatischer Versand/Zahlungsverkehr, Buchhaltung/Steuer,
  Bankanbindung und Rechte-/Benutzerverwaltung.

## F-010 – Veranstaltungsänderungen und Stornierungen (11.12.2026)

Grundlage: verbindliche Kundenanforderungen aus SPEC.md (Nachrichten 4, 5, 14, 18, 19) sowie die
freigegebenen Ergänzungen. Technische Erweiterungen sind ausdrücklich **Implementierungsentscheidungen**
und keine neu bestätigten Kundenanforderungen.

- **Änderungsmodell:** Neue Entitäten `VeranstaltungAenderung` und `AenderungBuchung`. Wesentliche
  Felder (Teilnehmerzahl, Veranstaltungsdatum, Ort, Auftragswert/Budget, Veranstaltungsstatus) werden
  beim Speichern serverseitig verglichen (`lib/aenderungen.ts`). Nur tatsächlich veränderte Werte
  erzeugen Einträge (vorheriger Wert, neuer Wert, Zeitpunkt, optionaler Grund). Gleichzeitig geänderte
  Felder teilen sich eine gemeinsame `gruppe` (Zufalls-UUID). Unveränderte Werte und gewöhnliche
  Textkorrekturen (z. B. Bezeichnung) werden nicht protokolliert. Der Verlauf ist über den neuen Tab
  „Änderungen" einsehbar.
- **Umgehungsschutz:** Die bestehende Server-Action `updateVeranstaltung` (der einzige Bearbeitungsweg)
  protokolliert die Änderungen. Ein Kundenwechsel wird blockiert, sobald bereits Rechnungen oder
  Anzahlungen existieren, damit historische Geschäftsvorgänge nicht versehentlich einem anderen Kunden
  zugeordnet werden. `createVeranstaltung` erlaubt den Status ABGESAGT nicht beim Anlegen. Auch der
  Veranstaltungsstatus lässt sich über die normale Bearbeitung nicht umgehen: Ein Setzen auf ABGESAGT
  ohne dokumentierten Stornierungsvorgang sowie eine stille Wiederaufnahme (ABGESAGT → anderer Status)
  werden serverseitig abgelehnt und auf die Aktionen „Absagen"/„Wiederaufnehmen" verwiesen.
- **Betroffene Buchungen:** Nach einer prüfpflichtigen Änderung wählt Sabine betroffene Buchungen manuell
  aus oder bestätigt ausdrücklich „Keine Buchung betroffen". Zuordnungen werden serverseitig auf dieselbe
  Veranstaltung geprüft. Bearbeitungsstand je Buchung: Prüfung ausstehend, Anpassung erforderlich, Keine
  Anpassung erforderlich, Erledigt (technische Vorschläge). Keine automatische Preis- oder
  Vertragsänderung, keine automatische Kontaktaufnahme; Anpassungen laufen über die bestehende
  Nachtragsverwaltung.
- **Datumsänderungen:** Der Vendor-Cutoff (BR04) und die BR05-Restrechnungsfrist werden aus dem
  Veranstaltungsdatum neu berechnet. Bestehende Termine, Aufgaben und individuell vereinbarte
  Vertragsfristen werden **nicht** automatisch verschoben. Mögliche Konflikte werden als Prüfbedarf
  gezeigt, nicht als zwingend falsch behauptet. Historische Versanddaten und Zahlungen bleiben unverändert.
- **Auftragswertänderungen:** Es gilt weiterhin die bestehende Anzahlungs-, Budget- und Rechnungslogik.
  Eine Erhöhung kann die erforderliche Anzahlung erhöhen, eine Senkung erzeugt keine falsche zusätzliche
  Anzahlungspflicht. Neue verbindliche Verpflichtungen müssen BR01–BR03 erfüllen; festgeschriebene
  Rechnungen werden nicht überschrieben. Budgetfreigaben bleiben historisch erhalten.
- **Stornierungsvorgang:** Neue Entität `StornoVorgang` (Veranstaltung, tatsächlicher Absagezeitpunkt
  `abgesagtAm`, Erfassungszeitpunkt `erfasstAm`, Pflichtgrund, `aufgehobenAm`). Der Veranstaltungsstatus
  bleibt ausschließlich ABGESAGT – kein zweiter Status. Der tatsächliche Absagezeitpunkt (auch
  nachträglich, in der Vergangenheit) ist vom Erfassungszeitpunkt getrennt; zukünftige Zeitpunkte werden
  abgelehnt. Eine wiederholte Übermittlung erzeugt keinen zweiten aktiven Vorgang; nach einer
  Wiederaufnahme erzeugt eine erneute Absage einen neuen Vorgang. Bereits vor F-010 abgesagte
  Veranstaltungen können nachträglich dokumentiert werden (keine erfundenen Absagedaten).
- **Dienstleisterbezogene Stornierungsbearbeitung:** Neue Entität `StornoBuchung` je Buchung eines
  Vorgangs. Status: Prüfung ausstehend, Kontaktaufnahme erforderlich, Rückmeldung ausstehend,
  Stornierung geklärt, Keine Stornierung erforderlich. Optional: Kontaktzeitpunkt, Klärungszeitpunkt,
  Vertragsbezug, Notiz. Der ursprüngliche Buchungsstatus bleibt erhalten; kein neuer Buchungsstatus.
  Eine Absage storniert keine Verträge automatisch. Eine tatsächlich geklärte Vertragsstornierung
  („Stornierung geklärt") ist von einer nur intern erledigten Prüfung unterscheidbar; ein so geklärter
  Vertrag kann nicht ohne erneute Prüfung als Bestätigungsgrundlage dienen.
- **Stornierungscheckliste (Idempotenz):** Die zehn Checklistenpunkte werden als bestehende Aufgaben mit
  `kategorie = "STORNO"`, stabiler `schrittKennung` und `stornoVorgangId` angelegt. Die Eindeutigkeit
  beruht auf `@@unique([stornoVorgangId, schrittKennung])`, nicht auf der bearbeitbaren Bezeichnung.
  Wiederholtes Auslösen erzeugt keine Duplikate; erledigte Schritte bleiben erhalten. Eine vollständig
  abgehakte Checkliste bedeutet nicht automatisch, dass alle finanziellen Verpflichtungen erfüllt sind.
  Keine automatische E-Mail-Versendung.
- **Stornokosten und Rückzahlungen:** Neue Entitäten `StornoPosition` und `StornoPositionEreignis`
  (Dokumentation, kein zweites Zahlungssystem). Richtungen: Stornogebühr an Dienstleister, Rückzahlung
  an Kunde, Sonstiges. Stand: Noch ungeklärt, Möglich/geschätzt, Vereinbart. `VEREINBART` belegt
  ausdrücklich **keinen** tatsächlichen Geldfluss; eine vereinbarte Rückzahlung ist keine ausgeführte
  Rückzahlung. Keine automatische Rückerstattung, Gutschrift oder Änderung bestehender Rechnungen.
  Korrekturen werden über `StornoPositionEreignis` nachvollziehbar gehalten.
- **Rechnerische Gebührenorientierung (`lib/storno.ts`):** Nur bei genau einer eindeutig anwendbaren
  dokumentierten Stornostufe wird gerechnet (Status ORIENTIERUNG, ausdrücklich unverbindlich). Fehlende,
  mehrdeutige oder gleichzeitig greifende Stufen sowie unklare Bezugsgrößen führen zu KEINE_GRUNDLAGE
  bzw. MEHRDEUTIG ohne Zahl. Eine prozentuale Gebühr wird nur auf eine eindeutig zuordenbare Bezugsgröße
  (Vertragswert, Buchungswert, Auftragswert) angewendet – nie pauschal auf die effektiven Buchungskosten.
  Keine rechtliche Bewertung, keine Entscheidung über Kundenansprüche oder einbehaltene Zahlungen.
- **Finanzielle Auswirkungen:** Der Stornierungsbereich nutzt die bestehende Finanzübersicht (F-009).
  Ursprüngliche Vertragsverpflichtungen und Stornokosten werden getrennt dargestellt und nicht addiert
  (Beispiel: 10.000 € Vertrag + 2.000 € Stornogebühr ≠ 12.000 € Gesamtkosten; die ursprünglichen
  Verpflichtungen werden aber auch nicht ohne Grundlage auf 2.000 € reduziert). Keine irreführende
  endgültige Gewinn-/Verlustrechnung. Keine Doppelzählung.
- **Wiederaufnahme:** Setzt eine ausdrückliche Bestätigung voraus und erhält Absagehistorie, erledigte
  Checklistenpunkte, dokumentierte Stornierungen, Verträge, Rechnungen und Zahlungen. Eine Wiederaufnahme
  macht tatsächlich erfolgte Vertragsstornierungen nicht rückgängig; betroffene Dienstleister müssen
  erneut geprüft werden. Eine bestätigte Wiederaufnahme setzt weiterhin die erforderliche Anzahlung
  voraus (BR01). Eine Wiederaufnahme ist ausschließlich über die ausdrücklich bestätigte Aktion möglich;
  der laufende Stornierungsvorgang wird dabei als aufgehoben markiert, bleibt aber vollständig erhalten.
  Eine spätere erneute Absage erzeugt einen eigenen neuen Vorgang mit eigener Checkliste.
- **Integration der Geschäftsregeln:** BR01–BR05 bleiben vollständig wirksam. Für eine abgesagte
  Veranstaltung werden neue verbindliche Buchungen und neue positive Nachträge serverseitig blockiert;
  die finanzielle Abwicklung/Dokumentation bleibt möglich. Abgesagte Veranstaltungen erzeugen keine
  aktiven Vendor-Cutoff- oder Restrechnungswarnungen; historische Fristinformationen bleiben nachvollziehbar.
- **Dashboard und Aufgaben:** Abgesagte Veranstaltungen bleiben aus dem aktiven gesicherten
  Auftragsvolumen ausgeschlossen. Kompakte Hinweise (`data-testid="f010-hinweise"`) zeigen laufende
  Stornierungsbearbeitungen, offene Stornierungsaufgaben und offene Änderungsprüfungen. Normale Aufgaben
  abgesagter Veranstaltungen bleiben ausgeblendet; offene Stornierungsaufgaben eines laufenden Vorgangs
  bleiben sichtbar (`istSichtbareAufgabe`). Stornierungsaufgaben sind dabei ausschließlich an ihren
  laufenden, nicht aufgehobenen Vorgang gebunden, sodass nach einer Wiederaufnahme keine alten
  Checklistenpunkte als aktive Aufgaben erscheinen. Historische/aufgehobene Vorgänge erzeugen keine
  aktiven Warnungen. Kein neuer Hauptmenüpunkt; die F-010-Oberfläche liegt in der Veranstaltungsdetailseite
  (Tabs „Änderungen" und „Stornierung", Aktionen „Absagen"/„Wiederaufnehmen").
- **Datenmodelländerung / Migration:** Additive Migrationen
  `20261211113821_add_veranstaltung_aenderung_storno` (neue Tabellen `VeranstaltungAenderung`,
  `AenderungBuchung`, `StornoVorgang`, `StornoBuchung`, `StornoPosition`, `StornoPositionEreignis`;
  neue Spalten `Aufgabe.kategorie`, `Aufgabe.schrittKennung`, `Aufgabe.stornoVorgangId`) und
  `20261211114422_f010_cascade_fk` (Cascade-Fremdschlüssel der neuen Tabellen; Löschschutz erfolgt in
  der Server-Action, nicht über `Restrict`, damit bestehende Aufräum-Helfer der Tests weiter funktionieren).
  Bestehende Daten bleiben vollständig erhalten. `deleteVeranstaltung` schützt Veranstaltungen mit
  Änderungsverlauf oder Stornierungsvorgängen; `deleteBuchung` schützt Buchungen mit Änderungs- oder
  Stornierungsverlauf. Beide Schutzprüfungen erfolgen in der Server-Action.
- **Tests:** Ergänzt wurden `tests/aenderungen-logik.test.ts`, `tests/aenderungen-actions.test.ts`,
  `tests/storno-logik.test.ts`, `tests/storno-actions.test.ts`, `tests/f010-zeitzone.test.ts` sowie die
  drei Browserabläufe in `e2e/f-010.spec.ts` (Änderung 80 → 110 inkl. Nachtrag/Budget, Absage mit
  mehreren Buchungen und Finanzen, Wiederaufnahme und erneute Absage). Stand nach F-010:
  **436 Vitest-Tests** und **29 Playwright-Tests** erfolgreich, TypeScript-Check sauber,
  Webpack-Produktions-Build erfolgreich. Die Zeitzonentests laufen unter `TZ=UTC` und
  `TZ=Europe/Berlin` identisch. Visuelle Prüfung bei 1440 × 900, 1280 × 800 und 390 × 844.
- **Technische Erweiterungen (Implementierungsentscheidungen, keine neuen Kundenanforderungen):**
  Die Bearbeitungsstatus für Änderungsprüfungen und Dienstleister-Stornierungen, die Struktur der
  Checkliste, die rechnerische Gebührenorientierung und die Statusbezeichnungen der `StornoPosition`.
- **Offene fachliche Fragen (nicht eigenmächtig entschieden):** (1) Genaue Behandlung von Stornogebühren
  und Rückerstattungen im Budget (die SPEC führt dies als offene Kundenfrage). (2) Ob tatsächlich
  vereinbarte Stornokosten und manuell dokumentierte Rückzahlungen verpflichtend zu erfassen sind.
  (3) Ob Abweichungen vom regulären Restrechnungsbetrag generell freigegeben sind. (4) Rechte des
  Ehemanns (V1 weiterhin nur Sabine).
- **Abgrenzung zu F-011:** Nicht Bestandteil von F-010 sind Kundenhistorie und Veranstaltungsvorlagen
  (F-011), automatische rechtliche Prüfung, automatische Vertragskündigung, automatischer E-Mail-Versand,
  automatischer Zahlungsverkehr, vollständige Finanzbuchhaltung, Steuerberechnung und komplexe
  Benutzerverwaltung.

## F-011 – Kundenhistorie und Veranstaltungsvorlagen (11.12.2026)

- **Kundenhistorie und Kennzahlen:** Die Kundendetailseite zeigt die Veranstaltungen ausschließlich
  aus der bestehenden Beziehung `Kunde → Veranstaltung` (keine doppelte Speicherung). Gruppiert wird
  nach *Aktuell laufend* (`GEPLANT` ohne abgelehntes Angebot, `BESTAETIGT`), *Durchgeführt*
  (`DURCHGEFUEHRT`), *Abgesagt* (`ABGESAGT`) und *Abgelehnte Angebote* (`GEPLANT` + `ABGELEHNT`).
  Die Gruppierung nutzt die bestehenden Dashboard-Helfer (`istAktiveVeranstaltung`,
  `istAbgeschlosseneVeranstaltung`, `istAbgesagteVeranstaltung`). Kennzahlen: Anzahl gesamt, aktiv,
  durchgeführt, abgesagt sowie der Auftragswert durchgeführter Veranstaltungen. Der Auftragswert ist
  ausdrücklich **kein tatsächlich realisierter Umsatz** (Hinweis an der Kennzahl). Eine zusätzliche
  Zahlungs-, Gewinn- oder Umsatzkennzahl wurde bewusst nicht ergänzt. Die Kennzahlen sind mit
  „Gesamte Kundenhistorie“ bzw. „Gefilterter Zeitraum“ eindeutig beschriftet. Filter nach Jahr,
  Veranstaltungsart und Status sowie direkte Links zu den Veranstaltungen sind umgesetzt.
- **Erfahrungsnotizen:** Neue optionale Spalte `Veranstaltung.erfahrungsnotiz` (kompakter Freitext:
  was lief gut, welche Schwierigkeiten, was beim nächsten Mal beachten). Die Notiz ist in der
  Übersicht der Veranstaltungsdetailseite editierbar und in der Kundenhistorie als Kurzhinweis
  sichtbar. Sie ändert keine Kundenpräferenzen oder Dienstleisterbewertungen und wird nicht
  automatisch in Vorlagen übernommen. Umsetzungsvorschlag, keine neue bestätigte Kundenanforderung.
- **Vorlagenmodell:** Eigenständige Entitäten `VeranstaltungVorlage`, `VorlageDienstleister`,
  `VorlageAufgabe`, `VorlageTermin`. Eine Vorlage ist ein Snapshot und keine echte Veranstaltung und
  erzeugt von sich aus keine Buchungen, Aufgaben, Termine, Rechnungen oder Verpflichtungen. Änderungen
  an der Ursprungsveranstaltung verändern eine gespeicherte Vorlage nicht; Änderungen oder Löschungen
  der Vorlage verändern bereits daraus erstellte Veranstaltungen nicht. Es gibt keine dauerhafte
  Referenz von Veranstaltungen zur Vorlage.
- **Allgemeine und kundenbezogene Vorlagen:** Ein gemeinsames Modell mit optionaler `kundeId`
  (`null` = allgemein, gesetzt = kundenbezogen). Kundenbezogene Vorlagen sind ausschließlich für den
  zugeordneten Kunden verwendbar; die Prüfung erfolgt serverseitig in `erstelleVeranstaltungAusVorlage`.
- **Kundenbezogener Löschschutz:** `VeranstaltungVorlage.kundeId` ist `onDelete: Restrict`. Zusätzlich
  prüft `deleteKunde` die Anzahl kundenbezogener Vorlagen und verweigert das Löschen mit einer
  freundlichen Meldung. Dadurch kann eine kundenbezogene Vorlage **nicht** unbemerkt zu einer
  allgemeinen Vorlage werden; eine Umwandlung ist nur bewusst über das Bearbeiten-Formular möglich
  (mit Hinweis zur Prüfung kundenspezifischer Inhalte). Für allgemeine Vorlagen zeigt die UI einen
  Hinweis, keine kundenspezifischen Inhalte aufzunehmen.
- **Neuer Buchungsstatus GEPLANT:** Neuer unverbindlicher Ausgangsstatus „Geplant – noch nicht
  angefragt“ (`lib/options.ts`), ausschließlich für aus Vorlagen übernommene Positionen. Er belegt
  ausdrücklich **keine** Kontaktaufnahme und unterscheidet sich damit klar von `ANGEFRAGT`. Reguläre
  Weiterentwicklung `GEPLANT → ANGEFRAGT → ZUGESAGT → verbindlich`. GEPLANT zählt in der
  Budgetprognose (`lib/budget.ts`) als unverbindlich und bei der Cutoff-Überwachung (`lib/cutoff.ts`)
  als offen (BR04/NA01). Beim Dienstleistertausch bleibt eine GEPLANT-Position GEPLANT (kein
  fälschliches Zurücksetzen auf „Angefragt“). Dies ist eine bewusste Erweiterung der Statusliste aus
  der SPEC (Implementierungsentscheidung, siehe „Verbleibende offene Kundenfragen“).
- **Historische Preisrichtwerte:** Übernommene Preise sind ausschließlich unverbindliche Richtwerte
  (`VorlageDienstleister.richtwertCent` → `Buchung.geplantCent`). Es werden keine Verträge,
  Anzahlungen, Rechnungen, Zahlungen, Budgetfreigaben, Risikoakzeptanzen, Änderungsverläufe,
  Stornierungen oder Erledigungszeitpunkte übernommen. Die neue Veranstaltung beginnt finanziell und
  vertraglich unabhängig.
- **Relative Aufgabenfristen und vorläufige Termine:** `VorlageAufgabe.faelligkeitVersatzTage` und
  `VorlageTermin.datumVersatzTage` sind relative Abstände zum Veranstaltungsdatum. Neue Fristen und
  Termindaten werden mit `addDays` (Europe/Berlin, sommerzeitstabil) berechnet und vor dem Speichern
  angezeigt. Übernommene Termine werden mit dem Präfix „Vorläufig: “ als vorläufige
  Planungsvorschläge gekennzeichnet (keine vereinbarte Besprechung). Stornierungsaufgaben und
  Checklisten aus F-010 werden nie übernommen; neue Aufgaben beginnen stets unerledigt.
- **Integration der Geschäftsregeln:** BR01–BR05 bleiben vollständig wirksam. Eine neue Veranstaltung
  aus einer Vorlage beginnt ohne Anzahlung (`angebotsstatus = OFFEN`, `veranstaltungsstatus = GEPLANT`,
  `anzahlungsstatus = OFFEN`); verbindliche Buchungen sind gesperrt, bis eine eigene Anzahlung
  eingeht (BR01). Vorlagenbuchungen sind unverbindlich (GEPLANT) und damit nicht bestätigbar ohne
  eigene Vertragsgrundlage (BR02). Die Budgetüberwachung erfolgt ausschließlich aus den neuen
  Buchungen (BR03). Der Vendor-Cutoff wird aus dem neuen Datum berechnet (BR04, 21 Tage), die
  Restrechnungsfrist aus dem neuen Datum (BR05, 14 Tage). Eine Vorlage ist kein Umgehungsweg.
- **Datenintegrität:** Veranstaltung und ausgewählte untergeordnete Datensätze werden transaktional
  erstellt (`prisma.$transaction`). Doppelte Formularübermittlung wird über `verbraucheToken`
  (`lib/idempotenz.ts`) verhindert. Zuordnungen werden serverseitig geprüft (Vorlage-Zugehörigkeit,
  Existenz von Kunde und Dienstleistern). Eine fehlende oder gelöschte Dienstleisterreferenz führt
  nicht zu einer ungültigen Buchung: Die Position kann übersprungen oder durch einen verfügbaren
  Ersatzdienstleister ersetzt werden; der Firmenname bleibt als Text-Snapshot in der Vorlage erhalten.
  Gelöschte Dienstleister werden nicht automatisch neu erstellt.
- **Migration:** Additive, datenerhaltende Migration `20261211123736_add_veranstaltung_vorlage`
  (neue Tabellen `VeranstaltungVorlage`, `VorlageDienstleister`, `VorlageAufgabe`, `VorlageTermin`;
  neue Spalte `Veranstaltung.erfahrungsnotiz`). Bestehende Daten bleiben vollständig erhalten.
- **Benutzeroberfläche:** Kein neuer Hauptmenüpunkt. Erweiterte Kundenakte, Aktion „Als Vorlage
  speichern“ in der Veranstaltungsdetailseite, Vorlagenübersicht und „Aus Vorlage erstellen“ in der
  Veranstaltungsverwaltung, Vorschau der zu übernehmenden Inhalte, Bearbeiten/Löschen von Vorlagen.
  Ausschließlich DESIGN-01 und bestehende Komponenten; keine Feature- oder BR-Codes in der UI.
- **Tests:** Ergänzt wurden `tests/vorlagen-logik.test.ts`, `tests/vorlagen-actions.test.ts`,
  `tests/f011-zeitzone.test.ts` sowie zwei Browserabläufe in `e2e/f-011.spec.ts`. Stand nach F-011:
  **466 Vitest-Tests in 43 Dateien** und **31 Playwright-Tests** erfolgreich, TypeScript-Check sauber,
  Webpack-Produktions-Build erfolgreich. Zeitzonentests unter `TZ=UTC` und `TZ=Europe/Berlin`
  identisch. Visuelle Prüfung bei 1440 × 900, 1280 × 800 und 390 × 844.
- **Technische Entscheidungen (ausdrücklich NICHT vom Kunden bestätigt):** Der neue Buchungsstatus
  `GEPLANT` („Geplant – noch nicht angefragt“) und die Kennzeichnung übernommener Termine als
  „Vorläufig: “ sind technische Implementierungsentscheidungen. Ebenso sind die relativen
  Versatzfelder, die Kennzahlenauswahl und die Vorlagen-UI-Platzierung Umsetzungsvorschläge. Sie
  sind mit dem Kunden noch nicht abgestimmt und können ohne Datenverlust angepasst werden.
- **Verbleibende offene Kundenfragen:** (1) Der neue Buchungsstatus `GEPLANT` erweitert die in der
  SPEC genannte Statusliste; er ist bewusst als unverbindlicher Ausgangsstatus eingeführt und sollte
  bei der nächsten Kundenabstimmung bestätigt werden. (2) Ob kundenbezogene Vorlagen später bewusst
  in allgemeine Vorlagen umgewandelt werden dürfen (aktuell nur manuell über das Bearbeiten-Formular).
  (3) Wie sensible Kundeninformationen in Erfahrungsnotizen datenschutzkonform behandelt werden
  (die SPEC führt dies als offene Frage). (4) Rechte des Ehemanns (V1 weiterhin nur Sabine).

## Weitere Entscheidungen


Weitere fachliche und technische Entscheidungen werden während der Entwicklung mit Datum und Begründung ergänzt.

## FINAL-QA-01 – Abschließende Fehlerbehebung und technische Abgabereife (11.12.2026)

Unabhängige Abschlussprüfung (FINAL-QA) mit zwölf freigegebenen Befunden B-1 bis B-12.
Ziel war die technische Abgabereife, nicht die Entwicklung weiterer Features. F-001 bis F-011
bleiben unverändert als „fertig“ gekennzeichnet; es wurden keine neuen Features angelegt.

### Festgestellte Probleme

- **B-1/B-3/B-4 (Löschschutz):** Finanzielle und historische Datensätze (Anzahlungen,
  Rechnungen, Budgetfreigaben, Risikoakzeptanzen, Änderungs- und Stornierungshistorie) waren
  überwiegend nur serverseitig oder über `onDelete: Cascade` abgesichert. Ein alternativer
  Löschpfad konnte sie unbeabsichtigt entfernen.
- **B-2/B-11 (Installation/README):** Ohne `.env` schlug `prisma generate`/`migrate` fehl
  (`env("DATABASE_URL")` erforderte eine gesetzte Variable). Die Startanleitung war knapp.
- **B-5 (Wiederaufnahme):** Tatsächlich stornierte Vertragsgrundlagen konnten in der Budgetlogik
  weiter als aktive Kosten zählen.
- **B-6 (BR02):** Nach Einführung der Vertragsverwaltung (F-008) genügte beim Bestätigen einer
  Buchung ein Dropdown-Wert, solange noch kein Vertragsdatensatz existierte (Grandfathering).
- **B-7/B-9 (Doppelübermittlung/Transaktion):** Anzahlungen wurden ohne Idempotenzschutz und
  ohne gemeinsame Transaktion von Datensatz und Historieneintrag gespeichert.
- **B-8 (BR03):** Eine nachträgliche Budgetsenkung unter die bereits verbindlichen Kosten wurde
  nicht ausdrücklich bestätigt und dokumentiert.
- **B-10 (Terminart):** Die SPEC nennt für Termine das Attribut „Art“; die Benennung war zu prüfen.
- **B-12 (Sicherheit/Datenschutz):** Fehlende Authentifizierung und fehlende Produktionsfreigabe
  waren nicht ausdrücklich dokumentiert; der Dev-Server band an alle Interfaces.

### Vorgenommene Korrekturen

- **Löschschutz (B-1, B-3, B-4):** `onDelete: Cascade` → `Restrict` für `Anzahlung`,
  `AnzahlungEreignis`, `BudgetFreigabe`, `Risikoakzeptanz`, `VeranstaltungAenderung`,
  `AenderungBuchung`, `StornoVorgang` und `StornoBuchung` (bezogen auf Veranstaltung/Buchung).
  Zusätzlich serverseitige Prüfungen in `deleteVeranstaltung` (Anzahlungen/Rechnungen →
  `?fehler=finanzen`) und `deleteBuchung` (Rechnungen/Budgetfreigaben/Risikoakzeptanzen →
  `?fehler=finanzen`) mit verständlicher Fehlermeldung. Keine automatische Löschung, Umbuchung
  oder Rückzahlung.
- **Installation/README (B-2, B-11):** `prisma.config.ts` nutzt den lokalen Entwicklungs-Fallback
  `process.env.DATABASE_URL ?? "file:./prisma/dev.db"` (keine Zugangsdaten). Neue, vollständige
  `README.md` auf Deutsch (Kundenproblem, Ziel, Funktionen, Stack, Node-/npm-Versionen,
  Installation, `.env`, Migrationen, Prisma-Generierung, Start, Adresse, Tests, Playwright,
  Produktions-Build, Dokumentationsverweise, Einschränkungen, Hinweis auf fiktive Daten und
  fehlende Authentifizierung).
- **Wiederaufnahme (B-5):** Tatsächlich stornierte Buchungen (`StornoBuchung` mit
  `bearbeitungsstatus = STORNIERUNG_GEPRUEFT`) werden in `lib/budget.ts` nicht mehr als aktive
  Kosten gezählt (Feld `stornoGeklaert`). Die historische Stornierung bleibt erhalten; eine neue
  verbindliche Vereinbarung ist nur mit einer eigenen, neuen Vertragsgrundlage möglich.
- **BR02 (B-6):** Für jede neue verbindliche Bestätigung ist ein zur Buchung gehörender,
  beidseitig unterzeichneter Vertrag mit Unterlage zwingend (`pruefeBestaetigendenVertrag`).
  Bereits historisch bestätigte Buchungen ohne Vertragsdatensatz bleiben unverändert (kein
  Statuswechsel → keine rückwirkende Prüfung, keine erfundenen Vertragsdaten).
- **Doppelübermittlung/Transaktion (B-7, B-9):** `createAnzahlung` verbraucht ein Formular-Token
  (`lib/idempotenz.ts`); Erfassen, Korrigieren und Löschen von Anzahlungen laufen in
  `prisma.$transaction`, sodass Datensatz und Historieneintrag gemeinsam gespeichert oder
  gemeinsam verworfen werden.
- **Budgetsenkung (B-8):** `updateVeranstaltung` verlangt eine ausdrückliche Bestätigung, wenn das
  neue Budget unter die bestehenden verbindlichen Kosten fällt, und dokumentiert die Freigabe im
  vorhandenen Änderungsverlauf (`VeranstaltungAenderung.grund`). Die Oberfläche zeigt vorher
  bisheriges/neues Budget, verbindliche Kosten und die resultierende Überschreitung.
- **Terminart (B-10):** Das bestehende Feld `Termin.bezeichnung` bildet das SPEC-Attribut „Art“
  fachlich ab (z. B. „Location-Begehung“, „Briefing“). Keine zusätzliche Spalte; die Feldbezeichnung
  lautet nun „Art / Bezeichnung“.
- **Sicherheit/Datenschutz (B-12):** `dev` und `start` binden an `127.0.0.1`. Die fehlende
  Authentifizierung, die fehlende Produktionsfreigabe und die Pflicht zu ausschließlich fiktiven
  Daten sind in `README.md` und diesem Abschnitt ausdrücklich dokumentiert.

### Technische Entscheidungen

- Der Löschschutz wird **zusätzlich** auf Datenbankebene erzwungen (nicht nur in der UI oder in
  Server Actions). Bestehende legitime Löschpfade (z. B. Entwurfsverträge, Buchungen ohne
  finanzielle/historische Bezüge) bleiben möglich.
- Für die Budgetsenkung wird bewusst der vorhandene Änderungsverlauf genutzt statt eines
  parallelen Freigabesystems.
- Idempotenz bleibt prozesslokal (In-Memory-Token, `lib/idempotenz.ts`); sie ist ausdrücklich nur
  ein Schutz gegen versehentliche Doppelübermittlung, nicht gegen zwei bewusst erfasste identische
  Zahlungen. Eine dauerhaft gespeicherte Idempotenzlösung wurde als unverhältnismäßig für den
  Hochschulprototyp bewertet.
- Die strenge Vertragsprüfung für neue Bestätigungen (B-6) ist eine bereits in F-008 gewählte
  technische Umsetzung und **keine neu bestätigte Kundenanforderung**. Ob eine schriftliche
  Bestätigung bei der Erstbuchung genügt, bleibt offene Kundenfrage.

### Neue Migration

- `20261211130747_final_qa_loeschschutz` – datenerhaltende RedefineTables-Migration, die die
  genannten Fremdschlüssel auf `ON DELETE RESTRICT` umstellt. Isoliert mit Bestandsdaten geprüft:
  alle Zeilen erhalten, `PRAGMA foreign_key_check` ohne Verletzungen.

### Regressionstests

- Neue Datei `tests/final-qa-01.test.ts` (22 Tests) deckt B-1, B-3, B-4, B-5, B-6, B-7, B-8 und
  B-9 verhaltensbasiert ab (u. a. Löschschutz mit erhaltener Historie, DB-Restrict, stornierte
  Vertragsgrundlage, fehlender/falscher/ungültiger/gültiger Vertrag, Doppel-Token, Budgetsenkung
  mit/ohne Bestätigung, Rollback einer Anzahlung über einen Test-Trigger).
- Die vorhandenen Bestätigungstests (`tests/buchung-bestaetigung.test.ts`, `tests/budget-actions.test.ts`,
  `tests/anzahlung-actions.test.ts`, `tests/dienstleister-ersetzen.test.ts`) legen nun vor der
  Bestätigung eine gültige Vertragsgrundlage an (fachlich korrekt nach B-6, keine Abschwächung).
- Gemeinsamer Testhelfer `tests/db-utils.ts` mit FK-konformer Aufräumreihenfolge entfernt
  Reihenfolgeabhängigkeiten zwischen Testdateien (die neuen `Restrict`-Regeln machen diese sonst
  sichtbar).
- E2E: `e2e/helpers.ts` und Anpassungen in `e2e/f-003`, `f-004`, `f-005`, `f-008`.

### Ergebnis der Neuinstallation

Isolierte Neuinstallation (ohne `.env`, `node_modules`, generierten Prisma-Client und Datenbank)
verifiziert: `npm install` (Lockfile, ohne `.env`), `npm run db:migrate`, `npm run db:init`,
`npm run db:seed`, `npm run build:webpack` und `npm run start` erfolgreich. Alle zentralen Seiten
(Übersicht, Veranstaltungen, Kunden, Dienstleister, Aufgaben, Termine, Verträge, Rechnungen,
Anlegeformulare) antworten mit HTTP 200; der Server bindet nur an `127.0.0.1`.

### Verbleibende Einschränkungen

- Keine Authentifizierung, keine Rollen/Rechte, keine produktive Mehrbenutzerfähigkeit.
- Keine Freigabe für öffentlich erreichbaren Betrieb.
- Idempotenzschutz nur prozesslokal (kein Mehrbenutzer-/Neustart-sicherer Schutz).
- Nur fiktive Daten zulässig.
- Offene Kundenfragen bleiben offen (siehe unten).

### Offene Kundenfragen (unverändert)

Tatsächlicher Zahlungstermin der Restzahlung; zusätzliche Budgetwarnschwellen; schriftliche
Bestätigung bei Erstbuchungen; Teil- und Sammelrechnungen; Netto-/Brutto-Behandlung; Stornogebühren
und Rückerstattungen im Budget; Berechtigungen des Ehemanns; Datenschutz sensibler Kundennotizen;
Bestätigung des Status `GEPLANT`; weitere nicht abschließend bestätigte Kardinalitäten.

## FINAL-RELEASE – Endgültige technische Abnahme (11.12.2026)

Abschluss der technischen Abnahme und Sicherung. F-001 bis F-011 bleiben als „fertig“
dokumentiert; es wurden keine neuen Features angelegt und keine Architektur- oder
Designänderung vorgenommen. `SPEC.md` und `AGENTS.md` blieben unverändert.

### Letzte Korrektur: sporadischer Testfehler (nachtraege-actions)

- **Beobachtung:** In einem von 30 Läufen schlug `tests/nachtraege-actions.test.ts` einmalig fehl
  (erwartet 530000, tatsächlich 550000). Reproduzierbar mit ca. 3 % Wahrscheinlichkeit (1/30).
- **Ursache (nachgewiesen):** `Nachtrag.erstelltAm` nutzt `DEFAULT CURRENT_TIMESTAMP` mit
  Sekundenauflösung. Der Testhelfer `nachtragAnlegen` bestimmte den neuen Datensatz über
  `orderBy: { erstelltAm: "desc" }`. Mehrere in derselben Sekunde angelegte Nachträge lieferten
  dadurch nichtdeterministisch den falschen Datensatz (der bereits verbindliche Plus-Nachtrag statt
  des Minus-Nachtrags), sodass der Minus-Nachtrag nicht in die Summe einging (550000 statt 530000).
- **Korrektur (minimal, testseitig):** Der Helfer bestimmt den neu angelegten Nachtrag nun über die
  Differenz der IDs vor/nach dem Anlegen. Keine fachliche Assertion wurde abgeschwächt; die
  Produktionslogik war nicht betroffen. Nach der Korrektur: 0/40 Läufe fehlerhaft.

### Fachliche Abschlusskontrolle (FINAL-QA-01)

- Löschschutz (Anzahlungen, Rechnungen, historische Vorgänge) serverseitig und per `onDelete: Restrict`.
- BR02-Vertragsnachweis für neue verbindliche Bestätigungen aktiv; historische Bestände unverändert.
- Budgetsenkung unter verbindliche Kosten nur mit ausdrücklicher, dokumentierter Bestätigung.
- Anzahlungen transaktional (Datensatz + Historie gemeinsam); Doppelübermittlungsschutz aktiv.
- **B-5 Wiederaufnahme:** Aus den aktiven verbindlichen Kosten ausgeschlossen werden ausschließlich
  Buchungen, deren Stornierung tatsächlich geklärt ist (`StornoBuchung.bearbeitungsstatus =
  STORNIERUNG_GEPRUEFT`). Zwischenstände wie `PRUEFUNG_AUSSTEHEND` oder `RUECKMELDUNG_AUSSTEHEND`
  führen nicht zum Ausschluss. Eine stornierte Vertragsgrundlage wird nicht wiederverwendet; neue
  verbindliche Vereinbarungen erfordern eine neue Buchung mit eigener Vertragsgrundlage. Rechnungen,
  Zahlungen und Stornoinformationen bleiben erhalten.

### Nutzerabnahme (Stand)

Die Anwendung wurde vom Nutzer visuell überprüft und der Gesamteindruck positiv bestätigt.
Eine vollständige manuelle Funktionsprüfung sämtlicher Funktionen wurde **nicht** durchgeführt und
wird hier nicht behauptet. Die funktionale Absicherung stützt sich auf die automatisierte
Test-Suite (siehe unten).

### Abschließende Testergebnisse

- TypeScript-Check (`npx tsc --noEmit`): erfolgreich.
- Vitest: 488 Tests in 44 Dateien bestanden.
- Playwright: 31 Tests bestanden.
- Zeitzonentests (F-010, F-011, Rechnungen, Format): 25 Tests je unter `TZ=UTC` und
  `TZ=Europe/Berlin` bestanden.
- Webpack-Produktions-Build (`npm run build:webpack`): erfolgreich.
- Isolierte Migration mit Bestandsdaten: alle Zeilen erhalten, `PRAGMA foreign_key_check` sauber.
- Reproduzierbare Neuinstallation gemäß `README.md` erfolgreich; Server bindet nur an `127.0.0.1`.

### Verbleibende technische Einschränkungen

- Idempotenzschutz nur prozesslokal (kein Neustart-/Mehrbenutzer-sicherer Schutz); bewusste
  Einschränkung des Prototyps.
- Keine Authentifizierung, keine Rollen/Rechte, keine produktive Mehrbenutzerfähigkeit; keine
  Freigabe für öffentlich erreichbaren Betrieb. Nur fiktive Daten zulässig.
- `npm run db:seed` ist destruktiv (ersetzt Veranstaltungen/Kunden/Dienstleister/Buchungen durch
  Beispieldaten); in `README.md` ausdrücklich gekennzeichnet.
- Formale Moodle-Abgabeanforderungen sind gesondert zu prüfen und hier nicht bewertet.
