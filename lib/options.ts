export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger" | "accent";

export type Option = { value: string; label: string; tone?: BadgeTone };

export const KUNDENTYPEN: Option[] = [
  { value: "Firma", label: "Firma" },
  { value: "Privatperson", label: "Privatperson" },
  { value: "Verein", label: "Verein" },
  { value: "Oeffentliche Stelle", label: "Öffentliche Stelle" },
];

export const ANGEBOTSSTATUS: Option[] = [
  { value: "OFFEN", label: "Offen", tone: "neutral" },
  { value: "VERSENDET", label: "Angebot versendet", tone: "info" },
  { value: "ANGENOMMEN", label: "Angenommen", tone: "success" },
  { value: "ABGELEHNT", label: "Abgelehnt", tone: "danger" },
];

export const VERANSTALTUNGSSTATUS: Option[] = [
  { value: "GEPLANT", label: "Geplant", tone: "neutral" },
  { value: "BESTAETIGT", label: "Bestätigt", tone: "success" },
  { value: "DURCHGEFUEHRT", label: "Durchgeführt", tone: "info" },
  { value: "ABGESAGT", label: "Abgesagt", tone: "danger" },
];

export const ANZAHLUNGSSTATUS: Option[] = [
  { value: "OFFEN", label: "Offen", tone: "neutral" },
  { value: "ANGEZAHLT", label: "Teilweise eingegangen", tone: "warning" },
  { value: "BEZAHLT", label: "Anzahlung vollständig eingegangen", tone: "success" },
];

export const VERANSTALTUNGSARTEN: Option[] = [
  { value: "Firmenveranstaltung", label: "Firmenveranstaltung" },
  { value: "Private Feier", label: "Private Feier" },
  { value: "Hochzeit", label: "Hochzeit" },
  { value: "Jubilaeum", label: "Jubiläum" },
  { value: "Weihnachtsfeier", label: "Weihnachtsfeier" },
  { value: "Sonstiges", label: "Sonstiges" },
];

// Startliste der Gewerke. Die verbindliche Liste liegt in der Tabelle Gewerk und kann
// dort spaeter erweitert werden; diese Werte dienen nur zum Anlegen (Seed).
export const GEWERKE_START = [
  "Catering",
  "Location",
  "Veranstaltungstechnik",
  "Servicepersonal",
  "Fotografie",
  "Videografie",
  "Dekoration",
  "Floristik",
  "Musik & Entertainment",
  "Moderation",
  "Security",
  "Transport & Logistik",
  "Sonstiges",
];

// Buchungsstatus laut SPEC.md. In F-002 sind nur die unverbindlichen Status erlaubt.
export const BUCHUNGSSTATUS: Option[] = [
  { value: "GEPLANT", label: "Geplant – noch nicht angefragt", tone: "neutral" },
  { value: "ANGEFRAGT", label: "Angefragt", tone: "neutral" },
  { value: "ZUGESAGT", label: "Zugesagt", tone: "info" },
  { value: "BESTAETIGT", label: "Bestätigt", tone: "success" },
  { value: "DURCHGEFUEHRT", label: "Durchgeführt", tone: "accent" },
  { value: "BEZAHLT", label: "Bezahlt", tone: "success" },
];

// Unverbindliche Status: geplante (noch nicht angefragte) Positionen, Anfragen und Zusagen.
// "GEPLANT" entsteht ausschliesslich durch die Uebernahme aus einer Veranstaltungsvorlage und
// belegt ausdruecklich KEINE Kontaktaufnahme. Eine Zusage ist ebenfalls keine verbindliche
// Buchung. Verbindliche Buchungen folgen mit F-003 (BR01).
export const UNVERBINDLICHE_BUCHUNGSSTATUS = ["GEPLANT", "ANGEFRAGT", "ZUGESAGT"] as const;
export const VERBINDLICHE_BUCHUNGSSTATUS = ["BESTAETIGT", "DURCHGEFUEHRT", "BEZAHLT"] as const;

export function istUnverbindlich(status: string | null | undefined): boolean {
  return (UNVERBINDLICHE_BUCHUNGSSTATUS as readonly string[]).includes(status ?? "");
}

export function unverbindlicheBuchungsstatus(): Option[] {
  return BUCHUNGSSTATUS.filter((option) => istUnverbindlich(option.value));
}

