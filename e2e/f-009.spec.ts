import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

async function detailTab(page: Page, name: string) {
  await page.getByTestId("detail-tabs").getByRole("link", { name }).click();
}

// Erfasst eine Rechnung über das Formular und kehrt zur Detailseite zurück.
async function rechnungAnlegen(
  page: Page,
  opts: {
    veranstaltung: string;
    richtung: "AUSGANG" | "EINGANG";
    art: "ANZAHLUNG" | "REST" | "DIENSTLEISTER";
    betrag: string;
    rechnungsdatum?: string;
    versandAm?: string;
  },
) {
  await page.goto("/rechnungen/neu");
  await page.getByLabel("Veranstaltung").selectOption({ label: opts.veranstaltung });
  await page.getByLabel("Rechnungsrichtung").selectOption(opts.richtung);
  await page.getByLabel("Rechnungsart").selectOption(opts.art);
  await page.getByLabel("Rechnungsbetrag (€)").fill(opts.betrag);
  if (opts.rechnungsdatum) await page.getByLabel("Rechnungsdatum").fill(opts.rechnungsdatum);
  if (opts.versandAm) await page.getByLabel("Versanddatum").fill(opts.versandAm);
  await page.getByRole("button", { name: "Rechnung speichern" }).click();
}

test("F-009: Rechnungen, Zahlungen, BR01 und BR05", async ({ page }) => {
  // 1. Fiktiven Kunden und Veranstaltung anlegen.
  await page.goto("/kunden/neu");
  await page.getByLabel("Name / Firma").fill("F9 Kunde");
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByRole("heading", { name: "F9 Kunde" })).toBeVisible();

  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill("F9 Gala");
  await page.getByLabel("Kunde").selectOption({ label: "F9 Kunde" });
  await page.getByLabel("Datum").fill("2027-06-01");
  await page.getByLabel("Budget (€)").fill("20000,00");
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByRole("heading", { name: "F9 Gala" })).toBeVisible();

  await page.goto("/dienstleister/neu");
  await page.getByLabel("Firma").fill("F9 Catering");
  await page.getByRole("checkbox", { name: "Catering" }).check();
  await page.getByRole("button", { name: "Dienstleister speichern" }).click();
  await page.getByRole("heading", { name: "F9 Catering" }).waitFor();

  // 2. Anzahlungsrechnung (6.000 €) erfassen und festschreiben.
  await rechnungAnlegen(page, {
    veranstaltung: "F9 Gala (01.06.2027)",
    richtung: "AUSGANG",
    art: "ANZAHLUNG",
    betrag: "6000,00",
    rechnungsdatum: "2026-05-01",
  });
  await expect(page.getByRole("heading", { name: "Anzahlungsrechnung" })).toBeVisible();
  await page.getByRole("button", { name: "Festschreiben" }).click();
  await expect(page.getByText("Festgeschrieben").first()).toBeVisible();

  // 3./4. Teilzahlung 4.000 € – BR01 noch nicht erfüllt.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F9 Gala" }).click();
  await page.getByRole("link", { name: "Zahlungseingang erfassen" }).click();
  await page.getByLabel("Eingegangener Betrag").fill("4000,00");
  await page.getByLabel("Datum des Zahlungseingangs").fill("2026-05-01");
  await page.getByRole("button", { name: "Zahlungseingang speichern" }).click();
  await expect(page.getByText("Verbindliche Buchungen gesperrt").first()).toBeVisible();

  // 5./6. Weitere Zahlung 2.000 € – BR01 erfüllt.
  await page.getByRole("link", { name: "Weitere Zahlung erfassen" }).click();
  await page.getByLabel("Eingegangener Betrag").fill("2000,00");
  await page.getByLabel("Datum des Zahlungseingangs").fill("2026-05-02");
  await page.getByRole("button", { name: "Zahlungseingang speichern" }).click();
  await expect(page.getByText("Verbindliche Buchungen freigegeben").first()).toBeVisible();

  // 6b. Bestehende Anzahlungen der Anzahlungsrechnung zuordnen (keine neue Geldbewegung).
  await page.goto("/rechnungen");
  await page.getByRole("link", { name: /Anzahlungsrechnung/ }).first().click();
  await page.getByLabel("Anzahlung").selectOption({ label: "4.000,00 € · 01.05.2026" });
  await page.getByRole("button", { name: "Zuordnen" }).click();
  await expect(page.getByRole("button", { name: "Zuordnung aufheben" })).toHaveCount(1);
  await page.getByLabel("Anzahlung").selectOption({ label: "2.000,00 € · 02.05.2026" });
  await page.getByRole("button", { name: "Zuordnen" }).click();
  await expect(page.getByRole("button", { name: "Zuordnung aufheben" })).toHaveCount(2);

  // 7. Dienstleisteranfrage (Buchung) erfassen.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F9 Gala" }).click();
  await detailTab(page, "Buchungen");
  await page.getByRole("link", { name: "Anfrage erfassen" }).click();
  await page.getByLabel("Dienstleister").selectOption({ label: "F9 Catering" });
  await page.getByLabel("Leistung").fill("Abendbuffet");
  await page.getByLabel("Geplante Kosten").fill("5000,00");
  await page.getByRole("button", { name: "Anfrage speichern" }).click();

  // 8. Dienstleisterrechnung (5.000 €) über die Buchung erfassen und festschreiben.
  await page.getByRole("link", { name: "Rechnung", exact: true }).first().click();
  await page.getByLabel("Rechnungsrichtung").selectOption("EINGANG");
  await page.getByLabel("Rechnungsart").selectOption("DIENSTLEISTER");
  await page.getByLabel("Rechnungsbetrag (€)").fill("5000,00");
  await page.getByLabel("Eingangsdatum").fill("2026-05-10");
  await page.getByRole("button", { name: "Rechnung speichern" }).click();
  await page.getByRole("button", { name: "Festschreiben" }).click();

  // 9. Dienstleisterzahlung 5.000 € erfassen.
  await page.getByLabel("Betrag (€)").last().fill("5000,00");
  await page.getByLabel("Zahlungsdatum").last().fill("2026-05-12");
  await page.getByRole("button", { name: "Zahlung speichern" }).click();
  await expect(page.getByText("Bezahlt").first()).toBeVisible();

  // 10. Restrechnung (14.000 €) erfassen, festschreiben und Versand dokumentieren.
  await rechnungAnlegen(page, {
    veranstaltung: "F9 Gala (01.06.2027)",
    richtung: "AUSGANG",
    art: "REST",
    betrag: "14000,00",
    rechnungsdatum: "2026-05-15",
  });
  await page.getByRole("button", { name: "Festschreiben" }).click();
  await page.getByLabel("Tatsächliches Versanddatum").fill("2026-06-01");
  await page.getByRole("button", { name: "Versand dokumentieren" }).click();
  await expect(page.getByText("Fristgerecht versendet.").first()).toBeVisible();

  // 14. Finanzübersicht der Veranstaltung prüfen.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F9 Gala" }).click();
  await detailTab(page, "Finanzen");
  await expect(page.getByTestId("finanz-auftragswert")).toContainText("20.000,00");
  await expect(page.getByTestId("finanz-erhaltene")).toContainText("6.000,00");
  await expect(page.getByTestId("finanz-offene-kunden")).toContainText("14.000,00");
  await expect(page.getByText("Restrechnung fristgerecht versendet").first()).toBeVisible();

  // 15. Persistenz nach Neuladen.
  await page.reload();
  await expect(page.getByTestId("finanz-auftragswert")).toContainText("20.000,00");
  await expect(page.getByText("Restrechnung fristgerecht versendet").first()).toBeVisible();

  // Zentrale Rechnungsübersicht: Kennzahlen und Liste.
  await page.goto("/rechnungen");
  await expect(page.getByTestId("kundenforderungen-offen")).toContainText("14.000,00");
  await expect(page.getByRole("link", { name: /Restrechnung/ }).first()).toBeVisible();

  // 16. Löschschutz: festgeschriebene Rechnung bietet keinen Löschbutton.
  await page.getByRole("link", { name: /Restrechnung/ }).first().click();
  await expect(page.getByRole("button", { name: "Löschen" })).toHaveCount(0);
});

