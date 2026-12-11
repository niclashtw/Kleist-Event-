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
import { createTermin, deleteTermin, updateTermin } from "@/app/termine/actions";
import { deleteVeranstaltung } from "@/app/veranstaltungen/actions";
import { emptyFormState } from "@/lib/forms";
import { toDateInput } from "@/lib/format";

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

async function leereDatenbank() {
  await prisma.termin.deleteMany();
  await prisma.aufgabe.deleteMany();
  await prisma.anzahlungEreignis.deleteMany();
  await prisma.anzahlung.deleteMany();
  await prisma.risikoakzeptanz.deleteMany();
  await prisma.buchungStatusEreignis.deleteMany();
  await prisma.buchung.deleteMany();
  await prisma.veranstaltung.deleteMany();
  await prisma.kunde.deleteMany();
  await prisma.dienstleister.deleteMany();
  await prisma.gewerk.deleteMany();
}

async function veranstaltungAnlegen(bezeichnung = "Gala"): Promise<string> {
  const kunde = await prisma.kunde.create({ data: { name: "Testfirma GmbH", kundentyp: "Firma" } });
  const veranstaltung = await prisma.veranstaltung.create({ data: { bezeichnung, kundeId: kunde.id } });
  return veranstaltung.id;
}

function basisFelder(veranstaltungId: string): Record<string, string> {
  return {
    bezeichnung: "Kundenbriefing",
    beschreibung: "Abstimmung des Ablaufs",
    datum: "2026-07-15",
    beginn: "10:00",
    ende: "11:30",
    ueberMitternacht: "",
    ort: "Tafelwerk",
    veranstaltungId,
    zurueck: `/veranstaltungen/${veranstaltungId}`,
  };
}

describe("Server-Actions fuer Termine", () => {
  beforeEach(leereDatenbank);

  it("erstellt einen Termin und ordnet ihn der Veranstaltung zu", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    await expect(
      createTermin(emptyFormState, formData(basisFelder(veranstaltungId))),
    ).rejects.toThrow(`redirect:/veranstaltungen/${veranstaltungId}`);

    const termin = await prisma.termin.findFirstOrThrow();
    expect(termin.bezeichnung).toBe("Kundenbriefing");
    expect(termin.veranstaltungId).toBe(veranstaltungId);
    expect(toDateInput(termin.datum)).toBe("2026-07-15");
    expect(termin.beginnMinuten).toBe(600);
    expect(termin.endeMinuten).toBe(690);
    expect(termin.endeTagesversatz).toBe(0);
    expect(termin.ort).toBe("Tafelwerk");
  });

  it("lehnt eine leere Terminbezeichnung ab und speichert nichts", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    const result = await createTermin(emptyFormState, formData({ ...basisFelder(veranstaltungId), bezeichnung: "  " }));
    expect(result.errors.bezeichnung).toBeTruthy();
    expect(await prisma.termin.count()).toBe(0);
  });

  it("lehnt eine nicht existierende Veranstaltung ab", async () => {
    const result = await createTermin(emptyFormState, formData(basisFelder("gibt-es-nicht")));
    expect(result.errors.veranstaltungId).toBeTruthy();
    expect(await prisma.termin.count()).toBe(0);
  });

  it("lehnt eine Endzeit vor dem Beginn ab", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    const result = await createTermin(
      emptyFormState,
      formData({ ...basisFelder(veranstaltungId), beginn: "10:00", ende: "09:00" }),
    );
    expect(result.errors.ende).toBeTruthy();
    expect(await prisma.termin.count()).toBe(0);
  });

  it("speichert einen Termin ueber Mitternacht mit Tagesversatz", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    await expect(
      createTermin(
        emptyFormState,
        formData({
          ...basisFelder(veranstaltungId),
          datum: "2026-12-31",
          beginn: "22:00",
          ende: "02:00",
          ueberMitternacht: "on",
        }),
      ),
    ).rejects.toThrow(RedirectError);

    const termin = await prisma.termin.findFirstOrThrow();
    expect(termin.endeTagesversatz).toBe(1);
    expect(termin.endeMinuten).toBe(120);
  });

  it("lehnt nicht existierende Uhrzeiten beim Wechsel zur Sommerzeit ab", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    const result = await createTermin(
      emptyFormState,
      formData({ ...basisFelder(veranstaltungId), datum: "2026-03-29", beginn: "02:30", ende: "" }),
    );
    expect(result.errors.beginn).toBeTruthy();
    expect(await prisma.termin.count()).toBe(0);
  });

  it("trennt Termine verschiedener Veranstaltungen", async () => {
    const erste = await veranstaltungAnlegen("Gala A");
    const zweite = await veranstaltungAnlegen("Gala B");
    await createTermin(emptyFormState, formData(basisFelder(erste))).catch(() => undefined);
    await createTermin(emptyFormState, formData(basisFelder(zweite))).catch(() => undefined);

    expect(await prisma.termin.count({ where: { veranstaltungId: erste } })).toBe(1);
    expect(await prisma.termin.count({ where: { veranstaltungId: zweite } })).toBe(1);
  });

  it("bearbeitet einen Termin", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    await createTermin(emptyFormState, formData(basisFelder(veranstaltungId))).catch(() => undefined);
    const termin = await prisma.termin.findFirstOrThrow();

    await expect(
      updateTermin(
        termin.id,
        emptyFormState,
        formData({ ...basisFelder(veranstaltungId), bezeichnung: "Briefing final", beginn: "14:00", ende: "" }),
      ),
    ).rejects.toThrow(RedirectError);

    const aktualisiert = await prisma.termin.findUniqueOrThrow({ where: { id: termin.id } });
    expect(aktualisiert.bezeichnung).toBe("Briefing final");
    expect(aktualisiert.beginnMinuten).toBe(840);
    expect(aktualisiert.endeMinuten).toBeNull();
  });

  it("loescht einen Termin nach Bestaetigung", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    await createTermin(emptyFormState, formData(basisFelder(veranstaltungId))).catch(() => undefined);
    const termin = await prisma.termin.findFirstOrThrow();

    await expect(deleteTermin(formData({ id: termin.id, zurueck: "/termine" }))).rejects.toThrow("redirect:/termine");
    expect(await prisma.termin.count()).toBe(0);
  });

  it("schuetzt eine Veranstaltung mit Terminen vor dem Loeschen", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    await createTermin(emptyFormState, formData(basisFelder(veranstaltungId))).catch(() => undefined);

    await expect(deleteVeranstaltung(formData({ id: veranstaltungId }))).rejects.toThrow(
      `redirect:/veranstaltungen/${veranstaltungId}?fehler=termine`,
    );
    expect(await prisma.veranstaltung.count({ where: { id: veranstaltungId } })).toBe(1);
  });
});
