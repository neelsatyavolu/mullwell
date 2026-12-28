import { defineConfig } from "@playwright/test";

// Browser tests of every study path, on a production build with a database in
// memory and a fake AI (e2e/fake-ai.ts), so they need no keys and never touch
// local data. `pnpm e2e` builds first.

const PORT = 3107;
const url = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./.e2e/results",
  fullyParallel: true,
  workers: 4,
  timeout: 45_000,
  expect: { timeout: 7_000 },
  reporter: [["list"]],
  // actionTimeout keeps a stuck click from using up the whole test timeout.
  use: { baseURL: url, actionTimeout: 7_000, navigationTimeout: 15_000, trace: "retain-on-failure", screenshot: "only-on-failure", reducedMotion: "reduce" },
  webServer: {
    command: `pnpm exec next start -p ${PORT}`,
    url: `${url}/login`,
    reuseExistingServer: false,
    env: { DATABASE_URL: "pglite://memory", APP_URL: url, MULLWELL_SECRET: "only-for-browser-tests-0000", XANOM_ISSUER: "", XANOM_CLIENT_ID: "", XANOM_CLIENT_SECRET: "", RESEND_API_KEY: "" },
  },
});
