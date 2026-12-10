-- CreateTable
CREATE TABLE "Risikoakzeptanz" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "veranstaltungId" TEXT NOT NULL,
    "buchungId" TEXT NOT NULL,
    "begruendung" TEXT NOT NULL,
    "cutoffAm" DATETIME,
    "zurueckgenommenAm" DATETIME,
    "zeitpunkt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Risikoakzeptanz_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Risikoakzeptanz_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Risikoakzeptanz_veranstaltungId_idx" ON "Risikoakzeptanz"("veranstaltungId");

-- CreateIndex
CREATE INDEX "Risikoakzeptanz_buchungId_idx" ON "Risikoakzeptanz"("buchungId");
