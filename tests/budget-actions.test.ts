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
import { ladeBudgetuebersicht } from "@/lib/budget";
import { erstelleUnterzeichnetenVertrag, leereDatenbank } from "./db-utils";

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

async function setup({ budgetCent, anzahlungCent }: { budgetCent: number; anzahlungCent: number }) {
  const kunde = await prisma.kunde.create({ data: { name: "Budgetfirma GmbH", kundentyp: "Firma" } });
  const veranstaltung = await prisma.veranstaltung.create({
    data: { bezeichnung: "Budgetgala", kundeId: kunde.id, budgetCent },
  });
  const dienstleister = await prisma.dienstleister.create({ data: { firma: "Budget Catering" } });

  if (anzahlungCent > 0) {
    const betrag = (anzahlungCent / 100).toFixed(2).replace(".", ",");
    await expect(
      createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag, eingangAm: "2020-05-01" })),
    ).rejects.toThrow(/redirect:/);
  }

  return { veranstaltung, dienstleister };
}

async function buchungAnlegen(veranstaltungId: string, dienstleisterId: string, geplantCent: number | null = null) {
  return prisma.buchung.create({
    data: {
      leistung: "Buffet",
      geplantCent,
      veranstaltungId,
      dienstleisterId,
      statusHistorie: { create: { status: "ANGEFRAGT" } },
    },
  });
}

async function bestaetigen(
  buchung: { id: string },
  veranstaltungId: string,
  dienstleisterId: string,
  bestaetigt: string,
  extra: Record<string, string> = {},
) {
  // B-6: Fuer eine neue verbindliche Bestaetigung ist ein unterzeichneter Vertrag mit
  // Unterlage erforderlich; dieser wird je Buchung angelegt und mitgegeben.
  const vertrag = await erstelleUnterzeichnetenVertrag(buchung.id);
  return formData({
    leistung: "Buffet",
    dienstleisterId,
    veranstaltungId,
    geplant: "0,00",
    status: "BESTAETIGT",
    bestaetigt,
    bestaetigungsgrundlage: "VERTRAG_UNTERSCHRIEBEN",
    bestaetigenderVertragId: vertrag.id,
    ...extra,
  });
}

function statusWechsel(veranstaltungId: string, dienstleisterId: string, status: string) {
  return formData({
    leistung: "Buffet",
    dienstleisterId,
    veranstaltungId,
    geplant: "0,00",
    status,
  });
}

