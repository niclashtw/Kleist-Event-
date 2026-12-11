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
import { createRisikoakzeptanz, zuruecknehmenRisikoakzeptanz } from "@/app/buchungen/actions";
import { berechneVendorCutoff, berechneVendorCutoffUebersicht } from "@/lib/cutoff";
import { emptyFormState } from "@/lib/forms";

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

async function leereDatenbank() {
  await prisma.risikoakzeptanz.deleteMany();
  await prisma.budgetFreigabe.deleteMany();
  await prisma.anzahlungEreignis.deleteMany();
  await prisma.anzahlung.deleteMany();
  await prisma.buchungStatusEreignis.deleteMany();
  await prisma.buchung.deleteMany();
  await prisma.aufgabe.deleteMany();
  await prisma.termin.deleteMany();
  await prisma.veranstaltung.deleteMany();
  await prisma.kunde.deleteMany();
  await prisma.dienstleister.deleteMany();
  await prisma.gewerk.deleteMany();
}

async function setup(status = "ZUGESAGT") {
  const kunde = await prisma.kunde.create({ data: { name: "Risikokunde", kundentyp: "Firma" } });
  const datum = new Date(Date.UTC(2027, 4, 22)); // 2027-05-22 -> Cutoff 2027-05-01
  const veranstaltung = await prisma.veranstaltung.create({
    data: { bezeichnung: "Risikogala", kundeId: kunde.id, datum, budgetCent: 2_000_000 },
  });
  const dienstleister = await prisma.dienstleister.create({ data: { firma: "Risiko Catering" } });
  const buchung = await prisma.buchung.create({
    data: {
      leistung: "Buffet",
      status,
      geplantCent: 500_000,
      veranstaltungId: veranstaltung.id,
      dienstleisterId: dienstleister.id,
      statusHistorie: { create: { status } },
    },
  });
  return { veranstaltung, dienstleister, buchung };
}

async function uebersicht(veranstaltungId: string, heute = new Date(Date.UTC(2027, 3, 20))) {
  const veranstaltung = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId } });
  return berechneVendorCutoffUebersicht({
    datum: veranstaltung.datum,
    veranstaltungsstatus: veranstaltung.veranstaltungsstatus,
    buchungen: await prisma.buchung.findMany({
      where: { veranstaltungId },
      select: { id: true, status: true, leistung: true, geaendertAm: true, dienstleister: { select: { firma: true } } },
    }),
    akzeptanzen: await prisma.risikoakzeptanz.findMany({ where: { veranstaltungId } }),
    heute,
  });
}

