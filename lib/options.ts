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
  { value: "ANGEFRAGT", label: "Angefragt", tone: "neutral" },
  { value: "ZUGESAGT", label: "Zugesagt", tone: "info" },
  { value: "BESTAETIGT", label: "Bestätigt", tone: "success" },
  { value: "DURCHGEFUEHRT", label: "Durchgeführt", tone: "accent" },
  { value: "BEZAHLT", label: "Bezahlt", tone: "success" },
];

// Unverbindliche Status: Anfragen und Zusagen. Eine Zusage ist ausdruecklich keine
// verbindliche Buchung. Verbindliche Buchungen folgen mit F-003 (BR01).
export const UNVERBINDLICHE_BUCHUNGSSTATUS = ["ANGEFRAGT", "ZUGESAGT"] as const;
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