// Erlaubte Buchungsstatus-Wechsel. F-004 ergaenzt den reinen Fortschritt einer bereits
// verbindlichen Buchung (BESTAETIGT -> DURCHGEFUEHRT -> BEZAHLT). Diese Wechsel erhoehen die
// verbindlichen Kosten nicht und loesen daher keine erneute Budgetfreigabe aus. Eine
// Rueckstufung oder Absage/Storno ist weiterhin nicht vorgesehen (folgt mit F-010).
// Unveraenderte Status sind immer erlaubt (Bearbeiten von Leistung/geplanten Kosten).
export const BUCHUNGSSTATUS_WECHSEL: Record<string, string[]> = {
  // "GEPLANT" ist ein reiner Ausgangsstatus aus einer Vorlage. Eine Weiterentwicklung zu
  // "Angefragt" oder "Zugesagt" setzt eine tatsaechliche Kontaktaufnahme bzw. Zusage voraus.
  GEPLANT: ["GEPLANT", "ANGEFRAGT", "ZUGESAGT"],
  ANGEFRAGT: ["ANGEFRAGT", "ZUGESAGT", "BESTAETIGT"],
  ZUGESAGT: ["ANGEFRAGT", "ZUGESAGT", "BESTAETIGT"],
  BESTAETIGT: ["BESTAETIGT", "DURCHGEFUEHRT"],
  DURCHGEFUEHRT: ["DURCHGEFUEHRT", "BEZAHLT"],
  BEZAHLT: ["BEZAHLT"],
};

export function istStatusWechselErlaubt(von: string, nach: string): boolean {
  return (BUCHUNGSSTATUS_WECHSEL[von] ?? []).includes(nach);
}

// Bestaetigungsgrundlage laut BR02. Fuer die erstmalige verbindliche Bestaetigung ist nur
// der beidseitig unterschriebene Vertrag zulaessig. Die schriftliche Bestaetigung nennt
// BR02 ausschliesslich fuer Aenderungen; ob sie fuer die Erstbuchung genuegt, laesst die
// SPEC ausdruecklich offen und wird daher nicht zugelassen (Vertragsverwaltung: F-008).
export const BESTAETIGUNGSGRUNDLAGEN: Option[] = [
  { value: "VERTRAG_UNTERSCHRIEBEN", label: "Beidseitig unterschriebener Vertrag" },
];

export function istBestaetigungsgrundlageErlaubt(value: string | null | undefined): boolean {
  return BESTAETIGUNGSGRUNDLAGEN.some((option) => option.value === value);
}

export function zuverlaessigkeitLabel(wert: number | null | undefined): string {
  return wert ? `${wert} von 5` : "Nicht bewertet";
}

export const ZUVERLAESSIGKEIT_STUFEN = [1, 2, 3, 4, 5] as const;

export function findOption(options: Option[], value: string | null | undefined): Option | undefined {
  return options.find((option) => option.value === value);
}

export function optionLabel(options: Option[], value: string | null | undefined): string {
  return findOption(options, value)?.label ?? value ?? "—";
}

export function optionTone(options: Option[], value: string | null | undefined): BadgeTone {
  return findOption(options, value)?.tone ?? "neutral";
}

// --- F-008: Vertraege, Nachträge und Stornobedingungen ---

// Vertragsstatus. Bewusst getrennt vom Buchungs-, Veranstaltungs- und Anzahlungsstatus.
// Ein hochgeladenes Dokument erzeugt keinen Statuswechsel; UNTERSCHRIEBEN wird nur durch
// eine ausdrueckliche Serveraktion gesetzt.
export const VERTRAGSSTATUS: Option[] = [
  { value: "ENTWURF", label: "Entwurf", tone: "neutral" },
  { value: "UNTERSCHRIFT_AUSSTEHEND", label: "Unterschrift ausstehend", tone: "warning" },
  { value: "UNTERSCHRIEBEN", label: "Unterzeichnet", tone: "success" },
  { value: "ERSETZT", label: "Ersetzt", tone: "info" },
];

export function istGueltigerVertragsstatus(value: string | null | undefined): boolean {
  return VERTRAGSSTATUS.some((option) => option.value === value);
}

// Vertragsstatus, die einen Vertrag vor Loeschung schuetzen.
export const GESCHUETZTE_VERTRAGSSTATUS = ["UNTERSCHRIEBEN", "ERSETZT"] as const;

// Nachtragsstatus. Unverbindliche Nachträge sind bearbeitbar/loeschbar; verbindliche sind
// unveraenderlich und nur ueber einen neuen (dokumentierten) Nachtrag korrigierbar.
export const NACHTRAGSTATUS: Option[] = [
  { value: "UNVERBINDLICH", label: "Unverbindlich", tone: "neutral" },
  { value: "VERBINDLICH", label: "Verbindlich", tone: "success" },
];

export function istGueltigerNachtragsstatus(value: string | null | undefined): boolean {
  return NACHTRAGSTATUS.some((option) => option.value === value);
}

