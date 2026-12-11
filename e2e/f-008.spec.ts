import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

// Bewusst groesser als 1 MB, um das tatsaechliche Upload-Limit des Setups zu pruefen
// (ein gueltiges PDF innerhalb des 10-MB-Limits muss wirklich hochgeladen werden koennen).
const PDF = (() => {
  const kopf = "%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n";
  const fuellung = `% ${"x".repeat(2 * 1024 * 1024)}\n`;
  const ende = "trailer\n<< /Root 1 0 R >>\n%%EOF\n";
  return Buffer.from(kopf + fuellung + ende);
})();

// Erzeugt ein gültiges PDF mit ungefähr der gewünschten Byte-Größe (nur fiktiver Fülltext).
function pdfMitBytes(zielBytes: number): Buffer {
  const kopf = "%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n";
  const ende = "\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n";
  const fuellung = `% ${"x".repeat(Math.max(0, Math.round(zielBytes) - kopf.length - ende.length))}\n`;
  return Buffer.from(kopf + fuellung + ende);
}

async function detailTab(page: Page, name: string) {
  await page.getByTestId("detail-tabs").getByRole("link", { name }).click();
}

async function anfrageErfassen(page: Page, dienstleister: string, leistung: string, geplant: string) {
  await page.getByRole("link", { name: "Anfrage erfassen" }).click();
  await page.getByLabel("Dienstleister").selectOption({ label: dienstleister });
  await page.getByLabel("Leistung").fill(leistung);
  await page.getByLabel("Geplante Kosten").fill(geplant);
  await page.getByRole("button", { name: "Anfrage speichern" }).click();
}

async function zurBuchungBearbeiten(page: Page, dienstleister: string) {
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F8 Gala" }).click();
  await detailTab(page, "Buchungen");
  await page.getByRole("link", { name: `Buchung für ${dienstleister} bearbeiten` }).click();
}

test("F-008 Setup: Veranstaltung, Dienstleister, Anzahlung und Buchung", async ({ page }) => {
  await page.goto("/kunden/neu");
  await page.getByLabel("Name / Firma").fill("F8 Kunde");
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByRole("heading", { name: "F8 Kunde" })).toBeVisible();

  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill("F8 Gala");
  await page.getByLabel("Kunde").selectOption({ label: "F8 Kunde" });
  await page.getByLabel("Datum").fill("2027-06-01");
  await page.getByLabel("Budget (€)").fill("20000,00");
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByRole("heading", { name: "F8 Gala" })).toBeVisible();

  await page.goto("/dienstleister/neu");
  await page.getByLabel("Firma").fill("F8 Catering");
  await page.getByRole("checkbox", { name: "Catering" }).check();
  await page.getByRole("button", { name: "Dienstleister speichern" }).click();
  await page.getByRole("heading", { name: "F8 Catering" }).waitFor();

  // Anzahlung 6.000 € (30 %) erfassen.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F8 Gala" }).click();
  await page.getByRole("link", { name: "Zahlungseingang erfassen" }).click();
  await page.getByLabel("Eingegangener Betrag").fill("6000,00");
  await page.getByLabel("Datum des Zahlungseingangs").fill("2020-05-01");
  await page.getByRole("button", { name: "Zahlungseingang speichern" }).click();
  await expect(page.getByText("Verbindliche Buchungen freigegeben").first()).toBeVisible();

  // Unverbindliche Anfrage.
  await detailTab(page, "Buchungen");
  await anfrageErfassen(page, "F8 Catering", "Abendbuffet", "5000,00");
  await expect(page.getByRole("row", { name: /F8 Catering/ }).getByText("Angefragt")).toBeVisible();
});

