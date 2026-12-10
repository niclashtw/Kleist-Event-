import "dotenv/config";
import { prisma } from "../lib/prisma";
import { ensureGewerke } from "../lib/gewerke";

// Ausschliesslich fiktive Beispieldaten. Keine echten Personen oder Firmen.
async function main() {
  await prisma.anzahlungEreignis.deleteMany();
  await prisma.anzahlung.deleteMany();
  await prisma.risikoakzeptanz.deleteMany();
  await prisma.buchungStatusEreignis.deleteMany();
  await prisma.buchung.deleteMany();
  await prisma.veranstaltung.deleteMany();
  await prisma.kunde.deleteMany();
  await prisma.dienstleister.deleteMany();
  await prisma.gewerk.deleteMany();

  // Gewerke sicherstellen (idempotent) und als Nachschlageliste laden.
  await ensureGewerke();
  const gewerke = new Map(
    (await prisma.gewerk.findMany()).map((gewerk) => [gewerk.name, gewerk.id] as const),
  );
  const gewerkIds = (...namen: string[]) => namen.map((name) => ({ id: gewerke.get(name)! }));

  // Fiktive Dienstleister.
  const tafelwerk = await prisma.dienstleister.create({
    data: {
      firma: "Tafelwerk Catering",
      ansprechpartner: "Nadia Reuter",
      telefon: "030 555 0410",
      email: "kontakt@tafelwerk-beispiel.de",
      zuverlaessigkeit: 5,
      erfahrungsnotizen: "Immer pünktlich, sehr flexibel bei Sonderkost. Rechnung kommt zuverlässig per E-Mail.",
      gewerke: { connect: gewerkIds("Catering", "Servicepersonal") },
    },
  });

  const lichtwerk = await prisma.dienstleister.create({
    data: {
      firma: "Lichtwerk Veranstaltungstechnik",
      ansprechpartner: "Jonas Kappel",
      telefon: "040 555 0411",
      email: "technik@lichtwerk-beispiel.de",
      zuverlaessigkeit: 4,
      erfahrungsnotizen: "Sehr gutes Licht, beim Aufbau zeitweise knapp kalkuliert.",
      gewerke: { connect: gewerkIds("Veranstaltungstechnik", "Musik & Entertainment") },
    },
  });

  const auenhof = await prisma.dienstleister.create({
    data: {
      firma: "Landgut Auenhof",
      ansprechpartner: "Frau Ehlers",
      telefon: "033 555 0412",
      email: "events@auenhof-beispiel.de",
      zuverlaessigkeit: 5,
      erfahrungsnotizen: "Schöne Location, klare Absprachen, gerne wieder.",
      gewerke: { connect: gewerkIds("Location", "Dekoration") },
    },
  });

  const studiolicht = await prisma.dienstleister.create({
    data: {
      firma: "Studiolicht Fotografie",
      ansprechpartner: "Mira Falk",
      telefon: "030 555 0413",
      email: "hallo@studiolicht-beispiel.de",
      zuverlaessigkeit: null,
      erfahrungsnotizen: "Neu im Verzeichnis, noch nicht bewertet.",
      gewerke: { connect: gewerkIds("Fotografie", "Videografie") },
    },
  });

  const nordwind = await prisma.kunde.create({
    data: {
      name: "Nordwind GmbH",
      ansprechpartner: "Laura Sommer",
      kundentyp: "Firma",
      telefon: "030 555 0101",
      email: "sommer@nordwind-beispiel.de",
      stammkunde: true,
      praeferenzen: "Ruhige Räume, vegetarisches Menü, keine laute Musik vor 19 Uhr.",
      erfahrungsnotizen: "Sehr zuverlässig, entscheidet schnell. Rechnungen bitte an die Buchhaltung.",
    },
  });

  const brandner = await prisma.kunde.create({
    data: {
      name: "Familie Brandner",
      ansprechpartner: "Tobias Brandner",
      kundentyp: "Privatperson",
      telefon: "0170 555 0202",
      email: "brandner@beispiel-mail.de",
      stammkunde: false,
      praeferenzen: "Persönliche Ansprache, viel Deko, regionale Speisen.",
      erfahrungsnotizen: "Erstes Gespräch freundlich, wünscht Angebot per E-Mail.",
    },
  });

  const hafenlicht = await prisma.kunde.create({
    data: {
      name: "Kulturverein Hafenlicht e.V.",
      ansprechpartner: "Miriam Vogt",
      kundentyp: "Verein",
      telefon: "040 555 0303",
      email: "vorstand@hafenlicht-beispiel.de",
      stammkunde: true,
      praeferenzen: "Ehrenamtliche Helfer einplanen, günstige Optionen bevorzugt.",
      erfahrungsnotizen: "Arbeitet mit festen Partnern zusammen, Budget wird gemeinsam beschlossen.",
    },
  });

  const jahresauftakt = await prisma.veranstaltung.create({
    data: {
      bezeichnung: "Jahresauftakt 2027",
      art: "Firmenveranstaltung",
      datum: new Date("2027-01-15T00:00:00"),
      ort: "Hotel Stadtblick, Berlin",
      teilnehmerzahl: 180,
      budgetCent: 2450000,
      angebotsstatus: "ANGENOMMEN",
      veranstaltungsstatus: "BESTAETIGT",
      anzahlungsstatus: "ANGEZAHLT",
      vendorCutoff: new Date("2026-12-25T00:00:00"),
      kundeId: nordwind.id,
    },
  });

  await prisma.veranstaltung.create({
    data: {
      bezeichnung: "Produktlaunch Frühjahr",
      art: "Firmenveranstaltung",
      datum: new Date("2027-04-08T00:00:00"),
      ort: "Loft Werft 7, Hamburg",
      teilnehmerzahl: 120,
      budgetCent: 1780050,
      angebotsstatus: "VERSENDET",
      veranstaltungsstatus: "GEPLANT",
      anzahlungsstatus: "OFFEN",
      vendorCutoff: new Date("2027-03-18T00:00:00"),
      kundeId: nordwind.id,
    },
  });

  const silberhochzeit = await prisma.veranstaltung.create({
    data: {
      bezeichnung: "Silberhochzeit Brandner",
      art: "Private Feier",
      datum: new Date("2027-03-14T00:00:00"),
      ort: "Landgut Auenhof",
      teilnehmerzahl: 80,
      budgetCent: 950000,
      angebotsstatus: "ANGENOMMEN",
      veranstaltungsstatus: "BESTAETIGT",
      anzahlungsstatus: "BEZAHLT",
      vendorCutoff: new Date("2027-02-21T00:00:00"),
      kundeId: brandner.id,
    },
  });

  await prisma.veranstaltung.create({
    data: {
      bezeichnung: "Sommerfest Hafenlicht",
      art: "Sonstiges",
      datum: new Date("2027-06-12T00:00:00"),
      ort: "Vereinsgelände am Kanal",
      teilnehmerzahl: 300,
      budgetCent: 620000,
      angebotsstatus: "OFFEN",
      veranstaltungsstatus: "GEPLANT",
      anzahlungsstatus: "OFFEN",
      vendorCutoff: new Date("2027-05-22T00:00:00"),
      kundeId: hafenlicht.id,
    },
  });

  // Tatsächliche Zahlungseingänge (F-003) passend zum jeweiligen Anzahlungsstatus.
  // Der Anzahlungsstatus wird in der App abgeleitet; hier werden konsistente Beispieldaten
  // gesetzt. Erforderlich sind 30 % des Auftragswerts.
  await prisma.anzahlung.create({
    data: {
      veranstaltungId: jahresauftakt.id,
      betragCent: 400000,
      eingangAm: new Date("2026-11-20T00:00:00"),
      notiz: "Teilzahlung per Überweisung (Beispiel).",
    },
  });
  await prisma.anzahlung.create({
    data: {
      veranstaltungId: silberhochzeit.id,
      betragCent: 285000,
      eingangAm: new Date("2026-12-05T00:00:00"),
      notiz: "Vollständige Anzahlung (Beispiel).",
    },
  });

  // Unverbindliche Anfragen (Status ANGERFRAGT/ZUGESAGT). Geplante Kosten als Prognose.
  await prisma.buchung.create({
    data: {
      leistung: "Abendbuffet für 180 Personen",
      geplantCent: 890000,
      status: "ZUGESAGT",
      veranstaltungId: jahresauftakt.id,
      dienstleisterId: tafelwerk.id,
      statusHistorie: { create: [{ status: "ANGEFRAGT" }, { status: "ZUGESAGT" }] },
    },
  });

  await prisma.buchung.create({
    data: {
      leistung: "Licht- und Tontechnik",
      geplantCent: 420000,
      status: "ANGEFRAGT",
      veranstaltungId: jahresauftakt.id,
      dienstleisterId: lichtwerk.id,
      statusHistorie: { create: { status: "ANGEFRAGT" } },
    },
  });

  await prisma.buchung.create({
    data: {
      leistung: "Raum und Deko",
      geplantCent: 310000,
      status: "ZUGESAGT",
      veranstaltungId: silberhochzeit.id,
      dienstleisterId: auenhof.id,
      statusHistorie: { create: [{ status: "ANGEFRAGT" }, { status: "ZUGESAGT" }] },
    },
  });

  await prisma.buchung.create({
    data: {
      leistung: "Hochzeitsreportage",
      geplantCent: 180000,
      status: "ANGEFRAGT",
      veranstaltungId: silberhochzeit.id,
      dienstleisterId: studiolicht.id,
      statusHistorie: { create: { status: "ANGEFRAGT" } },
    },
  });

  console.log("Beispieldaten wurden angelegt.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
