import { expect, type Page } from "@playwright/test";

// Gueltiges, kleines PDF mit ausschliesslich fiktivem Fuelltext (kein echtes Dokument).
export const PDF = (() => {
  const kopf = "%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n";
  const ende = "trailer\n<< /Root 1 0 R >>\n%%EOF\n";
  return Buffer.from(kopf + `% ${"x".repeat(1024)}\n` + ende);
})();

/**
 * Legt fuer die aktuell geoeffnete Buchung (Buchungsformular) einen beidseitig unterzeichneten
 * Vertrag mit hinterlegter Unterlage an (B-6/F-008). Der Aufrufer kehrt anschliessend selbst
 * zur Buchung zurueck.
 */
export async function vertragHinterlegen(page: Page, bezeichnung: string) {
  // Der "Anlegen"-Link im Bereich "Verträge dieser Buchung" ist unabhaengig vom
  // Formularstatus sichtbar (der Formular-Link erscheint nur im Bestätigungsabschnitt).
  await page.getByRole("link", { name: "Anlegen" }).click();
  await page.getByLabel("Bezeichnung").fill(bezeichnung);
  await page.getByRole("button", { name: "Vertrag speichern" }).click();
  await expect(page.getByRole("heading", { name: bezeichnung })).toBeVisible();

  await page.getByRole("link", { name: "Bearbeiten" }).click();
  await page.getByLabel("Status").selectOption({ label: "Unterzeichnet" });
  await page.getByLabel("Unterzeichnungsdatum").fill("2026-05-01");
  await page.getByRole("button", { name: "Änderungen speichern" }).click();
  await expect(page.getByText("Unterzeichnet").first()).toBeVisible();

  await page.getByLabel("PDF hochladen (max. 10 MB)").setInputFiles({
    name: "vertrag.pdf",
    mimeType: "application/pdf",
    buffer: PDF,
  });
  await page.getByRole("button", { name: "Hochladen", exact: true }).click();
  await expect(page.getByRole("link", { name: "vertrag.pdf" })).toBeVisible();
}
