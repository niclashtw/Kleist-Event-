-- CreateTable
CREATE TABLE "BudgetFreigabe" (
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
    CONSTRAINT "BudgetFreigabe_veranstaltungId_fkey" FOREIGN KEY ("veranstaltungId") REFERENCES "Veranstaltung" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BudgetFreigabe_buchungId_fkey" FOREIGN KEY ("buchungId") REFERENCES "Buchung" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "BudgetFreigabe_veranstaltungId_idx" ON "BudgetFreigabe"("veranstaltungId");

-- CreateIndex
CREATE INDEX "BudgetFreigabe_buchungId_idx" ON "BudgetFreigabe"("buchungId");
