import { beforeEach, describe, expect, it, vi } from "vitest";

class RedirectError extends Error {
  constructor(public readonly url: string) {
    super(`redirect:${url}`);
  }
}

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new RedirectError(url);
  },
}));

import { prisma } from "@/lib/prisma";
import {
  createVorlage,
  updateVorlage,
  deleteVorlage,
  createVeranstaltungAusVorlage,
} from "@/app/veranstaltungen/vorlagen-actions";
import { deleteKunde } from "@/app/kunden/actions";
import { updateBuchung } from "@/app/buchungen/actions";
import { emptyFormState } from "@/lib/forms";
import { VORLAEUFIG_PRAEFIX } from "@/lib/vorlagen";
import { formatDate, subtractDays } from "@/lib/format";

function formData(fields: Record<string, string | string[]>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) value.forEach((eintrag) => data.append(key, eintrag));
    else data.set(key, value);
  }
  return data;
}

async function leereDatenbank() {
  await prisma.vorlageDienstleister.deleteMany();
  await prisma.vorlageAufgabe.deleteMany();
  await prisma.vorlageTermin.deleteMany();
  await prisma.veranstaltungVorlage.deleteMany();
  await prisma.aufgabe.deleteMany();
  await prisma.anzahlungEreignis.deleteMany();
  await prisma.anzahlung.deleteMany();
  await prisma.risikoakzeptanz.deleteMany();
  await prisma.buchungStatusEreignis.deleteMany();
  await prisma.buchung.deleteMany();
  await prisma.termin.deleteMany();
  await prisma.veranstaltung.deleteMany();
  await prisma.kunde.deleteMany();
  await prisma.dienstleister.deleteMany();
  await prisma.gewerk.deleteMany();
}

const POSITIONEN = JSON.stringify({
  dienstleister: [{ leistung: "Abendbuffet", dienstleisterId: "", richtwert: "5000,00", gewerk: "Catering" }],
  aufgaben: [{ bezeichnung: "Menü abstimmen", beschreibung: "", faelligkeitVersatzTage: "-14" }],
  termine: [{ bezeichnung: "Besichtigung", beschreibung: "", datumVersatzTage: "-30", beginn: "10:00", ende: "11:00", ort: "Location" }],
});

