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
import { createAnzahlung, deleteAnzahlung, updateAnzahlung } from "@/app/anzahlungen/actions";
import { createVeranstaltung, updateVeranstaltung } from "@/app/veranstaltungen/actions";
import { createBuchung, updateBuchung } from "@/app/buchungen/actions";
import { emptyFormState } from "@/lib/forms";
import { ladeAnzahlungsuebersicht } from "@/lib/anzahlung";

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

async function kundeAnlegen() {
  return prisma.kunde.create({ data: { name: "Testfirma GmbH", kundentyp: "Firma" } });
}

async function veranstaltungAnlegen(budgetCent: number | null = 1000000) {
  const kunde = await kundeAnlegen();
  return prisma.veranstaltung.create({ data: { bezeichnung: "Gala", kundeId: kunde.id, budgetCent } });
}

async function dienstleisterAnlegen(firma = "Tafelwerk Catering") {
  return prisma.dienstleister.create({ data: { firma } });
}

async function buchungAnlegen(veranstaltungId: string, dienstleisterId: string, status = "ANGEFRAGT") {
  return prisma.buchung.create({
    data: { leistung: "Buffet", veranstaltungId, dienstleisterId, status, statusHistorie: { create: { status } } },
  });
}

function bestaetigungsDaten(veranstaltungId: string, dienstleisterId: string, bestaetigt = "1200,00") {
  return formData({
    leistung: "Buffet",
    dienstleisterId,
    veranstaltungId,
    geplant: "1500,00",
    status: "BESTAETIGT",
    bestaetigt,
    bestaetigungsgrundlage: "VERTRAG_UNTERSCHRIEBEN",
  });
}

describe("Server-Actions fuer Anzahlungen (BR01)", () => {
  beforeEach(leereDatenbank);

  it("erfasst einen Zahlungseingang, setzt den Status und dokumentiert ihn", async () => {
    const veranstaltung = await veranstaltungAnlegen(1000000);
    await expect(
      createAnzahlung(
        emptyFormState,
        formData({ veranstaltungId: veranstaltung.id, betrag: "1000,00", eingangAm: "2020-05-01" }),
      ),
    ).rejects.toThrow(/redirect:\/veranstaltungen\//);

    const anzahlung = await prisma.anzahlung.findFirstOrThrow();
    expect(anzahlung.betragCent).toBe(100000);

    const gelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(gelesen.anzahlungsstatus).toBe("ANGEZAHLT");

    const ereignis = await prisma.anzahlungEreignis.findFirstOrThrow();
    expect(ereignis.aktion).toBe("ERFASST");
    expect(ereignis.betragNachherCent).toBe(100000);
  });

  it("addiert Teilzahlungen bis zur vollstaendigen Anzahlung", async () => {
    const veranstaltung = await veranstaltungAnlegen(1000000);

    await expect(
      createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag: "1000,00", eingangAm: "2020-05-01" })),
    ).rejects.toThrow(/redirect:/);
    await expect(
      createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag: "2000,00", eingangAm: "2020-05-10" })),
    ).rejects.toThrow(/redirect:/);

    const summe = await prisma.anzahlung.aggregate({ _sum: { betragCent: true } });
    expect(summe._sum.betragCent).toBe(300000);
    const gelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(gelesen.anzahlungsstatus).toBe("BEZAHLT");
  });

  it("dokumentiert eine Korrektur und berechnet den Status neu", async () => {
    const veranstaltung = await veranstaltungAnlegen(1000000);
    await expect(
      createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag: "3000,00", eingangAm: "2020-05-01" })),
    ).rejects.toThrow(/redirect:/);
    const anzahlung = await prisma.anzahlung.findFirstOrThrow();

    await expect(
      updateAnzahlung(
        anzahlung.id,
        emptyFormState,
        formData({ veranstaltungId: veranstaltung.id, betrag: "1000,00", eingangAm: "2020-05-02" }),
      ),
    ).rejects.toThrow(/redirect:/);

    const korrigiert = await prisma.anzahlung.findUniqueOrThrow({ where: { id: anzahlung.id } });
    expect(korrigiert.betragCent).toBe(100000);
    const gelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(gelesen.anzahlungsstatus).toBe("ANGEZAHLT");

    const ereignis = await prisma.anzahlungEreignis.findFirstOrThrow({ where: { aktion: "KORRIGIERT" } });
    expect(ereignis.betragVorherCent).toBe(300000);
    expect(ereignis.betragNachherCent).toBe(100000);
  });

  it("dokumentiert die Loeschung und berechnet den Status neu", async () => {
    const veranstaltung = await veranstaltungAnlegen(1000000);
    await expect(
      createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag: "3000,00", eingangAm: "2020-05-01" })),
    ).rejects.toThrow(/redirect:/);
    const anzahlung = await prisma.anzahlung.findFirstOrThrow();

    await expect(deleteAnzahlung(formData({ id: anzahlung.id }))).rejects.toThrow(/redirect:/);

    expect(await prisma.anzahlung.count()).toBe(0);
    const gelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(gelesen.anzahlungsstatus).toBe("OFFEN");
    const ereignis = await prisma.anzahlungEreignis.findFirstOrThrow({ where: { aktion: "GELOESCHT" } });
    expect(ereignis.betragVorherCent).toBe(300000);
  });

  it("lehnt ungueltige Betraege ab und speichert nicht", async () => {
    const veranstaltung = await veranstaltungAnlegen(1000000);
    const result = await createAnzahlung(
      emptyFormState,
      formData({ veranstaltungId: veranstaltung.id, betrag: "-5", eingangAm: "2020-05-01" }),
    );
    expect(result.errors.betrag).toBeDefined();
    expect(await prisma.anzahlung.count()).toBe(0);
  });

  it("lehnt einen Zahlungseingang mit zukuenftigem Datum ab", async () => {
    const veranstaltung = await veranstaltungAnlegen(1000000);
    const result = await createAnzahlung(
      emptyFormState,
      formData({ veranstaltungId: veranstaltung.id, betrag: "1000,00", eingangAm: "2099-01-01" }),
    );
    expect(result.errors.eingangAm).toBeDefined();
    expect(await prisma.anzahlung.count()).toBe(0);
  });

  it("rechnet bestehende zukuenftige Zahlungen nicht an und laesst sie unveraendert", async () => {
    const veranstaltung = await veranstaltungAnlegen(1000000);
    // Altbestand: direkt in der Datenbank, ohne die Server-Action.
    await prisma.anzahlung.create({
      data: { veranstaltungId: veranstaltung.id, betragCent: 300000, eingangAm: new Date("2099-01-01T00:00:00") },
    });

    const uebersicht = await ladeAnzahlungsuebersicht(veranstaltung.id);
    expect(uebersicht.eingegangenCent).toBe(0);
    expect(uebersicht.freigegeben).toBe(false);
    // Der Datensatz bleibt erhalten.
    expect(await prisma.anzahlung.count()).toBe(1);
  });
});

