-- CreateTable
CREATE TABLE "Gewerk" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Dienstleister" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "firma" TEXT NOT NULL,
    "ansprechpartner" TEXT,
    "telefon" TEXT,
    "email" TEXT,
    "zuverlaessigkeit" INTEGER,
    "erfahrungsnotizen" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Buchung" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "leistung" TEXT NOT NULL,
    "geplantCent" INTEGER,
    "bestaetigtCent" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'ANGEFRAGT',
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    "veranstaltungId" TEXT NOT NULL,
    "dienstleisterId" TEXT NOT NULL,
    CONSTRAINT "Buchung_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Buchung_dienstleisterId_fkey" FOREIGN KEY ("dienstleisterId") REFERENCES "Dienstleister" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BuchungStatusEreignis" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "buchungId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "zeitpunkt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notiz" TEXT,
    CONSTRAINT "BuchungStatusEreignis_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "_DienstleisterToGewerk" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,
    CONSTRAINT "_DienstleisterToGewerk_A_fkey" FOREIGN KEY ("A") REFERENCES "Dienstleister" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "_DienstleisterToGewerk_B_fkey" FOREIGN KEY ("B") REFERENCES "Gewerk" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Gewerk_name_key" ON "Gewerk"("name");

-- CreateIndex
CREATE INDEX "Buchung_veranstaltungId_idx" ON "Buchung"("veranstaltungId");

-- CreateIndex
CREATE INDEX "Buchung_dienstleisterId_idx" ON "Buchung"("dienstleisterId");

-- CreateIndex
CREATE INDEX "BuchungStatusEreignis_buchungId_idx" ON "BuchungStatusEreignis"("buchungId");

-- CreateIndex
CREATE UNIQUE INDEX "_DienstleisterToGewerk_AB_unique" ON "_DienstleisterToGewerk"("A", "B");

-- CreateIndex
CREATE INDEX "_DienstleisterToGewerk_B_index" ON "_DienstleisterToGewerk"("B");
