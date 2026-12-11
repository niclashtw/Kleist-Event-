import { describe, expect, it } from "vitest";
import { berechneBr05, berechneRestbetragHinweise, regulaererRestbetragCent, restrechnungsStichtag } from "@/lib/br05";
import type { RechnungBasis } from "@/lib/rechnungen";

const EVENT = new Date(Date.UTC(2026, 11, 31)); // 31.12.2026
const STICHTAG = new Date(Date.UTC(2026, 11, 17)); // 17.12.2026
const VOR_FRIST = new Date(Date.UTC(2026, 11, 11)); // 11.12.2026 (Frist läuft noch)
const NACH_FRIST = new Date(Date.UTC(2026, 11, 20)); // 20.12.2026 (Frist verstrichen)

function rest(over: Partial<RechnungBasis> = {}): RechnungBasis {
  return { id: "rest", richtung: "AUSGANG", art: "REST", status: "FESTGESCHRIEBEN", betragCent: 1400000, ...over };
}

function br05(rechnungen: RechnungBasis[], heute = VOR_FRIST, over: Record<string, unknown> = {}) {
  return berechneBr05({
    datum: EVENT,
    veranstaltungsstatus: "BESTAETIGT",
    angebotsstatus: "ANGENOMMEN",
    rechnungen,
    heute,
    ...over,
  });
}

describe("BR05 – Stichtag", () => {
  it("berechnet den Stichtag als Veranstaltungsdatum minus 14 Kalendertage", () => {
    expect(restrechnungsStichtag(EVENT).toISOString()).toBe(STICHTAG.toISOString());
  });

  it("liefert ohne Veranstaltungsdatum KEIN_DATUM", () => {
    expect(br05([], VOR_FRIST, { datum: null }).status).toBe("KEIN_DATUM");
  });
});

describe("BR05 – Versand wird geprüft, nicht Zahlung", () => {
  it("gilt bei Versand am Stichtag als fristgerecht", () => {
    expect(br05([rest({ versandAm: STICHTAG })], NACH_FRIST).status).toBe("FRISTGERECHT");
  });

  it("gilt bei früherem Versand als fristgerecht", () => {
    expect(br05([rest({ versandAm: new Date(Date.UTC(2026, 11, 1)) })]).status).toBe("FRISTGERECHT");
  });

  it("läuft, solange der Stichtag nicht erreicht ist (auch mit bezahlter Rechnung ohne Versand)", () => {
    expect(br05([rest({ versandAm: null, zahlungen: [{ betragCent: 1400000, zahlungsdatum: VOR_FRIST }] })]).status).toBe("LAEUFT");
  });

  it("meldet fehlende Restrechnung nach Fristablauf", () => {
    expect(br05([], NACH_FRIST).status).toBe("FEHLT");
  });

  it("meldet nicht versendete festgeschriebene Restrechnung", () => {
    expect(br05([rest({ versandAm: null })], NACH_FRIST).status).toBe("NICHT_VERSENDET");
  });

  it("zählt einen Entwurf nicht als Versand", () => {
    expect(br05([rest({ status: "ENTWURF", versandAm: STICHTAG })], NACH_FRIST).status).toBe("NICHT_VERSENDET");
  });

  it("meldet verspäteten Versand", () => {
    expect(br05([rest({ versandAm: new Date(Date.UTC(2026, 11, 18)) })], NACH_FRIST).status).toBe("VERSPAETET");
  });

  it("zählt zukünftige Versanddaten nicht", () => {
    expect(br05([rest({ versandAm: new Date(Date.UTC(2099, 0, 1)) })], NACH_FRIST).status).toBe("NICHT_VERSENDET");
  });
});

describe("BR05 – abgesagte, abgelehnte und durchgeführte Veranstaltungen", () => {
  it("ist bei abgesagten Veranstaltungen inaktiv", () => {
    expect(br05([], NACH_FRIST, { veranstaltungsstatus: "ABGESAGT" }).status).toBe("INAKTIV");
  });

  it("ist bei abgelehntem Angebot inaktiv", () => {
    expect(br05([], NACH_FRIST, { veranstaltungsstatus: "GEPLANT", angebotsstatus: "ABGELEHNT" }).status).toBe("INAKTIV");
  });

  it("markiert durchgeführte Veranstaltungen als historisch (keine aktive Warnung)", () => {
    const ergebnis = br05([], NACH_FRIST, { veranstaltungsstatus: "DURCHGEFUEHRT" });
    expect(ergebnis.status).toBe("FEHLT");
    expect(ergebnis.historisch).toBe(true);
    expect(ergebnis.warnungAktiv).toBe(false);
  });

  it("erzeugt bei fehlender Restrechnung innerhalb der Frist keine aktive Warnung", () => {
    expect(br05([], VOR_FRIST).warnungAktiv).toBe(false);
  });

  it("erzeugt nach Fristablauf eine aktive Warnung", () => {
    expect(br05([], NACH_FRIST).warnungAktiv).toBe(true);
  });
});

describe("BR05 – Restbetrag", () => {
  it("regulär 70 % des Auftragswerts", () => {
    expect(regulaererRestbetragCent(2000000)).toBe(1400000);
  });

  it("zeigt regulären Betrag und noch nicht fakturierten Auftragswert", () => {
    const hinweise = berechneRestbetragHinweise({
      auftragswertCent: 2000000,
      rechnungen: [rest({ art: "ANZAHLUNG", betragCent: 600000, status: "FESTGESCHRIEBEN" })],
    });
    expect(hinweise.regulaerCent).toBe(1400000);
    expect(hinweise.fakturiertCent).toBe(600000);
    expect(hinweise.nichtFakturiertCent).toBe(1400000);
  });

  it("berücksichtigt Entwürfe nicht beim fakturierten Betrag", () => {
    const hinweise = berechneRestbetragHinweise({
      auftragswertCent: 2000000,
      rechnungen: [rest({ art: "ANZAHLUNG", betragCent: 600000, status: "ENTWURF" })],
    });
    expect(hinweise.fakturiertCent).toBe(0);
  });
});