describe("Budgetfreigabe bei verbindlicher Bestaetigung (BR03)", () => {
  beforeEach(leereDatenbank);

  it("bestaetigt unterhalb des Budgets ohne Freigabe", async () => {
    const { veranstaltung, dienstleister } = await setup({ budgetCent: 1_000_000, anzahlungCent: 300_000 });
    const buchung = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    await expect(
      updateBuchung(buchung.id, emptyFormState, await bestaetigen(buchung, veranstaltung.id, dienstleister.id, "4000,00")),
    ).rejects.toThrow(/redirect:/);

    const gelesen = await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } });
    expect(gelesen.status).toBe("BESTAETIGT");
    expect(gelesen.bestaetigtCent).toBe(400_000);
    expect(await prisma.budgetFreigabe.count()).toBe(0);
  });

  it("erlaubt genau 100 % ohne zusaetzliche Freigabe", async () => {
    const { veranstaltung, dienstleister } = await setup({ budgetCent: 1_000_000, anzahlungCent: 300_000 });
    const buchung = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    await expect(
      updateBuchung(buchung.id, emptyFormState, await bestaetigen(buchung, veranstaltung.id, dienstleister.id, "10000,00")),
    ).rejects.toThrow(/redirect:/);

    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("BESTAETIGT");
    expect(await prisma.budgetFreigabe.count()).toBe(0);
  });

  it("verhindert eine Bestaetigung ueber dem Budget ohne Freigabe", async () => {
    const { veranstaltung, dienstleister } = await setup({ budgetCent: 1_000_000, anzahlungCent: 300_000 });
    const buchung = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    const result = await updateBuchung(
      buchung.id,
      emptyFormState,
      await bestaetigen(buchung, veranstaltung.id, dienstleister.id, "11000,00"),
    );

    expect(result.errors.freigabe).toBeDefined();
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("ANGEFRAGT");
    expect(await prisma.budgetFreigabe.count()).toBe(0);
  });

  it("speichert eine ausdrueckliche Freigabe mit Betraegen, Zeitpunkt und Begruendung", async () => {
    const { veranstaltung, dienstleister } = await setup({ budgetCent: 1_000_000, anzahlungCent: 300_000 });
    const buchung = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    await expect(
      updateBuchung(
        buchung.id,
        emptyFormState,
        await bestaetigen(buchung, veranstaltung.id, dienstleister.id, "11000,00", {
          freigabe: "on",
          freigabeBegruendung: "Kurzfristige Zusatzleistung",
        }),
      ),
    ).rejects.toThrow(/redirect:/);

    const freigabe = await prisma.budgetFreigabe.findFirstOrThrow();
    expect(freigabe.verbindlichVorherCent).toBe(0);
    expect(freigabe.freigegebenCent).toBe(1_100_000);
    expect(freigabe.verbindlichNachherCent).toBe(1_100_000);
    expect(freigabe.budgetCent).toBe(1_000_000);
    expect(freigabe.ueberschreitungCent).toBe(100_000);
    expect(freigabe.begruendung).toBe("Kurzfristige Zusatzleistung");
    expect(freigabe.zeitpunkt).toBeInstanceOf(Date);
  });

  it("ignoriert eine uebergebene Freigabe, wenn keine Ueberschreitung vorliegt", async () => {
    const { veranstaltung, dienstleister } = await setup({ budgetCent: 1_000_000, anzahlungCent: 300_000 });
    const buchung = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    await expect(
      updateBuchung(
        buchung.id,
        emptyFormState,
        await bestaetigen(buchung, veranstaltung.id, dienstleister.id, "4000,00", { freigabe: "on" }),
      ),
    ).rejects.toThrow(/redirect:/);

    expect(await prisma.budgetFreigabe.count()).toBe(0);
  });

  it("verlangt nach einer Freigabe bei weiterer Erhoehung eine neue Freigabe", async () => {
    const { veranstaltung, dienstleister } = await setup({ budgetCent: 1_000_000, anzahlungCent: 300_000 });
    const a = await buchungAnlegen(veranstaltung.id, dienstleister.id);
    const b = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    await expect(
      updateBuchung(
        a.id,
        emptyFormState,
        await bestaetigen(a, veranstaltung.id, dienstleister.id, "11000,00", { freigabe: "on" }),
      ),
    ).rejects.toThrow(/redirect:/);
    expect(await prisma.budgetFreigabe.count()).toBe(1);

    // Zweite Buchung hebt die verbindliche Summe weiter -> erneute Freigabe noetig.
    const ohne = await updateBuchung(
      b.id,
      emptyFormState,
      await bestaetigen(b, veranstaltung.id, dienstleister.id, "2000,00"),
    );
    expect(ohne.errors.freigabe).toBeDefined();
    expect(await prisma.budgetFreigabe.count()).toBe(1);
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("ANGEFRAGT");

    await expect(
      updateBuchung(
        b.id,
        emptyFormState,
        await bestaetigen(b, veranstaltung.id, dienstleister.id, "2000,00", { freigabe: "on" }),
      ),
    ).rejects.toThrow(/redirect:/);

    const freigaben = await prisma.budgetFreigabe.findMany({ orderBy: { zeitpunkt: "asc" } });
    expect(freigaben).toHaveLength(2);
    expect(freigaben[1].verbindlichVorherCent).toBe(1_100_000);
    expect(freigaben[1].verbindlichNachherCent).toBe(1_300_000);
    expect(freigaben[1].ueberschreitungCent).toBe(300_000);
  });

  it("fordert weiterhin die erforderliche Anzahlung (BR01)", async () => {
    const { veranstaltung, dienstleister } = await setup({ budgetCent: 1_000_000, anzahlungCent: 0 });
    const buchung = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    const result = await updateBuchung(
      buchung.id,
      emptyFormState,
      await bestaetigen(buchung, veranstaltung.id, dienstleister.id, "4000,00", { freigabe: "on" }),
    );
    expect(result.errors.status).toBeDefined();
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("ANGEFRAGT");
  });

  it("fordert weiterhin die Bestaetigungsgrundlage (BR02)", async () => {
    const { veranstaltung, dienstleister } = await setup({ budgetCent: 1_000_000, anzahlungCent: 300_000 });
    const buchung = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    const result = await updateBuchung(
      buchung.id,
      emptyFormState,
      await bestaetigen(buchung, veranstaltung.id, dienstleister.id, "4000,00", { bestaetigungsgrundlage: "" }),
    );
    expect(result.errors.bestaetigungsgrundlage).toBeDefined();
  });
});

