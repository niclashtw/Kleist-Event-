-- CreateTable
CREATE TABLE "Kunde" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "ansprechpartner" TEXT,
    "kundentyp" TEXT NOT NULL DEFAULT 'Firma',
    "telefon" TEXT,
    "email" TEXT,
    "stammkunde" BOOLEAN NOT NULL DEFAULT false,
    "praeferenzen" TEXT,
    "erfahrungsnotizen" TEXT,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Veranstaltung" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bezeichnung" TEXT NOT NULL,
    "art" TEXT,
    "datum" DATETIME,
    "ort" TEXT,
    "teilnehmerzahl" INTEGER,
    "budgetCent" INTEGER,
    "angebotsstatus" TEXT NOT NULL DEFAULT 'OFFEN',
    "veranstaltungsstatus" TEXT NOT NULL DEFAULT 'GEPLANT',
    "anzahlungsstatus" TEXT NOT NULL DEFAULT 'OFFEN',
    "vendorCutoff" DATETIME,
    "erstelltAm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "geaendertAm" DATETIME NOT NULL,
    "kundeId" TEXT NOT NULL,
    CONSTRAINT "Veranstaltung_kundeId_fkey" FOREIGN KEY ("kundeId") REFERENCES "Kunde" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
