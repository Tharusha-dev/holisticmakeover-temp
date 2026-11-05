import { defineConfig, devices } from "@playwright/test";

/**
 * The LIVE end-to-end suite: the whole app driven in a real browser against the REAL Supabase project
 * in .env.local, with real emails (Resend -> Mailosaur), PayHere sandbox payments and real Cloudflare
 * image uploads. Every account, booking and payment is created through the UI as a user would.
 *
 * Run it with scripts/e2e-live.sh, which opens the Cloudflare tunnel PayHere needs for its payment
 * notification and sets LIVE_TUNNEL_URL. See e2e-live/README.md for what it changes on the project
 * while it runs and how it cleans up.
 */

const PORT = Number(process.env.LIVE_PORT ?? 3300);
const baseURL = `http://localhost:${PORT}`;
const tunnel = (process.env.LIVE_TUNNEL_URL ?? "").replace(/\/$/, "");

export default defineConfig({
  testDir: "./e2e-live",
  testMatch: /\d\d-.*\.spec\.ts$/,
  // one story: later specs use the accounts, bookings and payments earlier ones created
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 10 * 60_000,
  expect: { timeout: 30_000 },
  outputDir: "e2e-live/.results",
  reporter: [
    ["list"],
    ["json", { outputFile: "e2e-live/report/results.json" }],
    ["html", { open: "never", outputFolder: "e2e-live/report/html" }],
  ],
  globalSetup: "./e2e-live/global-setup.ts",
  globalTeardown: "./e2e-live/global-teardown.ts",
  use: {
    ...devices["Desktop Chrome"],
    // a real, visible browser unless LIVE_HEADLESS=1; LIVE_CHANNEL=chrome uses installed Google Chrome
    headless: process.env.LIVE_HEADLESS === "1",
    channel: process.env.LIVE_CHANNEL || undefined,
    baseURL,
    timezoneId: "Asia/Colombo",
    locale: "en-GB",
    viewport: { width: 1366, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: process.env.LIVE_VIDEO === "1" ? "on" : "off",
    actionTimeout: 30_000,
    navigationTimeout: 90_000,
    launchOptions: { slowMo: Number(process.env.LIVE_SLOWMO ?? 100) },
  },
  webServer: {
    // a production build, closest to the live site
    command: `pnpm build && pnpm start --port ${PORT}`,
    url: baseURL,
    timeout: 900_000,
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_SITE_URL: baseURL,
      // real PayHere sandbox; its notification comes back through the tunnel
      PAYMENT_PROVIDER: "payhere",
      PAYHERE_MODE: "sandbox",
      PAYHERE_NOTIFY_URL: tunnel ? `${tunnel}/api/payhere/notify` : "",
      // Cloudflare's always-pass Turnstile test keys: the captcha widget is real, the answer is automatic
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
      TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
    },
  },
});
