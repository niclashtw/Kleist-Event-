import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
import { emptyFormState } from "@/lib/forms";
import { createAnzahlung } from "@/app/anzahlungen/actions";
import { deleteBuchung, updateBuchung } from "@/app/buchungen/actions";
import { deleteVeranstaltung, updateVeranstaltung } from "@/app/veranstaltungen/actions";
import { absagen, aktualisiereStornoBuchung, wiederaufnehmen } from "@/app/veranstaltungen/storno-actions";
import { ladeBudgetuebersicht } from "@/lib/budget";
import { erstelleUnterzeichnetenVertrag, leereDatenbank } from "./db-utils";

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

async function basis({ budgetCent = 1_000_000, anzahlungCent = 300_000 }: { budgetCent?: number; anzahlungCent?: number } = {}) {
  const kunde = await prisma.kunde.create({ data: { name: "QA GmbH", kundentyp: "Firma" } });
  const veranstaltung = await prisma.veranstaltung.create({
    data: { bezeichnung: "QA-Gala", kundeId: kunde.id, budgetCent, datum: new Date("2027-06-01T00:00:00Z") },
  });
  if (anzahlungCent > 0) {
    await prisma.anzahlung.create({
      data: { veranstaltungId: veranstaltung.id, betragCent: anzahlungCent, eingangAm: new Date("2020-05-01") },
    });
  }
  const dienstleister = await prisma.dienstleister.create({ data: { firma: "QA Catering" } });
  return { kunde, veranstaltung, dienstleister };
}

async function mitBuchungBasis(opts: { budgetCent?: number; anzahlungCent?: number; status?: string } = {}) {
  const { kunde, veranstaltung, dienstleister } = await basis(opts);
  const status = opts.status ?? "ANGEFRAGT";
  const buchung = await prisma.buchung.create({
    data: {
      leistung: "Buffet",
      geplantCent: 150_000,
      status,
      veranstaltungId: veranstaltung.id,
      dienstleisterId: dienstleister.id,
      statusHistorie: { create: { status } },
    },
  });
  return { kunde, veranstaltung, dienstleister, buchung };
}