describe("F-011 Vorlagen-Actions", () => {
  beforeEach(leereDatenbank);

  it("erstellt eine allgemeine Vorlage ohne Veranstaltung", async () => {
    await expect(
      createVorlage(emptyFormState, formData({ name: "Firmen-Weihnachtsfeier", art: "Weihnachtsfeier", typischeTeilnehmerzahl: "120", budgetRichtwert: "25000,00", positionen: POSITIONEN })),
    ).rejects.toThrow(/redirect:\/veranstaltungen\/vorlagen\//);

    const vorlage = await prisma.veranstaltungVorlage.findFirstOrThrow({
      include: { dienstleister: true, aufgaben: true, termine: true },
    });
    expect(vorlage.kundeId).toBeNull();
    expect(vorlage.budgetRichtwertCent).toBe(2_500_000);
    expect(vorlage.dienstleister).toHaveLength(1);
    expect(vorlage.aufgaben[0].faelligkeitVersatzTage).toBe(-14);
    expect(vorlage.termine[0].datumVersatzTage).toBe(-30);
    // Eine Vorlage erzeugt keine echten Buchungen/Aufgaben/Termine.
    expect(await prisma.buchung.count()).toBe(0);
    expect(await prisma.aufgabe.count()).toBe(0);
    expect(await prisma.termin.count()).toBe(0);
  });

  it("erstellt eine kundenbezogene Vorlage", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "TechCorp" } });
    await expect(
      createVorlage(emptyFormState, formData({ name: "TechCorp Kick-off", kundeId: kunde.id, positionen: POSITIONEN })),
    ).rejects.toThrow(/redirect:/);

    const vorlage = await prisma.veranstaltungVorlage.findFirstOrThrow();
    expect(vorlage.kundeId).toBe(kunde.id);
  });

  it("bearbeitet eine Vorlage und ersetzt die Positionen", async () => {
    await createVorlage(emptyFormState, formData({ name: "Sommerfest", positionen: POSITIONEN })).catch(() => {});
    const vorlage = await prisma.veranstaltungVorlage.findFirstOrThrow();

    await expect(
      updateVorlage(
        vorlage.id,
        emptyFormState,
        formData({ name: "Sommerfest 2.0", positionen: JSON.stringify({ dienstleister: [], aufgaben: [{ bezeichnung: "Neu", beschreibung: "", faelligkeitVersatzTage: "0" }], termine: [] }) }),
      ),
    ).rejects.toThrow(/redirect:/);

    const aktualisiert = await prisma.veranstaltungVorlage.findUniqueOrThrow({
      where: { id: vorlage.id },
      include: { dienstleister: true, aufgaben: true },
    });
    expect(aktualisiert.name).toBe("Sommerfest 2.0");
    expect(aktualisiert.dienstleister).toHaveLength(0);
    expect(aktualisiert.aufgaben).toHaveLength(1);
  });

  it("löscht eine Vorlage samt Positionen, ohne Veranstaltungen zu verändern", async () => {
    await createVorlage(emptyFormState, formData({ name: "Kick-off", positionen: POSITIONEN })).catch(() => {});
    const vorlage = await prisma.veranstaltungVorlage.findFirstOrThrow();
    const kunde = await prisma.kunde.create({ data: { name: "Bestandskunde" } });
    const veranstaltung = await prisma.veranstaltung.create({ data: { bezeichnung: "Bestehend", kundeId: kunde.id } });

    await expect(deleteVorlage(formData({ id: vorlage.id }))).rejects.toThrow("redirect:/veranstaltungen");

    expect(await prisma.veranstaltungVorlage.count()).toBe(0);
    expect(await prisma.vorlageDienstleister.count()).toBe(0);
    expect(await prisma.veranstaltung.count({ where: { id: veranstaltung.id } })).toBe(1);
  });

  it("erstellt transaktional eine neue Veranstaltung aus einer Vorlage (ohne historische Verpflichtungen)", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "TechCorp" } });
    const dl = await prisma.dienstleister.create({ data: { firma: "Tafelwerk" } });
    const vorlage = await prisma.veranstaltungVorlage.create({
      data: {
        name: "Weihnachtsfeier",
        art: "Weihnachtsfeier",
        typischeTeilnehmerzahl: 100,
        budgetRichtwertCent: 1_000_000,
        kundeId: kunde.id,
        dienstleister: { create: [{ leistung: "Buffet", richtwertCent: 400_000, dienstleisterId: dl.id, dienstleisterFirma: "Tafelwerk" }] },
        aufgaben: { create: [{ bezeichnung: "Menü abstimmen", faelligkeitVersatzTage: -14 }] },
        termine: { create: [{ bezeichnung: "Besichtigung", datumVersatzTage: -30, beginnMinuten: 600 }] },
      },
      include: { dienstleister: true, aufgaben: true, termine: true },
    });

    await expect(
      createVeranstaltungAusVorlage(
        emptyFormState,
        formData({
          vorlageId: vorlage.id,
          kundeId: kunde.id,
          bezeichnung: "Weihnachtsfeier 2027",
          datum: "2027-12-15",
          teilnehmerzahl: "110",
          ort: "Festsaal",
          budget: "12000,00",
          formToken: "token-1",
          dienstleisterPosition: `${vorlage.dienstleister[0].id}|${dl.id}`,
          aufgabeId: vorlage.aufgaben[0].id,
          terminId: vorlage.termine[0].id,
        }),
      ),
    ).rejects.toThrow(/redirect:\/veranstaltungen\//);

    const neu = await prisma.veranstaltung.findFirstOrThrow({
      where: { bezeichnung: "Weihnachtsfeier 2027" },
      include: { buchungen: true, aufgaben: true, termine: true },
    });
    expect(neu.veranstaltungsstatus).toBe("GEPLANT");
    expect(neu.angebotsstatus).toBe("OFFEN");
    expect(neu.anzahlungsstatus).toBe("OFFEN");
    expect(neu.kundeId).toBe(kunde.id);
    expect(neu.id).not.toBe(vorlage.id);
    expect(formatDate(neu.vendorCutoff)).toBe(formatDate(subtractDays(new Date(Date.UTC(2027, 11, 15)), 21)));

    // Neue Buchung ist unverbindlich geplant, nicht angefragt; eigene ID.
    expect(neu.buchungen).toHaveLength(1);
    expect(neu.buchungen[0].status).toBe("GEPLANT");
    expect(neu.buchungen[0].id).not.toBe(vorlage.dienstleister[0].id);

    // Aufgaben unerledigt, Frist neu berechnet.
    expect(neu.aufgaben[0].erledigt).toBe(false);
    expect(neu.aufgaben[0].erledigtAm).toBeNull();
    expect(formatDate(neu.aufgaben[0].faelligkeit)).toBe("01.12.2027");

    // Termin vorläufig gekennzeichnet und neu datiert.
    expect(neu.termine[0].bezeichnung.startsWith(VORLAEUFIG_PRAEFIX)).toBe(true);
    expect(formatDate(neu.termine[0].datum)).toBe("15.11.2027");

    // Keine historischen Verpflichtungen.
    expect(await prisma.vertrag.count()).toBe(0);
    expect(await prisma.rechnung.count()).toBe(0);
    expect(await prisma.zahlung.count()).toBe(0);
    expect(await prisma.anzahlung.count()).toBe(0);
    expect(await prisma.budgetFreigabe.count()).toBe(0);
    expect(await prisma.risikoakzeptanz.count()).toBe(0);
    expect(await prisma.stornoVorgang.count()).toBe(0);
    expect(await prisma.veranstaltungAenderung.count()).toBe(0);
  });

  it("verwendet eine kundenbezogene Vorlage ausschließlich für den zugeordneten Kunden", async () => {
    const kundeA = await prisma.kunde.create({ data: { name: "TechCorp" } });
    const kundeB = await prisma.kunde.create({ data: { name: "Anderer Kunde" } });
    const vorlage = await prisma.veranstaltungVorlage.create({ data: { name: "TechCorp Kick-off", kundeId: kundeA.id } });

    const result = await createVeranstaltungAusVorlage(
      emptyFormState,
      formData({ vorlageId: vorlage.id, kundeId: kundeB.id, bezeichnung: "X", datum: "2027-05-01", formToken: "t2" }),
    );
    expect(result.errors.kundeId).toBeDefined();
    expect(await prisma.veranstaltung.count()).toBe(0);
  });

  it("verhindert doppelte Veranstaltungen bei wiederholter Formularübermittlung", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "TechCorp" } });
    const vorlage = await prisma.veranstaltungVorlage.create({ data: { name: "Sommerfest", kundeId: kunde.id } });
    const felder = { vorlageId: vorlage.id, kundeId: kunde.id, bezeichnung: "Sommerfest 2027", datum: "2027-07-01", formToken: "token-x" };

    await expect(createVeranstaltungAusVorlage(emptyFormState, formData(felder))).rejects.toThrow(/redirect:/);
    const zweite = await createVeranstaltungAusVorlage(emptyFormState, formData(felder));
    expect(zweite.errors.vorlageId).toBeDefined();
    expect(await prisma.veranstaltung.count()).toBe(1);
  });

  it("sperrt verbindliche Buchungen aus einer Vorlage ohne eigene Anzahlung (BR01)", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "TechCorp" } });
    const dl = await prisma.dienstleister.create({ data: { firma: "Tafelwerk" } });
    const veranstaltung = await prisma.veranstaltung.create({ data: { bezeichnung: "Neu", kundeId: kunde.id, budgetCent: 1_000_000 } });
    const buchung = await prisma.buchung.create({ data: { leistung: "Buffet", status: "GEPLANT", geplantCent: 400_000, veranstaltungId: veranstaltung.id, dienstleisterId: dl.id } });

    const result = await updateBuchung(
      buchung.id,
      emptyFormState,
      formData({ leistung: "Buffet", dienstleisterId: dl.id, veranstaltungId: veranstaltung.id, geplant: "4000,00", status: "BESTAETIGT", bestaetigt: "4000,00", bestaetigungsgrundlage: "VERTRAG_UNTERSCHRIEBEN" }),
    );
    expect(result.errors.status).toBeDefined();
    const unveraendert = await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } });
    expect(unveraendert.status).toBe("GEPLANT");
  });

  it("schützt Kunden mit kundenbezogenen Vorlagen vor versehentlichem Löschen", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "TechCorp" } });
    await prisma.veranstaltungVorlage.create({ data: { name: "Vorlage", kundeId: kunde.id } });

    await expect(deleteKunde(formData({ id: kunde.id }))).rejects.toThrow(`redirect:/kunden/${kunde.id}?fehler=vorlagen`);
    expect(await prisma.kunde.count({ where: { id: kunde.id } })).toBe(1);
  });
});

describe("F-011 Kundenhistorie ohne Vermischung", () => {
  beforeEach(leereDatenbank);

  it("ordnet Veranstaltungen eindeutig dem jeweiligen Kunden zu", async () => {
    const kundeA = await prisma.kunde.create({ data: { name: "TechCorp" } });
    const kundeB = await prisma.kunde.create({ data: { name: "Anderer Kunde" } });
    await prisma.veranstaltung.createMany({
      data: [
        { bezeichnung: "A-Event 1", kundeId: kundeA.id },
        { bezeichnung: "A-Event 2", kundeId: kundeA.id },
        { bezeichnung: "B-Event", kundeId: kundeB.id },
      ],
    });

    const a = await prisma.veranstaltung.findMany({ where: { kundeId: kundeA.id } });
    const b = await prisma.veranstaltung.findMany({ where: { kundeId: kundeB.id } });
    expect(a).toHaveLength(2);
    expect(b).toHaveLength(1);
    expect(a.every((veranstaltung) => veranstaltung.kundeId === kundeA.id)).toBe(true);
    expect(b[0].bezeichnung).toBe("B-Event");
  });
});
