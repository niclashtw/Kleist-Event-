# SPEC.md – Kleist Event

## Unternehmenskontext und Ziel
Kleist Event ist eine inhabergeführte Eventagentur mit etwa 30–40 Veranstaltungen pro Jahr. Sabine Kleist organisiert Firmenveranstaltungen und private Feiern. Ihr Mann unterstützt die Buchhaltung. Informationen liegen bisher verteilt in Excel, E-Mails, Kalendern und Notizen. Die Anwendung soll Veranstaltungen, Dienstleisterbuchungen und Kosten zentral verwalten.

## Entitäten
Die IDs und nicht ausdrücklich genannten Verwaltungsfelder sind Modellierungsvorschläge.

| Entität | Attribute | Nachrichten |
|---|---|---|
| Kunde | Kunden-ID, Name/Firma, Ansprechpartner, Kundentyp, Telefon, E-Mail, Stammkundenstatus, Präferenzen, Erfahrungsnotizen | 11, 15 |
| Veranstaltung | Event-ID, Bezeichnung, Art, Datum, Ort, Teilnehmerzahl, Budget, Angebotsstatus, Veranstaltungsstatus, Anzahlungsstatus, Vendor-Cutoff | 1, 3–6, 13–17 |
| Dienstleister | Dienstleister-ID, Firma, Ansprechpartner, Telefon, E-Mail, Gewerke (mehrere möglich), Zuverlässigkeitsbewertung | 2, 9 |
| Buchung | Buchungs-ID, Leistung, geplanter Betrag, bestätigter Betrag, Status, Statushistorie mit Zeitpunkten, Änderungsinformationen | 2–6, 14, 17–19 |
| Vertrag | Vertrags-ID, Dokument, Betrag, Bestätigungsdatum, Stornobedingungen, Fristen, Gebühren | 2, 4–6, 18–19 |
| Rechnung | Rechnungs-ID, Richtung (ein-/ausgehend), Art (Anzahlung/Rest/Dienstleister), Betrag, Rechnungsdatum, Fälligkeit, Zahlungsstatus, Zahlungsdatum | 10, 16, 18 |
| Termin | Termin-ID, Art, Datum, Uhrzeit, Beschreibung | 12, 20 |
| Aufgabe | Aufgaben-ID, Bezeichnung, Beschreibung, Erledigungsstatus, Frist | 1, 20 |

## Beziehungen
Die Mindest- und Höchstkardinalitäten sind teilweise Modellierungsannahmen.

| Beziehung | Kardinalität |
|---|---|
| Kunde beauftragt Veranstaltung | 1:n; Kunde 0..n Veranstaltungen, Veranstaltung 1 Kunde |
| Veranstaltung enthält Buchung | 1:n; Veranstaltung 0..n Buchungen, Buchung 1 Veranstaltung |
| Dienstleister erhält Buchung | 1:n; Dienstleister 0..n Buchungen, Buchung 1 Dienstleister |
| Veranstaltung beauftragt Dienstleister über Buchung | n:m; auf beiden Seiten 0..n; abgeleitet aus den beiden vorherigen Beziehungen |
| Buchung besitzt Vertrag | 1:n; Buchung 0..n Verträge, Vertrag 1 Buchung |
| Veranstaltung umfasst Rechnung | 1:n; Veranstaltung 0..n Rechnungen, Rechnung 1 Veranstaltung |
| Buchung verursacht Dienstleisterrechnung | 1:n; Buchung 0..n Rechnungen, Rechnung 0..1 Buchung |
| Veranstaltung umfasst Termin | 1:n; Veranstaltung 0..n Termine, Termin 1 Veranstaltung |
| Veranstaltung umfasst Aufgabe | 1:n; Veranstaltung 0..n Aufgaben, Aufgabe 1 Veranstaltung |

## Business Rules

### BR01 – Anzahlung (Nachrichten 5, 6, 16)
Erst nach Eingang von 30 % des Auftragswerts darf eine Veranstaltung verbindlich bestätigt werden. Vorher sind unverbindliche Anfragen, Reservierungsoptionen und Verhandlungen erlaubt, jedoch keine verbindlichen Dienstleisterbuchungen oder Dienstleisteranzahlungen.

### BR02 – Buchungsverbindlichkeit (Nachrichten 2, 14, 19)
Eine mündliche Zusage reicht nicht für eine verbindliche Bestätigung. Im regulären Ablauf verlangt Sabine einen beidseitig unterschriebenen Vertrag. Bei Änderungen sind je nach Dienstleister Nachtragsverträge oder schriftliche Bestätigungen möglich. Ob eine schriftliche Bestätigung auch für die erstmalige verbindliche Buchung genügt, bleibt offen.

