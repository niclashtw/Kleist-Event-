import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Lokaler Entwicklungs-Fallback, konsistent mit lib/prisma.ts. Keine Zugangsdaten;
    // DATABASE_URL aus .env hat Vorrang. So funktionieren `prisma generate`/`migrate`
    // auch, bevor eine .env-Datei angelegt wurde.
    url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
  },
});
