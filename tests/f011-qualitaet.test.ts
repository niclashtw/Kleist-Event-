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
import { createVorlage, updateVorlage, createVeranstaltungAusVorlage } from "@/app/veranstaltungen/vorlagen-actions";
import { berechneDashboardKennzahlen } from "@/lib/dashboard";
import { uebernehmbareAufgaben, VORLAEUFIG_PRAEFIX } from "@/lib/vorlagen";
import { emptyFormState } from "@/lib/forms";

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

describe("F-011 Qualitätssicherung", () => {
  beforeEach(leereDatenbank);

  it("behält gültige Eingaben und Positionen bei einem Validierungsfehler (Vorlagenformular)", async () => {
    const result = await createVorlage(
      emptyFormState,
      formData({
        name: "   ",
        typischeTeilnehmerzahl: "120",
        positionen: JSON.stringify({
          dienstleister: [{ leistung: "Buffet", dienstleisterId: "", richtwert: "5000,00", gewerk: "" }],
          aufgaben: [],
          termine: [],
        }),
      }),
    );
    expect(result.errors.name).toBeDefined();
    expect(result.values.typischeTeilnehmerzahl).toBe("120");
    expect(JSON.parse(result.values.positionen).dienstleister[0].leistung).toBe("Buffet");
    expect(await prisma.veranstaltungVorlage.count()).toBe(0);
  });

  it("behält gültige Eingaben bei ungültigem Datum (Erstellung aus Vorlage)", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "TechCorp" } });
    const vorlage = await prisma.veranstaltungVorlage.create({ data: { name: "Sommerfest", kundeId: kunde.id } });
    const result = await createVeranstaltungAusVorlage(
      emptyFormState,
      formData({ vorlageId: vorlage.id, kundeId: kunde.id, bezeichnung: "Sommerfest 2027", datum: "2027-02-31", teilnehmerzahl: "80", formToken: "q1" }),
    );
    expect(result.errors.datum).toBeDefined();
    expect(result.values.bezeichnung).toBe("Sommerfest 2027");
    expect(result.values.teilnehmerzahl).toBe("80");
    expect(await prisma.veranstaltung.count()).toBe(0);
  });

  it("verändert die Ursprungsveranstaltung beim Speichern einer Vorlage nicht", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "TechCorp" } });
    const dl = await prisma.dienstleister.create({ data: { firma: "Tafelwerk" } });
    const veranstaltung = await prisma.veranstaltung.create({ data: { bezeichnung: "Original", kundeId: kunde.id, budgetCent: 1_000_000 } });
    await prisma.buchung.create({ data: { leistung: "Buffet", status: "BESTAETIGT", geplantCent: 400_000, bestaetigtCent: 400_000, veranstaltungId: veranstaltung.id, dienstleisterId: dl.id } });
    await prisma.anzahlung.create({ data: { betragCent: 300_000, eingangAm: new Date(), veranstaltungId: veranstaltung.id } });
    await prisma.aufgabe.create({ data: { bezeichnung: "Menü abstimmen", veranstaltungId: veranstaltung.id } });

    await createVorlage(
      emptyFormState,
      formData({
        name: "Original als Vorlage",
        positionen: JSON.stringify({ dienstleister: [{ leistung: "Buffet", dienstleisterId: dl.id, richtwert: "4000,00", gewerk: "" }], aufgaben: [{ bezeichnung: "Menü abstimmen", beschreibung: "", faelligkeitVersatzTage: "" }], termine: [] }),
      }),
    ).catch(() => {});

    const unveraendert = await prisma.veranstaltung.findUniqueOrThrow({
      where: { id: veranstaltung.id },
      include: { buchungen: true, anzahlungen: true, aufgaben: true },
    });
    expect(unveraendert.bezeichnung).toBe("Original");
    expect(unveraendert.buchungen[0].status).toBe("BESTAETIGT");
    expect(unveraendert.anzahlungen).toHaveLength(1);
    expect(unveraendert.aufgaben[0].erledigt).toBe(false);
  });

  it("verändert bereits erstellte Veranstaltungen bei späterer Vorlagenänderung nicht", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "TechCorp" } });
    const dl = await prisma.dienstleister.create({ data: { firma: "Tafelwerk" } });
    const vorlage = await prisma.veranstaltungVorlage.create({
      data: {
        name: "Kick-off",
        kundeId: kunde.id,
        dienstleister: { create: [{ leistung: "Technik", richtwertCent: 500_000, dienstleisterId: dl.id, dienstleisterFirma: "Tafelwerk" }] },
        aufgaben: { create: [{ bezeichnung: "Ablaufplan", faelligkeitVersatzTage: -14 }] },
      },
      include: { dienstleister: true, aufgaben: true },
    });

    await createVeranstaltungAusVorlage(
      emptyFormState,
      formData({
        vorlageId: vorlage.id,
        kundeId: kunde.id,
        bezeichnung: "Kick-off 2027",
        datum: "2027-06-15",
        formToken: "q2",
        dienstleisterPosition: `${vorlage.dienstleister[0].id}|${dl.id}`,
        aufgabeId: vorlage.aufgaben[0].id,
      }),
    ).catch(() => {});

    const neu = await prisma.veranstaltung.findFirstOrThrow({ where: { bezeichnung: "Kick-off 2027" }, include: { buchungen: true, aufgaben: true } });

    // Vorlage nachträglich stark ändern.
    await updateVorlage(
      vorlage.id,
      emptyFormState,
      formData({ name: "Kick-off neu", positionen: JSON.stringify({ dienstleister: [], aufgaben: [], termine: [] }) }),
    ).catch(() => {});

    const danach = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: neu.id }, include: { buchungen: true, aufgaben: true } });
    expect(danach.buchungen).toHaveLength(1);
    expect(danach.buchungen[0].leistung).toBe("Technik");
    expect(danach.aufgaben).toHaveLength(1);
    expect(danach.aufgaben[0].bezeichnung).toBe("Ablaufplan");
  });

  it("übernimmt keine Stornierungsaufgaben", () => {
    const aufgaben = [
      { id: "a1", bezeichnung: "Normal", kategorie: null, stornoVorgangId: null },
      { id: "a2", bezeichnung: "Storno", kategorie: "STORNO", stornoVorgangId: "v1" },
      { id: "a3", bezeichnung: "Checkliste", kategorie: null, stornoVorgangId: "v1" },
    ];
    expect(uebernehmbareAufgaben(aufgaben).map((aufgabe) => aufgabe.id)).toEqual(["a1"]);
  });

  it("kennzeichnet übernommene Termine als vorläufig und verdoppelt das Präfix nicht", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "TechCorp" } });
    const vorlage = await prisma.veranstaltungVorlage.create({
      data: {
        name: "Sommerfest",
        kundeId: kunde.id,
        termine: {
          create: [
            { bezeichnung: "Besichtigung", datumVersatzTage: -30, beginnMinuten: 600 },
            { bezeichnung: `${VORLAEUFIG_PRAEFIX}Alt`, datumVersatzTage: -10, beginnMinuten: 600 },
          ],
        },
      },
      include: { termine: true },
    });

    await createVeranstaltungAusVorlage(
      emptyFormState,
      formData({ vorlageId: vorlage.id, kundeId: kunde.id, bezeichnung: "Sommerfest 2027", datum: "2027-07-01", formToken: "q3", terminId: vorlage.termine.map((termin) => termin.id) }),
    ).catch(() => {});

    const termine = await prisma.termin.findMany({ orderBy: { bezeichnung: "asc" } });
    expect(termine).toHaveLength(2);
    expect(termine.filter((termin) => termin.bezeichnung.startsWith(VORLAEUFIG_PRAEFIX))).toHaveLength(2);
    expect(termine.filter((termin) => termin.bezeichnung.includes(`${VORLAEUFIG_PRAEFIX}${VORLAEUFIG_PRAEFIX}`))).toHaveLength(0);
  });

  it("zählt eine aus Vorlage erstellte Veranstaltung als unverbindliches Potenzial, nicht als gesichert", () => {
    const kennzahlen = berechneDashboardKennzahlen({
      kundenAnzahl: 1,
      veranstaltungen: [{ veranstaltungsstatus: "GEPLANT", angebotsstatus: "OFFEN", budgetCent: 1_000_000 }],
    });
    expect(kennzahlen.gesicherteVeranstaltungen).toBe(0);
    expect(kennzahlen.gesichertesAuftragsvolumenCent).toBe(0);
    expect(kennzahlen.potenzialVeranstaltungen).toBe(1);
    expect(kennzahlen.unverbindlichesPotenzialCent).toBe(1_000_000);
  });
});
