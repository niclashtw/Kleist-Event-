import { prisma } from "@/lib/prisma";

/**
 * Setzt die Testdatenbank in eine leere, FK-konforme Ausgangslage zurueck.
 *
 * Die Reihenfolge loescht Kinder vor Eltern, damit die datenbankseitigen
 * `onDelete: Restrict`-Regeln (FINAL-QA-01) eingehalten werden. Der Zyklus
 * zwischen Buchung und Vertrag (Buchung.bestaetigenderVertragId <-> Vertrag.buchungId)
 * wird aufgeloest, indem bestaetigenderVertragId zuvor genullt wird.
 *
 * Reine Testinfrastruktur: prueft keine Fachlogik, sondern leert nur Tabellen.
 */
export async function leereDatenbank() {
  await prisma.stornoPositionEreignis.deleteMany();
  await prisma.stornoPosition.deleteMany();
  await prisma.stornoBuchung.deleteMany();
  await prisma.stornoVorgang.deleteMany();
  await prisma.aenderungBuchung.deleteMany();
  await prisma.veranstaltungAenderung.deleteMany();
  await prisma.zahlungEreignis.deleteMany();
  await prisma.zahlung.deleteMany();
  await prisma.rechnungDokument.deleteMany();
  await prisma.rechnungEreignis.deleteMany();
  await prisma.anzahlung.updateMany({ data: { rechnungId: null } });
  await prisma.rechnung.deleteMany();
  await prisma.anzahlungEreignis.deleteMany();
  await prisma.anzahlung.deleteMany();
  await prisma.buchung.updateMany({ data: { bestaetigenderVertragId: null } });
  await prisma.budgetFreigabe.deleteMany();
  await prisma.risikoakzeptanz.deleteMany();
  await prisma.vertragDokument.deleteMany();
  await prisma.nachtrag.deleteMany();
  await prisma.stornoStufe.deleteMany();
  await prisma.vertrag.deleteMany();
  await prisma.buchungStatusEreignis.deleteMany();
  await prisma.buchung.deleteMany();
  await prisma.aufgabe.deleteMany();
  await prisma.termin.deleteMany();
  await prisma.veranstaltung.deleteMany();
  await prisma.vorlageDienstleister.deleteMany();
  await prisma.vorlageAufgabe.deleteMany();
  await prisma.vorlageTermin.deleteMany();
  await prisma.veranstaltungVorlage.deleteMany();
  await prisma.kunde.deleteMany();
  await prisma.dienstleister.deleteMany();
  await prisma.gewerk.deleteMany();
}

/**
 * Legt einen beidseitig unterzeichneten Vertrag mit hinterlegter Unterlage fuer eine Buchung an.
 * Entspricht der in F-008/B-6 geforderten Vertragsgrundlage fuer verbindliche Bestaetigungen.
 */
export async function erstelleUnterzeichnetenVertrag(buchungId: string, bezeichnung = "Signierter Vertrag") {
  const vertrag = await prisma.vertrag.create({
    data: {
      bezeichnung,
      buchungId,
      status: "UNTERSCHRIEBEN",
      unterzeichnungsdatum: new Date("2026-01-01T00:00:00Z"),
    },
  });
  await prisma.vertragDokument.create({
    data: {
      vertragId: vertrag.id,
      dateiname: "vertrag.pdf",
      mimeTyp: "application/pdf",
      groesseBytes: 10,
    },
  });
  return vertrag;
}
