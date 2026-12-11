import { expect, test, type Page } from "@playwright/test";
import { vertragHinterlegen } from "./helpers";

async function detailTab(page: Page, name: string) {
  await page.getByTestId("detail-tabs").getByRole("link", { name }).click();
}

test.describe.configure({ mode: "serial" });

async function anfrageErfassen(page: import("@playwright/test").Page, dienstleister: string, leistung: string, geplant: string) {
  await page.getByRole("link", { name: "Anfrage erfassen" }).click();
  await page.getByLabel("Dienstleister").selectOption({ label: dienstleister });
  await page.getByLabel("Leistung").fill(leistung);
  await page.getByLabel("Geplante Kosten").fill(geplant);
  await page.getByRole("button", { name: "Anfrage speichern" }).click();
}

async function bestaetigen(page: import("@playwright/test").Page, dienstleister: string, betrag: string, freigabe = false) {
  await page.getByRole("link", { name: `Buchung für ${dienstleister} bearbeiten` }).click();
  await vertragHinterlegen(page, `Vertrag ${dienstleister}`);
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F4 Gala" }).click();
  await page.getByTestId("detail-tabs").getByRole("link", { name: "Buchungen" }).click();
  await page.getByRole("link", { name: `Buchung für ${dienstleister} bearbeiten` }).click();
  await page.getByLabel("Status").selectOption({ label: "Bestätigt" });
  await page.getByLabel("Bestätigte Kosten").fill(betrag);
  await page.getByLabel("Bestätigungsgrundlage").selectOption({ label: "Beidseitig unterschriebener Vertrag" });
  await page.getByLabel("Unterzeichneter Vertrag als Grundlage").selectOption({ label: `Vertrag ${dienstleister}` });
  if (freigabe) {
    await page.getByRole("checkbox", { name: "Budgetüberschreitung ausdrücklich freigeben" }).check();
    await page.getByLabel("Begründung (optional)").fill("Kurzfristig benötigte Zusatzleistung");
  }
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
}

test("End-to-End F-004: Budgetwarnung und Freigabe einer Überschreitung", async ({ page }) => {
  // Setup: Kunde, Veranstaltung mit 20.000 € Budget, drei Dienstleister.
  await page.goto("/kunden/neu");
  await page.getByLabel("Name / Firma").fill("F4 Kunde");
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByRole("heading", { name: "F4 Kunde" })).toBeVisible();

  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill("F4 Gala");
  await page.getByLabel("Kunde").selectOption({ label: "F4 Kunde" });
  await page.getByLabel("Budget (€)").fill("20000,00");
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByRole("heading", { name: "F4 Gala" })).toBeVisible();

  for (const [firma, gewerk] of [
    ["F4 Catering", "Catering"],
    ["F4 Technik", "Veranstaltungstechnik"],
    ["F4 Deko", "Dekoration"],
  ] as const) {
    await page.goto("/dienstleister/neu");
    await page.getByLabel("Firma").fill(firma);
    await page.getByRole("checkbox", { name: gewerk }).check();
    await page.getByRole("button", { name: "Dienstleister speichern" }).click();
    await page.getByRole("heading", { name: firma }).waitFor();
  }

  // Anzahlung 6.000 € (30 %) erfassen, damit verbindliche Buchungen möglich sind.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F4 Gala" }).click();
  await page.getByRole("link", { name: "Zahlungseingang erfassen" }).click();
  await page.getByLabel("Eingegangener Betrag").fill("6000,00");
  await page.getByLabel("Datum des Zahlungseingangs").fill("2020-05-01");
  await page.getByRole("button", { name: "Zahlungseingang speichern" }).click();
  await expect(page.getByText("Verbindliche Buchungen freigegeben").first()).toBeVisible();

  // 1) Bestätigte Kosten unterhalb der Warnschwelle: 15.000 € = 75 %.
  await detailTab(page, "Buchungen");
  await anfrageErfassen(page, "F4 Catering", "Abendbuffet", "15000,00");
  await bestaetigen(page, "F4 Catering", "15000,00");
  await expect(page.getByText("Verbindlich bestätigte Dienstleisterkosten")).toBeVisible();
  await expect(page.getByText("15.000,00 €").first()).toBeVisible();
  await expect(page.getByText("Budget fast ausgeschöpft.")).toHaveCount(0);

  // 2) Warnschwelle bei 17.000 € (85 %) erreichen.
  await anfrageErfassen(page, "F4 Technik", "Licht und Ton", "2000,00");
  await bestaetigen(page, "F4 Technik", "2000,00");
  await expect(page.getByText("Budget fast ausgeschöpft.")).toBeVisible();
  await expect(page.getByText("17.000,00 €").first()).toBeVisible();

  // 3) Buchung, die das Budget überschreiten würde: 17.000 € + 5.000 € = 22.000 €.
  await anfrageErfassen(page, "F4 Deko", "Dekoration", "5000,00");
  await page.getByRole("link", { name: "Buchung für F4 Deko bearbeiten" }).click();
  await vertragHinterlegen(page, "Vertrag F4 Deko");
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F4 Gala" }).click();
  await page.getByTestId("detail-tabs").getByRole("link", { name: "Buchungen" }).click();
  await page.getByRole("link", { name: "Buchung für F4 Deko bearbeiten" }).click();
  await page.getByLabel("Status").selectOption({ label: "Bestätigt" });
  await page.getByLabel("Bestätigte Kosten").fill("5000,00");
  await page.getByLabel("Bestätigungsgrundlage").selectOption({ label: "Beidseitig unterschriebener Vertrag" });
  await page.getByLabel("Unterzeichneter Vertrag als Grundlage").selectOption({ label: "Vertrag F4 Deko" });

  // Vorschau zeigt die konkrete Auswirkung vor der Freigabe.
  await expect(page.getByText("Bisher verbindlich")).toBeVisible();
  await expect(page.getByText("Neue verbindliche Summe")).toBeVisible();
  await expect(page.getByText("Budgetüberschreitung: 2.000,00 €.")).toBeVisible();

  // Ohne Freigabe wird die Bestätigung serverseitig verhindert.
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(
    page.getByText("Diese Buchung würde das Budget überschreiten. Bitte die Überschreitung ausdrücklich freigeben."),
  ).toBeVisible();

  // 4) Ausdrückliche Freigabe erteilen und bestätigen.
  await page.getByRole("checkbox", { name: "Budgetüberschreitung ausdrücklich freigeben" }).check();
  await page.getByLabel("Begründung (optional)").fill("Kurzfristig benötigte Zusatzleistung");
  await page.getByRole("button", { name: "Änderungen speichern" }).click();

  // 5) Buchung bestätigt, Überschreitung und Freigabehistorie sichtbar.
  await expect(page.getByRole("row", { name: /F4 Deko/ }).getByText("Bestätigt")).toBeVisible();
  await expect(page.getByText("Budget überschritten um 2.000,00 €.")).toBeVisible();
  await expect(page.getByText("Freigaben von Budgetüberschreitungen")).toBeVisible();
  await expect(page.getByText("Kurzfristig benötigte Zusatzleistung")).toBeVisible();

  // Ohne offene Anfragen wird keine doppelte Prognose-Überschreitung angezeigt.
  await expect(page.getByText("Prognostizierte Überschreitung")).toHaveCount(0);
});