// Bestaetigungsgrundlagen fuer verbindliche Nachträge (BR02). Bei Aenderungen sind laut SPEC
// ein Nachtragsvertrag oder eine schriftliche Bestaetigung moeglich; eine muendliche Zusage
// reicht nicht. Fuer die erstmalige Buchung gilt weiterhin der beidseitig unterzeichnete Vertrag.
export const NACHTRAG_GRUNDLAGEN: Option[] = [
  { value: "NACHTRAGSVERTRAG", label: "Nachtragsvertrag", tone: "info" },
  { value: "SCHRIFTLICHE_BESTAETIGUNG", label: "Schriftliche Bestätigung", tone: "info" },
];

export function istNachtragsgrundlageErlaubt(value: string | null | undefined): boolean {
  return NACHTRAG_GRUNDLAGEN.some((option) => option.value === value);
}

// --- F-009: Rechnungen und Zahlungen ---

// Rechnungsrichtung: Ausgang (Kleist Event stellt dem Kunden) oder Eingang (Dienstleister
// stellt Kleist Event). Klar getrennt von Rechnungsart und Zahlungsstatus.
export const RECHNUNGSRICHTUNG: Option[] = [
  { value: "AUSGANG", label: "Ausgangsrechnung (an Kunde)", tone: "info" },
  { value: "EINGANG", label: "Eingangsrechnung (von Dienstleister)", tone: "neutral" },
];

export function istGueltigeRechnungsrichtung(value: string | null | undefined): boolean {
  return RECHNUNGSRICHTUNG.some((option) => option.value === value);
}

// Rechnungsart. Anzahlung und Rest sind Ausgangsrechnungen; Dienstleisterrechnung ist eine
// Eingangsrechnung zu genau einer Buchung.
export const RECHNUNGSART: Option[] = [
  { value: "ANZAHLUNG", label: "Anzahlungsrechnung", tone: "info" },
  { value: "REST", label: "Restrechnung", tone: "accent" },
  { value: "DIENSTLEISTER", label: "Dienstleisterrechnung", tone: "neutral" },
];

export function istGueltigeRechnungsart(value: string | null | undefined): boolean {
  return RECHNUNGSART.some((option) => option.value === value);
}

// Gespeicherter Rechnungslebenszyklus. Ein Entwurf ist unverbindlich und zaehlt nicht als
// Forderung/Verbindlichkeit. Der Zahlungsstatus wird separat abgeleitet.
export const RECHNUNGSSTATUS: Option[] = [
  { value: "ENTWURF", label: "Entwurf", tone: "neutral" },
  { value: "FESTGESCHRIEBEN", label: "Festgeschrieben", tone: "success" },
];

export function istGueltigerRechnungsstatus(value: string | null | undefined): boolean {
  return RECHNUNGSSTATUS.some((option) => option.value === value);
}

// Abgeleiteter Zahlungsstatus einer Rechnung (nicht gespeichert).
export const ZAHLUNGSSTATUS_OPTIONEN: Option[] = [
  { value: "OFFEN", label: "Offen", tone: "neutral" },
  { value: "TEILWEISE_BEZAHLT", label: "Teilweise bezahlt", tone: "warning" },
  { value: "BEZAHLT", label: "Bezahlt", tone: "success" },
  { value: "UEBERZAHLT", label: "Überzahlt", tone: "accent" },
];

// --- F-010: Veranstaltungsänderungen ---

// Art einer dokumentierten wesentlichen Änderung. "SONSTIGES" dient als Auffangkategorie.
export const AENDERUNGSARTEN: Option[] = [
  { value: "TEILNEHMERZAHL", label: "Teilnehmerzahl", tone: "info" },
  { value: "DATUM", label: "Veranstaltungsdatum", tone: "info" },
  { value: "ORT", label: "Veranstaltungsort", tone: "info" },
  { value: "AUFTRAGSWERT", label: "Auftragswert/Budget", tone: "info" },
  { value: "STATUS", label: "Status", tone: "neutral" },
  { value: "KUNDE", label: "Kunde", tone: "neutral" },
  { value: "SONSTIGES", label: "Sonstiges", tone: "neutral" },
];

// Bearbeitungsstand der Prüfung betroffener Buchungen je Änderung.
export const AENDERUNG_PRUEFSTATUS: Option[] = [
  { value: "OFFEN", label: "Prüfung offen", tone: "warning" },
  { value: "KEINE_ERFORDERLICH", label: "Keine Prüfung erforderlich", tone: "neutral" },
  { value: "BETROFFENE_DOKUMENTIERT", label: "Betroffene Buchungen dokumentiert", tone: "info" },
];

// Bearbeitungsstand je potenziell betroffener Buchung (technischer Vorschlag, keine
// bestätigte Kundenanforderung).
export const AENDERUNG_BUCHUNG_STATUS: Option[] = [
  { value: "PRUEFUNG_AUSSTEHEND", label: "Prüfung ausstehend", tone: "warning" },
  { value: "ANPASSUNG_ERFORDERLICH", label: "Anpassung erforderlich", tone: "danger" },
  { value: "KEINE_ANPASSUNG_ERFORDERLICH", label: "Keine Anpassung erforderlich", tone: "neutral" },
  { value: "ERLEDIGT", label: "Erledigt", tone: "success" },
];

