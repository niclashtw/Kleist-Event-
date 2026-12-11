import { expect, test, type Page } from "@playwright/test";

async function detailTab(page: Page, name: string) {
  await page.getByTestId("detail-tabs").getByRole("link", { name }).click();
}

test.describe.configure({ mode: "serial" });

test("End-to-End: Kunde, Veranstaltung, Dienstleister, Anfrage, Status und Prognose", async ({ page }) => {
  // 1) Kunde anlegen (F-001).
  await page.goto("/kunden/neu");
  await page.getByLabel("Name / Firma").fill("E2E Kunde");
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByRole("heading", { name: "E2E Kunde" })).toBeVisible();

  // 2) Veranstaltung anlegen (F-001).
  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill("E2E Gala");
  await page.getByLabel("Kunde").selectOption({ label: "E2E Kunde" });
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByRole("heading", { name: "E2E Gala" })).toBeVisible();

  // 3) Dienstleister mit zwei Gewerken ueber die Checkboxen anlegen.
  await page.goto("/dienstleister/neu");
  await page.getByLabel("Firma").fill("E2E Tafelwerk");
  await page.getByLabel("E-Mail").fill("e2e@beispiel.de");
  await page.getByRole("checkbox", { name: "Catering" }).check();
  await page.getByRole("checkbox", { name: "Servicepersonal" }).check();
  await page.getByRole("button", { name: "Dienstleister speichern" }).click();

  await expect(page.getByRole("heading", { name: "E2E Tafelwerk" })).toBeVisible();
  await expect(page.getByText("Catering", { exact: true })).toBeVisible();
  await expect(page.getByText("Servicepersonal", { exact: true })).toBeVisible();

  // 4) Fuer die Veranstaltung unverbindlich anfragen.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "E2E Gala" }).click();
  await expect(page.getByRole("heading", { name: "E2E Gala" })).toBeVisible();
  await detailTab(page, "Buchungen");
  await page.getByRole("link", { name: "Anfrage erfassen" }).click();

  await page.getByLabel("Dienstleister").selectOption({ label: "E2E Tafelwerk" });
  await page.getByLabel("Leistung").fill("Abendbuffet");
  await page.getByLabel("Geplante Kosten").fill("2500,00");
  await page.getByRole("button", { name: "Anfrage speichern" }).click();

  // 5) Uebersicht und Prognosesumme in der Veranstaltung.
  await expect(page.getByText("Voraussichtliche Dienstleisterkosten")).toBeVisible();
  await expect(page.getByText("2.500,00 €").first()).toBeVisible();
  await expect(page.getByRole("cell", { name: "Angefragt" })).toBeVisible();

  // 6) Status von "Angefragt" auf "Zugesagt" aendern.
  await page.getByRole("link", { name: "Buchung für E2E Tafelwerk bearbeiten" }).click();
  await page.getByLabel("Status").selectOption({ label: "Zugesagt" });
  await page.getByRole("button", { name: "Änderungen speichern" }).click();

  await expect(page.getByRole("cell", { name: "Zugesagt" })).toBeVisible();
});

test("Suche und Gewerk-Filter in der Dienstleisterübersicht", async ({ page }) => {
  await page.goto("/dienstleister");

  // Suche nach Name.
  await page.getByLabel("Suche").fill("Tafelwerk");
  await page.getByRole("button", { name: "Filtern" }).click();
  await expect(page.getByRole("link", { name: "E2E Tafelwerk" })).toBeVisible();

  // Suche + passender Gewerk-Filter.
  await page.getByLabel("Gewerk").selectOption({ label: "Catering" });
  await page.getByRole("button", { name: "Filtern" }).click();
  await expect(page.getByRole("link", { name: "E2E Tafelwerk" })).toBeVisible();

  // Filter auf ein nicht passendes Gewerk -> kein Treffer.
  await page.getByLabel("Gewerk").selectOption({ label: "Security" });
  await page.getByRole("button", { name: "Filtern" }).click();
  await expect(page.getByText("Keine Treffer")).toBeVisible();

  // Filter zuruecksetzen.
  await page.getByRole("link", { name: "Zurücksetzen", exact: true }).click();
  await expect(page.getByRole("link", { name: "E2E Tafelwerk" })).toBeVisible();
});