function bestaetigungsForm(veranstaltungId: string, dienstleisterId: string, extra: Record<string, string> = {}) {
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

// Aufraeumen nach jedem Test, damit keine Daten in andere Testdateien ueberlaufen
// (die datenbankseitigen Restrict-Regeln machen Reihenfolgeabhaengigkeiten sonst sichtbar).
afterEach(leereDatenbank);

describe("B-1 Schutz finanzieller Daten (Veranstaltung mit Anzahlung)", () => {
  beforeEach(leereDatenbank);

  it("verhindert das Löschen und erhält Veranstaltung, Anzahlung und Historie", async () => {
    const { veranstaltung } = await basis();
    await prisma.anzahlungEreignis.create({
      data: { veranstaltungId: veranstaltung.id, anzahlungId: "x", aktion: "ERFASST", betragNachherCent: 300_000 },
    });

    await expect(deleteVeranstaltung(formData({ id: veranstaltung.id }))).rejects.toThrow(/fehler=finanzen/);

    expect(await prisma.veranstaltung.findUnique({ where: { id: veranstaltung.id } })).not.toBeNull();
    expect(await prisma.anzahlung.count({ where: { veranstaltungId: veranstaltung.id } })).toBe(1);
    expect(await prisma.anzahlungEreignis.count({ where: { veranstaltungId: veranstaltung.id } })).toBe(1);
  });

  it("schützt Anzahlungen zusätzlich auf Datenbankebene (onDelete: Restrict)", async () => {
    const { veranstaltung } = await basis();
    await expect(prisma.veranstaltung.delete({ where: { id: veranstaltung.id } })).rejects.toThrow();
    expect(await prisma.anzahlung.count()).toBe(1);
  });
});

describe("B-3 Datenbankseitiger Schutz historischer Vorgänge", () => {
  beforeEach(leereDatenbank);

  it("schützt Veranstaltung und Buchung mit Änderungshistorie vor direktem Löschen", async () => {
    const { veranstaltung, buchung } = await mitBuchungBasis();
    const gruppe = "gruppe-qa";
    await prisma.veranstaltungAenderung.create({
      data: { veranstaltungId: veranstaltung.id, gruppe, art: "VERANSTALTUNG", feld: "datum" },
    });
    await prisma.aenderungBuchung.create({ data: { gruppe, buchungId: buchung.id } });

    await expect(prisma.buchung.delete({ where: { id: buchung.id } })).rejects.toThrow();
    await expect(prisma.veranstaltung.delete({ where: { id: veranstaltung.id } })).rejects.toThrow();
    expect(await prisma.aenderungBuchung.count()).toBe(1);
    expect(await prisma.veranstaltungAenderung.count()).toBe(1);
  });

  it("schützt Veranstaltung und Buchung mit Stornierungshistorie vor direktem Löschen", async () => {
    const { veranstaltung, buchung } = await mitBuchungBasis();
    const vorgang = await prisma.stornoVorgang.create({
      data: { veranstaltungId: veranstaltung.id, abgesagtAm: new Date("2026-05-01"), grund: "Absage" },
    });
    await prisma.stornoBuchung.create({ data: { vorgangId: vorgang.id, buchungId: buchung.id } });

    await expect(prisma.buchung.delete({ where: { id: buchung.id } })).rejects.toThrow();
    await expect(prisma.veranstaltung.delete({ where: { id: veranstaltung.id } })).rejects.toThrow();
    expect(await prisma.stornoBuchung.count()).toBe(1);
  });

  it("blockiert zulässige Löschvorgänge nicht unnötig", async () => {
    const { veranstaltung } = await basis({ anzahlungCent: 0 });
    await prisma.veranstaltung.delete({ where: { id: veranstaltung.id } });
    expect(await prisma.veranstaltung.count()).toBe(0);

    const { buchung } = await mitBuchungBasis({ anzahlungCent: 0 });
    await prisma.buchung.delete({ where: { id: buchung.id } });
    expect(await prisma.buchungStatusEreignis.count()).toBe(0);
  });
});

describe("B-4 Löschschutz Buchung mit Rechnung", () => {
  beforeEach(leereDatenbank);

  it("verhindert das Löschen und erhält Rechnung und Zahlung", async () => {
    const { veranstaltung, buchung } = await mitBuchungBasis();
    const rechnung = await prisma.rechnung.create({
      data: { veranstaltungId: veranstaltung.id, buchungId: buchung.id, art: "REST", betragCent: 100_000, status: "VERSENDET" },
    });
    await prisma.zahlung.create({ data: { rechnungId: rechnung.id, betragCent: 50_000, zahlungsdatum: new Date("2026-06-01") } });

    await expect(deleteBuchung(formData({ id: buchung.id }))).rejects.toThrow(/fehler=finanzen/);

    expect(await prisma.buchung.findUnique({ where: { id: buchung.id } })).not.toBeNull();
    expect(await prisma.rechnung.count()).toBe(1);
    expect(await prisma.zahlung.count()).toBe(1);
  });

  it("löscht eine Buchung ohne finanzielle Nachweise regulär", async () => {
    const { buchung } = await mitBuchungBasis({ anzahlungCent: 0 });
    await expect(deleteBuchung(formData({ id: buchung.id }))).rejects.toThrow(/tab=buchungen/);
    expect(await prisma.buchung.findUnique({ where: { id: buchung.id } })).toBeNull();
  });
});

describe("B-5 Wiederaufnahme und stornierte Verträge", () => {
  beforeEach(leereDatenbank);

  it("schützt eine tatsächlich stornierte Vertragsgrundlage dauerhaft und erlaubt eine neue Vereinbarung", async () => {
    const { veranstaltung, dienstleister, buchung } = await mitBuchungBasis();
    const alterVertrag = await erstelleUnterzeichnetenVertrag(buchung.id, "Alt-Vertrag");

    await expect(
      absagen(
        emptyFormState,
        formData({ veranstaltungId: veranstaltung.id, abgesagtAm: "2026-05-01", grund: "Kunde hat abgesagt", bestaetigung: "1", zurueck: "/x" }),
      ),
    ).rejects.toThrow(/redirect:/);

    const stornoBuchung = await prisma.stornoBuchung.findFirstOrThrow({ where: { buchungId: buchung.id } });
    await expect(
      aktualisiereStornoBuchung(
        stornoBuchung.id,
        emptyFormState,
        formData({ status: "STORNIERUNG_GEPRUEFT", geklaertAm: "2026-05-02", zurueck: "/x" }),
      ),
    ).rejects.toThrow(/redirect:/);

    await expect(
      wiederaufnehmen(
        emptyFormState,
        formData({ veranstaltungId: veranstaltung.id, zielstatus: "GEPLANT", bestaetigung: "1", zurueck: "/x" }),
      ),
    ).rejects.toThrow(/redirect:/);

    // Die alte, tatsächlich stornierte Vertragsgrundlage darf nicht wiederverwendet werden.
    const versuch = await updateBuchung(
      buchung.id,
      emptyFormState,
      bestaetigungsForm(veranstaltung.id, dienstleister.id, { bestaetigenderVertragId: alterVertrag.id }),
    );
    expect(versuch.errors.bestaetigenderVertragId).toBeDefined();
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("ANGEFRAGT");

    // Eine neue Buchung mit eigener Vertragsgrundlage ist möglich.
    const neueBuchung = await prisma.buchung.create({
      data: {
        leistung: "Neues Buffet",
        geplantCent: 150_000,
        status: "ANGEFRAGT",
        veranstaltungId: veranstaltung.id,
        dienstleisterId: dienstleister.id,
        statusHistorie: { create: { status: "ANGEFRAGT" } },
      },
    });
    const neuerVertrag = await erstelleUnterzeichnetenVertrag(neueBuchung.id, "Neu-Vertrag");
    await expect(
      updateBuchung(
        neueBuchung.id,
        emptyFormState,
        bestaetigungsForm(veranstaltung.id, dienstleister.id, { bestaetigenderVertragId: neuerVertrag.id }),
      ),
    ).rejects.toThrow(/redirect:/);
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: neueBuchung.id } })).status).toBe("BESTAETIGT");

    // Historische Stornierung bleibt unverändert erhalten.
    expect((await prisma.stornoBuchung.findUniqueOrThrow({ where: { id: stornoBuchung.id } })).bearbeitungsstatus).toBe(
      "STORNIERUNG_GEPRUEFT",
    );
    expect((await prisma.vertrag.findUniqueOrThrow({ where: { id: alterVertrag.id } })).status).toBe("UNTERSCHRIEBEN");
  });

  it("zählt eine tatsächlich stornierte Buchung nicht mehr als aktive Kosten (keine Doppelzählung)", async () => {
    const { veranstaltung, dienstleister } = await basis();
    const buchung = await prisma.buchung.create({
      data: {
        leistung: "Buffet",
        status: "BESTAETIGT",
        bestaetigtCent: 900_000,
        veranstaltungId: veranstaltung.id,
        dienstleisterId: dienstleister.id,
        statusHistorie: { create: { status: "BESTAETIGT" } },
      },
    });
    expect((await ladeBudgetuebersicht(veranstaltung.id)).verbindlichCent).toBe(900_000);

    const vorgang = await prisma.stornoVorgang.create({
      data: { veranstaltungId: veranstaltung.id, abgesagtAm: new Date("2026-05-01"), grund: "Absage" },
    });
    await prisma.stornoBuchung.create({
      data: { vorgangId: vorgang.id, buchungId: buchung.id, bearbeitungsstatus: "STORNIERUNG_GEPRUEFT" },
    });

    expect((await ladeBudgetuebersicht(veranstaltung.id)).verbindlichCent).toBe(0);
  });
});

