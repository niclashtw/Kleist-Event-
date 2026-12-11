import { expect, test, type Page } from "@playwright/test";
import { vertragHinterlegen } from "./helpers";

async function detailTab(page: Page, name: string) {
  await page.getByTestId("detail-tabs").getByRole("link", { name }).click();
}

test.describe.configure({ mode: "serial" });

// Datum als deutscher Kalendertag relativ zu heute (YYYY-MM-DD), damit der Test
// unabhaengig von der Serverzeitzone und dauerhaft zuverlaessig laeuft.
function germanDayPlus(days: number): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const jahr = Number(parts.find((part) => part.type === "year")?.value);
  const monat = Number(parts.find((part) => part.type === "month")?.value);
  const tag = Number(parts.find((part) => part.type === "day")?.value);
  const datum = new Date(Date.UTC(jahr, monat - 1, tag + days));
  return `${datum.getUTCFullYear()}-${String(datum.getUTCMonth() + 1).padStart(2, "0")}-${String(datum.getUTCDate()).padStart(2, "0")}`;
}

async function anfrageErfassen(page: Page, dienstleister: string, leistung: string, geplant: string) {
  await page.getByRole("link", { name: "Anfrage erfassen" }).click();
  await page.getByLabel("Dienstleister").selectOption({ label: dienstleister });
  await page.getByLabel("Leistung").fill(leistung);
  await page.getByLabel("Geplante Kosten").fill(geplant);
  await page.getByRole("button", { name: "Anfrage speichern" }).click();
}

async function bestaetigen(page: Page, dienstleister: string, betrag: string) {
  await page.getByRole("link", { name: `Buchung für ${dienstleister} bearbeiten` }).click();
  await vertragHinterlegen(page, `Vertrag ${dienstleister}`);
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F5 Gala" }).click();
  await detailTab(page, "Buchungen");
  await page.getByRole("link", { name: `Buchung für ${dienstleister} bearbeiten` }).click();
  await page.getByLabel("Status").selectOption({ label: "Bestätigt" });
  await page.getByLabel("Bestätigte Kosten").fill(betrag);
  await page.getByLabel("Bestätigungsgrundlage").selectOption({ label: "Beidseitig unterschriebener Vertrag" });
  await page.getByLabel("Unterzeichneter Vertrag als Grundlage").selectOption({ label: `Vertrag ${dienstleister}` });
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
}

