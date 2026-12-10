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
  { value: "ANGEZAHLT", label: "Angezahlt", tone: "warning" },
  { value: "BEZAHLT", label: "Bezahlt", tone: "success" },
];

export const VERANSTALTUNGSARTEN: Option[] = [
  { value: "Firmenveranstaltung", label: "Firmenveranstaltung" },
  { value: "Private Feier", label: "Private Feier" },
  { value: "Hochzeit", label: "Hochzeit" },
  { value: "Jubilaeum", label: "Jubiläum" },
  { value: "Weihnachtsfeier", label: "Weihnachtsfeier" },
  { value: "Sonstiges", label: "Sonstiges" },
];

export function findOption(options: Option[], value: string | null | undefined): Option | undefined {
  return options.find((option) => option.value === value);
}

export function optionLabel(options: Option[], value: string | null | undefined): string {
  return findOption(options, value)?.label ?? value ?? "—";
}

export function optionTone(options: Option[], value: string | null | undefined): BadgeTone {
  return findOption(options, value)?.tone ?? "neutral";
}
