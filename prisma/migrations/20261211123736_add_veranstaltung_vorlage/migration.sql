-- AlterTable
ALTER TABLE "Veranstaltung" ADD COLUMN "erfahrungsnotiz" TEXT;

-- CreateTable
CREATE TABLE "VeranstaltungVorlage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "beschreibung" TEXT,
    "art" TEXT,
    "typischeTeilnehmerzahl" INTEGER,
    "typischerOrt" TEXT,
    "budgetRichtwertCent" INTEGER,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    "kundeId" TEXT,
    CONSTRAINT "VeranstaltungVorlage_kundeId_fkey" FOREIGN KEY ("kundeId") REFERENCES "Kunde" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VorlageDienstleister" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vorlageId" TEXT NOT NULL,
    "leistung" TEXT NOT NULL,
    "richtwertCent" INTEGER,
    "gewerk" TEXT,
    "reihenfolge" INTEGER NOT NULL DEFAULT 0,
    "dienstleisterId" TEXT,
    "dienstleisterFirma" TEXT,
    CONSTRAINT "VorlageDienstleister_vorlageId_fkey" FOREIGN KEY ("vorlageId") REFERENCES "VeranstaltungVorlage" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "VorlageDienstleister_dienstleisterId_fkey" FOREIGN KEY ("dienstleisterId") REFERENCES "Dienstleister" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VorlageAufgabe" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vorlageId" TEXT NOT NULL,
    "bezeichnung" TEXT NOT NULL,
    "beschreibung" TEXT,
    "faelligkeitVersatzTage" INTEGER,
    "reihenfolge" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "VorlageAufgabe_vorlageId_fkey" FOREIGN KEY ("vorlageId") REFERENCES "VeranstaltungVorlage" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VorlageTermin" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vorlageId" TEXT NOT NULL,
    "bezeichnung" TEXT NOT NULL,
    "beschreibung" TEXT,
    "datumVersatzTage" INTEGER NOT NULL,
    "beginnMinuten" INTEGER NOT NULL,
    "endeMinuten" INTEGER,
    "endeTagesversatz" INTEGER NOT NULL DEFAULT 0,
    "ort" TEXT,
    "reihenfolge" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "VorlageTermin_vorlageId_fkey" FOREIGN KEY ("vorlageId") REFERENCES "VeranstaltungVorlage" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "VeranstaltungVorlage_kundeId_idx" ON "VeranstaltungVorlage"("kundeId");

-- CreateIndex
CREATE INDEX "VorlageDienstleister_vorlageId_idx" ON "VorlageDienstleister"("vorlageId");

-- CreateIndex
CREATE INDEX "VorlageDienstleister_dienstleisterId_idx" ON "VorlageDienstleister"("dienstleisterId");

-- CreateIndex
CREATE INDEX "VorlageAufgabe_vorlageId_idx" ON "VorlageAufgabe"("vorlageId");

-- CreateIndex
CREATE INDEX "VorlageTermin_vorlageId_idx" ON "VorlageTermin"("vorlageId");
