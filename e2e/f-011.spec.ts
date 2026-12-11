import { expect, test, type Page } from "@playwright/test";

async function detailTab(page: Page, name: string) {
  await page.getByTestId("detail-tabs").getByRole("link", { name }).click();
}

test.describe.configure({ mode: "serial" });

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

async function kundeAnlegen(page: Page, name: string) {
  await page.goto("/kunden/neu");
  await page.getByLabel("Name / Firma").fill(name);
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

async function veranstaltungAnlegen(
  page: Page,
  bezeichnung: string,
  kunde: string,
  options: { datum?: string; budget?: string; status?: string; angebot?: string } = {},
) {
  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill(bezeichnung);
  await page.getByLabel("Kunde").selectOption({ label: kunde });
  if (options.datum) await page.getByLabel("Datum").fill(options.datum);
  if (options.budget) await page.getByLabel("Budget (€)").fill(options.budget);
  if (options.angebot) await page.getByLabel("Angebotsstatus").selectOption({ label: options.angebot });
  if (options.status) await page.getByLabel("Veranstaltungsstatus").selectOption({ label: options.status });
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByRole("heading", { name: bezeichnung })).toBeVisible();
}

test("End-to-End F-011 A: Kundenhistorie, Kennzahlen und Erfahrungsnotiz", async ({ page }) => {
  await kundeAnlegen(page, "F11 Stammkunde");

  await veranstaltungAnlegen(page, "F11 Sommerfest 2027", "F11 Stammkunde", { datum: germanDayPlus(60) });
  await veranstaltungAnlegen(page, "F11 Weihnachtsfeier 2026", "F11 Stammkunde", {
    datum: germanDayPlus(-40),
    status: "Durchgeführt",
    budget: "30000,00",
  });
  await veranstaltungAnlegen(page, "F11 Abgelehntes Angebot", "F11 Stammkunde", {
    datum: germanDayPlus(30),
    angebot: "Abgelehnt",
  });

  // Kundenakte öffnen und Kennzahlen prüfen.
  await page.goto("/kunden");
  await page.getByRole("link", { name: "F11 Stammkunde" }).click();
  await expect(page.getByRole("heading", { name: "F11 Stammkunde" })).toBeVisible();

  const kennzahlen = page.getByRole("region", { name: "Kundenkennzahlen" });
  await expect(kennzahlen.getByText("Veranstaltungen gesamt")).toBeVisible();
  await expect(kennzahlen.getByText("Gesamte Kundenhistorie")).toBeVisible();
  await expect(kennzahlen.getByText("Auftragswert durchgeführter")).toBeVisible();
  await expect(kennzahlen.getByText("Kein tatsächlich realisierter Umsatz")).toBeVisible();
  await expect(kennzahlen.getByText("30.000,00 €")).toBeVisible();

  // Gruppierte Historie.
  await expect(page.getByText(/Aktuell laufend · 1/)).toBeVisible();
  await expect(page.getByText(/Durchgeführt · 1/)).toBeVisible();
  await expect(page.getByText(/Abgelehnte Angebote · 1/)).toBeVisible();

  // Filter nach Status "Durchgeführt".
  await page.getByLabel("Status").selectOption({ label: "Durchgeführt" });
  await page.getByRole("button", { name: "Filtern" }).click();
  await expect(page.getByText(/Gefilterter Zeitraum/)).toBeVisible();
  await expect(page.getByText("F11 Weihnachtsfeier 2026").first()).toBeVisible();
  await expect(page.getByText("F11 Sommerfest 2027")).toHaveCount(0);

  // Historische Veranstaltung öffnen und Erfahrungsnotiz erfassen.
  await page.getByText("F11 Weihnachtsfeier 2026").first().click();
  await expect(page.getByRole("heading", { name: "F11 Weihnachtsfeier 2026" })).toBeVisible();
  await page
    .getByLabel("Erfahrungen aus dieser Veranstaltung")
    .fill("Catering war pünktlich; Technik brauchte mehr Vorlauf.");
  await page.getByRole("button", { name: "Notiz speichern" }).click();
  await expect(page.getByText("Gespeichert.")).toBeVisible();

  // Persistenz nach Neuladen.
  await page.reload();
  await expect(page.getByLabel("Erfahrungen aus dieser Veranstaltung")).toHaveValue(
    "Catering war pünktlich; Technik brauchte mehr Vorlauf.",
  );
});

