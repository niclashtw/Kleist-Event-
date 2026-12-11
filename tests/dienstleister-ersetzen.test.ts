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
import { createAnzahlung } from "@/app/anzahlungen/actions";
import { updateBuchung } from "@/app/buchungen/actions";
import { berechneBudget } from "@/lib/budget";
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

async function setup({ status = "ZUGESAGT", mitAnzahlung = false }: { status?: string; mitAnzahlung?: boolean } = {}) {
  const kunde = await prisma.kunde.create({ data: { name: "Wechselkunde", kundentyp: "Firma" } });
  const veranstaltung = await prisma.veranstaltung.create({
    data: { bezeichnung: "Wechselgala", kundeId: kunde.id, datum: new Date(Date.UTC(2027, 5, 12)), budgetCent: 2_000_000 },
  });
  const alt = await prisma.dienstleister.create({ data: { firma: "Alt Catering" } });
  const neu = await prisma.dienstleister.create({ data: { firma: "Neu Catering" } });
  const buchung = await prisma.buchung.create({
    data: {
      leistung: "Buffet",
      status,
      geplantCent: 500_000,
      veranstaltungId: veranstaltung.id,
      dienstleisterId: alt.id,
      statusHistorie: { create: { status } },
    },
  });

  if (mitAnzahlung) {
    await expect(
      createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag: "6000,00", eingangAm: "2020-05-01" })),
    ).rejects.toThrow(/redirect:/);
  }

  return { veranstaltung, alt, neu, buchung };
}

describe("Dienstleister ersetzen (F-005)", () => {
  beforeEach(leereDatenbank);

  it("setzt die Zusage zurueck: neuer Dienstleister startet als Angefragt", async () => {
    const { veranstaltung, alt, neu, buchung } = await setup({ status: "ZUGESAGT" });

    await expect(
      updateBuchung(
        buchung.id,
        emptyFormState,
        formData({
          leistung: "Buffet",
          geplant: "5000,00",
          status: "ZUGESAGT",
          dienstleisterId: neu.id,
          veranstaltungId: veranstaltung.id,
        }),
      ),
    ).rejects.toThrow(/redirect:/);

    const nachher = await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } });
    expect(nachher.dienstleisterId).toBe(neu.id);
    expect(nachher.status).toBe("ANGEFRAGT");

    // Wechsel wird nachvollziehbar in der Statushistorie dokumentiert.
    const historie = await prisma.buchungStatusEreignis.findMany({ where: { buchungId: buchung.id }, orderBy: { zeitpunkt: "asc" } });
    const wechsel = historie.find((eintrag) => eintrag.notiz?.includes("Dienstleister ersetzt"));
    expect(wechsel).toBeDefined();
    expect(wechsel?.notiz).toContain("Alt Catering");
    expect(wechsel?.notiz).toContain("Neu Catering");
    expect(wechsel?.status).toBe("ANGEFRAGT");
    expect(alt.id).not.toBe(neu.id);
  });

  it("erzeugt keine doppelten Kosten in der Budgetprognose", async () => {
    const { veranstaltung, neu, buchung } = await setup({ status: "ZUGESAGT" });
    await expect(
      updateBuchung(
        buchung.id,
        emptyFormState,
        formData({ leistung: "Buffet", geplant: "4200,00", status: "ZUGESAGT", dienstleisterId: neu.id, veranstaltungId: veranstaltung.id }),
      ),
    ).rejects.toThrow(/redirect:/);

    expect(await prisma.buchung.count({ where: { veranstaltungId: veranstaltung.id } })).toBe(1);
    const buchungen = await prisma.buchung.findMany({ where: { veranstaltungId: veranstaltung.id } });
    const budget = berechneBudget(2_000_000, buchungen);
    expect(budget.geplantCent).toBe(420_000);
    expect(budget.prognoseCent).toBe(420_000);
  });

  it("erlaubt das Ersetzen einer verbindlich bestaetigten Buchung nicht", async () => {
    const { veranstaltung, neu, buchung } = await setup({ status: "BESTAETIGT" });
    const result = await updateBuchung(
      buchung.id,
      emptyFormState,
      formData({ leistung: "Buffet", geplant: "5000,00", status: "BESTAETIGT", dienstleisterId: neu.id, veranstaltungId: veranstaltung.id }),
    );
    expect(result.errors.dienstleisterId).toBeDefined();
    const nachher = await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } });
    expect(nachher.dienstleisterId).toBe(buchung.dienstleisterId);
  });

  it("bestätigt eine Buchung auch mit gewechseltem Dienstleister (BR01/BR02 bleiben wirksam)", async () => {
    const { veranstaltung, neu, buchung } = await setup({ status: "ZUGESAGT", mitAnzahlung: true });
    await expect(
      updateBuchung(
        buchung.id,
        emptyFormState,
        formData({
          leistung: "Buffet",
          geplant: "5000,00",
          status: "BESTAETIGT",
          dienstleisterId: neu.id,
          veranstaltungId: veranstaltung.id,
          bestaetigt: "5000,00",
          bestaetigungsgrundlage: "VERTRAG_UNTERSCHRIEBEN",
        }),
      ),
    ).rejects.toThrow(/redirect:/);

    const nachher = await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } });
    expect(nachher.status).toBe("BESTAETIGT");
    expect(nachher.dienstleisterId).toBe(neu.id);
  });
});
