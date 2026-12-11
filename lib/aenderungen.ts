import { prisma } from "./prisma";
import { formatCents } from "./money";
import { formatDate } from "./format";
import { VERANSTALTUNGSSTATUS, optionLabel } from "./options";

/**
 * Fachlogik zu Veranstaltungsänderungen (F-010).
 *
 * Nur wesentliche Felder erzeugen einen Verlaufseintrag: Teilnehmerzahl, Veranstaltungsdatum,
 * Ort, Auftragswert/Budget und Veranstaltungsstatus. Gewöhnliche Textkorrekturen (z. B. die
 * Bezeichnung) werden bewusst nicht protokolliert. Unveränderte Werte erzeugen keinen Eintrag.
 * Gleichzeitig geänderte Felder teilen sich eine gemeinsame `gruppe`.
 */

export type AenderungFeld = {
  art: string;
  feld: string;
  vorherWert: string | null;
  nachherWert: string | null;
};

export type VeranstaltungVergleich = {
  teilnehmerzahl: number | null;
  datum: Date | null;
  ort: string | null;
  budgetCent: number | null;
  veranstaltungsstatus: string;
};

/** Änderungsarten, die eine bewusste Prüfung betroffener Buchungen erfordern. */
export const PRUEFPFLICHTIGE_ARTEN = ["TEILNEHMERZAHL", "DATUM", "ORT", "AUFTRAGSWERT"] as const;

function datumGleich(a: Date | null, b: Date | null): boolean {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return a.getTime() === b.getTime();
}

function zahlOderNull(wert: number | null | undefined): number | null {
  return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
}

/** Ermittelt die wesentlichen, tatsächlich veränderten Felder zwischen zwei Ständen. */
export function vergleicheVeranstaltung(
  alt: VeranstaltungVergleich,
  neu: VeranstaltungVergleich,
): AenderungFeld[] {
  const aenderungen: AenderungFeld[] = [];

  const altTeilnehmer = zahlOderNull(alt.teilnehmerzahl);
  const neuTeilnehmer = zahlOderNull(neu.teilnehmerzahl);
  if (altTeilnehmer !== neuTeilnehmer) {
    aenderungen.push({
      art: "TEILNEHMERZAHL",
      feld: "teilnehmerzahl",
      vorherWert: altTeilnehmer === null ? null : String(altTeilnehmer),
      nachherWert: neuTeilnehmer === null ? null : String(neuTeilnehmer),
    });
  }

  if (!datumGleich(alt.datum, neu.datum)) {
    aenderungen.push({
      art: "DATUM",
      feld: "datum",
      vorherWert: alt.datum ? formatDate(alt.datum) : null,
      nachherWert: neu.datum ? formatDate(neu.datum) : null,
    });
  }

  const altOrt = (alt.ort ?? "").trim();
  const neuOrt = (neu.ort ?? "").trim();
  if (altOrt !== neuOrt) {
    aenderungen.push({
      art: "ORT",
      feld: "ort",
      vorherWert: altOrt || null,
      nachherWert: neuOrt || null,
    });
  }

  const altBudget = zahlOderNull(alt.budgetCent);
  const neuBudget = zahlOderNull(neu.budgetCent);
  if (altBudget !== neuBudget) {
    aenderungen.push({
      art: "AUFTRAGSWERT",
      feld: "budgetCent",
      vorherWert: altBudget === null ? null : formatCents(altBudget),
      nachherWert: neuBudget === null ? null : formatCents(neuBudget),
    });
  }

  if (alt.veranstaltungsstatus !== neu.veranstaltungsstatus) {
    aenderungen.push({
      art: "STATUS",
      feld: "veranstaltungsstatus",
      vorherWert: optionLabel(VERANSTALTUNGSSTATUS, alt.veranstaltungsstatus),
      nachherWert: optionLabel(VERANSTALTUNGSSTATUS, neu.veranstaltungsstatus),
    });
  }

  return aenderungen;
}

/** Erfordert mindestens eine der Änderungen eine Prüfung betroffener Buchungen? */
export function erfordertPruefung(aenderungen: AenderungFeld[]): boolean {
  return aenderungen.some((aenderung) => (PRUEFPFLICHTIGE_ARTEN as readonly string[]).includes(aenderung.art));
}

