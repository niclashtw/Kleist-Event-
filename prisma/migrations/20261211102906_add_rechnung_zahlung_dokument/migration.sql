-- CreateTable
CREATE TABLE "Rechnung" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rechnungsnummer" TEXT,
    "richtung" TEXT NOT NULL DEFAULT 'AUSGANG',
    "art" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ENTWURF',
    "betragCent" INTEGER NOT NULL,
    "rechnungsdatum" DATETIME,
    "versandAm" DATETIME,
    "eingangAm" DATETIME,
    "faelligkeit" DATETIME,
    "beschreibung" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    "buchungId" TEXT,
    CONSTRAINT "Rechnung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Rechnung_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Zahlung" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rechnungId" TEXT NOT NULL,
    "betragCent" INTEGER NOT NULL,
    "zahlungsdatum" DATETIME NOT NULL,
    "referenz" TEXT,
    "notiz" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    CONSTRAINT "Zahlung_rechnungId_fkey" FOREIGN KEY ("rechnungId") REFERENCES "Rechnung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ZahlungEreignis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "zahlungId" TEXT NOT NULL,
    "rechnungId" TEXT NOT NULL,
    "aktion" TEXT NOT NULL,
    "betragVorherCent" INTEGER,
    "betragNachherCent" INTEGER,
    "notiz" TEXT,
    "zeitpunkt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "RechnungEreignis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rechnungId" TEXT NOT NULL,
    "aktion" TEXT NOT NULL,
    "notiz" TEXT,
    "zeitpunkt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RechnungEreignis_rechnungId_fkey" FOREIGN KEY ("rechnungId") REFERENCES "Rechnung" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "RechnungDokument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "rechnungId" TEXT NOT NULL,
    "dateiname" TEXT NOT NULL,
    "mimeTyp" TEXT NOT NULL,
    "groesseBytes" INTEGER NOT NULL DEFAULT 0,
    "speicherPfad" TEXT,
    "externerVerweis" TEXT,
    "sha256" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RechnungDokument_rechnungId_fkey" FOREIGN KEY ("rechnungId") REFERENCES "Rechnung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Anzahlung" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "betragCent" INTEGER NOT NULL,
    "eingangAm" DATETIME NOT NULL,
    "notiz" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    "rechnungId" TEXT,
    CONSTRAINT "Anzahlung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Anzahlung_rechnungId_fkey" FOREIGN KEY ("rechnungId") REFERENCES "Rechnung" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Anzahlung" ("betragCent", "eingangAm", "erstelltAm", "geaendertAm", "id", "notiz", "veranstaltungId") SELECT "betragCent", "eingangAm", "erstelltAm", "geaendertAm", "id", "notiz", "veranstaltungId" FROM "Anzahlung";
DROP TABLE "Anzahlung";
ALTER TABLE "new_Anzahlung" RENAME TO "Anzahlung";
CREATE INDEX "Anzahlung_veranstaltungId_idx" ON "Anzahlung"("veranstaltungId");
CREATE INDEX "Anzahlung_rechnungId_idx" ON "Anzahlung"("rechnungId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Rechnung_veranstaltungId_idx" ON "Rechnung"("veranstaltungId");

-- CreateIndex
CREATE INDEX "Rechnung_buchungId_idx" ON "Rechnung"("buchungId");

-- CreateIndex
CREATE INDEX "Zahlung_rechnungId_idx" ON "Zahlung"("rechnungId");

-- CreateIndex
CREATE INDEX "ZahlungEreignis_zahlungId_idx" ON "ZahlungEreignis"("zahlungId");

-- CreateIndex
CREATE INDEX "ZahlungEreignis_rechnungId_idx" ON "ZahlungEreignis"("rechnungId");

-- CreateIndex
CREATE INDEX "RechnungEreignis_rechnungId_idx" ON "RechnungEreignis"("rechnungId");

-- CreateIndex
CREATE INDEX "RechnungDokument_rechnungId_idx" ON "RechnungDokument"("rechnungId");