describe("B-6 Vertragsnachweis für neue Bestätigungen", () => {
  beforeEach(leereDatenbank);

  it("verlangt einen zugeordneten Vertrag", async () => {
    const { veranstaltung, dienstleister, buchung } = await mitBuchungBasis();
    const result = await updateBuchung(buchung.id, emptyFormState, bestaetigungsForm(veranstaltung.id, dienstleister.id));
    expect(result.errors.bestaetigenderVertragId).toBeDefined();
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } })).status).toBe("ANGEFRAGT");
  });

  it("lehnt einen Vertrag einer anderen Buchung ab", async () => {
    const { veranstaltung, dienstleister, buchung } = await mitBuchungBasis();
    const andere = await prisma.buchung.create({
      data: {
        leistung: "Andere",
        status: "ANGEFRAGT",
        veranstaltungId: veranstaltung.id,
        dienstleisterId: dienstleister.id,
        statusHistorie: { create: { status: "ANGEFRAGT" } },
      },
    });
    const fremderVertrag = await erstelleUnterzeichnetenVertrag(andere.id);
    const result = await updateBuchung(
      buchung.id,
      emptyFormState,
      bestaetigungsForm(veranstaltung.id, dienstleister.id, { bestaetigenderVertragId: fremderVertrag.id }),
    );
    expect(result.errors.bestaetigenderVertragId).toBeDefined();
  });

  it("lehnt einen nicht unterzeichneten Vertrag ab", async () => {
    const { veranstaltung, dienstleister, buchung } = await mitBuchungBasis();
    const entwurf = await prisma.vertrag.create({ data: { bezeichnung: "Entwurf", buchungId: buchung.id } });
    await prisma.vertragDokument.create({
      data: { vertragId: entwurf.id, dateiname: "entwurf.pdf", mimeTyp: "application/pdf", groesseBytes: 10 },
    });
    const result = await updateBuchung(
      buchung.id,
      emptyFormState,
      bestaetigungsForm(veranstaltung.id, dienstleister.id, { bestaetigenderVertragId: entwurf.id }),
    );
    expect(result.errors.bestaetigenderVertragId).toBeDefined();
  });

  it("lehnt einen unterzeichneten Vertrag ohne Unterlage ab", async () => {
    const { veranstaltung, dienstleister, buchung } = await mitBuchungBasis();
    const vertrag = await prisma.vertrag.create({
      data: { bezeichnung: "Signiert ohne Unterlage", buchungId: buchung.id, status: "UNTERSCHRIEBEN", unterzeichnungsdatum: new Date() },
    });
    const result = await updateBuchung(
      buchung.id,
      emptyFormState,
      bestaetigungsForm(veranstaltung.id, dienstleister.id, { bestaetigenderVertragId: vertrag.id }),
    );
    expect(result.errors.bestaetigenderVertragId).toBeDefined();
  });

  it("bestätigt mit gültigem Vertrag und speichert die Vertragsgrundlage", async () => {
    const { veranstaltung, dienstleister, buchung } = await mitBuchungBasis();
    const vertrag = await erstelleUnterzeichnetenVertrag(buchung.id);
    await expect(
      updateBuchung(
        buchung.id,
        emptyFormState,
        bestaetigungsForm(veranstaltung.id, dienstleister.id, { bestaetigenderVertragId: vertrag.id }),
      ),
    ).rejects.toThrow(/redirect:/);
    const gelesen = await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } });
    expect(gelesen.status).toBe("BESTAETIGT");
    expect(gelesen.bestaetigenderVertragId).toBe(vertrag.id);
  });

  it("verändert historisch bestätigte Buchungen ohne Vertrag nicht rückwirkend", async () => {
    const { veranstaltung, dienstleister, buchung } = await mitBuchungBasis();
    await prisma.buchung.update({
      where: { id: buchung.id },
      data: {
        status: "BESTAETIGT",
        bestaetigtCent: 160_000,
        bestaetigtAm: new Date("2025-01-01"),
        bestaetigungsgrundlage: "VERTRAG_UNTERSCHRIEBEN",
      },
    });
    await expect(
      updateBuchung(
        buchung.id,
        emptyFormState,
        formData({
          leistung: "Buffet",
          dienstleisterId: dienstleister.id,
          veranstaltungId: veranstaltung.id,
          geplant: "1500,00",
          status: "DURCHGEFUEHRT",
        }),
      ),
    ).rejects.toThrow(/redirect:/);
    const gelesen = await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } });
    expect(gelesen.status).toBe("DURCHGEFUEHRT");
    expect(gelesen.bestaetigenderVertragId).toBeNull();
  });
});

