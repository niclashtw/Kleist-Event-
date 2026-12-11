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
    CONSTRAINT "AenderungBuchung_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_AenderungBuchung" ("aktualisiertAm", "bearbeitungsstatus", "buchungId", "erstelltAm", "gruppe", "id", "notiz") SELECT "aktualisiertAm", "bearbeitungsstatus", "buchungId", "erstelltAm", "gruppe", "id", "notiz" FROM "AenderungBuchung";
DROP TABLE "AenderungBuchung";
ALTER TABLE "new_AenderungBuchung" RENAME TO "AenderungBuchung";
CREATE INDEX "AenderungBuchung_gruppe_idx" ON "AenderungBuchung"("gruppe");
CREATE INDEX "AenderungBuchung_buchungId_idx" ON "AenderungBuchung"("buchungId");
CREATE UNIQUE INDEX "AenderungBuchung_gruppe_buchungId_key" ON "AenderungBuchung"("gruppe", "buchungId");
CREATE TABLE "new_Anzahlung" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "betragCent" INTEGER NOT NULL,
    "eingangAm" DATETIME NOT NULL,
    "notiz" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    "rechnungId" TEXT,
    CONSTRAINT "Anzahlung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Anzahlung_rechnungId_fkey" FOREIGN KEY ("rechnungId") REFERENCES "Rechnung" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Anzahlung" ("betragCent", "eingangAm", "erstelltAm", "geaendertAm", "id", "notiz", "rechnungId", "veranstaltungId") SELECT "betragCent", "eingangAm", "erstelltAm", "geaendertAm", "id", "notiz", "rechnungId", "veranstaltungId" FROM "Anzahlung";
DROP TABLE "Anzahlung";
ALTER TABLE "new_Anzahlung" RENAME TO "Anzahlung";
CREATE INDEX "Anzahlung_veranstaltungId_idx" ON "Anzahlung"("veranstaltungId");
CREATE INDEX "Anzahlung_rechnungId_idx" ON "Anzahlung"("rechnungId");
CREATE TABLE "new_AnzahlungEreignis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "veranstaltungId" TEXT NOT NULL,
    "anzahlungId" TEXT NOT NULL,
    "aktion" TEXT NOT NULL,
    "betragVorherCent" INTEGER,
    "betragNachherCent" INTEGER,
    "notiz" TEXT,
    "zeitpunkt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AnzahlungEreignis_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_AnzahlungEreignis" ("aktion", "anzahlungId", "betragNachherCent", "betragVorherCent", "id", "notiz", "veranstaltungId", "zeitpunkt") SELECT "aktion", "anzahlungId", "betragNachherCent", "betragVorherCent", "id", "notiz", "veranstaltungId", "zeitpunkt" FROM "AnzahlungEreignis";
DROP TABLE "AnzahlungEreignis";
ALTER TABLE "new_AnzahlungEreignis" RENAME TO "AnzahlungEreignis";
CREATE INDEX "AnzahlungEreignis_veranstaltungId_idx" ON "AnzahlungEreignis"("veranstaltungId");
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
    CONSTRAINT "BudgetFreigabe_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BudgetFreigabe_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BudgetFreigabe_nachtragId_fkey" FOREIGN KEY ("nachtragId") REFERENCES "Nachtrag" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_BudgetFreigabe" ("begruendung", "buchungId", "budgetCent", "freigegebenCent", "id", "nachtragId", "ueberschreitungCent", "veranstaltungId", "verbindlichNachherCent", "verbindlichVorherCent", "zeitpunkt") SELECT "begruendung", "buchungId", "budgetCent", "freigegebenCent", "id", "nachtragId", "ueberschreitungCent", "veranstaltungId", "verbindlichNachherCent", "verbindlichVorherCent", "zeitpunkt" FROM "BudgetFreigabe";