### BR03 – Budgetüberwachung (Nachrichten 8, 17)
Ab 85 % Budgetauslastung durch verbindlich bestätigte Buchungskosten erfolgt eine Warnung. Über 100 % ist Sabines ausdrückliche Freigabe erforderlich. Durchgeführte und bezahlte verbindliche Buchungen werden weiterhin berücksichtigt, ohne Kosten doppelt zu zählen. Unverbindliche Anfragen werden getrennt als Prognose betrachtet.

### BR04 – Vendor-Cutoff (Nachrichten 13, 14)
21 Tage vor der Veranstaltung sollen alle benötigten Dienstleister verbindlich bestätigt sein. Bei näher rückender Frist und unbestätigten Buchungen erfolgt eine Warnung. Sabine entscheidet bei offenen Buchungen über Ersatz oder bewusste Risikoakzeptanz.

### BR05 – Restrechnung (Nachricht 16)
Die Restrechnung über 70 % des Auftragswerts wird spätestens 14 Tage vor der Veranstaltung versendet. Der tatsächliche Zahlungstermin ist nicht abschließend geklärt.

## Weitere fachliche Anforderungen
- Buchungsstatus: angefragt, zugesagt, bestätigt, durchgeführt, bezahlt. Statuswechsel mit Zeitpunkt nachvollziehbar dokumentieren (19).
- Geplante, bestätigte und bezahlte Kosten getrennt darstellen (3, 17).
- Änderungen der Teilnehmerzahl oder Leistung sollen betroffene Buchungen und Kosten erkennbar machen (4, 19).
- Bei Absagen verbindliche Buchungen, Vertragsbedingungen, Kundenzahlungen und offene Dienstleisterrechnungen übersichtlich darstellen; Storno-Checkliste unterstützen (5, 18).
- Kundenhistorie, wiederkehrende Kunden und Präferenzen berücksichtigen (15).
- Termine und Aufgaben einer Veranstaltung zuordnen (12, 20).

## Widersprüche
### W01 – Beginn der Buchungen (1, 5, 6)
Zunächst beginnt die Dienstleisterplanung nach Angebotsannahme. Später wird die Anzahlung als Voraussetzung genannt. Auflösung: Unverbindliche Planung ist vor der Anzahlung erlaubt; verbindliche Buchungen erst danach.

### W02 – Nutzerkreis (7, 10, 11)
Zunächst ist Sabine die einzige Nutzerin. Später wird ein möglicher Zugriff ihres Mannes auf Rechnungen angesprochen. Auflösung: V1 ausschließlich Sabine; später gegebenenfalls eingeschränkter Zugriff für ihren Mann auf den Rechnungsbereich.

## Neue Anforderung aus Meeting 2
NA01 – Vendor-Cutoff-Überwachung (13, 14): Aus der Zukunftsfrage ergibt sich die Überwachung der Bestätigungsfrist für Dienstleister. Die Anwendung zeigt den Cutoff je Veranstaltung und warnt bei noch unbestätigten Buchungen. Die Frist beträgt 21 Tage vor dem Event.

## Prioritäten
### V1 – ausdrücklich priorisiert (20)
- Eventliste mit Dienstleistern und Buchungsstatus.
- Budgettracking mit 85-Prozent-Warnung.

### V1 – vorgeschlagene Ergänzungen
- Grundlegende Kunden- und Dienstleisterdaten, Anzahlungsprüfung, Budgetfreigabe, Vendor-Cutoff und Statushistorie. Die genaue Priorisierung dieser Ergänzungen ist nicht ausdrücklich bestätigt.
- Aufgabenliste und Terminübersicht als nachrangige Erweiterungen; Sabine bezeichnet beide als wichtig, aber weniger dringend.

### V2 und später
- Vertrags- und Rechnungsablage sowie Veranstaltungsvorlagen (20).
- Eingeschränkter Rechnungszugriff für den Ehemann (11).
- Erweiterte Kundenakte und Storno-Checkliste (vorgeschlagene spätere Einordnung).

## Offene Fragen
- Wann genau vor dem Vendor-Cutoff soll gewarnt werden?
- Ab wann soll ein Hinweis unterhalb der 85-Prozent-Schwelle erfolgen?
- Wie werden abgelehnte und stornierte Buchungen abgebildet?
- Genügt bei Erstbuchungen ausnahmsweise eine schriftliche Bestätigung ohne unterschriebenen Vertrag?
- Sind Teilzahlungen oder Sammelrechnungen möglich?
- Wie werden Stornogebühren und Rückerstattungen im Budget berücksichtigt?
- Wann muss die Restzahlung eingehen?
- Welche Berechtigungen erhält der Ehemann später genau?
- Werden Beträge netto oder brutto geführt?
- Wie werden sensible Kundeninformationen datenschutzkonform behandelt?
- Welche Aufgabenstatus und Fristen werden benötigt?
- Wie werden Absagezeitpunkte dokumentiert und wie wird die Statushistorie priorisiert?
- Sind die angenommenen Mindest- und Höchstkardinalitäten zutreffend?