// --- F-010: Stornierung ---

// Technische Schrittkennung der Stornierungscheckliste. Die Idempotenz beruht auf dieser
// stabilen Kennung (nicht auf der bearbeitbaren Aufgabenbezeichnung).
export const AUFGABE_KATEGORIE_STORNO = "STORNO";

export type StornoSchritt = { kennung: string; bezeichnung: string; beschreibung?: string };

export const STORNO_SCHRITTE: StornoSchritt[] = [
  { kennung: "KUNDENABSAGE_DOKUMENTIERT", bezeichnung: "Kundenabsage dokumentieren" },
  { kennung: "UNVERBINDLICHE_ANFRAGEN_GEPRUEFT", bezeichnung: "Unverbindliche Dienstleisteranfragen prüfen" },
  { kennung: "VERBINDLICHE_BUCHUNGEN_GEPRUEFT", bezeichnung: "Verbindliche Dienstleisterbuchungen prüfen" },
  { kennung: "VERTRAGSBEDINGUNGEN_GEPRUEFT", bezeichnung: "Vertragsbedingungen und Stornofristen prüfen" },
  { kennung: "DIENSTLEISTER_INFORMIERT", bezeichnung: "Dienstleister über die Absage informieren" },
  { kennung: "STORNOGESTEN_GEKLAERT", bezeichnung: "Tatsächliche Stornokosten klären" },
  { kennung: "OFFENE_DIENSTLEISTERRECHNUNGEN_GEPRUEFT", bezeichnung: "Offene Dienstleisterrechnungen prüfen" },
  { kennung: "ERHALTENE_KUNDENZAHLUNGEN_GEPRUEFT", bezeichnung: "Erhaltene Kundenzahlungen prüfen" },
  { kennung: "MOEGLICHE_RUECKZAHLUNGEN_GEKLAERT", bezeichnung: "Mögliche Rückzahlungen klären" },
  { kennung: "BEARBEITUNGSSTAND_DOKUMENTIERT", bezeichnung: "Abschließenden Bearbeitungsstand dokumentieren" },
];

// Dienstleisterbezogener Stornierungsbearbeitungsstand je Buchung eines Vorgangs.
// Der ursprüngliche Buchungsstatus bleibt unverändert erhalten (kein neuer Buchungsstatus).
export const STORNO_BUCHUNG_STATUS: Option[] = [
  { value: "PRUEFUNG_AUSSTEHEND", label: "Prüfung ausstehend", tone: "warning" },
  { value: "KONTAKTAUFNAHME_ERFORDERLICH", label: "Kontaktaufnahme erforderlich", tone: "info" },
  { value: "RUECKMELDUNG_AUSSTEHEND", label: "Rückmeldung ausstehend", tone: "warning" },
  { value: "STORNIERUNG_GEPRUEFT", label: "Stornierung geklärt", tone: "success" },
  { value: "KEINE_STORNIERUNG_ERFORDERLICH", label: "Keine Stornierung erforderlich", tone: "neutral" },
];

// Art/Richtung einer dokumentierten Storno-Position.
export const STORNO_POSITION_RICHTUNG: Option[] = [
  { value: "STORNOGEBUEHR_DIENSTLEISTER", label: "Stornogebühr an Dienstleister", tone: "danger" },
  { value: "RUECKZAHLUNG_KUNDE", label: "Rückzahlung an Kunde", tone: "warning" },
  { value: "SONSTIGES", label: "Sonstiges", tone: "neutral" },
];

// Bearbeitungsstand einer Storno-Position. "VEREINBART" belegt ausdrücklich KEINEN tatsächlichen
// Geldfluss (keine Rückerstattung, keine Gutschrift).
export const STORNO_POSITION_STATUS: Option[] = [
  { value: "UNGEPRUEFT", label: "Noch ungeklärt", tone: "warning" },
  { value: "GESCHAETZT", label: "Möglich / geschätzt", tone: "info" },
  { value: "VEREINBART", label: "Vereinbart", tone: "success" },
];

export function istGueltigerAenderungBuchungStatus(value: string | null | undefined): boolean {
  return AENDERUNG_BUCHUNG_STATUS.some((option) => option.value === value);
}

export function istGueltigerStornoBuchungStatus(value: string | null | undefined): boolean {
  return STORNO_BUCHUNG_STATUS.some((option) => option.value === value);
}

export function istGueltigeStornoPositionRichtung(value: string | null | undefined): boolean {
  return STORNO_POSITION_RICHTUNG.some((option) => option.value === value);
}

export function istGueltigerStornoPositionStatus(value: string | null | undefined): boolean {
  return STORNO_POSITION_STATUS.some((option) => option.value === value);
}