// Regression: Beim Absenden des Rechnungsformulars setzt React das Formular zurück. Ohne
// Gegenmaßnahme gingen Veranstaltung, Richtung und Dienstleisterbuchung verloren und der Server
// meldete Pflichtfelder als leer. Dieser Test reproduziert den Fehler über die echte Oberfläche
// und weist die erfolgreiche Erstellung einer Dienstleister- und einer Kundenrechnung nach.
test("F-009 Regression: Rechnungsformular behält Auswahl und legt Rechnungen an", async ({ page }) => {
  // Nutzt die im vorherigen Test angelegten Daten (F9 Gala, F9 Catering, Buchung "Abendbuffet").

  // 1. Dienstleisterrechnung über die Dropdowns des Formulars anlegen.
  await page.goto("/rechnungen/neu");
  await page.getByLabel("Veranstaltung").selectOption({ label: "F9 Gala (01.06.2027)" });
  await page.getByLabel("Rechnungsrichtung").selectOption("EINGANG");
  await page.getByLabel("Rechnungsart").selectOption("DIENSTLEISTER");
  // Nur Buchungen der gewählten Veranstaltung werden angeboten (Platzhalter + genau eine Buchung).
  await expect(page.getByLabel("Dienstleisterbuchung").locator("option")).toHaveCount(2);
  await page.getByLabel("Dienstleisterbuchung").selectOption({ label: "F9 Gala – F9 Catering: Abendbuffet" });
  const veranstaltungWert = await page.getByLabel("Veranstaltung").inputValue();
  const buchungWert = await page.getByLabel("Dienstleisterbuchung").inputValue();

  // 2. Validierungsfehler: Betrag fehlt -> alle gültigen Eingaben bleiben erhalten.
  await page.getByRole("button", { name: "Rechnung speichern" }).click();
  await expect(page.getByText("Bitte einen Rechnungsbetrag angeben.")).toBeVisible();
  await expect(page.getByLabel("Veranstaltung")).toHaveValue(veranstaltungWert);
  await expect(page.getByLabel("Rechnungsrichtung")).toHaveValue("EINGANG");
  await expect(page.getByLabel("Dienstleisterbuchung")).toHaveValue(buchungWert);

  // 3. Gültig absenden -> die Rechnung wird angelegt und angezeigt.
  await page.getByLabel("Rechnungsbetrag (€)").fill("2500,00");
  await page.getByRole("button", { name: "Rechnung speichern" }).click();
  await expect(page.getByRole("heading", { name: "Dienstleisterrechnung", exact: true })).toBeVisible();
  await expect(page.getByText("F9 Catering").first()).toBeVisible();

  // 4. Kundenrechnung (Restrechnung) über das Formular anlegen.
  await page.goto("/rechnungen/neu");
  await page.getByLabel("Veranstaltung").selectOption({ label: "F9 Gala (01.06.2027)" });
  await page.getByLabel("Rechnungsart").selectOption("REST");
  // Regulärer Vorschlag: 70 % von 20.000 € = 14.000 €.
  await expect(page.getByText("Regulärer Restbetrag (70 % des Auftragswerts)")).toBeVisible();
  await page.getByLabel("Rechnungsbetrag (€)").fill("14000,00");
  await expect(page.getByRole("checkbox", { name: /Abweichung bestätigen/ })).toHaveCount(0);
  // Abweichender Betrag verlangt eine ausdrückliche Bestätigung.
  await page.getByLabel("Rechnungsbetrag (€)").fill("12000,00");
  await page.getByRole("button", { name: "Rechnung speichern" }).click();
  await expect(page.getByText(/Bitte die Abweichung ausdrücklich bestätigen/)).toBeVisible();
  await page.getByRole("checkbox", { name: /Abweichung bestätigen/ }).check();
  await page.getByRole("button", { name: "Rechnung speichern" }).click();
  await expect(page.getByRole("heading", { name: "Restrechnung", exact: true })).toBeVisible();
  await expect(page.getByText("ABWEICHUNG_BESTAETIGT")).toBeVisible();
});