test("F-008 Vertrag anlegen, Stornostufen erfassen, unterzeichnen und Dokument hochladen", async ({ page }) => {
  await zurBuchungBearbeiten(page, "F8 Catering");
  // Vertrag direkt aus der Buchung heraus anlegen.
  await page.getByRole("link", { name: "Anlegen" }).click();
  await page.getByLabel("Bezeichnung").fill("F8 Catering-Vertrag");
  await page.getByLabel("Vertragsreferenz").fill("V-F8-001");
  await page.getByLabel("Ursprünglicher Vertragswert (€)").fill("5000,00");
  await page.getByLabel("Stornobedingungen (Freitext)").fill("Kostenfreie Stornierung bis 30 Tage vorher.");
  await page.getByRole("button", { name: "Vertrag speichern" }).click();
  await expect(page.getByRole("heading", { name: "F8 Catering-Vertrag" })).toBeVisible();
  await expect(page.getByText("Entwurf").first()).toBeVisible();

  // Mehrere Stornostufen im Entwurf erfassen (nach dem Unterzeichnen unveränderlich).
  await page.locator("#storno-bezeichnung").fill("Bis 30 Tage vorher");
  await page.locator("#storno-frist").fill("30");
  await page.getByRole("button", { name: "Stornostufe hinzufügen" }).click();
  await expect(page.getByText("Bis 30 Tage vorher")).toBeVisible();
  await page.reload();
  await page.locator("#storno-bezeichnung").fill("Ab 14 Tage vorher");
  await page.locator("#storno-frist").fill("14");
  await page.locator("#storno-prozent").fill("50");
  await page.getByRole("button", { name: "Stornostufe hinzufügen" }).click();
  await expect(page.getByText("Ab 14 Tage vorher")).toBeVisible();

  // Unterzeichnen.
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByLabel("Status").selectOption({ label: "Unterzeichnet" });
  await page.getByLabel("Unterzeichnungsdatum").fill("2026-05-01");
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(page.getByText("Unterzeichnet").first()).toBeVisible();

  // PDF hochladen.
  await page.getByLabel("PDF hochladen (max. 10 MB)").setInputFiles({ name: "vertrag.pdf", mimeType: "application/pdf", buffer: PDF });
  await page.getByRole("button", { name: "Hochladen", exact: true }).click();
  await expect(page.getByRole("link", { name: "vertrag.pdf" })).toBeVisible();
});

test("F-008 Buchung mit Vertragsgrundlage bestätigen", async ({ page }) => {
  await zurBuchungBearbeiten(page, "F8 Catering");
  await page.getByLabel("Status").selectOption({ label: "Bestätigt" });
  await page.getByLabel("Bestätigte Kosten").fill("5000,00");
  await page.getByLabel("Bestätigungsgrundlage").selectOption({ label: "Beidseitig unterschriebener Vertrag" });
  await page.getByLabel("Unterzeichneter Vertrag als Grundlage").selectOption({ label: "F8 Catering-Vertrag" });
  await page.getByRole("button", { name: "Änderungen speichern" }).click();

  await expect(page.getByRole("row", { name: /F8 Catering/ }).getByText("Bestätigt")).toBeVisible();
  await expect(page.getByText("Verbindlich bestätigte Dienstleisterkosten")).toBeVisible();
  await expect(page.getByText("5.000,00 €").first()).toBeVisible();
});

test("F-008 Nachtrag verbindlich bestätigen und Budget aktualisieren", async ({ page }) => {
  await page.goto("/vertraege");
  await page.getByRole("link", { name: "F8 Catering-Vertrag" }).click();

  await page.locator("#nachtrag-bezeichnung").fill("Zusätzliche Technik");
  await page.locator("#nachtrag-aenderung").fill("1000,00");
  await page.getByRole("button", { name: "Nachtrag anlegen" }).click();
  await expect(page.getByText("Zusätzliche Technik")).toBeVisible();
  await expect(page.getByText("Unverbindlich").first()).toBeVisible();

  await page.getByLabel("Bestätigungsgrundlage").selectOption({ label: "Schriftliche Bestätigung" });
  await page.getByRole("button", { name: "Verbindlich bestätigen" }).click();
  await expect(page.getByText("Verbindlich", { exact: true })).toBeVisible();

  // Budget: 5.000 € + 1.000 € = 6.000 € verbindlich.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F8 Gala" }).click();
  await detailTab(page, "Buchungen");
  await expect(page.getByText("6.000,00 €").first()).toBeVisible();
});

test("F-008 Budgetüberschreitung ohne und mit Freigabe", async ({ page }) => {
  await page.goto("/vertraege");
  await page.getByRole("link", { name: "F8 Catering-Vertrag" }).click();

  await page.locator("#nachtrag-bezeichnung").fill("Große Erweiterung");
  await page.locator("#nachtrag-aenderung").fill("16000,00");
  await page.getByRole("button", { name: "Nachtrag anlegen" }).click();

  // Ohne Freigabe wird die Bestätigung serverseitig abgelehnt (22.000 € > 20.000 €).
  await page.getByLabel("Bestätigungsgrundlage").selectOption({ label: "Nachtragsvertrag" });
  await page.getByRole("button", { name: "Verbindlich bestätigen" }).click();
  await expect(page.getByText("Dieser Nachtrag würde das Budget überschreiten.")).toBeVisible();

  // Mit ausdrücklicher Freigabe.
  await page.getByLabel("Bestätigungsgrundlage").selectOption({ label: "Nachtragsvertrag" });
  await page.getByRole("checkbox", { name: "Budgetüberschreitung ausdrücklich freigeben (falls erforderlich)" }).check();
  await page.getByRole("button", { name: "Verbindlich bestätigen" }).click();
  await expect(page.getByText("Verbindlich", { exact: true }).first()).toBeVisible();

  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F8 Gala" }).click();
  await detailTab(page, "Buchungen");
  await expect(page.getByText("Budget überschritten um 2.000,00 €.")).toBeVisible();
});

