import { expect, test, type Page } from "@playwright/test";
import { vertragHinterlegen } from "./helpers";

async function detailTab(page: Page, name: string) {
  await page.getByTestId("detail-tabs").getByRole("link", { name }).click();
}

test.describe.configure({ mode: "serial" });

test("End-to-End F-003: Teilzahlungen, Sperre, Vertragsnachweis und Korrektur", async ({ page }) => {
  // Setup: Kunde, Veranstaltung mit 20.000 € Auftragswert, Dienstleister.
  await page.goto("/kunden/neu");
  await page.getByLabel("Name / Firma").fill("F3 Kunde");
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByRole("heading", { name: "F3 Kunde" })).toBeVisible();

  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill("F3 Gala");
  await page.getByLabel("Kunde").selectOption({ label: "F3 Kunde" });
  await page.getByLabel("Budget (€)").fill("20000,00");
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByRole("heading", { name: "F3 Gala" })).toBeVisible();

  await page.goto("/dienstleister/neu");
  await page.getByLabel("Firma").fill("F3 Catering");
  await page.getByRole("checkbox", { name: "Catering" }).check();
  await page.getByRole("button", { name: "Dienstleister speichern" }).click();
  await page.getByRole("heading", { name: "F3 Catering" }).waitFor();

  await page.goto("/dienstleister/neu");
  await page.getByLabel("Firma").fill("F3 Technik");
  await page.getByRole("checkbox", { name: "Veranstaltungstechnik" }).check();
  await page.getByRole("button", { name: "Dienstleister speichern" }).click();
  await page.getByRole("heading", { name: "F3 Technik" }).waitFor();

  // Unverbindliche Anfrage erfassen.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F3 Gala" }).click();
  await detailTab(page, "Buchungen");
  await page.getByRole("link", { name: "Anfrage erfassen" }).click();
  await page.getByLabel("Dienstleister").selectOption({ label: "F3 Catering" });
  await page.getByLabel("Leistung").fill("Abendbuffet");
  await page.getByLabel("Geplante Kosten").fill("1500,00");
  await page.getByRole("button", { name: "Anfrage speichern" }).click();

  // Schritt 3: Ohne Anzahlung ist die Bestätigung gesperrt.
  await expect(page.getByText("Verbindliche Buchungen gesperrt").first()).toBeVisible();
  await page.getByRole("link", { name: "Buchung für F3 Catering bearbeiten" }).click();
  await expect(page.getByText("Verbindliche Bestätigung gesperrt:")).toBeVisible();
  await expect(page.getByLabel("Status").locator("option", { hasText: "Bestätigt" })).toHaveCount(0);
  await page.getByRole("link", { name: "Zurück" }).click();
  await detailTab(page, "Übersicht");

  // Schritt 2: erste Teilzahlung 4.000 €.
  await page.getByRole("link", { name: "Zahlungseingang erfassen" }).click();
  await page.getByLabel("Eingegangener Betrag").fill("4000,00");
  await page.getByLabel("Datum des Zahlungseingangs").fill("2020-05-01");
  await page.getByRole("button", { name: "Zahlungseingang speichern" }).click();
  await expect(page.getByText("4.000,00 €").first()).toBeVisible();
  await expect(page.getByText("Teilweise eingegangen").first()).toBeVisible();
  await expect(page.getByText("Verbindliche Buchungen gesperrt").first()).toBeVisible();

  // Zukünftiges Zahlungsdatum wird abgelehnt und nicht gespeichert.
  await page.getByRole("link", { name: "Weitere Zahlung erfassen" }).click();
  await page.getByLabel("Eingegangener Betrag").fill("1000,00");
  await page.getByLabel("Datum des Zahlungseingangs").fill("2099-01-01");
  await page.getByRole("button", { name: "Zahlungseingang speichern" }).click();
  await expect(
    page.getByText("Der Zahlungseingang darf nicht in der Zukunft liegen. Bitte ein Datum bis heute wählen."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Zurück" }).click();
  await expect(page.getByText("Verbindliche Buchungen gesperrt").first()).toBeVisible();

  // Schritt 4: zweiter, separater Zahlungseingang über 2.000 €.
  await page.getByRole("link", { name: "Weitere Zahlung erfassen" }).click();
  await page.getByLabel("Eingegangener Betrag").fill("2000,00");
  await page.getByLabel("Datum des Zahlungseingangs").fill("2020-05-05");
  await page.getByRole("button", { name: "Zahlungseingang speichern" }).click();

  // Schritt 5: beide Zahlungen werden einzeln angezeigt.
  const anzahlungen = page.locator("table", { has: page.getByRole("columnheader", { name: "Eingang am" }) });
  await expect(anzahlungen.locator("tbody tr")).toHaveCount(2);
  await expect(anzahlungen.getByText("4.000,00 €")).toBeVisible();
  await expect(anzahlungen.getByText("2.000,00 €")).toBeVisible();

  // Schritt 6: Gesamteingang 6.000 € und 100 % Fortschritt.
  await expect(page.getByText("6.000,00 €").first()).toBeVisible();
  await expect(page.getByText("100 % der erforderlichen Anzahlung")).toBeVisible();
  await expect(page.getByText("Verbindliche Buchungen freigegeben").first()).toBeVisible();
  await detailTab(page, "Buchungen");

  // Schritt 7: Bestätigung ohne Vertragsnachweis wird verhindert.
  await page.getByRole("link", { name: "Buchung für F3 Catering bearbeiten" }).click();
  await page.getByLabel("Status").selectOption({ label: "Bestätigt" });
  await page.getByLabel("Bestätigte Kosten").fill("1600,00");
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(
    page.getByText("Für die verbindliche Bestätigung wird der beidseitig unterschriebene Vertrag benötigt."),
  ).toBeVisible();

  // Schritt 8: unterzeichneten Vertrag mit Unterlage hinterlegen (B-6) und damit bestätigen.
  await vertragHinterlegen(page, "F3 Vertrag");
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F3 Gala" }).click();
  await detailTab(page, "Buchungen");
  await page.getByRole("link", { name: "Buchung für F3 Catering bearbeiten" }).click();
  await page.getByLabel("Status").selectOption({ label: "Bestätigt" });
  await page.getByLabel("Bestätigte Kosten").fill("1600,00");
  await page.getByLabel("Bestätigungsgrundlage").selectOption({ label: "Beidseitig unterschriebener Vertrag" });
  await page.getByLabel("Unterzeichneter Vertrag als Grundlage").selectOption({ label: "F3 Vertrag" });
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(page.getByRole("cell", { name: "Bestätigt" })).toBeVisible();
  await expect(page.getByText("Verbindlich bestätigte Dienstleisterkosten")).toBeVisible();
  await detailTab(page, "Übersicht");

  // Schritt 9: die 2.000-€-Zahlung nach unten auf 1.000 € korrigieren.
  await page.getByRole("link", { name: "Zahlungseingang über 2.000,00 € bearbeiten" }).click();
  await page.getByLabel("Eingegangener Betrag").fill("1000,00");
  await page.getByRole("button", { name: "Korrektur speichern" }).click();
  await detailTab(page, "Buchungen");

  // Schritt 10: bestätigte Buchung bleibt erhalten, weitere sind gesperrt.
  await expect(page.getByRole("cell", { name: "Bestätigt" })).toBeVisible();
  await expect(page.getByText("Verbindliche Buchungen gesperrt").first()).toBeVisible();
  await expect(page.getByText("Konflikt: Anzahlung unter 30 % bei bereits bestätigten Buchungen")).toBeVisible();
  await detailTab(page, "Übersicht");
  await expect(page.getByText("Anzahlungshistorie")).toBeVisible();
});