test("End-to-End F-005: Buchungsfrist überwachen, Risiko akzeptieren und Dienstleister ersetzen", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());

  const galaDatum = germanDayPlus(25); // Cutoff = heute + 4 -> Vorwarnung
  const ueberfaelligDatum = germanDayPlus(15); // Cutoff = heute - 6 -> überschritten
  const heuteDatum = germanDayPlus(21); // Cutoff = heute -> heute erreicht

  // Kunde und Dienstleister
  await page.goto("/kunden/neu");
  await page.getByLabel("Name / Firma").fill("F5 Kunde");
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByRole("heading", { name: "F5 Kunde" })).toBeVisible();

  for (const [firma, gewerk] of [
    ["F5 Catering", "Catering"],
    ["F5 Technik", "Veranstaltungstechnik"],
    ["F5 Deko", "Dekoration"],
    ["F5 Deko Neu", "Dekoration"],
  ] as const) {
    await page.goto("/dienstleister/neu");
    await page.getByLabel("Firma").fill(firma);
    await page.getByRole("checkbox", { name: gewerk }).check();
    await page.getByRole("button", { name: "Dienstleister speichern" }).click();
    await page.getByRole("heading", { name: firma }).waitFor();
  }

  // Veranstaltung mit bevorstehendem Cutoff
  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill("F5 Gala");
  await page.getByLabel("Kunde").selectOption({ label: "F5 Kunde" });
  await page.getByLabel("Datum").fill(galaDatum);
  await page.getByLabel("Budget (€)").fill("20000,00");
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByRole("heading", { name: "F5 Gala" })).toBeVisible();

  // Anzahlung erfassen, damit verbindliche Buchungen möglich sind.
  await page.getByRole("link", { name: "Zahlungseingang erfassen" }).click();
  await page.getByLabel("Eingegangener Betrag").fill("6000,00");
  await page.getByLabel("Datum des Zahlungseingangs").fill("2020-05-01");
  await page.getByRole("button", { name: "Zahlungseingang speichern" }).click();

  // Drei unverbindliche Anfragen
  await detailTab(page, "Buchungen");
  await anfrageErfassen(page, "F5 Catering", "Abendbuffet", "8000,00");
  await anfrageErfassen(page, "F5 Technik", "Licht und Ton", "4000,00");
  await anfrageErfassen(page, "F5 Deko", "Dekoration", "3000,00");

  // Warnung und Zähler
  await expect(page.getByText("Buchungsfrist nähert sich").first()).toBeVisible();
  await expect(page.getByText("Offene Buchungen (3)")).toBeVisible();
  await expect(page.getByText("3 / 0 / 3")).toBeVisible();

  // 1) Einen Dienstleister verbindlich bestätigen
  await bestaetigen(page, "F5 Catering", "8000,00");
  await expect(page.getByText("Offene Buchungen (2)")).toBeVisible();
  await expect(page.getByRole("row", { name: /F5 Catering/ }).getByText("Bestätigt")).toBeVisible();

  // 2) Zweiten Dienstleister bestätigen
  await bestaetigen(page, "F5 Technik", "4000,00");
  await expect(page.getByText("Offene Buchungen (1)")).toBeVisible();

  // 3) Risiko für die verbleibende offene Buchung bewusst akzeptieren
  await page.locator("summary", { hasText: "Risiko bewusst akzeptieren" }).click();
  await page.getByRole("checkbox", { name: /Ich akzeptiere das Risiko bewusst/ }).check();
  await page.getByPlaceholder("Kurze Begründung (Pflicht)").fill("Kein Ersatz kurzfristig verfügbar");
  await page.getByRole("button", { name: "Risiko akzeptieren" }).click();

  await expect(page.getByText("Risiko bewusst akzeptiert").first()).toBeVisible();
  await expect(page.getByText("Kein Ersatz kurzfristig verfügbar")).toBeVisible();
  // Die Buchung bleibt unverbindlich und wird nicht als grüner Fertig-Status dargestellt.
  await expect(page.getByRole("row", { name: /F5 Deko/ }).getByText("Angefragt")).toBeVisible();

  // 4) Risikoentscheidung zurücknehmen -> wieder offener Handlungsbedarf
  await page.getByRole("button", { name: "Risikoentscheidung zurücknehmen" }).click();
  await expect(page.getByText("Buchungsfrist nähert sich").first()).toBeVisible();
  await expect(page.getByText("Offene Buchungen (1)")).toBeVisible();

  // 5) Offene Buchung bearbeiten: Dienstleister ersetzen -> Zusage wird zurückgesetzt
  await page.getByRole("link", { name: "Buchung bearbeiten" }).click();
  await page.getByLabel("Dienstleister").selectOption({ label: "F5 Deko Neu" });
  await page.getByLabel("Geplante Kosten").fill("3500,00");
  await page.getByRole("button", { name: "Änderungen speichern" }).click();

  const dekoZeile = page.getByRole("row", { name: /F5 Deko Neu/ });
  await expect(dekoZeile.getByText("Angefragt")).toBeVisible();
  await expect(dekoZeile.getByText("3.500,00 €")).toBeVisible();
  await expect(page.getByText("Offene Buchungen (1)")).toBeVisible();

  // 6) Veranstaltung ohne erfasste Dienstleister wird nicht als fertig dargestellt
  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill("F5 Überfällig");
  await page.getByLabel("Kunde").selectOption({ label: "F5 Kunde" });
  await page.getByLabel("Datum").fill(ueberfaelligDatum);
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByText("Keine Dienstleister erfasst").first()).toBeVisible();

  await anfrageErfassen(page, "F5 Catering", "Abendbuffet", "5000,00");
  await expect(page.getByText("Buchungsfrist überschritten").first()).toBeVisible();

  // 7) Cutoff exakt heute
  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill("F5 Heute");
  await page.getByLabel("Kunde").selectOption({ label: "F5 Kunde" });
  await page.getByLabel("Datum").fill(heuteDatum);
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await anfrageErfassen(page, "F5 Technik", "Licht und Ton", "2000,00");
  await expect(page.getByText("Buchungsfrist heute erreicht").first()).toBeVisible();
});
