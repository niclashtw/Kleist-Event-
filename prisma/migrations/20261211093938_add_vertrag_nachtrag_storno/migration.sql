-- CreateTable
CREATE TABLE "Vertrag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bezeichnung" TEXT NOT NULL,
    "referenz" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ENTWURF',
    "vertragsdatum" DATETIME,
    "unterzeichnungsdatum" DATETIME,
    "urspruenglichCent" INTEGER,
    "beschreibung" TEXT,
    "stornobedingungen" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    "buchungId" TEXT NOT NULL,
    "ersetztDurchId" TEXT,
    CONSTRAINT "Vertrag_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Vertrag_ersetztDurchId_fkey" FOREIGN KEY ("ersetztDurchId") REFERENCES "Vertrag" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StornoStufe" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vertragId" TEXT NOT NULL,
    "bezeichnung" TEXT,
    "fristTage" INTEGER,
    "gebuehrProzent" INTEGER,
    "gebuehrCent" INTEGER,
    "bezugsgroesse" TEXT,
    "beschreibung" TEXT,
    "reihenfolge" INTEGER NOT NULL DEFAULT 0,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StornoStufe_vertragId_fkey" FOREIGN KEY ("vertragId") REFERENCES "Vertrag" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VertragDokument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vertragId" TEXT,
    "nachtragId" TEXT,
    "dateiname" TEXT NOT NULL,
    "mimeTyp" TEXT NOT NULL,
    "groesseBytes" INTEGER NOT NULL DEFAULT 0,
    "speicherPfad" TEXT,
    "externerVerweis" TEXT,
    "sha256" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VertragDokument_vertragId_fkey" FOREIGN KEY ("vertragId") REFERENCES "Vertrag" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "VertragDokument_nachtragId_fkey" FOREIGN KEY ("nachtragId") REFERENCES "Nachtrag" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Nachtrag" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vertragId" TEXT NOT NULL,
    "bezeichnung" TEXT NOT NULL,
    "beschreibung" TEXT,
    "datum" DATETIME,
    "aenderungCent" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'UNVERBINDLICH',
    "bestaetigungsgrundlage" TEXT,
    "bestaetigtAm" DATETIME,
    "stornobedingungen" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    CONSTRAINT "Nachtrag_vertragId_fkey" FOREIGN KEY ("vertragId") REFERENCES "Vertrag" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Buchung" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leistung" TEXT NOT NULL,
    "geplantCent" INTEGER,
    "bestaetigtCent" INTEGER,
    "bestaetigungsgrundlage" TEXT,
    "bestaetigtAm" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'ANGEFRAGT',
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    "dienstleisterId" TEXT NOT NULL,
    "bestaetigenderVertragId" TEXT,
    CONSTRAINT "Buchung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Buchung_dienstleisterId_fkey" FOREIGN KEY ("dienstleisterId") REFERENCES "Dienstleister" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Buchung_bestaetigenderVertragId_fkey" FOREIGN KEY ("bestaetigenderVertragId") REFERENCES "Vertrag" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Buchung" ("bestaetigtAm", "bestaetigtCent", "bestaetigungsgrundlage", "dienstleisterId", "erstelltAm", "geaendertAm", "geplantCent", "id", "leistung", "status", "veranstaltungId") SELECT "bestaetigtAm", "bestaetigtCent", "bestaetigungsgrundlage", "dienstleisterId", "erstelltAm", "geaendertAm", "geplantCent", "id", "leistung", "status", "veranstaltungId" FROM "Buchung";
DROP TABLE "Buchung";
ALTER TABLE "new_Buchung" RENAME TO "Buchung";
CREATE INDEX "Buchung_veranstaltungId_idx" ON "Buchung"("veranstaltungId");
CREATE INDEX "Buchung_dienstleisterId_idx" ON "Buchung"("dienstleisterId");
CREATE TABLE "new_BudgetFreigabe" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "veranstaltungId" TEXT NOT NULL,
    "buchungId" TEXT NOT NULL,
    "verbindlichVorherCent" INTEGER NOT NULL,
    "freigegebenCent" INTEGER NOT NULL,
    "verbindlichNachherCent" INTEGER NOT NULL,
    "budgetCent" INTEGER NOT NULL,
    "ueberschreitungCent" INTEGER NOT NULL,
    "begruendung" TEXT,
    "zeitpunkt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nachtragId" TEXT,
    CONSTRAINT "BudgetFreigabe_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BudgetFreigabe_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BudgetFreigabe_nachtragId_fkey" FOREIGN KEY ("nachtragId") REFERENCES "Nachtrag" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_BudgetFreigabe" ("begruendung", "buchungId", "budgetCent", "freigegebenCent", "id", "ueberschreitungCent", "veranstaltungId", "verbindlichNachherCent", "verbindlichVorherCent", "zeitpunkt") SELECT "begruendung", "buchungId", "budgetCent", "freigegebenCent", "id", "ueberschreitungCent", "veranstaltungId", "verbindlichNachherCent", "verbindlichVorherCent", "zeitpunkt" FROM "BudgetFreigabe";
DROP TABLE "BudgetFreigabe";
ALTER TABLE "new_BudgetFreigabe" RENAME TO "BudgetFreigabe";
CREATE INDEX "BudgetFreigabe_veranstaltungId_idx" ON "BudgetFreigabe"("veranstaltungId");
CREATE INDEX "BudgetFreigabe_buchungId_idx" ON "BudgetFreigabe"("buchungId");
CREATE INDEX "BudgetFreigabe_nachtragId_idx" ON "BudgetFreigabe"("nachtragId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Vertrag_ersetztDurchId_key" ON "Vertrag"("ersetztDurchId");

-- CreateIndex
CREATE INDEX "Vertrag_buchungId_idx" ON "Vertrag"("buchungId");

-- CreateIndex
CREATE INDEX "StornoStufe_vertragId_idx" ON "StornoStufe"("vertragId");

-- CreateIndex
CREATE INDEX "VertragDokument_vertragId_idx" ON "VertragDokument"("vertragId");

-- CreateIndex
CREATE INDEX "VertragDokument_nachtragId_idx" ON "VertragDokument"("nachtragId");

-- CreateIndex
CREATE INDEX "Nachtrag_vertragId_idx" ON "Nachtrag"("vertragId");
