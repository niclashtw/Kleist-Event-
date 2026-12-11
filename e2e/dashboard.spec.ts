import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

// Hinweis: Diese Datei laeuft (alphabetisch) vor den Feature-Specs und erwartet daher
// zu Beginn einen leeren, frisch migrierten e2e-Datenbestand.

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

function parseEuroToCents(text: string): number {
  const cleaned = text.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  return Math.round(Number(cleaned) * 100);
}

async function leseZahl(page: Page, testId: string): Promise<number> {
  const text = await page.getByTestId(testId).locator("p").nth(1).innerText();
  return Number(text.trim());
}

async function leseCent(page: Page, testId: string): Promise<number> {
  const text = await page.getByTestId(testId).locator("p").nth(1).innerText();
  return parseEuroToCents(text);
}

async function veranstaltungAnlegen(
  page: Page,
  opts: { bezeichnung: string; datum: string; budget: string; angebotsstatus?: string },
): Promise<string> {
  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill(opts.bezeichnung);
  await page.getByLabel("Kunde").selectOption({ label: "Dash Kunde" });
  await page.getByLabel("Datum").fill(opts.datum);
  await page.getByLabel("Budget (€)").fill(opts.budget);
  if (opts.angebotsstatus) await page.getByLabel("Angebotsstatus").selectOption({ label: opts.angebotsstatus });
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByRole("heading", { name: opts.bezeichnung })).toBeVisible();
  return page.url().split("/").pop()!;
}

async function anzahlungErfassen(page: Page, id: string, betrag: string) {
  await page.goto(`/veranstaltungen/${id}`);
  await page.getByRole("link", { name: "Zahlungseingang erfassen" }).click();
  await page.getByLabel("Eingegangener Betrag").fill(betrag);
  await page.getByLabel("Datum des Zahlungseingangs").fill("2020-05-01");
  await page.getByRole("button", { name: "Zahlungseingang speichern" }).click();
}

async function statusSetzen(page: Page, id: string, status: string) {
  await page.goto(`/veranstaltungen/${id}/bearbeiten`);
  await page.getByLabel("Veranstaltungsstatus").selectOption({ label: status });
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await page.waitForURL((url) => url.pathname === `/veranstaltungen/${id}`);
}

// F-010: Eine Absage läuft ausschließlich über den dokumentierten Stornierungsprozess.
async function absagen(page: Page, id: string) {
  await page.goto(`/veranstaltungen/${id}/absagen`);
  await page.getByLabel("Tatsächlicher Absagezeitpunkt").fill("2020-01-01");
  await page.getByLabel("Absagegrund").fill("Kunde hat abgesagt");
  await page.getByRole("checkbox", { name: /Ich bestätige die Absage/ }).check();
  await page.getByRole("button", { name: "Veranstaltung absagen" }).click();
  await page.waitForURL((url) => url.pathname === `/veranstaltungen/${id}`);
}

