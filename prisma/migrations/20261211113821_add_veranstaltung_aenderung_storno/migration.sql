-- CreateTable
CREATE TABLE "VeranstaltungAenderung" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "veranstaltungId" TEXT NOT NULL,
    "gruppe" TEXT NOT NULL,
    "art" TEXT NOT NULL,
    "feld" TEXT NOT NULL,
    "vorherWert" TEXT,
    "nachherWert" TEXT,
    "grund" TEXT,
    "pruefungStatus" TEXT NOT NULL DEFAULT 'OFFEN',
    "pruefungAm" DATETIME,
    "zeitpunkt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VeranstaltungAenderung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AenderungBuchung" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "gruppe" TEXT NOT NULL,
    "buchungId" TEXT NOT NULL,
    "bearbeitungsstatus" TEXT NOT NULL DEFAULT 'PRUEFUNG_AUSSTEHEND',
    "notiz" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aktualisiertAm" DATETIME NOT NULL,
    CONSTRAINT "AenderungBuchung_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StornoVorgang" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "veranstaltungId" TEXT NOT NULL,
    "abgesagtAm" DATETIME NOT NULL,
    "erfasstAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "grund" TEXT NOT NULL,
    "aufgehobenAm" DATETIME,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StornoVorgang_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StornoBuchung" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vorgangId" TEXT NOT NULL,
    "buchungId" TEXT NOT NULL,
    "bearbeitungsstatus" TEXT NOT NULL DEFAULT 'PRUEFUNG_AUSSTEHEND',
    "kontaktAm" DATETIME,
    "geklaertAm" DATETIME,
    "vertragId" TEXT,
    "notiz" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aktualisiertAm" DATETIME NOT NULL,
    CONSTRAINT "StornoBuchung_vorgangId_fkey" FOREIGN KEY ("vorgangId") REFERENCES "StornoVorgang" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StornoBuchung_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StornoBuchung_vertragId_fkey" FOREIGN KEY ("vertragId") REFERENCES "Vertrag" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StornoPosition" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vorgangId" TEXT NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    "buchungId" TEXT,
    "vertragId" TEXT,
    "rechnungId" TEXT,
    "richtung" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'UNGEPRUEFT',
    "betragCent" INTEGER NOT NULL,
    "beschreibung" TEXT,
    "zeitpunkt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    CONSTRAINT "StornoPosition_vorgangId_fkey" FOREIGN KEY ("vorgangId") REFERENCES "StornoVorgang" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StornoPosition_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StornoPosition_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "StornoPosition_vertragId_fkey" FOREIGN KEY ("vertragId") REFERENCES "Vertrag" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "StornoPosition_rechnungId_fkey" FOREIGN KEY ("rechnungId") REFERENCES "Rechnung" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "StornoPositionEreignis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "positionId" TEXT NOT NULL,
    "aktion" TEXT NOT NULL,
    "betragVorherCent" INTEGER,
    "betragNachherCent" INTEGER,
    "notiz" TEXT,
    "zeitpunkt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StornoPositionEreignis_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "StornoPosition" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Aufgabe" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bezeichnung" TEXT NOT NULL,
    "beschreibung" TEXT,
    "erledigt" BOOLEAN NOT NULL DEFAULT false,
    "erledigtAm" DATETIME,
    "faelligkeit" DATETIME,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    "kategorie" TEXT,
    "schrittKennung" TEXT,
    "stornoVorgangId" TEXT,
    CONSTRAINT "Aufgabe_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Aufgabe_stornoVorgangId_fkey" FOREIGN KEY ("stornoVorgangId") REFERENCES "StornoVorgang" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Aufgabe" ("beschreibung", "bezeichnung", "erledigt", "erledigtAm", "erstelltAm", "faelligkeit", "geaendertAm", "id", "veranstaltungId") SELECT "beschreibung", "bezeichnung", "erledigt", "erledigtAm", "erstelltAm", "faelligkeit", "geaendertAm", "id", "veranstaltungId" FROM "Aufgabe";
DROP TABLE "Aufgabe";
ALTER TABLE "new_Aufgabe" RENAME TO "Aufgabe";
CREATE INDEX "Aufgabe_veranstaltungId_idx" ON "Aufgabe"("veranstaltungId");
CREATE INDEX "Aufgabe_stornoVorgangId_idx" ON "Aufgabe"("stornoVorgangId");
CREATE UNIQUE INDEX "Aufgabe_stornoVorgangId_schrittKennung_key" ON "Aufgabe"("stornoVorgangId", "schrittKennung");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "VeranstaltungAenderung_veranstaltungId_idx" ON "VeranstaltungAenderung"("veranstaltungId");

-- CreateIndex
CREATE INDEX "VeranstaltungAenderung_gruppe_idx" ON "VeranstaltungAenderung"("gruppe");

-- CreateIndex
CREATE INDEX "AenderungBuchung_gruppe_idx" ON "AenderungBuchung"("gruppe");

-- CreateIndex
CREATE INDEX "AenderungBuchung_buchungId_idx" ON "AenderungBuchung"("buchungId");

-- CreateIndex
CREATE UNIQUE INDEX "AenderungBuchung_gruppe_buchungId_key" ON "AenderungBuchung"("gruppe", "buchungId");

-- CreateIndex
CREATE INDEX "StornoVorgang_veranstaltungId_idx" ON "StornoVorgang"("veranstaltungId");

-- CreateIndex
CREATE INDEX "StornoBuchung_vorgangId_idx" ON "StornoBuchung"("vorgangId");

-- CreateIndex
CREATE INDEX "StornoBuchung_buchungId_idx" ON "StornoBuchung"("buchungId");

-- CreateIndex
CREATE UNIQUE INDEX "StornoBuchung_vorgangId_buchungId_key" ON "StornoBuchung"("vorgangId", "buchungId");

-- CreateIndex
CREATE INDEX "StornoPosition_vorgangId_idx" ON "StornoPosition"("vorgangId");

-- CreateIndex
CREATE INDEX "StornoPosition_veranstaltungId_idx" ON "StornoPosition"("veranstaltungId");

-- CreateIndex
CREATE INDEX "StornoPositionEreignis_positionId_idx" ON "StornoPositionEreignis"("positionId");
