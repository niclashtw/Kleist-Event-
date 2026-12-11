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
import { emptyFormState } from "@/lib/forms";

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

async function leereDatenbank() {
  await prisma.anzahlungEreignis.deleteMany();
  await prisma.anzahlung.deleteMany();
  await prisma.risikoakzeptanz.deleteMany();
  await prisma.buchungStatusEreignis.deleteMany();
  await prisma.buchung.deleteMany();
  await prisma.aufgabe.deleteMany();
  await prisma.termin.deleteMany();
  await prisma.veranstaltung.deleteMany();
  await prisma.kunde.deleteMany();
  await prisma.dienstleister.deleteMany();
  await prisma.gewerk.deleteMany();
}

async function setup({ mitAnzahlung = true }: { mitAnzahlung?: boolean } = {}) {
  const kunde = await prisma.kunde.create({ data: { name: "Testfirma GmbH", kundentyp: "Firma" } });
  const veranstaltung = await prisma.veranstaltung.create({
    data: { bezeichnung: "Gala", kundeId: kunde.id, budgetCent: 1000000 },
  });
  const dienstleister = await prisma.dienstleister.create({ data: { firma: "Tafelwerk Catering" } });
  const buchung = await prisma.buchung.create({
    data: {
      leistung: "Buffet",
      geplantCent: 150000,
      veranstaltungId: veranstaltung.id,
      dienstleisterId: dienstleister.id,
      statusHistorie: { create: { status: "ANGEFRAGT" } },
    },
  });

  if (mitAnzahlung) {
    await expect(
      createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag: "3000,00", eingangAm: "2020-05-01" })),
    ).rejects.toThrow(/redirect:/);
  }

  return { veranstaltung, dienstleister, buchung };
}

function daten(veranstaltungId: string, dienstleisterId: string, extra: Record<string, string> = {}) {
  return formData({
    leistung: "Buffet",
    dienstleisterId,
    veranstaltungId,
    geplant: "1500,00",
    status: "BESTAETIGT",
    bestaetigt: "1600,00",
    bestaetigungsgrundlage: "VERTRAG_UNTERSCHRIEBEN",
    ...extra,
  });
}

describe("Verbindliche Buchungsbestaetigung (BR02)", () => {
  beforeEach(leereDatenbank);

  it("verlangt eine Bestaetigungsgrundlage und lehnt eine muendliche Zusage ab", async () => {
    const { veranstaltung, dienstleister, buchung } = await setup();
    const result = await updateBuchung(
      buchung.id,
      emptyFormState,
      daten(veranstaltung.id, dienstleister.id, { bestaetigungsgrundlage: "" }),
    );

    expect(result.errors.bestaetigungsgrundlage).toBeDefined();
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("ANGEFRAGT");
  });

  it("verlangt die tatsaechlich vereinbarten Kosten", async () => {
    const { veranstaltung, dienstleister, buchung } = await setup();
    const result = await updateBuchung(
      buchung.id,
      emptyFormState,
      daten(veranstaltung.id, dienstleister.id, { bestaetigt: "" }),
    );

    expect(result.errors.bestaetigt).toBeDefined();
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("ANGEFRAGT");
  });

  it("bestaetigt erfolgreich und speichert Kosten, Grundlage und Datum", async () => {
    const { veranstaltung, dienstleister, buchung } = await setup();

    await expect(
      updateBuchung(buchung.id, emptyFormState, daten(veranstaltung.id, dienstleister.id)),
    ).rejects.toThrow(/redirect:/);

    const gelesen = await prisma.buchung.findUniqueOrThrow({
      where: { id: buchung.id },
      include: { statusHistorie: { orderBy: { zeitpunkt: "asc" } } },
    });
    expect(gelesen.status).toBe("BESTAETIGT");
    expect(gelesen.bestaetigtCent).toBe(160000);
    expect(gelesen.bestaetigungsgrundlage).toBe("VERTRAG_UNTERSCHRIEBEN");
    expect(gelesen.bestaetigtAm).not.toBeNull();
    // Geplante und bestaetigte Kosten bleiben getrennt.
    expect(gelesen.geplantCent).toBe(150000);
    expect(gelesen.statusHistorie.map((e) => e.status)).toEqual(["ANGEFRAGT", "BESTAETIGT"]);
  });

  it("verhindert ungueltige Statuswechsel serverseitig", async () => {
    const { veranstaltung, dienstleister, buchung } = await setup();
    await expect(
      updateBuchung(buchung.id, emptyFormState, daten(veranstaltung.id, dienstleister.id)),
    ).rejects.toThrow(/redirect:/);

    // Eine bereits bestaetigte Buchung darf in F-003 nicht zurueckgestuft werden.
    const zurueck = await updateBuchung(
      buchung.id,
      emptyFormState,
      formData({
        leistung: "Buffet",
        dienstleisterId: dienstleister.id,
        veranstaltungId: veranstaltung.id,
        geplant: "1500,00",
        status: "ZUGESAGT",
      }),
    );
    expect(zurueck.errors.status).toBeDefined();
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("BESTAETIGT");
  });

  it("lehnt die in F-003 noch nicht vorgesehenen Status ab", async () => {
    const { veranstaltung, dienstleister, buchung } = await setup();
    for (const status of ["DURCHGEFUEHRT", "BEZAHLT"]) {
      const result = await updateBuchung(
        buchung.id,
        emptyFormState,
        formData({
          leistung: "Buffet",
          dienstleisterId: dienstleister.id,
          veranstaltungId: veranstaltung.id,
          geplant: "1500,00",
          status,
        }),
      );
      expect(result.errors.status).toBeDefined();
    }
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("ANGEFRAGT");
  });
});