test("F-008 Zentrale Übersicht, Suche, Filter und Persistenz", async ({ page }) => {
  // Zentrale Übersicht mit Suche und Statusfilter.
  await page.goto("/vertraege");
  await expect(page.getByRole("heading", { name: "Verträge" })).toBeVisible();
  await page.getByLabel("Suche").fill("F8 Catering-Vertrag");
  await page.getByRole("button", { name: "Filter anwenden" }).click();
  const eintrag = page.getByRole("link", { name: /F8 Catering-Vertrag/ });
  await expect(eintrag).toBeVisible();
  // Der gefilterte Vertrag ist als unterzeichnet gekennzeichnet. Die Kennzahlen oben sind global
  // ueber alle Vertraege; in der geteilten e2e-Datenbank ist ihre absolute Zahl nicht fix.
  await expect(eintrag.getByText("Unterzeichnet")).toBeVisible();

  // Persistenz nach Neuladen.
  await page.reload();
  await expect(page.getByRole("link", { name: /F8 Catering-Vertrag/ })).toBeVisible();
});

test("F-008 Löschschutz und Absage ohne Datenverlust", async ({ page }) => {
  await page.goto("/vertraege");
  await page.getByRole("link", { name: "F8 Catering-Vertrag" }).click();
  // Unterzeichneter Vertrag ist vor Löschung geschützt.
  await expect(page.getByRole("button", { name: "Löschen" })).toHaveCount(0);

  // Veranstaltung absagen (dokumentierter Stornierungsprozess, F-010).
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F8 Gala" }).click();
  await page.getByRole("link", { name: "Absagen", exact: true }).click();
  await page.getByLabel("Tatsächlicher Absagezeitpunkt").fill("2020-01-01");
  await page.getByLabel("Absagegrund").fill("Kunde hat abgesagt");
  await page.getByRole("checkbox", { name: /Ich bestätige die Absage/ }).check();
  await page.getByRole("button", { name: "Veranstaltung absagen" }).click();
  await expect(page.getByText("Abgesagt").first()).toBeVisible();

  // Vertrag bleibt vollständig erhalten.
  await page.goto("/vertraege");
  await expect(page.getByRole("link", { name: /F8 Catering-Vertrag/ })).toBeVisible();
  await page.getByRole("link", { name: "F8 Catering-Vertrag" }).click();
  await expect(page.getByText("Ab 14 Tage vorher")).toBeVisible();
  await expect(page.getByRole("link", { name: "vertrag.pdf" })).toBeVisible();
});

test("F-008 Upload-Limit: knapp unter 10 MB wird gespeichert, über 10 MB abgelehnt", async ({ page }) => {
  await page.goto("/vertraege");
  await page.getByRole("link", { name: "F8 Catering-Vertrag" }).click();

  // Ein gültiges PDF knapp unter dem 10-MB-Limit muss tatsächlich gespeichert werden können.
  await page
    .getByLabel("PDF hochladen (max. 10 MB)")
    .setInputFiles({ name: "fast-10mb.pdf", mimeType: "application/pdf", buffer: pdfMitBytes(9.9 * 1024 * 1024) });
  await page.getByRole("button", { name: "Hochladen", exact: true }).click();
  await expect(page.getByRole("link", { name: "fast-10mb.pdf" })).toBeVisible();

  // Eine Datei über 10 MB wird serverseitig abgelehnt und nicht gespeichert.
  await page
    .getByLabel("PDF hochladen (max. 10 MB)")
    .setInputFiles({ name: "zuviel.pdf", mimeType: "application/pdf", buffer: pdfMitBytes(10.5 * 1024 * 1024) });
  await page.getByRole("button", { name: "Hochladen", exact: true }).click();
  await expect(page.getByText("Die Datei ist zu groß")).toBeVisible();
  await expect(page.getByRole("link", { name: "zuviel.pdf" })).toHaveCount(0);
});
