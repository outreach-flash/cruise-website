import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3000);

// Runs against `next dev` and its local D1 (see docs/local-testing.md). Uses the installed Chrome, so no browser download is needed.
export default defineConfig({
  testDir: "e2e",
  timeout: 60_000, // the first hit on a route compiles it in next dev
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  outputDir: "playwright-output",
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, channel: "chrome", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome" } },
    { name: "phone", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: { command: `npm run dev -- -p ${PORT}`, url: `http://localhost:${PORT}`, reuseExistingServer: true, timeout: 180_000 },
});
