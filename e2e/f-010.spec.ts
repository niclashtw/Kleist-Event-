import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

const PDF = Buffer.from("%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n");

async function detailTab(page: Page, name: string) {
  await page.getByTestId("detail-tabs").getByRole("link", { name }).click();
}

async function kundeAnlegen(page: Page, name: string) {
  await page.goto("/kunden/neu");
  await page.getByLabel("Name / Firma").fill(name);
  await page.getByRole("button", { name: "Kunde speichern" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
}

async function veranstaltungAnlegen(
  page: Page,
  opts: { bezeichnung: string; kunde: string; datum: string; budget: string; teilnehmerzahl?: string },
) {
  await page.goto("/veranstaltungen/neu");
  await page.getByLabel("Bezeichnung").fill(opts.bezeichnung);
  await page.getByLabel("Kunde").selectOption({ label: opts.kunde });
  await page.getByLabel("Datum").fill(opts.datum);
  await page.getByLabel("Budget (€)").fill(opts.budget);
  if (opts.teilnehmerzahl) await page.getByLabel("Teilnehmerzahl").fill(opts.teilnehmerzahl);
  await page.getByRole("button", { name: "Veranstaltung speichern" }).click();
  await expect(page.getByRole("heading", { name: opts.bezeichnung })).toBeVisible();
}

async function dienstleisterAnlegen(page: Page, firma: string, gewerk: string) {
  await page.goto("/dienstleister/neu");
  await page.getByLabel("Firma").fill(firma);
  await page.getByRole("checkbox", { name: gewerk }).check();
  await page.getByRole("button", { name: "Dienstleister speichern" }).click();
  await page.getByRole("heading", { name: firma }).waitFor();
}

async function anfrageErfassen(page: Page, dienstleister: string, leistung: string, geplant: string) {
  await page.getByRole("link", { name: "Anfrage erfassen" }).click();
  await page.getByLabel("Dienstleister").selectOption({ label: dienstleister });
  await page.getByLabel("Leistung").fill(leistung);
  await page.getByLabel("Geplante Kosten").fill(geplant);
  await page.getByRole("button", { name: "Anfrage speichern" }).click();
}

async function zurBuchungBearbeiten(page: Page, veranstaltung: string, dienstleister: string) {
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: veranstaltung }).click();
  await detailTab(page, "Buchungen");
  await page.getByRole("link", { name: `Buchung für ${dienstleister} bearbeiten` }).click();
}