test("End-to-End F-011 B: Veranstaltung als Vorlage speichern und wiederverwenden", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());

  await kundeAnlegen(page, "F11 TechCorp");

  await page.goto("/dienstleister/neu");
  await page.getByLabel("Firma").fill("F11 Technik");
  await page.getByRole("checkbox", { name: "Veranstaltungstechnik" }).check();
  await page.getByRole("button", { name: "Dienstleister speichern" }).click();
  await page.getByRole("heading", { name: "F11 Technik" }).waitFor();

  await veranstaltungAnlegen(page, "F11 Kick-off", "F11 TechCorp", { datum: germanDayPlus(90), budget: "20000,00" });

  // Buchung und Aufgabe vorbereiten.
  await detailTab(page, "Buchungen");
  await page.getByRole("link", { name: "Anfrage erfassen" }).click();
  await page.getByLabel("Dienstleister").selectOption({ label: "F11 Technik" });
  await page.getByLabel("Leistung").fill("Bühnentechnik");
  await page.getByLabel("Geplante Kosten").fill("5000,00");
  await page.getByRole("button", { name: "Anfrage speichern" }).click();
  await expect(page.getByRole("cell", { name: "Bühnentechnik" })).toBeVisible();

  await detailTab(page, "Aufgaben");
  await page.getByText("Aufgabe hinzufügen").first().click();
  await page.locator("#bezeichnung").fill("F11 Ablaufplan erstellen");
  await page.getByLabel("Fälligkeit (optional)").fill(germanDayPlus(80));
  await page.getByRole("button", { name: "Aufgabe speichern" }).click();
  await expect(page.getByText("F11 Ablaufplan erstellen").first()).toBeVisible();

  // Als Vorlage speichern.
  await page.getByRole("link", { name: "Als Vorlage speichern" }).click();
  await expect(page.getByRole("heading", { name: "Als Vorlage speichern" })).toBeVisible();
  await page.getByLabel("Vorlagenname").fill("F11 Kick-off Vorlage");
  await page.getByRole("button", { name: "Vorlage speichern" }).click();
  await expect(page.getByRole("heading", { name: "F11 Kick-off Vorlage" })).toBeVisible();
  await expect(page.getByText("Bühnentechnik").first()).toBeVisible();
  await expect(page.getByText("F11 Ablaufplan erstellen").first()).toBeVisible();

  // Neue Veranstaltung aus Vorlage erstellen.
  await page.getByRole("link", { name: "Aus Vorlage erstellen" }).click();
  await expect(page.getByRole("heading", { name: "Veranstaltung aus Vorlage" })).toBeVisible();
  await page.getByLabel("Veranstaltungsname").fill("F11 Kick-off 2027");
  await page.getByLabel("Kunde").selectOption({ label: "F11 TechCorp" });
  await page.getByLabel("Neues Veranstaltungsdatum").fill(germanDayPlus(200));
  await page.getByRole("button", { name: "Veranstaltung erstellen" }).click();
  await expect(page.getByRole("heading", { name: "F11 Kick-off 2027" })).toBeVisible();

  // Übernommene Planungsinformationen: unverbindlich geplant, Aufgabe unerledigt.
  await expect(page.getByText("Offen", { exact: true }).first()).toBeVisible();
  await detailTab(page, "Buchungen");
  await expect(page.getByRole("cell", { name: "Geplant – noch nicht angefragt" })).toBeVisible();
  await detailTab(page, "Aufgaben");
  await expect(page.getByText("F11 Ablaufplan erstellen").first()).toBeVisible();
  await expect(page.getByText("0 von 1 Aufgaben erledigt")).toBeVisible();

  // Verbindliche Bestätigung ohne eigene Anzahlung ist gesperrt (BR01).
  await detailTab(page, "Buchungen");
  await page.getByRole("link", { name: "Buchung für F11 Technik bearbeiten" }).click();
  await expect(page.getByText("Verbindliche Bestätigung gesperrt:")).toBeVisible();
  await page.getByRole("link", { name: "Zurück" }).click();

  // Vorlage nachträglich bearbeiten.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F11 Kick-off Vorlage" }).click();
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByLabel("Vorlagenname").fill("F11 Kick-off Vorlage (aktualisiert)");
  await page.getByRole("button", { name: "Vorlage speichern" }).click();
  await expect(page.getByRole("heading", { name: "F11 Kick-off Vorlage (aktualisiert)" })).toBeVisible();

  // Die bereits erstellte Veranstaltung bleibt unverändert.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F11 Kick-off 2027" }).click();
  await detailTab(page, "Buchungen");
  await expect(page.getByRole("cell", { name: "Geplant – noch nicht angefragt" })).toBeVisible();
  await detailTab(page, "Aufgaben");
  await expect(page.getByText("0 von 1 Aufgaben erledigt")).toBeVisible();
});