describe("Budgetaenderungen und Konflikte (BR01)", () => {
  beforeEach(leereDatenbank);

  it("laesst bestaetigte Buchungen bestehen und sperrt weitere, wenn das Budget sinkt", async () => {
    const veranstaltung = await veranstaltungAnlegen(1000000);
    const dienstleister = await dienstleisterAnlegen();
    await expect(
      createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag: "3000,00", eingangAm: "2020-05-01" })),
    ).rejects.toThrow(/redirect:/);

    const buchung = await buchungAnlegen(veranstaltung.id, dienstleister.id);
    await expect(
      updateBuchung(buchung.id, emptyFormState, bestaetigungsDaten(veranstaltung.id, dienstleister.id)),
    ).rejects.toThrow(/redirect:/);
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("BESTAETIGT");

    // Budget so erhoehen, dass 30 % nicht mehr gedeckt sind (erforderlich 600000).
    const kunde = await prisma.kunde.findFirstOrThrow();
    await expect(
      updateVeranstaltung(
        veranstaltung.id,
        emptyFormState,
          formData({ bezeichnung: "Gala", kundeId: kunde.id, budget: "20000,00", veranstaltungsstatus: "GEPLANT" }),
      ),
    ).rejects.toThrow(/redirect:/);

    const gelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(gelesen.anzahlungsstatus).toBe("ANGEZAHLT");
    // Bestehende Bestaetigung bleibt bestehen.
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("BESTAETIGT");

    // Weitere verbindliche Buchung ist gesperrt.
    const zweite = await buchungAnlegen(veranstaltung.id, dienstleister.id);
    const result = await updateBuchung(zweite.id, emptyFormState, bestaetigungsDaten(veranstaltung.id, dienstleister.id));
    expect(result.errors.status).toBeDefined();
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: zweite.id } })).status).toBe("ANGEFRAGT");
  });
});

describe("Umgehungsversuche ueber bestehende Server-Actions", () => {
  beforeEach(leereDatenbank);

  it("verhindert eine verbindliche Veranstaltungsbestaetigung ohne Anzahlung beim Bearbeiten", async () => {
    const veranstaltung = await veranstaltungAnlegen(1000000);
    const kunde = await prisma.kunde.findFirstOrThrow();

    const result = await updateVeranstaltung(
      veranstaltung.id,
      emptyFormState,
      formData({ bezeichnung: "Gala", kundeId: kunde.id, budget: "10000,00", veranstaltungsstatus: "BESTAETIGT" }),
    );

    expect(result.errors.veranstaltungsstatus).toBeDefined();
    const gelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(gelesen.veranstaltungsstatus).toBe("GEPLANT");
  });

  it("verhindert eine verbindliche Veranstaltungsbestaetigung ohne Anzahlung beim Anlegen", async () => {
    const kunde = await kundeAnlegen();

    const result = await createVeranstaltung(
      emptyFormState,
      formData({ bezeichnung: "Neu", kundeId: kunde.id, budget: "10000,00", veranstaltungsstatus: "BESTAETIGT" }),
    );

    expect(result.errors.veranstaltungsstatus).toBeDefined();
    expect(await prisma.veranstaltung.count()).toBe(0);
  });

  it("verhindert eine verbindliche Buchung ohne Anzahlung", async () => {
    const veranstaltung = await veranstaltungAnlegen(1000000);
    const dienstleister = await dienstleisterAnlegen();
    const buchung = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    const result = await updateBuchung(buchung.id, emptyFormState, bestaetigungsDaten(veranstaltung.id, dienstleister.id));

    expect(result.errors.status).toBeDefined();
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("ANGEFRAGT");
  });
});