describe("Bewusste Risikoakzeptanz", () => {
  beforeEach(leereDatenbank);

  it("verlangt ausdrueckliche Bestaetigung und eine Begruendung", async () => {
    const { buchung } = await setup();
    const result = await createRisikoakzeptanz(
      emptyFormState,
      formData({ buchungId: buchung.id, bestaetigung: "", begruendung: "" }),
    );
    expect(result.errors.bestaetigung).toBeDefined();
    expect(result.errors.begruendung).toBeDefined();
    expect(await prisma.risikoakzeptanz.count()).toBe(0);
  });

  it("dokumentiert die Entscheidung und laesst den Buchungsstatus unveraendert", async () => {
    const { buchung, veranstaltung } = await setup();
    await expect(
      createRisikoakzeptanz(
        emptyFormState,
        formData({ buchungId: buchung.id, bestaetigung: "on", begruendung: "Kein Ersatz kurzfristig verfügbar" }),
      ),
    ).rejects.toThrow(/redirect:/);

    const akzeptanz = await prisma.risikoakzeptanz.findFirstOrThrow();
    expect(akzeptanz.begruendung).toBe("Kein Ersatz kurzfristig verfügbar");
    expect(akzeptanz.cutoffAm?.getTime()).toBe(berechneVendorCutoff(new Date(Date.UTC(2027, 4, 22)))?.getTime());

    const buchungNachher = await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } });
    expect(buchungNachher.status).toBe("ZUGESAGT"); // bleibt unverbindlich

    const u = await uebersicht(veranstaltung.id);
    expect(u.status).toBe("RISIKO_AKZEPTIERT");
  });

  it("erlaubt nur offene (unverbindliche) Buchungen", async () => {
    const { buchung } = await setup("BESTAETIGT");
    const result = await createRisikoakzeptanz(
      emptyFormState,
      formData({ buchungId: buchung.id, bestaetigung: "on", begruendung: "test" }),
    );
    expect(result.errors.buchungId).toBeDefined();
    expect(await prisma.risikoakzeptanz.count()).toBe(0);
  });

  it("nimmt eine Risikoakzeptanz zurueck und macht die Buchung wieder zum Handlungsbedarf", async () => {
    const { buchung, veranstaltung } = await setup();
    await expect(
      createRisikoakzeptanz(
        emptyFormState,
        formData({ buchungId: buchung.id, bestaetigung: "on", begruendung: "bewusst akzeptiert" }),
      ),
    ).rejects.toThrow(/redirect:/);

    const akzeptanz = await prisma.risikoakzeptanz.findFirstOrThrow();
    await expect(zuruecknehmenRisikoakzeptanz(formData({ id: akzeptanz.id }))).rejects.toThrow(/redirect:/);

    const nachher = await prisma.risikoakzeptanz.findUniqueOrThrow({ where: { id: akzeptanz.id } });
    expect(nachher.zurueckgenommenAm).not.toBeNull();

    const u = await uebersicht(veranstaltung.id);
    expect(u.offene[0].aktiveAkzeptanz).toBeNull();
    expect(u.warnungAktiv).toBe(true);
  });

  it("behaelt die Historie und laesst die neueste gueltige Entscheidung gelten", async () => {
    const { buchung, veranstaltung } = await setup();
    for (const text of ["erste Entscheidung", "zweite Entscheidung"]) {
      await expect(
        createRisikoakzeptanz(emptyFormState, formData({ buchungId: buchung.id, bestaetigung: "on", begruendung: text })),
      ).rejects.toThrow(/redirect:/);
    }
    expect(await prisma.risikoakzeptanz.count()).toBe(2);

    const u = await uebersicht(veranstaltung.id);
    expect(u.status).toBe("RISIKO_AKZEPTIERT");
  });

  it("entwertet die Akzeptanz nach einer Buchungsaenderung", async () => {
    const { buchung, veranstaltung } = await setup();
    await expect(
      createRisikoakzeptanz(emptyFormState, formData({ buchungId: buchung.id, bestaetigung: "on", begruendung: "bewusst akzeptiert" })),
    ).rejects.toThrow(/redirect:/);

    await new Promise((resolve) => setTimeout(resolve, 10));
    await prisma.buchung.update({ where: { id: buchung.id }, data: { leistung: "Geändertes Buffet" } });

    const u = await uebersicht(veranstaltung.id);
    expect(u.offene[0].aktiveAkzeptanz).toBeNull();
    expect(u.offene[0].abgelaufeneAkzeptanz).not.toBeNull();
    expect(u.warnungAktiv).toBe(true);
  });

  it("entwertet die Akzeptanz nach einer Datumsaenderung der Veranstaltung", async () => {
    const { buchung, veranstaltung } = await setup();
    await expect(
      createRisikoakzeptanz(emptyFormState, formData({ buchungId: buchung.id, bestaetigung: "on", begruendung: "bewusst akzeptiert" })),
    ).rejects.toThrow(/redirect:/);

    await prisma.veranstaltung.update({
      where: { id: veranstaltung.id },
      data: { datum: new Date(Date.UTC(2027, 6, 1)) }, // neuer Cutoff
    });

    const u = await uebersicht(veranstaltung.id);
    expect(u.offene[0].aktiveAkzeptanz).toBeNull();
    expect(u.offene[0].abgelaufeneAkzeptanz).not.toBeNull();
  });
});
