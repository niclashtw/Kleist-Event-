import { defineConfig, devices } from "@playwright/test";

// Echte Browser-Tests (End-to-End) gegen eine eigene, isolierte SQLite-Datenbank.
// Voraussetzung: ein Produktions-Build (npm run build:webpack), gestartet mit `next start`.
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:3210",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run e2e:prepare && npx next start -p 3210",
    url: "http://localhost:3210",
    reuseExistingServer: false,
    timeout: 120_000,
    env: { DATABASE_URL: "file:./e2e/e2e.db" },
  },
});