describe("B-7 Schutz vor Doppelübermittlung (Anzahlungen)", () => {
  beforeEach(leereDatenbank);

  it("blockiert eine wiederholte Übermittlung mit demselben Token", async () => {
    const { veranstaltung } = await basis({ anzahlungCent: 0 });
    await expect(
      createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag: "1000,00", eingangAm: "2020-05-01", formToken: "qa-b7-1" })),
    ).rejects.toThrow(/redirect:/);

    const wiederholung = await createAnzahlung(
      emptyFormState,
      formData({ veranstaltungId: veranstaltung.id, betrag: "1000,00", eingangAm: "2020-05-01", formToken: "qa-b7-1" }),
    );
    expect(wiederholung.errors.betrag).toBeDefined();
    expect(await prisma.anzahlung.count()).toBe(1);
  });

  it("erlaubt zwei bewusst erfasste identische Zahlungen mit unterschiedlichen Tokens", async () => {
    const { veranstaltung } = await basis({ anzahlungCent: 0 });
    await expect(
      createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag: "1000,00", eingangAm: "2020-05-01", formToken: "qa-b7-2a" })),
    ).rejects.toThrow(/redirect:/);
    await expect(
      createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag: "1000,00", eingangAm: "2020-05-01", formToken: "qa-b7-2b" })),
    ).rejects.toThrow(/redirect:/);
    expect(await prisma.anzahlung.count()).toBe(2);
  });
});

