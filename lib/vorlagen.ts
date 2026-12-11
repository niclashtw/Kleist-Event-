import { prisma } from "./prisma";
import { addDays, subtractDays } from "./format";
import { VENDOR_CUTOFF_TAGE } from "./cutoff";

/**
 * Fachlogik zu wiederverwendbaren Veranstaltungsvorlagen (F-011).
 *
 * Eine Vorlage ist ein eigenstaendiger Snapshot und KEINE echte Veranstaltung. Sie erzeugt
 * von sich aus keine Buchungen, Aufgaben, Termine, Rechnungen oder Zahlungsverpflichtungen.
 * Erst das ausdrueckliche Erstellen einer Veranstaltung aus einer Vorlage legt neue, unabhaengige
 * Datensaetze an. Alle Bezuege sind reine Planungsinformationen; Vertraege, Rechnungen, Zahlungen,
 * Anzahlungen, Budgetfreigaben, Risikoakzeptanzen, Stornierungen und Aenderungsverlaeufe werden
 * niemals uebernommen.
 */

/** Kennzeichnung uebernommener Termine als vorlaeufiger Planungsvorschlag (keine Vereinbarung). */
export const VORLAEUFIG_PRAEFIX = "Vorläufig: ";

/** Fachlicher Fehler einer Vorlagen-Aktion; wird im Formular am Feld angezeigt. */
export class VorlageFehler extends Error {
  constructor(
    public readonly feld: string,
    message: string,
  ) {
    super(message);
    this.name = "VorlageFehler";
  }
}

/** Neue Faelligkeit aus relativem Versatz zum Veranstaltungsdatum (null = keine Frist). */
export function berechneFaelligkeit(
  veranstaltungsdatum: Date | null | undefined,
  versatzTage: number | null | undefined,
): Date | null {
  if (veranstaltungsdatum === null || veranstaltungsdatum === undefined) return null;
  if (versatzTage === null || versatzTage === undefined || !Number.isFinite(versatzTage)) return null;
  return addDays(veranstaltungsdatum, versatzTage);
}

/** Neues Termindatum aus relativem Versatz zum Veranstaltungsdatum. */
export function berechneTerminDatum(veranstaltungsdatum: Date, versatzTage: number): Date {
  return addDays(veranstaltungsdatum, versatzTage);
}

/** Menschliche Beschreibung eines relativen Versatzes (z. B. "-14 Tage zum Event"). */
export function formatVersatz(versatzTage: number | null | undefined): string {
  if (versatzTage === null || versatzTage === undefined || !Number.isFinite(versatzTage)) {
    return "ohne Frist";
  }
  if (versatzTage === 0) return "am Veranstaltungstag";
  const richtung = versatzTage < 0 ? "vor dem Event" : "nach dem Event";
  return `${Math.abs(versatzTage)} Tage ${richtung}`;
}

export type VorlagenElemente = {
  dienstleister: number;
  aufgaben: number;
  termine: number;
  gesamt: number;
};

/**
 * Wählt die aus einer Veranstaltung übernehmbaren Aufgaben: nur gewöhnliche Aufgaben.
 * Stornierungsaufgaben/-checklisten aus F-010 (kategorie "STORNO" oder an einen Vorgang
 * gebunden) werden nie als Vorlage übernommen.
 */
export function uebernehmbareAufgaben<
  T extends { kategorie?: string | null; stornoVorgangId?: string | null },
>(aufgaben: T[]): T[] {
  return aufgaben.filter((aufgabe) => aufgabe.kategorie !== "STORNO" && !aufgabe.stornoVorgangId);
}

/** Zaehlt die enthaltenen Planungselemente einer Vorlage (fuer die Uebersichtskarte). */
export function zaehleVorlagenElemente(vorlage: {
  dienstleister: unknown[];
  aufgaben: unknown[];
  termine: unknown[];
}): VorlagenElemente {
  const dienstleister = vorlage.dienstleister.length;
  const aufgaben = vorlage.aufgaben.length;
  const termine = vorlage.termine.length;
  return { dienstleister, aufgaben, termine, gesamt: dienstleister + aufgaben + termine };
}

export type AusVorlageDienstleister = { vorlageDienstleisterId: string; dienstleisterId: string | null };

export type AusVorlageInput = {
  vorlageId: string;
  kundeId: string;
  bezeichnung: string;
  datum: Date;
  teilnehmerzahl: number | null;
  ort: string | null;
  budgetCent: number | null;
  dienstleisterPositionen: AusVorlageDienstleister[];
  aufgabeIds: string[];
  terminIds: string[];
};

/**
 * Erstellt transaktional eine neue Veranstaltung aus einer Vorlage. Alle Datensaetze erhalten
 * eigene IDs und sind vollstaendig unabhaengig von Vorlage und Ursprungsveranstaltung. Es werden
 * ausschliesslich Planungsinformationen uebernommen; historische Verpflichtungen bleiben aussen vor.
 * Neue Aufgaben sind stets unerledigt, uebernommene Termine werden als vorlaeufig gekennzeichnet.
 */
