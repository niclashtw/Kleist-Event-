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

function monatVon(datum: string): string {
  return datum.slice(0, 7);
}

function zeile(page: Page, text: string) {
  return page.locator("li").filter({ hasText: text }).first();
}

async function terminAufDetailseite(
  page: Page,
  felder: { bezeichnung: string; datum: string; beginn: string; ende?: string; ort?: string; ueberMitternacht?: boolean },
) {
  await page.getByText("Termin hinzufügen").first().click();
  await page.locator("#termin-bezeichnung").fill(felder.bezeichnung);
  await page.locator("#termin-datum").fill(felder.datum);
  await page.locator("#termin-beginn").fill(felder.beginn);
  if (felder.ende) await page.locator("#termin-ende").fill(felder.ende);
  if (felder.ort) await page.locator("#termin-ort").fill(felder.ort);
  if (felder.ueberMitternacht) await page.getByLabel("Endet am nächsten Tag").check();
  await page.getByRole("button", { name: "Termin speichern" }).click();
  // Vergangene Termine liegen im eingeklappten Bereich, daher nur Vorhandensein pruefen.
  await expect(page.getByText(felder.bezeichnung).first()).toBeAttached();
}

test("End-to-End F-007: Terminlebenszyklus über Detailseite, Liste und Kalender", async ({ page }) => {
  page.on("dialog", (dialog) => dialog.accept());

  // Setup: Kunde und Veranstaltung.
  await page.goto("/kunden/neu");
  await page.getByLabel("Name / Firma").fill("F7 Kunde");
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByRole("heading", { name: "F7 Kunde" })).toBeVisible();

  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill("F7 Jubiläum");
  await page.getByLabel("Kunde").selectOption({ label: "F7 Kunde" });
  await page.getByLabel("Datum").fill(germanDayPlus(30));
  await page.getByLabel("Budget (€)").fill("30000,00");
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByRole("heading", { name: "F7 Jubiläum" })).toBeVisible();
  const veranstaltungUrl = page.url();

  // 1) Mehrere Termine mit unterschiedlichen Zeitpunkten erstellen.
  await detailTab(page, "Termine");
  await terminAufDetailseite(page, {
    bezeichnung: "F7 Locationbesichtigung",
    datum: germanDayPlus(10),
    beginn: "10:00",
    ende: "11:00",
    ort: "Schloss Bellevue",
  });
  await terminAufDetailseite(page, { bezeichnung: "F7 Kundenbriefing", datum: germanDayPlus(3), beginn: "09:00" });
  await terminAufDetailseite(page, { bezeichnung: "F7 Nachbesprechung", datum: germanDayPlus(-5), beginn: "16:00" });
  await terminAufDetailseite(page, {
    bezeichnung: "F7 Silvesterfeier",
    datum: germanDayPlus(1),
    beginn: "22:00",
    ende: "02:00",
    ueberMitternacht: true,
  });
  await terminAufDetailseite(page, { bezeichnung: "F7 Generalprobe", datum: germanDayPlus(1), beginn: "14:00" });
  await terminAufDetailseite(page, { bezeichnung: "F7 Personalbriefing", datum: germanDayPlus(1), beginn: "15:00" });
  await terminAufDetailseite(page, { bezeichnung: "F7 Ablaufplanung", datum: germanDayPlus(1), beginn: "16:00" });

  // 2) Detailbereich: anstehende Termine sichtbar, vergangene im einklappbaren Bereich.
  await expect(page.getByTestId("termine-anstehend")).toContainText("F7 Locationbesichtigung");
  await expect(page.getByText("F7 Nachbesprechung")).toBeHidden();
  await page.getByText("Vergangene Termine").click();
  await expect(page.getByText("F7 Nachbesprechung").first()).toBeVisible();

  // 3) Zweite Veranstaltung mit einem ueberlappenden Termin anlegen.
  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill("F7 Konferenz");
  await page.getByLabel("Kunde").selectOption({ label: "F7 Kunde" });
  await page.getByLabel("Datum").fill(germanDayPlus(12));
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await detailTab(page, "Termine");
  await terminAufDetailseite(page, {
    bezeichnung: "F7 Catering-Abstimmung",
    datum: germanDayPlus(10),
    beginn: "10:30",
    ende: "11:30",
  });

  // 4) Zentrale Terminliste: Kennzahlen, chronologische Reihenfolge, Zuordnung, Ueberschneidung.
  await page.goto("/termine");
  await expect(page.getByRole("heading", { name: "Termine", level: 1 })).toBeVisible();
  await expect(page.getByTestId("termine-kennzahl-naechste7")).toContainText("5");
  const anstehendeTexte = await page.getByTestId("termine-anstehend").getByRole("listitem").allInnerTexts();
  const indexSilvester = anstehendeTexte.findIndex((text) => text.includes("F7 Silvesterfeier"));
  const indexBriefing = anstehendeTexte.findIndex((text) => text.includes("F7 Kundenbriefing"));
  const indexLocation = anstehendeTexte.findIndex((text) => text.includes("F7 Locationbesichtigung"));
  expect(indexSilvester).toBeGreaterThanOrEqual(0);
  expect(indexSilvester).toBeLessThan(indexBriefing);
  expect(indexBriefing).toBeLessThan(indexLocation);
  await expect(page.getByRole("link", { name: "F7 Konferenz" }).first()).toBeVisible();
  await expect(page.getByText("Zeitliche Überschneidung").first()).toBeVisible();

  // 5) Suche und Veranstaltungsfilter.
  await page.locator("#q").fill("Locationbesichtigung");
  await page.getByRole("button", { name: "Anwenden" }).click();
  await expect(page.getByText("F7 Locationbesichtigung").first()).toBeVisible();
  await expect(page.getByTestId("termine-anstehend").getByRole("listitem")).toHaveCount(1);
  await page.getByRole("link", { name: "Zurücksetzen", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/termine" && url.search === "");

  await page.locator("#veranstaltung").selectOption({ label: "F7 Konferenz" });
  await page.getByRole("button", { name: "Anwenden" }).click();
  await expect(page.getByText("F7 Catering-Abstimmung").first()).toBeVisible();
  await expect(page.getByTestId("termine-anstehend").getByRole("listitem")).toHaveCount(1);
  await page.getByRole("link", { name: "Zurücksetzen", exact: true }).click();
  await page.waitForURL((url) => url.pathname === "/termine" && url.search === "");

  // 6) Termin bearbeiten.
  await zeile(page, "F7 Kundenbriefing").getByRole("link", { name: "Bearbeiten" }).click();
  await page.waitForURL(/\/bearbeiten/);
  await page.locator("#termin-bezeichnung").fill("F7 Kundenbriefing final");
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(page.getByText("F7 Kundenbriefing final").first()).toBeVisible();

  // 7) Kalenderansicht: Monatswechsel, Heute, Tagesauswahl und Termin am Tag.
  await page.getByRole("link", { name: "Kalender", exact: true }).click();
  await expect(page.getByRole("link", { name: "Nächster Monat" })).toBeVisible();
  await page.getByRole("link", { name: "Nächster Monat" }).click();
  await page.getByRole("link", { name: "Vorheriger Monat" }).click();
  await page.getByRole("link", { name: "Heute", exact: true }).click();

  const locationMonat = monatVon(germanDayPlus(10));
  await page.goto(`/termine?ansicht=kalender&monat=${locationMonat}`);
  await page.getByRole("link", { name: /F7 Locationbesichtigung/ }).first().click();
  await expect(page.getByRole("heading", { name: germanDayPlus(10).split("-").reverse().join(".") })).toBeVisible();
  await expect(page.getByText("F7 Locationbesichtigung").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Termin an diesem Tag" })).toBeVisible();

  // 8) "+N weitere" bei mehreren Terminen an einem Tag.
  await page.goto(`/termine?ansicht=kalender&monat=${monatVon(germanDayPlus(1))}`);
  await expect(page.getByText("+1 weitere").first()).toBeVisible();

  // 9) Termin loeschen (Vergangenheit) und Persistenz nach Neuladen.
  await page.goto("/termine?zeitraum=vergangen");
  await zeile(page, "F7 Nachbesprechung").getByRole("button", { name: "Löschen" }).click();
  await expect(page.getByText("F7 Nachbesprechung")).toHaveCount(0);

  await page.goto("/termine");
  await page.reload();
  await expect(page.getByText("F7 Kundenbriefing final").first()).toBeVisible();
  await expect(page.getByText("F7 Nachbesprechung")).toHaveCount(0);

  // 10) Angebot ablehnen: Termine ausgeblendet, aber erreichbar; Annahme stellt sie wieder her.
  //     (Eine echte Absage läuft ab F-010 ausschließlich über den Stornierungsprozess.)
  await page.goto(veranstaltungUrl);
  await page.getByRole("link", { name: "Bearbeiten" }).first().click();
  await page.getByLabel("Angebotsstatus").selectOption({ label: "Abgelehnt" });
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await detailTab(page, "Termine");
  await expect(page.getByText("F7 Locationbesichtigung").first()).toBeVisible();

  await page.goto("/termine");
  await expect(page.getByText("zu abgesagten oder abgelehnten Veranstaltungen")).toBeVisible();
  await expect(page.getByText("F7 Locationbesichtigung")).toHaveCount(0);
  await page.getByRole("link", { name: "Termine dieser Veranstaltungen anzeigen" }).click();
  await expect(page.getByText("F7 Locationbesichtigung").first()).toBeVisible();

  await page.goto(veranstaltungUrl);
  await page.getByRole("link", { name: "Bearbeiten" }).first().click();
  await page.getByLabel("Angebotsstatus").selectOption({ label: "Angenommen" });
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await page.goto("/termine");
  await expect(page.getByText("zu abgesagten oder abgelehnten Veranstaltungen")).toHaveCount(0);
  await expect(page.getByText("F7 Locationbesichtigung").first()).toBeVisible();

  // 11) Loeschschutz: Veranstaltung mit Terminen kann nicht geloescht werden.
  await page.goto(veranstaltungUrl);
  await page.getByRole("button", { name: "Löschen" }).first().click();
  await expect(page.getByText("hat erfasste Termine und kann deshalb nicht gelöscht werden")).toBeVisible();

  // 12) Bestehende Funktionen bleiben erreichbar.
  await page.goto("/aufgaben");
  await expect(page.getByRole("heading", { name: "Aufgaben", level: 1 })).toBeVisible();
  await page.goto("/veranstaltungen");
  await expect(page.getByRole("heading", { name: "Veranstaltungen", level: 1 })).toBeVisible();
});
