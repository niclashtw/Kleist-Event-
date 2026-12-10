import "dotenv/config";
import { prisma } from "../lib/prisma";
import { berechneVendorCutoff } from "../lib/cutoff";
import { toDateInput } from "../lib/format";

/**
 * Read-only-Pruefung: Vergleicht den gespeicherten Vendor-Cutoff mit der verbindlichen
 * 21-Tage-Regel (Veranstaltungsdatum minus 21 Kalendertage). Es werden KEINE Daten
 * veraendert; abweichende Altwerte werden nur gemeldet.
 *
 * Aufruf: npx tsx prisma/check-cutoff.ts
 */
async function main() {
  const veranstaltungen = await prisma.veranstaltung.findMany({
    select: { id: true, bezeichnung: true, datum: true, vendorCutoff: true },
    orderBy: [{ datum: "asc" }],
  });

  const abweichungen: Array<{ bezeichnung: string; datum: string; gespeichert: string; erwartet: string }> = [];
  let ohneDatum = 0;
  let ohneCutoff = 0;

  for (const veranstaltung of veranstaltungen) {
    const erwartet = berechneVendorCutoff(veranstaltung.datum);
    if (!erwartet) {
      ohneDatum += 1;
      continue;
    }
    if (!veranstaltung.vendorCutoff) {
      ohneCutoff += 1;
      continue;
    }
    // Vergleich auf dem deutschen Kalendertag (nicht auf dem rohen Zeitstempel).
    if (toDateInput(veranstaltung.vendorCutoff) !== toDateInput(erwartet)) {
      abweichungen.push({
        bezeichnung: veranstaltung.bezeichnung,
        datum: toDateInput(veranstaltung.datum),
        gespeichert: toDateInput(veranstaltung.vendorCutoff),
        erwartet: toDateInput(erwartet),
      });
    }
  }

  console.log(`Geprueft: ${veranstaltungen.length} Veranstaltungen`);
  console.log(`Ohne Datum: ${ohneDatum}, ohne gespeicherten Cutoff: ${ohneCutoff}`);
  if (abweichungen.length === 0) {
    console.log("Keine Abweichungen von der 21-Tage-Regel gefunden.");
  } else {
    console.log(`Abweichungen: ${abweichungen.length} (werden NICHT automatisch geaendert)`);
    console.table(abweichungen);
  }
}

main()
  .catch((fehler) => {
    console.error(fehler);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
