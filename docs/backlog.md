
# Backlog – Kleist Event

## Ziel

Schrittweise Entwicklung einer Eventmanagement-App auf Grundlage der SPEC.md. Die erste Phase konzentriert sich auf die Veranstaltungsplanung, Dienstleisterbuchungen und Budgetüberwachung.

## Features

| ID | Name | Phase | Status | BR/Entitäten |
|---|---|---|---|---|
| F-001 | Kunden und Veranstaltungen anlegen, bearbeiten und anzeigen | 1 | fertig | Kunde, Veranstaltung |
| F-002 | Dienstleister erfassen und unverbindlich für Veranstaltungen anfragen | 1 | fertig | BR01; Dienstleister, Veranstaltung, Buchung |
| F-003 | Anzahlung erfassen, Buchungen bestätigen und Statuswechsel dokumentieren | 1 | fertig | BR01, BR02; Veranstaltung, Buchung, Dienstleister |
| F-004 | Veranstaltungskosten überwachen, Budgetwarnungen anzeigen und Überschreitungen freigeben | 1 | fertig | BR03; Veranstaltung, Buchung |
| F-005 | Vendor-Cutoff überwachen und offene Buchungen bearbeiten | 1 | fertig | BR04; Veranstaltung, Buchung |
| F-006 | Veranstaltungsbezogene Aufgaben erstellen und erledigen | 2 | fertig | Veranstaltung, Aufgabe |
| F-007 | Veranstaltungstermine planen und anzeigen | 2 | fertig | Veranstaltung, Termin |
| F-008 | Verträge, Nachträge und Stornobedingungen verwalten | 3 | fertig | BR01–BR03; Buchung, Vertrag, Nachtrag, VertragDokument, StornoStufe |
| F-009 | Kunden- und Dienstleisterrechnungen sowie Zahlungen verwalten | 3 | fertig | BR01, BR05; Veranstaltung, Buchung, Rechnung, Zahlung |
| F-010 | Veranstaltungsänderungen und Stornierungen bearbeiten | 3 | fertig | BR01–BR05; Veranstaltung, Buchung, Vertrag, Nachtrag, StornoStufe, Rechnung, Zahlung, Aufgabe |
| F-011 | Kundenhistorie nutzen und wiederkehrende Veranstaltungen aus Vorlagen erstellen | 3 | fertig | BR01–BR05; Kunde, Veranstaltung, Buchung, Aufgabe, Termin, VeranstaltungVorlage |

## Entwicklungsphasen

- Phase 1: Kernanwendung mit Eventübersicht, Buchungen und Budgettracking.
- Phase 2: Erweiterung der operativen Veranstaltungsplanung.
- Phase 3: Vertragsverwaltung, Rechnungen, Stornierungen und Kundenhistorie.

## Arbeitsweise

- Pro Session wird nur ein Feature umgesetzt.
- Vor der Umsetzung wird ein Plan erstellt und vom Auftraggeber freigegeben.
- Die zugehörigen Business Rules werden durch Tests überprüft.
- Entscheidungen werden in docs/decisions.md dokumentiert.
- Offene Anforderungen aus der SPEC.md werden vor ihrer Umsetzung geklärt.
- Die SPEC.md darf nicht ohne Rückfrage verändert werden.
- Ein späterer Rechnungszugriff für den Ehemann bleibt bis zur Klärung der Berechtigungen zurückgestellt.
