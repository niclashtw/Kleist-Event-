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
import { createVeranstaltung, updateVeranstaltung } from "@/app/veranstaltungen/actions";
import { berechneVendorCutoff, berechneVendorCutoffUebersicht } from "@/lib/cutoff";
import { toDateInput } from "@/lib/format";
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

describe("Vendor-Cutoff wird aus dem Veranstaltungsdatum abgeleitet", () => {
  beforeEach(leereDatenbank);

  it("setzt den Cutoff beim Anlegen exakt 21 Tage vor das Datum", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "Kunde", kundentyp: "Firma" } });
    await expect(
      createVeranstaltung(
        emptyFormState,
        formData({ bezeichnung: "Sommerfest", kundeId: kunde.id, datum: "2027-06-12", angebotsstatus: "OFFEN", veranstaltungsstatus: "GEPLANT" }),
      ),
    ).rejects.toThrow(/redirect:/);

    const veranstaltung = await prisma.veranstaltung.findFirstOrThrow();
    expect(toDateInput(veranstaltung.vendorCutoff)).toBe("2027-05-22");
    expect(veranstaltung.vendorCutoff?.getTime()).toBe(berechneVendorCutoff(veranstaltung.datum!)?.getTime());
  });

  it("berechnet den Cutoff bei einer Datumsaenderung neu", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "Kunde", kundentyp: "Firma" } });
    const veranstaltung = await prisma.veranstaltung.create({
      data: { bezeichnung: "Gala", kundeId: kunde.id, datum: new Date(Date.UTC(2027, 5, 12)) },
    });

    await expect(
      updateVeranstaltung(
        veranstaltung.id,
        emptyFormState,
        formData({ bezeichnung: "Gala", kundeId: kunde.id, datum: "2027-07-01", angebotsstatus: "OFFEN", veranstaltungsstatus: "GEPLANT" }),
      ),
    ).rejects.toThrow(/redirect:/);

    const nachher = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(toDateInput(nachher.vendorCutoff)).toBe("2027-06-10"); // 21 Tage vor 2027-07-01
    expect(nachher.vendorCutoff?.getTime()).toBe(berechneVendorCutoff(nachher.datum!)?.getTime());
  });

  it("verwendet bei abweichenden Altdaten das berechnete Datum und ueberschreibt nichts stillschweigend", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "Kunde", kundentyp: "Firma" } });
    const datum = new Date(Date.UTC(2027, 5, 12)); // korrekter Cutoff: 2027-05-22
    const abweichend = new Date(Date.UTC(2027, 5, 1)); // bewusst falsch gespeichert
    const veranstaltung = await prisma.veranstaltung.create({
      data: { bezeichnung: "Altdaten", kundeId: kunde.id, datum, vendorCutoff: abweichend },
    });

    // Die Anzeige/Berechnung nutzt das Datum als massgebliche Grundlage.
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: veranstaltung.datum,
      veranstaltungsstatus: veranstaltung.veranstaltungsstatus,
      buchungen: [],
      akzeptanzen: [],
      heute: new Date(Date.UTC(2027, 4, 1)),
    });
    expect(toDateInput(uebersicht.cutoff)).toBe("2027-05-22");

    // Der abweichende Altwert bleibt unveraendert (keine stille Korrektur).
    const unveraendert = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(unveraendert.vendorCutoff?.getTime()).toBe(abweichend.getTime());
  });
});
