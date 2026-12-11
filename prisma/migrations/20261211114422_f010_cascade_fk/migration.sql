-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_AenderungBuchung" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "gruppe" TEXT NOT NULL,
    "buchungId" TEXT NOT NULL,
    "bearbeitungsstatus" TEXT NOT NULL DEFAULT 'PRUEFUNG_AUSSTEHEND',
    "notiz" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aktualisiertAm" DATETIME NOT NULL,
    CONSTRAINT "AenderungBuchung_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_AenderungBuchung" ("aktualisiertAm", "bearbeitungsstatus", "buchungId", "erstelltAm", "gruppe", "id", "notiz") SELECT "aktualisiertAm", "bearbeitungsstatus", "buchungId", "erstelltAm", "gruppe", "id", "notiz" FROM "AenderungBuchung";
DROP TABLE "AenderungBuchung";
ALTER TABLE "new_AenderungBuchung" RENAME TO "AenderungBuchung";
CREATE INDEX "AenderungBuchung_gruppe_idx" ON "AenderungBuchung"("gruppe");
CREATE INDEX "AenderungBuchung_buchungId_idx" ON "AenderungBuchung"("buchungId");
CREATE UNIQUE INDEX "AenderungBuchung_gruppe_buchungId_key" ON "AenderungBuchung"("gruppe", "buchungId");
CREATE TABLE "new_StornoBuchung" (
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
    CONSTRAINT "StornoBuchung_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StornoBuchung_vertragId_fkey" FOREIGN KEY ("vertragId") REFERENCES "Vertrag" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_StornoBuchung" ("aktualisiertAm", "bearbeitungsstatus", "buchungId", "erstelltAm", "geklaertAm", "id", "kontaktAm", "notiz", "vertragId", "vorgangId") SELECT "aktualisiertAm", "bearbeitungsstatus", "buchungId", "erstelltAm", "geklaertAm", "id", "kontaktAm", "notiz", "vertragId", "vorgangId" FROM "StornoBuchung";
DROP TABLE "StornoBuchung";
ALTER TABLE "new_StornoBuchung" RENAME TO "StornoBuchung";
CREATE INDEX "StornoBuchung_vorgangId_idx" ON "StornoBuchung"("vorgangId");
CREATE INDEX "StornoBuchung_buchungId_idx" ON "StornoBuchung"("buchungId");
CREATE UNIQUE INDEX "StornoBuchung_vorgangId_buchungId_key" ON "StornoBuchung"("vorgangId", "buchungId");
CREATE TABLE "new_StornoPosition" (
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
    CONSTRAINT "StornoPosition_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "StornoPosition_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "StornoPosition_vertragId_fkey" FOREIGN KEY ("vertragId") REFERENCES "Vertrag" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "StornoPosition_rechnungId_fkey" FOREIGN KEY ("rechnungId") REFERENCES "Rechnung" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_StornoPosition" ("beschreibung", "betragCent", "buchungId", "erstelltAm", "geaendertAm", "id", "rechnungId", "richtung", "status", "veranstaltungId", "vertragId", "vorgangId", "zeitpunkt") SELECT "beschreibung", "betragCent", "buchungId", "erstelltAm", "geaendertAm", "id", "rechnungId", "richtung", "status", "veranstaltungId", "vertragId", "vorgangId", "zeitpunkt" FROM "StornoPosition";
DROP TABLE "StornoPosition";
ALTER TABLE "new_StornoPosition" RENAME TO "StornoPosition";
CREATE INDEX "StornoPosition_vorgangId_idx" ON "StornoPosition"("vorgangId");
CREATE INDEX "StornoPosition_veranstaltungId_idx" ON "StornoPosition"("veranstaltungId");
CREATE TABLE "new_StornoVorgang" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "veranstaltungId" TEXT NOT NULL,
    "abgesagtAm" DATETIME NOT NULL,
    "erfasstAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "grund" TEXT NOT NULL,
    "aufgehobenAm" DATETIME,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StornoVorgang_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_StornoVorgang" ("abgesagtAm", "aufgehobenAm", "erfasstAm", "erstelltAm", "grund", "id", "veranstaltungId") SELECT "abgesagtAm", "aufgehobenAm", "erfasstAm", "erstelltAm", "grund", "id", "veranstaltungId" FROM "StornoVorgang";
DROP TABLE "StornoVorgang";
ALTER TABLE "new_StornoVorgang" RENAME TO "StornoVorgang";
CREATE INDEX "StornoVorgang_veranstaltungId_idx" ON "StornoVorgang"("veranstaltungId");
CREATE TABLE "new_VeranstaltungAenderung" (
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
    CONSTRAINT "VeranstaltungAenderung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_VeranstaltungAenderung" ("art", "feld", "grund", "gruppe", "id", "nachherWert", "pruefungAm", "pruefungStatus", "veranstaltungId", "vorherWert", "zeitpunkt") SELECT "art", "feld", "grund", "gruppe", "id", "nachherWert", "pruefungAm", "pruefungStatus", "veranstaltungId", "vorherWert", "zeitpunkt" FROM "VeranstaltungAenderung";
DROP TABLE "VeranstaltungAenderung";
ALTER TABLE "new_VeranstaltungAenderung" RENAME TO "VeranstaltungAenderung";
CREATE INDEX "VeranstaltungAenderung_veranstaltungId_idx" ON "VeranstaltungAenderung"("veranstaltungId");
CREATE INDEX "VeranstaltungAenderung_gruppe_idx" ON "VeranstaltungAenderung"("gruppe");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
