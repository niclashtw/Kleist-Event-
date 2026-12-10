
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

## Weitere Entscheidungen

Weitere fachliche und technische Entscheidungen werden während der Entwicklung mit Datum und Begründung ergänzt.
