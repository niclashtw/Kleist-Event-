-- CreateTable
CREATE TABLE "Termin" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bezeichnung" TEXT NOT NULL,
    "beschreibung" TEXT,
    "datum" DATETIME NOT NULL,
    "beginnMinuten" INTEGER NOT NULL,
    "endeMinuten" INTEGER,
    "endeTagesversatz" INTEGER NOT NULL DEFAULT 0,
    "ort" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    CONSTRAINT "Termin_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Termin_veranstaltungId_idx" ON "Termin"("veranstaltungId");

-- CreateIndex
CREATE INDEX "Termin_datum_idx" ON "Termin"("datum");