export type AenderungBuchungAnzeige = {
  id: string;
  buchungId: string;
  bearbeitungsstatus: string;
  notiz: string | null;
  dienstleister: string;
  leistung: string;
  buchungsstatus: string;
};

export type AenderungsZeile = {
  id: string;
  art: string;
  feld: string;
  vorherWert: string | null;
  nachherWert: string | null;
};

export type AenderungsGruppe = {
  gruppe: string;
  zeitpunkt: Date;
  grund: string | null;
  pruefungStatus: string;
  pruefungAm: Date | null;
  zeilen: AenderungsZeile[];
  buchungen: AenderungBuchungAnzeige[];
};

/** Gruppiert flache Änderungszeilen zu Gruppen (gemeinsame `gruppe`), neueste zuerst. */
export function gruppiereAenderungen(
  zeilen: Array<AenderungsZeile & { gruppe: string; zeitpunkt: Date; grund: string | null; pruefungStatus: string; pruefungAm: Date | null }>,
  buchungen: Array<AenderungBuchungAnzeige & { gruppe: string }>,
): AenderungsGruppe[] {
  const gruppen = new Map<string, AenderungsGruppe>();
  const sortiert = [...zeilen].sort((a, b) => {
    const diff = b.zeitpunkt.getTime() - a.zeitpunkt.getTime();
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });

  for (const zeile of sortiert) {
    let gruppe = gruppen.get(zeile.gruppe);
    if (!gruppe) {
      gruppe = {
        gruppe: zeile.gruppe,
        zeitpunkt: zeile.zeitpunkt,
        grund: zeile.grund,
        pruefungStatus: zeile.pruefungStatus,
        pruefungAm: zeile.pruefungAm,
        zeilen: [],
        buchungen: [],
      };
      gruppen.set(zeile.gruppe, gruppe);
    }
    gruppe.zeilen.push({
      id: zeile.id,
      art: zeile.art,
      feld: zeile.feld,
      vorherWert: zeile.vorherWert,
      nachherWert: zeile.nachherWert,
    });
  }

  for (const buchung of buchungen) {
    const gruppe = gruppen.get(buchung.gruppe);
    if (gruppe) gruppe.buchungen.push(buchung);
  }

  return [...gruppen.values()];
}

/** Lädt und gruppiert den Änderungsverlauf einer Veranstaltung. */
export async function ladeAenderungsverlauf(veranstaltungId: string): Promise<AenderungsGruppe[]> {
  const [zeilen, buchungen] = await Promise.all([
    prisma.veranstaltungAenderung.findMany({
      where: { veranstaltungId },
      select: {
        id: true,
        gruppe: true,
        art: true,
        feld: true,
        vorherWert: true,
        nachherWert: true,
        grund: true,
        pruefungStatus: true,
        pruefungAm: true,
        zeitpunkt: true,
      },
    }),
    prisma.aenderungBuchung.findMany({
      where: { buchung: { veranstaltungId } },
      select: {
        id: true,
        gruppe: true,
        buchungId: true,
        bearbeitungsstatus: true,
        notiz: true,
        buchung: {
          select: { leistung: true, status: true, dienstleister: { select: { firma: true } } },
        },
      },
    }),
  ]);

  return gruppiereAenderungen(
    zeilen,
    buchungen.map((buchung) => ({
      id: buchung.id,
      gruppe: buchung.gruppe,
      buchungId: buchung.buchungId,
      bearbeitungsstatus: buchung.bearbeitungsstatus,
      notiz: buchung.notiz,
      dienstleister: buchung.buchung.dienstleister.firma,
      leistung: buchung.buchung.leistung,
      buchungsstatus: buchung.buchung.status,
    })),
  );
}

/** Anzahl offener Änderungsprüfungen (Gruppen) aktiver Veranstaltungen. */
export async function zaehleOffeneAenderungspruefungen(): Promise<number> {
  const offene = await prisma.veranstaltungAenderung.findMany({
    where: { pruefungStatus: "OFFEN", veranstaltung: { veranstaltungsstatus: { not: "ABGESAGT" } } },
    select: { gruppe: true },
  });
  return new Set(offene.map((eintrag) => eintrag.gruppe)).size;
}