describe("Statuswechsel ohne erneute Budgetfreigabe", () => {
  beforeEach(leereDatenbank);

  it("fuehrt Bestaetigt -> Durchgefuehrt -> Bezahlt ohne neue Freigabe", async () => {
    const { veranstaltung, dienstleister } = await setup({ budgetCent: 1_000_000, anzahlungCent: 300_000 });
    const buchung = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    await expect(
      updateBuchung(buchung.id, emptyFormState, await bestaetigen(buchung, veranstaltung.id, dienstleister.id, "4000,00")),
    ).rejects.toThrow(/redirect:/);
    await expect(
      updateBuchung(buchung.id, emptyFormState, statusWechsel(veranstaltung.id, dienstleister.id, "DURCHGEFUEHRT")),
    ).rejects.toThrow(/redirect:/);
    await expect(
      updateBuchung(buchung.id, emptyFormState, statusWechsel(veranstaltung.id, dienstleister.id, "BEZAHLT")),
    ).rejects.toThrow(/redirect:/);

    const gelesen = await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } });
    expect(gelesen.status).toBe("BEZAHLT");
    expect(gelesen.bestaetigtCent).toBe(400_000);
    expect(await prisma.budgetFreigabe.count()).toBe(0);

    const uebersicht = await ladeBudgetuebersicht(veranstaltung.id);
    expect(uebersicht.verbindlichCent).toBe(400_000);
    expect(uebersicht.bezahltCent).toBe(400_000);
  });

  it("loest bei einer bereits freigegebenen Buchung beim Fortschritt keine neue Freigabe aus", async () => {
    const { veranstaltung, dienstleister } = await setup({ budgetCent: 1_000_000, anzahlungCent: 300_000 });
    const buchung = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    await expect(
      updateBuchung(
        buchung.id,
        emptyFormState,
        await bestaetigen(buchung, veranstaltung.id, dienstleister.id, "11000,00", { freigabe: "on" }),
      ),
    ).rejects.toThrow(/redirect:/);
    expect(await prisma.budgetFreigabe.count()).toBe(1);

    await expect(
      updateBuchung(buchung.id, emptyFormState, statusWechsel(veranstaltung.id, dienstleister.id, "DURCHGEFUEHRT")),
    ).rejects.toThrow(/redirect:/);
    await expect(
      updateBuchung(buchung.id, emptyFormState, statusWechsel(veranstaltung.id, dienstleister.id, "BEZAHLT")),
    ).rejects.toThrow(/redirect:/);

    expect(await prisma.budgetFreigabe.count()).toBe(1);
    const gelesen = await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } });
    expect(gelesen.status).toBe("BEZAHLT");
    expect(gelesen.bestaetigtCent).toBe(1_100_000);
  });
});

describe("Nachtraegliche Budgetsenkung", () => {
  beforeEach(leereDatenbank);

  it("erhaelt bestehende Buchungen und zeigt die neue Ueberschreitung", async () => {
    const { veranstaltung, dienstleister } = await setup({ budgetCent: 1_000_000, anzahlungCent: 300_000 });
    const buchung = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    await expect(
      updateBuchung(buchung.id, emptyFormState, await bestaetigen(buchung, veranstaltung.id, dienstleister.id, "9000,00")),
    ).rejects.toThrow(/redirect:/);

    // Budget nachtraeglich senken (simuliert eine Aenderung der Veranstaltung).
    await prisma.veranstaltung.update({ where: { id: veranstaltung.id }, data: { budgetCent: 500_000 } });

    // Bestehende verbindliche Buchung bleibt erhalten.
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("BESTAETIGT");

    const uebersicht = await ladeBudgetuebersicht(veranstaltung.id);
    expect(uebersicht.verbindlichCent).toBe(900_000);
    expect(uebersicht.ueberschreitungCent).toBe(400_000);
    expect(uebersicht.status).toBe("UEBERSCHRITTEN");
  });

  it("verlangt nach einer Budgetsenkung fuer neue Buchungen eine Freigabe", async () => {
    const { veranstaltung, dienstleister } = await setup({ budgetCent: 1_000_000, anzahlungCent: 300_000 });
    const a = await buchungAnlegen(veranstaltung.id, dienstleister.id);
    const b = await buchungAnlegen(veranstaltung.id, dienstleister.id);

    await expect(
      updateBuchung(a.id, emptyFormState, await bestaetigen(a, veranstaltung.id, dienstleister.id, "9000,00")),
    ).rejects.toThrow(/redirect:/);

    await prisma.veranstaltung.update({ where: { id: veranstaltung.id }, data: { budgetCent: 500_000 } });

    const result = await updateBuchung(
      b.id,
      emptyFormState,
      await bestaetigen(b, veranstaltung.id, dienstleister.id, "1000,00"),
    );
    expect(result.errors.freigabe).toBeDefined();
  });
});
