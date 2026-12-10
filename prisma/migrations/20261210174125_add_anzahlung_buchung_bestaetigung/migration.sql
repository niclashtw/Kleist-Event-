-- AlterTable
ALTER TABLE "Buchung" ADD COLUMN "bestaetigtAm" DATETIME;
ALTER TABLE "Buchung" ADD COLUMN "bestaetigungsgrundlage" TEXT;

-- CreateTable
CREATE TABLE "Anzahlung" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "betragCent" INTEGER NOT NULL,
    "eingangAm" DATETIME NOT NULL,
    "notiz" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    CONSTRAINT "Anzahlung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AnzahlungEreignis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "veranstaltungId" TEXT NOT NULL,
    "anzahlungId" TEXT NOT NULL,
    "aktion" TEXT NOT NULL,
    "betragVorherCent" INTEGER,
    "betragNachherCent" INTEGER,
    "notiz" TEXT,
    "zeitpunkt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AnzahlungEreignis_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Anzahlung_veranstaltungId_idx" ON "Anzahlung"("veranstaltungId");

-- CreateIndex
CREATE INDEX "AnzahlungEreignis_veranstaltungId_idx" ON "AnzahlungEreignis"("veranstaltungId");
