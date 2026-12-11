import { chromium } from "@playwright/test";

const base = process.env.BASE_URL || "http://localhost:3000";
const label = process.argv[2] || "shots";

const pages = [
  ["dashboard", "/"],
  ["veranstaltungen", "/veranstaltungen"],
  ["aufgaben", "/aufgaben"],
  ["termine", "/termine"],
  ["kunden", "/kunden"],
  ["dienstleister", "/dienstleister"],
  ["vertraege", "/vertraege"],
];

// Detailseite nur aufnehmen, wenn eine konkrete Veranstaltungs-ID uebergeben wird
// (z. B. DETAIL_ID=<id> node scripts/shots.mjs after). So bleibt das Skript frei von
// fest verdrahteten, lokalen Datensaetzen.
if (process.env.DETAIL_ID) {
  pages.splice(2, 0, ["veranstaltung-detail", `/veranstaltungen/${process.env.DETAIL_ID}`]);
}

// Vertragsdetailseite nur aufnehmen, wenn eine konkrete Vertrags-ID uebergeben wird
// (z. B. VERTRAG_ID=<id> node scripts/shots.mjs after). Keine fest verdrahteten Datensaetze.
if (process.env.VERTRAG_ID) {
  pages.push(["vertrag-detail", `/vertraege/${process.env.VERTRAG_ID}`]);
}

const viewports = [
  ["desktop-1440", 1440, 900],
  ["laptop-1280", 1280, 800],
  ["tablet-768", 768, 1024],
  ["mobile-390", 390, 844],
];

const browser = await chromium.launch();
for (const [vpName, width, height] of viewports) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  for (const [name, path] of pages) {
    try {
      await page.goto(base + path, { waitUntil: "networkidle", timeout: 30000 });
      await page.waitForTimeout(250);
      await page.screenshot({ path: `docs/design-shots/${label}/${vpName}__${name}.png`, fullPage: true });
      if (name === "dashboard") {
        await page.screenshot({ path: `docs/design-shots/${label}/${vpName}__${name}-viewport.png`, fullPage: false });
      }
      console.log(`ok ${vpName} ${name}`);
    } catch (error) {
      console.log(`FAIL ${vpName} ${name}: ${error.message}`);
    }
  }
  await context.close();
}
await browser.close();
