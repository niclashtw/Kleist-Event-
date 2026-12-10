-- CreateTable
CREATE TABLE "Aufgabe" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bezeichnung" TEXT NOT NULL,
    "beschreibung" TEXT,
    "erledigt" BOOLEAN NOT NULL DEFAULT false,
    "erledigtAm" DATETIME,
    "faelligkeit" DATETIME,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    CONSTRAINT "Aufgabe_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Aufgabe_veranstaltungId_idx" ON "Aufgabe"("veranstaltungId");
