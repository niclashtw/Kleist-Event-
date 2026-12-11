import { expect, test, type Page } from "@playwright/test";

async function detailTab(page: Page, name: string) {
  await page.getByTestId("detail-tabs").getByRole("link", { name }).click();
}

test.describe.configure({ mode: "serial" });

// Datum als deutscher Kalendertag relativ zu heute (YYYY-MM-DD), zeitzonenunabhaengig.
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

function zeile(page: Page, bezeichnung: string) {
  return page.locator("li").filter({ hasText: bezeichnung }).first();
}

async function aufgabeHinzufuegen(page: Page, bezeichnung: string, faelligkeit?: string) {
  await page.getByText("Aufgabe hinzufügen").first().click();
  await page.locator("#bezeichnung").fill(bezeichnung);
  if (faelligkeit) await page.getByLabel("Fälligkeit (optional)").fill(faelligkeit);
  await page.getByRole("button", { name: "Aufgabe speichern" }).click();
  await expect(page.getByText(bezeichnung).first()).toBeVisible();
}

test("End-to-End F-006: Aufgabenlebenszyklus über Detailseite und zentrale Übersicht", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());

  // Setup: Kunde und Veranstaltung.
  await page.goto("/kunden/neu");
  await page.getByLabel("Name / Firma").fill("F6 Kunde");
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByRole("heading", { name: "F6 Kunde" })).toBeVisible();

  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill("F6 Gala");
  await page.getByLabel("Kunde").selectOption({ label: "F6 Kunde" });
  await page.getByLabel("Datum").fill(germanDayPlus(30));
  await page.getByLabel("Budget (€)").fill("20000,00");
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByRole("heading", { name: "F6 Gala" })).toBeVisible();
  const veranstaltungUrl = page.url();
  const veranstaltungId = veranstaltungUrl.split("/").pop()!;

  // 1) Mehrere Aufgaben mit unterschiedlichen Eigenschaften erstellen.
  await detailTab(page, "Aufgaben");
  await aufgabeHinzufuegen(page, "F6 Angebot versenden");
  await aufgabeHinzufuegen(page, "F6 Menü abstimmen", germanDayPlus(5));
  await aufgabeHinzufuegen(page, "F6 Sitzplan vorbereiten", germanDayPlus(-2)); // überfällig
  await aufgabeHinzufuegen(page, "F6 Ablaufplan erstellen", germanDayPlus(0)); // heute fällig

  await expect(page.getByText("0 von 4 Aufgaben erledigt")).toBeVisible();
  await expect(page.getByText("4 offen")).toBeVisible();
  await expect(page.getByText("Überfällig", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Heute fällig", { exact: true }).first()).toBeVisible();

  // 2) Eine Aufgabe erledigen und Fortschritt prüfen.
  await zeile(page, "F6 Angebot versenden").getByRole("checkbox").click();
  await expect(page.getByText("1 von 4 Aufgaben erledigt")).toBeVisible();
  await expect(page.getByText("3 offen")).toBeVisible();

  // 3) Persistenz nach Neuladen.
  await page.reload();
  await expect(page.getByText("1 von 4 Aufgaben erledigt")).toBeVisible();

  // 4) Erledigte Aufgabe wieder öffnen.
  await page.getByText("Erledigte Aufgaben").click();
  await zeile(page, "F6 Angebot versenden").getByRole("checkbox").click();
  await expect(page.getByText("0 von 4 Aufgaben erledigt")).toBeVisible();

  // 5) Aufgabe bearbeiten.
  await zeile(page, "F6 Sitzplan vorbereiten").getByRole("link", { name: "Bearbeiten" }).click();
  await page.locator("#bezeichnung").fill("F6 Sitzplan finalisieren");
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(page.getByText("F6 Sitzplan finalisieren").first()).toBeVisible();

  // 6) Aufgabe löschen (mit Bestätigung).
  await zeile(page, "F6 Ablaufplan erstellen").getByRole("button", { name: "Löschen" }).click();
  await expect(page.getByText("F6 Ablaufplan erstellen")).toHaveCount(0);
  await expect(page.getByText("0 von 3 Aufgaben erledigt")).toBeVisible();

  // 7) Zentrale Übersicht: Kennzahlen, Zuordnung, Filter, Suche.
  await page.goto("/aufgaben");
  await expect(page.getByTestId("aufgaben-kennzahl-offen")).toContainText("3");
  await expect(page.getByTestId("aufgaben-kennzahl-ueberfaellig")).toContainText("1");
  await expect(page.getByRole("link", { name: "F6 Gala" }).first()).toBeVisible();

  await page.getByRole("link", { name: "Überfällig", exact: true }).click();
  await expect(page.getByText("F6 Sitzplan finalisieren").first()).toBeVisible();
  await expect(page.getByText("F6 Menü abstimmen")).toHaveCount(0);

  await page.getByRole("link", { name: "Offen", exact: true }).click();
  await page.getByLabel("Suche").fill("Menü");
  await page.getByRole("button", { name: "Anwenden" }).click();
  await expect(page.getByText("F6 Menü abstimmen").first()).toBeVisible();
  await expect(page.getByText("F6 Sitzplan finalisieren")).toHaveCount(0);

  await page.getByRole("link", { name: "Zurücksetzen" }).click();

  // 8) Aufgabe aus der zentralen Übersicht erstellen.
  await page.getByText("Aufgabe hinzufügen").first().click();
  await page.locator("#bezeichnung").fill("F6 Nachbereitung Feedback");
  await page.locator('select[name="veranstaltungId"]').selectOption({ label: "F6 Gala" });
  await page.getByRole("button", { name: "Aufgabe speichern" }).click();
  await expect(page.getByText("F6 Nachbereitung Feedback").first()).toBeVisible();

  // 9) Synchronisierung mit der Veranstaltungsdetailseite.
  await page.goto(veranstaltungUrl);
  await detailTab(page, "Aufgaben");
  await expect(page.getByText("F6 Nachbereitung Feedback").first()).toBeVisible();
  await expect(page.getByText("0 von 4 Aufgaben erledigt")).toBeVisible();

  // 10) Angebot ablehnen: Aufgaben bleiben erhalten, werden aber aus der
  //     Standardansicht herausgenommen und über einen Filter erreichbar gemacht.
  //     (Eine echte Absage läuft ab F-010 ausschließlich über den Stornierungsprozess.)
  await page.getByRole("link", { name: "Bearbeiten" }).first().click();
  await page.getByLabel("Angebotsstatus").selectOption({ label: "Abgelehnt" });
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await detailTab(page, "Aufgaben");
  await expect(page.getByText("F6 Menü abstimmen").first()).toBeVisible();

  await page.goto("/aufgaben");
  await expect(page.getByText("zu abgesagten oder abgelehnten Veranstaltungen")).toBeVisible();
  // Standardansicht auf diese Veranstaltung gefiltert: die Aufgaben sind ausgeblendet.
  await page.goto(`/aufgaben?veranstaltung=${veranstaltungId}`);
  await expect(page.getByText("Keine Aufgaben in dieser Ansicht")).toBeVisible();
  // Über den Inaktiv-Filter bleiben sie erreichbar.
  await page.goto("/aufgaben");
  await page.getByRole("link", { name: "Aufgaben dieser Veranstaltungen anzeigen" }).click();
  await expect(page.getByText("F6 Menü abstimmen").first()).toBeVisible();

  // 11) Angebot annehmen: Aufgaben erscheinen wieder in der Standardansicht.
  await page.goto(veranstaltungUrl);
  await page.getByRole("link", { name: "Bearbeiten" }).first().click();
  await page.getByLabel("Angebotsstatus").selectOption({ label: "Angenommen" });
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  // Standardansicht (gefiltert auf diese Veranstaltung): die Aufgaben erscheinen wieder.
  await page.goto(`/aufgaben?veranstaltung=${veranstaltungId}`);
  await expect(page.getByText("F6 Menü abstimmen").first()).toBeVisible();
  await expect(page.getByText("4 Aufgaben in dieser Ansicht")).toBeVisible();

  // 12) Löschschutz: Eine Veranstaltung mit Aufgaben kann nicht gelöscht werden.
  await page.goto(veranstaltungUrl);
  await page.getByRole("button", { name: "Löschen" }).first().click();
  await expect(page.getByText("hat erfasste Aufgaben und kann deshalb nicht gelöscht werden")).toBeVisible();
});
