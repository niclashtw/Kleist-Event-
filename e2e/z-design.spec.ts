import { expect, test, type Page } from "@playwright/test";

// DESIGN-01: gezielte Browser-Tests fuer die neue Oberflaeche. Der Dateiname beginnt mit
// "z", damit die Datei alphabetisch zuletzt laeuft und eigene Testdaten anlegt, ohne die
// fachlichen Feature-Specs (F-002 bis F-007) zu beeinflussen.

test.describe.configure({ mode: "serial" });

function berlinHeute(): { jahr: number; monat: number; tag: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const lies = (typ: string) => Number(parts.find((part) => part.type === typ)?.value);
  return { jahr: lies("year"), monat: lies("month"), tag: lies("day") };
}

function germanDayPlus(days: number): string {
  const { jahr, monat, tag } = berlinHeute();
  const datum = new Date(Date.UTC(jahr, monat - 1, tag + days));
  return `${datum.getUTCFullYear()}-${String(datum.getUTCMonth() + 1).padStart(2, "0")}-${String(datum.getUTCDate()).padStart(2, "0")}`;
}

function monatLabel(jahr: number, monat: number): string {
  return new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(jahr, monat - 1, 1)),
  );
}

function pad(wert: number): string {
  return String(wert).padStart(2, "0");
}

async function detailTab(page: Page, name: string) {
  await page.getByTestId("detail-tabs").getByRole("link", { name }).click();
}

async function aufgabeHinzufuegen(page: Page, bezeichnung: string, faelligkeit?: string) {
  await page.getByText("Aufgabe hinzufügen").first().click();
  await page.locator("#bezeichnung").fill(bezeichnung);
  if (faelligkeit) await page.getByLabel("Fälligkeit (optional)").fill(faelligkeit);
  await page.getByRole("button", { name: "Aufgabe speichern" }).click();
  await expect(page.getByText(bezeichnung).first()).toBeVisible();
}

let veranstaltungId = "";

test("Design: Setup legt Kunde, Veranstaltung, Aufgaben und Termin an", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());

  await page.goto("/kunden/neu");
  await page.getByLabel("Name / Firma").fill("Design Kunde");
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByRole("heading", { name: "Design Kunde" })).toBeVisible();

  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill("Design Gala");
  await page.getByLabel("Kunde").selectOption({ label: "Design Kunde" });
  await page.getByLabel("Datum").fill(germanDayPlus(20));
  await page.getByLabel("Budget (€)").fill("20000,00");
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByRole("heading", { name: "Design Gala" })).toBeVisible();
  veranstaltungId = page.url().split("/").pop()!;

  await detailTab(page, "Aufgaben");
  await aufgabeHinzufuegen(page, "D1 Aufgabe überfällig", germanDayPlus(-1));
  await aufgabeHinzufuegen(page, "D1 Aufgabe heute", germanDayPlus(0));
  await aufgabeHinzufuegen(page, "D1 Aufgabe offen");

  await detailTab(page, "Termine");
  await page.getByText("Termin hinzufügen").first().click();
  await page.locator("#termin-bezeichnung").fill("D1 Termin");
  await page.locator("#termin-datum").fill(germanDayPlus(0));
  await page.locator("#termin-beginn").fill("10:00");
  await page.getByRole("button", { name: "Termin speichern" }).click();
  await expect(page.getByText("D1 Termin").first()).toBeAttached();
});

test("Design: Dashboard zeigt Begrüßung, Kennzahlen, Aufgaben und Kalender", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Willkommen zurück, Sabine" })).toBeVisible();
  for (const testId of ["kennzahl-gesichert", "kennzahl-aktiv", "kennzahl-potenzial", "kennzahl-kunden"]) {
    await expect(page.getByTestId(testId)).toBeVisible();
  }
  await expect(page.getByTestId("kennzahl-gesichert").getByText("Gesichertes Auftragsvolumen")).toBeVisible();
  await expect(page.getByTestId("kennzahl-aktiv").getByText("Aktive Veranstaltungen")).toBeVisible();
  await expect(page.getByTestId("kennzahl-potenzial").getByText("Unverbindliches Potenzial")).toBeVisible();
  await expect(page.getByTestId("kennzahl-kunden").getByText("Kunden")).toBeVisible();

  // Offene Aufgaben sind direkt sichtbar und zur vollständigen Übersicht verlinkt.
  await expect(page.getByText("D1 Aufgabe überfällig").first()).toBeVisible();
  await expect(page.getByText("D1 Aufgabe heute").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Alle Aufgaben" })).toBeVisible();

  // Mini-Kalender zeigt den aktuellen Monat und den heutigen Termin in der Tagesagenda.
  const heute = berlinHeute();
  await expect(page.getByRole("heading", { name: monatLabel(heute.jahr, heute.monat) })).toBeVisible();
  await expect(page.getByText("D1 Termin").first()).toBeVisible();
});