test("F-010 Ablauf A – Veranstaltungsänderung von 80 auf 110 Teilnehmer", async ({ page }) => {
  // 1. Fiktive Veranstaltung mit 80 Teilnehmern anlegen.
  await kundeAnlegen(page, "F10A Kunde");
  await veranstaltungAnlegen(page, {
    bezeichnung: "F10A Gala",
    kunde: "F10A Kunde",
    datum: "2027-06-01",
    budget: "20000,00",
    teilnehmerzahl: "80",
  });

  // 2. Dienstleister und mehrere Buchungen erfassen.
  await dienstleisterAnlegen(page, "F10A Catering", "Catering");
  await dienstleisterAnlegen(page, "F10A Location", "Location");

  // 3. Anzahlung 30 % (6.000 €) und Vertragsgrundlage.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F10A Gala" }).click();
  await page.getByRole("link", { name: "Zahlungseingang erfassen" }).click();
  await page.getByLabel("Eingegangener Betrag").fill("6000,00");
  await page.getByLabel("Datum des Zahlungseingangs").fill("2020-05-01");
  await page.getByRole("button", { name: "Zahlungseingang speichern" }).click();
  await expect(page.getByText("Verbindliche Buchungen freigegeben").first()).toBeVisible();

  await detailTab(page, "Buchungen");
  await anfrageErfassen(page, "F10A Catering", "Abendbuffet", "5000,00");
  await anfrageErfassen(page, "F10A Location", "Saalmiete", "2000,00");

  // 4. Buchung mit Vertragsgrundlage bestätigen.
  await zurBuchungBearbeiten(page, "F10A Gala", "F10A Catering");
  await page.getByRole("link", { name: "Anlegen" }).click();
  await page.getByLabel("Bezeichnung").fill("F10A Catering-Vertrag");
  await page.getByLabel("Ursprünglicher Vertragswert (€)").fill("5000,00");
  await page.getByLabel("Stornobedingungen (Freitext)").fill("Kostenfreie Stornierung bis 30 Tage vorher.");
  await page.getByRole("button", { name: "Vertrag speichern" }).click();
  await expect(page.getByRole("heading", { name: "F10A Catering-Vertrag" })).toBeVisible();
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByLabel("Status").selectOption({ label: "Unterzeichnet" });
  await page.getByLabel("Unterzeichnungsdatum").fill("2026-05-01");
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(page.getByText("Unterzeichnet").first()).toBeVisible();
  await page.getByLabel("PDF hochladen (max. 10 MB)").setInputFiles({ name: "f10a-vertrag.pdf", mimeType: "application/pdf", buffer: PDF });
  await page.getByRole("button", { name: "Hochladen", exact: true }).click();
  await expect(page.getByRole("link", { name: "f10a-vertrag.pdf" })).toBeVisible();

  await zurBuchungBearbeiten(page, "F10A Gala", "F10A Catering");
  await page.getByLabel("Status").selectOption({ label: "Bestätigt" });
  await page.getByLabel("Bestätigte Kosten").fill("5000,00");
  await page.getByLabel("Bestätigungsgrundlage").selectOption({ label: "Beidseitig unterschriebener Vertrag" });
  await page.getByLabel("Unterzeichneter Vertrag als Grundlage").selectOption({ label: "F10A Catering-Vertrag" });
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(page.getByRole("row", { name: /F10A Catering/ }).getByText("Bestätigt")).toBeVisible();

  // 5. Teilnehmerzahl auf 110 ändern.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F10A Gala" }).click();
  await page.getByRole("link", { name: "Bearbeiten", exact: true }).click();
  await page.getByLabel("Teilnehmerzahl").fill("110");
  await page.getByLabel("Änderungsgrund (optional)").fill("Kunde hat Teilnehmerzahl erhöht");
  await page.getByRole("button", { name: "Änderungen speichern" }).click();

  // 6. Änderungsverlauf prüfen.
  await expect(page.getByTestId("aenderung-bereich")).toContainText("80");
  await expect(page.getByTestId("aenderung-bereich")).toContainText("110");
  await expect(page.getByTestId("aenderung-bereich")).toContainText("Kunde hat Teilnehmerzahl erhöht");
  await expect(page.getByTestId("aenderung-bereich")).toContainText("Prüfung offen");

  // 7. Betroffene Buchung auswählen und Bearbeitungsstand setzen.
  const bereich = page.getByTestId("aenderung-bereich");
  await bereich.getByRole("checkbox").first().check();
  await bereich.getByRole("button", { name: "Auswahl als betroffen markieren" }).click();
  await expect(bereich).toContainText("Betroffene Buchungen");
  await bereich.getByLabel("Bearbeitungsstand").first().selectOption({ label: "Anpassung erforderlich" });
  await bereich.getByRole("button", { name: "Speichern" }).first().click();
  await expect(bereich.getByLabel("Bearbeitungsstand").first()).toHaveValue("ANPASSUNG_ERFORDERLICH");

  // 8. Einen Vertragsnachtrag erfassen und bestätigen.
  await page.goto("/vertraege");
  await page.getByRole("link", { name: "F10A Catering-Vertrag" }).click();
  await page.locator("#nachtrag-bezeichnung").fill("Mehr Buffet für 110 Personen");
  await page.locator("#nachtrag-aenderung").fill("800,00");
  await page.getByRole("button", { name: "Nachtrag anlegen" }).click();
  await expect(page.getByText("Mehr Buffet für 110 Personen")).toBeVisible();
  await page.getByLabel("Bestätigungsgrundlage").selectOption({ label: "Schriftliche Bestätigung" });
  await page.getByRole("button", { name: "Verbindlich bestätigen" }).click();
  await expect(page.getByText("Verbindlich", { exact: true })).toBeVisible();

  // 9. Budgetauswirkungen prüfen (5.000 € + 800 € verbindlich).
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F10A Gala" }).click();
  await detailTab(page, "Buchungen");
  await expect(page.getByText("5.800,00 €").first()).toBeVisible();

  // 10. Änderungsverlauf und Persistenz nach Neuladen.
  await page.reload();
  await detailTab(page, "Änderungen");
  await expect(page.getByTestId("aenderung-bereich")).toContainText("110");
  await expect(page.getByTestId("aenderung-bereich")).toContainText("Anpassung erforderlich");
});

