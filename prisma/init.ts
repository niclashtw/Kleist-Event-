import "dotenv/config";
import { prisma } from "../lib/prisma";
import { ensureGewerke } from "../lib/gewerke";

// Legt fehlende Stammdaten (Gewerke) an, ohne bestehende Daten zu veraendern.
async function main() {
  await ensureGewerke();
  const anzahl = await prisma.gewerk.count();
  console.log(`Gewerke vorhanden: ${anzahl}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