export async function erstelleVeranstaltungAusVorlage(input: AusVorlageInput): Promise<{ veranstaltungId: string }> {
  const vorlage = await prisma.veranstaltungVorlage.findUnique({
    where: { id: input.vorlageId },
    include: { dienstleister: true, aufgaben: true, termine: true },
  });
  if (!vorlage) throw new VorlageFehler("vorlageId", "Die Vorlage existiert nicht mehr.");

  // Kundenbezogene Vorlagen duerfen ausschliesslich fuer den zugeordneten Kunden verwendet werden.
  if (vorlage.kundeId && vorlage.kundeId !== input.kundeId) {
    throw new VorlageFehler("kundeId", "Diese Vorlage ist einem anderen Kunden zugeordnet und darf hierfür nicht verwendet werden.");
  }

  const dienstleisterById = new Map(vorlage.dienstleister.map((eintrag) => [eintrag.id, eintrag]));
  const aufgabeById = new Map(vorlage.aufgaben.map((eintrag) => [eintrag.id, eintrag]));
  const terminById = new Map(vorlage.termine.map((eintrag) => [eintrag.id, eintrag]));

  // Zuordnungen serverseitig pruefen: nur Positionen der geladenen Vorlage, Dienstleister muss existieren.
  for (const position of input.dienstleisterPositionen) {
    if (!dienstleisterById.has(position.vorlageDienstleisterId)) {
      throw new VorlageFehler("dienstleister", "Eine übernommene Dienstleisterposition gehört nicht zu dieser Vorlage.");
    }
    if (!position.dienstleisterId) {
      throw new VorlageFehler(
        "dienstleister",
        "Bitte für jede übernommene Dienstleisterposition einen Dienstleister auswählen oder die Position überspringen.",
      );
    }
  }
  for (const id of input.aufgabeIds) {
    if (!aufgabeById.has(id)) throw new VorlageFehler("aufgaben", "Eine übernommene Aufgabe gehört nicht zu dieser Vorlage.");
  }
  for (const id of input.terminIds) {
    if (!terminById.has(id)) throw new VorlageFehler("termine", "Ein übernommener Termin gehört nicht zu dieser Vorlage.");
  }

  const dienstleisterIds = [...new Set(input.dienstleisterPositionen.map((p) => p.dienstleisterId).filter((id): id is string => Boolean(id)))];
  const vorhandene = await prisma.dienstleister.findMany({
    where: { id: { in: dienstleisterIds } },
    select: { id: true },
  });
  const vorhandenSet = new Set(vorhandene.map((eintrag) => eintrag.id));
  for (const id of dienstleisterIds) {
    if (!vorhandenSet.has(id)) {
      throw new VorlageFehler("dienstleister", "Ein ausgewählter Dienstleister existiert nicht mehr. Bitte einen anderen wählen.");
    }
  }

  const vendorCutoff = subtractDays(input.datum, VENDOR_CUTOFF_TAGE);

  return prisma.$transaction(async (tx) => {
    const veranstaltung = await tx.veranstaltung.create({
      data: {
        bezeichnung: input.bezeichnung,
        art: vorlage.art ?? null,
        datum: input.datum,
        ort: input.ort ?? vorlage.typischerOrt ?? null,
        teilnehmerzahl: input.teilnehmerzahl ?? vorlage.typischeTeilnehmerzahl ?? null,
        budgetCent: input.budgetCent ?? vorlage.budgetRichtwertCent ?? null,
        angebotsstatus: "OFFEN",
        veranstaltungsstatus: "GEPLANT",
        anzahlungsstatus: "OFFEN",
        vendorCutoff,
        kundeId: input.kundeId,
      },
    });

    for (const position of input.dienstleisterPositionen) {
      const quelle = dienstleisterById.get(position.vorlageDienstleisterId)!;
      await tx.buchung.create({
        data: {
          leistung: quelle.leistung,
          geplantCent: quelle.richtwertCent ?? null,
          status: "GEPLANT",
          veranstaltungId: veranstaltung.id,
          dienstleisterId: position.dienstleisterId!,
          statusHistorie: { create: { status: "GEPLANT", notiz: "Aus Veranstaltungsvorlage übernommen (unverbindlich)." } },
        },
      });
    }

    for (const id of input.aufgabeIds) {
      const quelle = aufgabeById.get(id)!;
      await tx.aufgabe.create({
        data: {
          bezeichnung: quelle.bezeichnung,
          beschreibung: quelle.beschreibung ?? null,
          erledigt: false,
          faelligkeit: berechneFaelligkeit(input.datum, quelle.faelligkeitVersatzTage),
          veranstaltungId: veranstaltung.id,
        },
      });
    }

    for (const id of input.terminIds) {
      const quelle = terminById.get(id)!;
      await tx.termin.create({
        data: {
          bezeichnung: quelle.bezeichnung.startsWith(VORLAEUFIG_PRAEFIX)
            ? quelle.bezeichnung
            : `${VORLAEUFIG_PRAEFIX}${quelle.bezeichnung}`,
          beschreibung: quelle.beschreibung ?? null,
          datum: berechneTerminDatum(input.datum, quelle.datumVersatzTage),
          beginnMinuten: quelle.beginnMinuten,
          endeMinuten: quelle.endeMinuten ?? null,
          endeTagesversatz: quelle.endeTagesversatz,
          ort: quelle.ort ?? null,
          veranstaltungId: veranstaltung.id,
        },
      });
    }

    return { veranstaltungId: veranstaltung.id };
  });
}