test("F-010 Ablauf B – Veranstaltungsabsage mit mehreren Buchungen und Finanzen", async ({ page }) => {
  // 1. Veranstaltung mit mehreren Buchungsstatus vorbereiten.
  await kundeAnlegen(page, "F10B Kunde");
  await veranstaltungAnlegen(page, {
    bezeichnung: "F10B Gala",
    kunde: "F10B Kunde",
    datum: "2027-07-01",
    budget: "30000,00",
    teilnehmerzahl: "120",
  });
  await dienstleisterAnlegen(page, "F10B Catering", "Catering");
  await dienstleisterAnlegen(page, "F10B Technik", "Veranstaltungstechnik");

  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F10B Gala" }).click();
  await page.getByRole("link", { name: "Zahlungseingang erfassen" }).click();
  await page.getByLabel("Eingegangener Betrag").fill("9000,00");
  await page.getByLabel("Datum des Zahlungseingangs").fill("2020-05-01");
  await page.getByRole("button", { name: "Zahlungseingang speichern" }).click();
  await expect(page.getByText("Verbindliche Buchungen freigegeben").first()).toBeVisible();

  await detailTab(page, "Buchungen");
  await anfrageErfassen(page, "F10B Catering", "Gala-Buffet", "10000,00");
  await anfrageErfassen(page, "F10B Technik", "Licht & Ton", "4000,00");

  // 2. Vertrag für die verbindliche Buchung mit Stornostufen.
  await zurBuchungBearbeiten(page, "F10B Gala", "F10B Catering");
  await page.getByRole("link", { name: "Anlegen" }).click();
  await page.getByLabel("Bezeichnung").fill("F10B Catering-Vertrag");
  await page.getByLabel("Ursprünglicher Vertragswert (€)").fill("10000,00");
  await page.getByLabel("Stornobedingungen (Freitext)").fill("Bis 30 Tage vorher 20 %, danach 50 %.");
  await page.getByRole("button", { name: "Vertrag speichern" }).click();
  await expect(page.getByRole("heading", { name: "F10B Catering-Vertrag" })).toBeVisible();
  await page.locator("#storno-bezeichnung").fill("Bis 30 Tage vorher");
  await page.locator("#storno-frist").fill("30");
  await page.locator("#storno-prozent").fill("20");
  await page.locator("#storno-bezug").fill("Vertragswert");
  await page.getByRole("button", { name: "Stornostufe hinzufügen" }).click();
  await expect(page.getByText("Bis 30 Tage vorher")).toBeVisible();
  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByLabel("Status").selectOption({ label: "Unterzeichnet" });
  await page.getByLabel("Unterzeichnungsdatum").fill("2026-05-01");
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(page.getByText("Unterzeichnet").first()).toBeVisible();
  await page.getByLabel("PDF hochladen (max. 10 MB)").setInputFiles({ name: "f10b-vertrag.pdf", mimeType: "application/pdf", buffer: PDF });
  await page.getByRole("button", { name: "Hochladen", exact: true }).click();
  await expect(page.getByRole("link", { name: "f10b-vertrag.pdf" })).toBeVisible();

  await zurBuchungBearbeiten(page, "F10B Gala", "F10B Catering");
  await page.getByLabel("Status").selectOption({ label: "Bestätigt" });
  await page.getByLabel("Bestätigte Kosten").fill("10000,00");
  await page.getByLabel("Bestätigungsgrundlage").selectOption({ label: "Beidseitig unterschriebener Vertrag" });
  await page.getByLabel("Unterzeichneter Vertrag als Grundlage").selectOption({ label: "F10B Catering-Vertrag" });
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(page.getByRole("row", { name: /F10B Catering/ }).getByText("Bestätigt")).toBeVisible();

  // 3. Kundenrechnung und Zahlung erfassen.
  await page.goto("/rechnungen/neu");
  await page.getByLabel("Veranstaltung").selectOption({ label: "F10B Gala (01.07.2027)" });
  await page.getByLabel("Rechnungsart").selectOption("REST");
  await page.getByLabel("Rechnungsbetrag (€)").fill("21000,00");
  await page.getByRole("button", { name: "Rechnung speichern" }).click();
  await page.getByRole("button", { name: "Festschreiben" }).click();
  await page.getByLabel("Betrag (€)").last().fill("3000,00");
  await page.getByLabel("Zahlungsdatum").last().fill("2026-06-01");
  await page.getByRole("button", { name: "Zahlung speichern" }).click();

  // 4. Dienstleisterrechnung und Zahlung erfassen.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F10B Gala" }).click();
  await detailTab(page, "Buchungen");
  await page.getByRole("link", { name: "Rechnung", exact: true }).first().click();
  await page.getByLabel("Rechnungsrichtung").selectOption("EINGANG");
  await page.getByLabel("Rechnungsart").selectOption("DIENSTLEISTER");
  await page.getByLabel("Rechnungsbetrag (€)").fill("4000,00");
  await page.getByLabel("Eingangsdatum").fill("2026-06-10");
  await page.getByRole("button", { name: "Rechnung speichern" }).click();
  await page.getByRole("button", { name: "Festschreiben" }).click();
  await page.getByLabel("Betrag (€)").last().fill("4000,00");
  await page.getByLabel("Zahlungsdatum").last().fill("2026-06-12");
  await page.getByRole("button", { name: "Zahlung speichern" }).click();
  await expect(page.getByText("Bezahlt").first()).toBeVisible();

  // 5. Veranstaltung absagen.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F10B Gala" }).click();
  await page.getByRole("link", { name: "Absagen", exact: true }).click();
  await page.getByLabel("Tatsächlicher Absagezeitpunkt").fill("2026-06-15");
  await page.getByLabel("Absagegrund").fill("Kunde hat die Veranstaltung abgesagt");
  await page.getByRole("checkbox", { name: /Ich bestätige die Absage/ }).check();
  await page.getByRole("button", { name: "Veranstaltung absagen" }).click();

  // 6. Stornierungsübersicht prüfen.
  await detailTab(page, "Stornierung");
  const storno = page.getByTestId("storno-bereich");
  await expect(storno).toContainText("Kunde hat die Veranstaltung abgesagt");
  await expect(storno).toContainText("Stornierungscheckliste");
  await expect(storno).toContainText("Stornierungsbearbeitung je Dienstleister");

  // 7. Checkliste bearbeiten (idempotent, Fortschritt bleibt erhalten).
  await storno.getByRole("checkbox", { name: "Aufgabe als erledigt markieren" }).first().click();
  await expect(storno).toContainText("1 von 10 erledigt");
  await page.reload();
  await expect(storno).toContainText("1 von 10 erledigt");

  // 8. Dienstleisterbezogene Stornierung dokumentieren.
  await storno.getByLabel("Bearbeitungsstand").first().selectOption({ label: "Stornierung geklärt" });
  await storno.getByLabel("Vertragsgrundlage").first().selectOption({ label: "F10B Catering-Vertrag" });
  await storno.getByRole("button", { name: "Speichern" }).first().click();
  await expect(storno.getByText("Stornierung geklärt").first()).toBeVisible();

  // 8b. Vereinbarte Stornogebühr dokumentieren (kein zweites Zahlungssystem).
  const posForm = storno.locator("details").filter({ hasText: "Position erfassen" });
  await posForm.locator("summary").click();
  await posForm.locator('select[name="richtung"]').selectOption({ label: "Stornogebühr an Dienstleister" });
  await posForm.locator('select[name="status"]').selectOption({ label: "Vereinbart" });
  await posForm.locator('input[name="betrag"]').fill("2000,00");
  await posForm.locator('input[name="beschreibung"]').fill("Stornogebühr Catering");
  await posForm.getByRole("button", { name: "Position erfassen" }).click();
  await expect(storno).toContainText("Stornogebühr Catering");

  // 9. Finanzielle Informationen: getrennte Kennzahlen, keine Doppelzählung.
  await expect(storno).toContainText("Stornogebühren vereinbart");
  await expect(storno.getByText("2.000,00 €").first()).toBeVisible();
  await expect(storno).toContainText("Noch ungeklärt");
  await detailTab(page, "Finanzen");
  await expect(page.getByTestId("finanz-auftragswert")).toContainText("30.000,00");
  await expect(page.getByTestId("finanz-erhaltene")).toContainText("12.000,00");

  // 10. Dashboard-Hinweise sichtbar, abgesagte Veranstaltung nicht als aktiver Auftrag.
  await page.goto("/");
  await expect(page.getByTestId("f010-hinweise")).toContainText("Stornierungsbearbeitung");

  // 11. Aufgabenübersicht: offene Stornierungsaufgabe sichtbar.
  await page.goto("/aufgaben");
  await expect(page.getByText("Verbindliche Dienstleisterbuchungen prüfen").first()).toBeVisible();

  // 12. Keine Datenverluste: Vertrag, Rechnungen und Zahlungen bleiben erhalten.
  await page.goto("/vertraege");
  await page.getByRole("link", { name: "F10B Catering-Vertrag" }).click();
  await expect(page.getByText("Unterzeichnet").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "f10b-vertrag.pdf" })).toBeVisible();
  await page.goto("/rechnungen");
  await expect(page.getByRole("link", { name: /Restrechnung/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Dienstleisterrechnung/ }).first()).toBeVisible();
});

