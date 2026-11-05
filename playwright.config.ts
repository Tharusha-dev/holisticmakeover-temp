import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests for every user of eventvendors.lk: customers (no account), vendors and the admin.
 *
 * The suite seeds its own users and data (emails on @e2e.eventvendors.test, names starting "E2E")
 * into Supabase, changes a few settings for the run and restores them, and deletes everything it
 * created at the end. Run it against a local Supabase, never production:
 *
 *   supabase start && pnpm test:e2e      (scripts/e2e-local.sh sets the local keys and E2E_ALLOW_WRITES=1)
 *
 * The app is built and started on port 3200 (E2E_DEV=1 uses `next dev` instead; E2E_BASE_URL
 * tests a server that is already running).
 */

const PORT = Number(process.env.E2E_PORT ?? 3200);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;
/** the test server's cron secret (see e2e/support/env.ts) */
const CRON_SECRET = "e2e-cron-secret";
/** the test server's PayHere credentials (see e2e/support/env.ts) */
const PAYHERE_TEST = { merchantId: "1299999", secret: "e2e-payhere-secret" };

export default defineConfig({
  testDir: "./e2e",
  // the tests share one database, so they run one at a time in a fixed order
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
  use: {
    baseURL,
    timezoneId: "Asia/Colombo",
    locale: "en-GB",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
    // E2E_SLOWMO=300 slows every action down to watch a headed run (--headed)
    launchOptions: { slowMo: Number(process.env.E2E_SLOWMO ?? 0) },
  },
  projects: [
    { name: "auth", testMatch: /auth\.setup\.ts/ },
    { name: "public", testMatch: /public\/.*\.spec\.ts/, use: { ...devices["Desktop Chrome"] }, dependencies: ["auth"] },
    { name: "lifecycle", testMatch: /lifecycle\.spec\.ts/, use: { ...devices["Desktop Chrome"] }, dependencies: ["auth"] },
    { name: "vendor", testMatch: /vendor\/.*\.spec\.ts/, use: { ...devices["Desktop Chrome"], storageState: "e2e/.auth/vendor.json" }, dependencies: ["auth"] },
    { name: "admin", testMatch: /admin\/.*\.spec\.ts/, use: { ...devices["Desktop Chrome"], storageState: "e2e/.auth/admin.json" }, dependencies: ["auth"] },
    // the customer pages at 360 px (the smallest screen in the brief)
    {
      name: "mobile-360",
      testMatch: /public\/(home|search|profile)\.spec\.ts/,
      use: { ...devices["Pixel 5"], viewport: { width: 360, height: 740 } },
      dependencies: ["auth"],
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        // a production build by default (closest to the live site); E2E_DEV=1 uses the dev server
        command: process.env.E2E_DEV === "1" ? `pnpm dev --port ${PORT}` : `pnpm build && pnpm start --port ${PORT}`,
        url: baseURL,
        timeout: 600_000,
        reuseExistingServer: false,
        // no real emails and no captcha during the run (an empty value wins over .env.local)
        env: {
          RESEND_API_KEY: "",
          NEXT_PUBLIC_TURNSTILE_SITE_KEY: "",
          TURNSTILE_SECRET_KEY: "",
          CRON_SECRET: CRON_SECRET,
          // payments stay test payments; the notification route still checks PayHere signatures with these
          PAYMENT_PROVIDER: "dummy",
          PAYHERE_MERCHANT_ID: PAYHERE_TEST.merchantId,
          PAYHERE_MERCHANT_SECRET: PAYHERE_TEST.secret,
          NEXT_PUBLIC_SITE_URL: baseURL,
        },
      },
});