test("End-to-End Dashboard: Auftragsvolumen nach Status korrekt und ohne Doppelzählung", async ({ page }) => {
  // Leerer Datenbestand
  await page.goto("/");
  await expect(page.getByText("Noch keine anstehenden Veranstaltungen")).toBeVisible();
  expect(await leseZahl(page, "kennzahl-aktiv")).toBe(0);
  expect(await leseCent(page, "kennzahl-gesichert")).toBe(0);
  expect(await leseCent(page, "kennzahl-potenzial")).toBe(0);

  await page.goto("/kunden/neu");
  await page.getByLabel("Name / Firma").fill("Dash Kunde");
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByRole("heading", { name: "Dash Kunde" })).toBeVisible();

  // A) Geplant -> bestätigt (10.000 €)
  const idA = await veranstaltungAnlegen(page, { bezeichnung: "Dash A", datum: germanDayPlus(60), budget: "10000,00" });
  await page.goto("/");
  expect(await leseCent(page, "kennzahl-gesichert")).toBe(0);
  expect(await leseCent(page, "kennzahl-potenzial")).toBe(1_000_000);
  expect(await leseZahl(page, "kennzahl-aktiv")).toBe(1);

  await anzahlungErfassen(page, idA, "3000,00");
  await statusSetzen(page, idA, "Bestätigt");
  await page.goto("/");
  expect(await leseCent(page, "kennzahl-gesichert")).toBe(1_000_000);
  expect(await leseCent(page, "kennzahl-potenzial")).toBe(0);
  await expect(page.getByTestId("kennzahl-gesichert")).toContainText("1 bestätigte Veranstaltung");

  // B) Geplantes Potenzial (5.000 €)
  await veranstaltungAnlegen(page, { bezeichnung: "Dash B", datum: germanDayPlus(70), budget: "5000,00" });
  // C) Geplant mit abgelehntem Angebot (4.000 €) -> kein Volumen, nicht in "Nächste"
  await veranstaltungAnlegen(page, {
    bezeichnung: "Dash C",
    datum: germanDayPlus(80),
    budget: "4000,00",
    angebotsstatus: "Abgelehnt",
  });
  await page.goto("/");
  expect(await leseCent(page, "kennzahl-gesichert")).toBe(1_000_000);
  expect(await leseCent(page, "kennzahl-potenzial")).toBe(500_000);
  // A (bestätigt) + B (geplant, offen); C mit abgelehntem Angebot zählt nicht als aktiv.
  expect(await leseZahl(page, "kennzahl-aktiv")).toBe(2);
  await expect(page.getByRole("link", { name: "Dash C" })).toHaveCount(0);

  // D) Bestätigt (6.000 €)
  const idD = await veranstaltungAnlegen(page, { bezeichnung: "Dash D", datum: germanDayPlus(90), budget: "6000,00" });
  await anzahlungErfassen(page, idD, "1800,00");
  await statusSetzen(page, idD, "Bestätigt");
  await page.goto("/");
  expect(await leseCent(page, "kennzahl-gesichert")).toBe(1_600_000); // 10.000 + 6.000, keine Doppelzählung
  expect(await leseZahl(page, "kennzahl-aktiv")).toBe(3); // A, B, D (C nicht aktiv)

  // A) Bestätigt -> abgesagt: raus aus allen aktiven Kennzahlen, Daten bleiben erhalten
  await absagen(page, idA);
  await page.goto("/");
  expect(await leseCent(page, "kennzahl-gesichert")).toBe(600_000); // nur noch D
  expect(await leseZahl(page, "kennzahl-aktiv")).toBe(2); // B, D (C nicht aktiv)
  await expect(page.getByTestId("kennzahl-abgesagt")).toContainText("1");
  // Abgesagte Veranstaltung verschwindet aus den anstehenden Terminen ...
  await expect(page.getByTestId("dashboard-anstehende").getByRole("link", { name: "Dash A" })).toHaveCount(0);
  // ... bleibt aber als laufende Stornierungsbearbeitung sichtbar (F-010).
  await expect(page.getByTestId("f010-hinweise")).toContainText("Stornierungsbearbeitung");

  // Historische Daten der abgesagten Veranstaltung bleiben erhalten (Anzahlung sichtbar).
  await page.goto(`/veranstaltungen/${idA}`);
  await expect(page.getByText("3.000,00 €").first()).toBeVisible();

  // D) Bestätigt -> durchgeführt: separat als abgeschlossen, nicht als Umsatz
  await statusSetzen(page, idD, "Durchgeführt");
  await page.goto("/");
  expect(await leseCent(page, "kennzahl-gesichert")).toBe(0);
  expect(await leseZahl(page, "kennzahl-aktiv")).toBe(1); // nur B (C nicht aktiv)
  await expect(page.getByTestId("kennzahl-abgeschlossen")).toContainText("6.000,00 €");
  await expect(page.getByRole("link", { name: "Dash D" })).toHaveCount(0);

  // "Nächste Veranstaltungen": nur B (geplant, offen) ist zulässig.
  await expect(page.getByRole("link", { name: "Dash B" })).toBeVisible();
});