describe("B-8 Budgetsenkung unter verbindliche Kosten", () => {
  beforeEach(leereDatenbank);

  async function mitVerbindlichenKosten(kostenCent = 900_000) {
    const { kunde, veranstaltung, dienstleister } = await basis();
    await prisma.buchung.create({
      data: {
        leistung: "Buffet",
        status: "BESTAETIGT",
        bestaetigtCent: kostenCent,
        veranstaltungId: veranstaltung.id,
        dienstleisterId: dienstleister.id,
        statusHistorie: { create: { status: "BESTAETIGT" } },
      },
    });
    return { kunde, veranstaltung };
  }

  function aenderung(veranstaltungId: string, kundeId: string, budget: string, extra: Record<string, string> = {}) {
    return formData({ bezeichnung: "QA-Gala", kundeId, budget, veranstaltungsstatus: "GEPLANT", ...extra });
  }

  it("verlangt eine ausdrückliche Bestätigung und ändert nichts ohne sie", async () => {
    const { kunde, veranstaltung } = await mitVerbindlichenKosten();
    const result = await updateVeranstaltung(veranstaltung.id, emptyFormState, aenderung(veranstaltung.id, kunde.id, "5000,00"));
    expect(result.errors.budgetSenkungBestaetigt).toBeDefined();
    expect((await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } })).budgetCent).toBe(1_000_000);
  });

  it("speichert mit Bestätigung und dokumentiert die Freigabe im Änderungsverlauf", async () => {
    const { kunde, veranstaltung } = await mitVerbindlichenKosten();
    await expect(
      updateVeranstaltung(
        veranstaltung.id,
        emptyFormState,
        aenderung(veranstaltung.id, kunde.id, "5000,00", { budgetSenkungBestaetigt: "on" }),
      ),
    ).rejects.toThrow(/redirect:/);
    expect((await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } })).budgetCent).toBe(500_000);
    const eintraege = await prisma.veranstaltungAenderung.findMany({ where: { veranstaltungId: veranstaltung.id, feld: "budgetCent" } });
    expect(eintraege.length).toBeGreaterThan(0);
    expect(eintraege[0].grund ?? "").toContain("Budgetüberschreitung ausdrücklich freigegeben");
  });

  it("verlangt keine Bestätigung, wenn das neue Budget die verbindlichen Kosten nicht unterschreitet", async () => {
    const { kunde, veranstaltung } = await mitVerbindlichenKosten();
    await expect(
      updateVeranstaltung(veranstaltung.id, emptyFormState, aenderung(veranstaltung.id, kunde.id, "9500,00")),
    ).rejects.toThrow(/redirect:/);
    expect((await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } })).budgetCent).toBe(950_000);
  });
});

describe("B-9 Transaktionale Anzahlungsverwaltung", () => {
  beforeEach(leereDatenbank);

  it("speichert Anzahlung und Historieneintrag gemeinsam", async () => {
    const { veranstaltung } = await basis({ anzahlungCent: 0 });
    await expect(
      createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag: "1000,00", eingangAm: "2020-05-01", formToken: "qa-b9-1" })),
    ).rejects.toThrow(/redirect:/);
    expect(await prisma.anzahlung.count()).toBe(1);
    expect(await prisma.anzahlungEreignis.count()).toBe(1);
  });

  it("rollt bei einem Fehler den finanziellen Vorgang vollständig zurück", async () => {
    const { veranstaltung } = await basis({ anzahlungCent: 0 });
    await prisma.$executeRawUnsafe(
      'CREATE TRIGGER IF NOT EXISTS qa_block_anzahlung_ereignis BEFORE INSERT ON "AnzahlungEreignis" BEGIN SELECT RAISE(ABORT, \'qa-block\'); END;',
    );
    try {
      await expect(
        createAnzahlung(emptyFormState, formData({ veranstaltungId: veranstaltung.id, betrag: "1000,00", eingangAm: "2020-05-01", formToken: "qa-b9-2" })),
      ).rejects.toThrow();
      expect(await prisma.anzahlung.count({ where: { veranstaltungId: veranstaltung.id } })).toBe(0);
      expect(await prisma.anzahlungEreignis.count()).toBe(0);
    } finally {
      await prisma.$executeRawUnsafe("DROP TRIGGER IF EXISTS qa_block_anzahlung_ereignis");
    }
  });
});