DROP TABLE "BudgetFreigabe";
ALTER TABLE "new_BudgetFreigabe" RENAME TO "BudgetFreigabe";
CREATE INDEX "BudgetFreigabe_veranstaltungId_idx" ON "BudgetFreigabe"("veranstaltungId");
CREATE INDEX "BudgetFreigabe_buchungId_idx" ON "BudgetFreigabe"("buchungId");
CREATE INDEX "BudgetFreigabe_nachtragId_idx" ON "BudgetFreigabe"("nachtragId");
CREATE TABLE "new_Risikoakzeptanz" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "veranstaltungId" TEXT NOT NULL,
    "buchungId" TEXT NOT NULL,
    "begruendung" TEXT NOT NULL,
    "cutoffAm" DATETIME,
    "zurueckgenommenAm" DATETIME,
    "zeitpunkt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Risikoakzeptanz_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Risikoakzeptanz_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Risikoakzeptanz" ("begruendung", "buchungId", "cutoffAm", "id", "veranstaltungId", "zeitpunkt", "zurueckgenommenAm") SELECT "begruendung", "buchungId", "cutoffAm", "id", "veranstaltungId", "zeitpunkt", "zurueckgenommenAm" FROM "Risikoakzeptanz";
DROP TABLE "Risikoakzeptanz";
ALTER TABLE "new_Risikoakzeptanz" RENAME TO "Risikoakzeptanz";
CREATE INDEX "Risikoakzeptanz_veranstaltungId_idx" ON "Risikoakzeptanz"("veranstaltungId");
CREATE INDEX "Risikoakzeptanz_buchungId_idx" ON "Risikoakzeptanz"("buchungId");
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
    CONSTRAINT "StornoBuchung_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "StornoBuchung_vertragId_fkey" FOREIGN KEY ("vertragId") REFERENCES "Vertrag" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_StornoBuchung" ("aktualisiertAm", "bearbeitungsstatus", "buchungId", "erstelltAm", "geklaertAm", "id", "kontaktAm", "notiz", "vertragId", "vorgangId") SELECT "aktualisiertAm", "bearbeitungsstatus", "buchungId", "erstelltAm", "geklaertAm", "id", "kontaktAm", "notiz", "vertragId", "vorgangId" FROM "StornoBuchung";
DROP TABLE "StornoBuchung";
ALTER TABLE "new_StornoBuchung" RENAME TO "StornoBuchung";
CREATE INDEX "StornoBuchung_vorgangId_idx" ON "StornoBuchung"("vorgangId");
CREATE INDEX "StornoBuchung_buchungId_idx" ON "StornoBuchung"("buchungId");
CREATE UNIQUE INDEX "StornoBuchung_vorgangId_buchungId_key" ON "StornoBuchung"("vorgangId", "buchungId");
CREATE TABLE "new_StornoVorgang" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "veranstaltungId" TEXT NOT NULL,
    "abgesagtAm" DATETIME NOT NULL,
    "erfasstAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "grund" TEXT NOT NULL,
    "aufgehobenAm" DATETIME,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StornoVorgang_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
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
    CONSTRAINT "VeranstaltungAenderung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_VeranstaltungAenderung" ("art", "feld", "grund", "gruppe", "id", "nachherWert", "pruefungAm", "pruefungStatus", "veranstaltungId", "vorherWert", "zeitpunkt") SELECT "art", "feld", "grund", "gruppe", "id", "nachherWert", "pruefungAm", "pruefungStatus", "veranstaltungId", "vorherWert", "zeitpunkt" FROM "VeranstaltungAenderung";
DROP TABLE "VeranstaltungAenderung";
ALTER TABLE "new_VeranstaltungAenderung" RENAME TO "VeranstaltungAenderung";
CREATE INDEX "VeranstaltungAenderung_veranstaltungId_idx" ON "VeranstaltungAenderung"("veranstaltungId");
CREATE INDEX "VeranstaltungAenderung_gruppe_idx" ON "VeranstaltungAenderung"("gruppe");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