test("Design: Dashboard-Kalender navigiert Monate und wählt Tage aus", async ({ page }) => {
  await page.goto("/");
  const heute = berlinHeute();
  const aktuell = monatLabel(heute.jahr, heute.monat);
  const folge = heute.monat === 12 ? { jahr: heute.jahr + 1, monat: 1 } : { jahr: heute.jahr, monat: heute.monat + 1 };

  await expect(page.getByRole("heading", { name: aktuell })).toBeVisible();
  await page.getByRole("link", { name: "Nächster Monat" }).click();
  await expect(page.getByRole("heading", { name: monatLabel(folge.jahr, folge.monat) })).toBeVisible();
  expect(page.url()).toContain("monat=");

  await page.getByRole("link", { name: "Heute", exact: true }).click();
  await expect(page.getByRole("heading", { name: aktuell })).toBeVisible();

  // Tag auswählen: Klick auf die Tageszelle aktualisiert die Tagesagenda.
  const heuteKey = `${heute.jahr}-${pad(heute.monat)}-${pad(heute.tag)}`;
  await page.locator(`a[href*="tag=${heuteKey}"]`).first().click();
  await expect(page.getByText("D1 Termin").first()).toBeVisible();
});

test("Design: Aufgaben lassen sich direkt auf dem Dashboard abhaken", async ({ page }) => {
  await page.goto("/");
  const zeile = page.locator("li").filter({ hasText: "D1 Aufgabe heute" }).first();
  await expect(zeile).toBeVisible();

  await zeile.getByRole("checkbox").click();
  await page.reload();

  // Aus der offenen Dashboard-Liste verschwunden ...
  await expect(page.getByText("D1 Aufgabe heute")).toHaveCount(0);

  // ... und in der zentralen Übersicht als erledigt geführt.
  await page.goto("/aufgaben?sicht=erledigt");
  await expect(page.getByText("D1 Aufgabe heute").first()).toBeVisible();
  await page.goto("/aufgaben?sicht=offen");
  await expect(page.getByText("D1 Aufgabe heute")).toHaveCount(0);
});

test("Design: Detailseite nutzt Tabs und zeigt Warnungen tabübergreifend", async ({ page }) => {
  await page.goto(`/veranstaltungen/${veranstaltungId}`);
  const tabs = page.getByTestId("detail-tabs");
  for (const name of ["Übersicht", "Buchungen", "Aufgaben", "Termine"]) {
    await expect(tabs.getByRole("link", { name })).toBeVisible();
  }

  // Wichtige Warnung (noch keine Dienstleister erfasst) ist bereits in der Übersicht sichtbar.
  await expect(page.getByText("Keine Dienstleister erfasst").first()).toBeVisible();

  await detailTab(page, "Aufgaben");
  await expect(page).toHaveURL(/tab=aufgaben/);
  await expect(page.getByText("D1 Aufgabe überfällig").first()).toBeVisible();
  await expect(page.getByText("Keine Dienstleister erfasst").first()).toBeVisible();

  await detailTab(page, "Termine");
  await expect(page).toHaveURL(/tab=termine/);
  await expect(page.getByText("D1 Termin").first()).toBeVisible();

  await detailTab(page, "Buchungen");
  await expect(page).toHaveURL(/tab=buchungen/);
  await expect(page.getByText("Dienstleister & Buchungen")).toBeVisible();
  await expect(page.getByRole("link", { name: "Anfrage erfassen" })).toBeVisible();
});

test("Design: Mobile Navigation öffnet und schließt den Drawer", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");

  await expect(page.locator("aside")).toBeHidden();
  await page.getByRole("button", { name: "Menü öffnen" }).click();
  await expect(page.getByRole("link", { name: "Veranstaltungen", exact: true })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("link", { name: "Veranstaltungen", exact: true })).toBeHidden();

  await page.getByRole("button", { name: "Menü öffnen" }).click();
  await page.getByRole("link", { name: "Aufgaben", exact: true }).click();
  await expect(page).toHaveURL(/\/aufgaben/);
  await expect(page.getByRole("link", { name: "Veranstaltungen", exact: true })).toBeHidden();
});

test("Design: Sidebar ist auf Desktop sichtbar und mobil ausgeblendet", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator("aside")).toBeVisible();
  await expect(page.locator("aside").getByRole("link", { name: "Übersicht" })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("aside")).toBeHidden();
  await expect(page.getByRole("button", { name: "Menü öffnen" })).toBeVisible();
});

test("Design: Formulare zeigen Validierungsfehler direkt am Feld", async ({ page }) => {
  await page.goto("/kunden/neu");
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByText("Bitte einen Namen oder eine Firma angeben.")).toBeVisible();
  await expect(page).toHaveURL(/\/kunden\/neu/);
});
