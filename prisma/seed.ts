import "dotenv/config";
import { prisma } from "../lib/prisma";

// Ausschliesslich fiktive Beispieldaten. Keine echten Personen oder Firmen.
async function main() {
  await prisma.veranstaltung.deleteMany();
  await prisma.kunde.deleteMany();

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

  await prisma.veranstaltung.create({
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

  await prisma.veranstaltung.create({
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