test("F-010 Wiederaufnahme und erneute Absage", async ({ page }) => {
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F10B Gala" }).click();

  // Wiederaufnahme ausdrücklich bestätigen.
  await detailTab(page, "Stornierung");
  await page.getByRole("link", { name: "Wiederaufnehmen" }).click();
  await page.getByRole("checkbox", { name: /Ich bestätige die Wiederaufnahme/ }).check();
  await page.getByRole("button", { name: "Veranstaltung wiederaufnehmen" }).click();
  await expect(page.getByText("Geplant").first()).toBeVisible();

  // Erneute Absage erzeugt einen neuen Vorgang mit eigener Checkliste.
  await page.goto("/veranstaltungen");
  await page.getByRole("link", { name: "F10B Gala" }).click();
  await page.getByRole("link", { name: "Absagen", exact: true }).click();
  await page.getByLabel("Tatsächlicher Absagezeitpunkt").fill("2026-06-20");
  await page.getByLabel("Absagegrund").fill("Erneute Absage nach Wiederaufnahme");
  await page.getByRole("checkbox", { name: /Ich bestätige die Absage/ }).check();
  await page.getByRole("button", { name: "Veranstaltung absagen" }).click();

  await detailTab(page, "Stornierung");
  const storno = page.getByTestId("storno-bereich");
  await expect(storno).toContainText("Erneute Absage nach Wiederaufnahme");
  await expect(storno).toContainText("Frühere Absagevorgänge");

  // Persistenz nach Neuladen.
  await page.reload();
  await expect(page.getByTestId("storno-bereich")).toContainText("Erneute Absage nach Wiederaufnahme");
});
