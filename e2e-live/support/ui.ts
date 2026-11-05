import { expect, type Browser, type Page } from "@playwright/test";
import { png } from "../../e2e/support/png";
import { shot } from "./doc";
import { bookingByRef, state, type Customer, type Vendor } from "./live";

export const BOOKING_ID = /EV-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}/;

/** A fresh browser session (separate cookies), like a different person on another device. */
export async function newSession(browser: Browser) {
  const ctx = await browser.newContext();
  return ctx.newPage();
}

/**
 * Sign-in forms render twice while they stream (the fallback and the real form) and typing before
 * hydration can be lost, so fill the visible form and retry until the redirect.
 */
export async function vendorSignIn(page: Page, email: string, password: string) {
  await page.goto("/signin");
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(async () => {
    await page.locator("#sio-id:visible").fill(email);
    await page.locator("#sio-pw:visible").fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).locator("visible=true").first().click();
    // signed in once the address changes; the dashboard's images may take longer to finish loading
    await page.waitForURL(/\/dashboard/, { timeout: 15_000, waitUntil: "commit" });
  }).toPass({ timeout: 90_000 });
}

export async function adminSignIn(page: Page, email = state().admin.email, password = state().admin.password) {
  await page.goto("/admin/login");
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(async () => {
    await page.locator("#ad-email:visible").fill(email);
    await page.locator("#ad-pw:visible").fill(password);
    await page.getByRole("button", { name: "Sign in", exact: true }).locator("visible=true").first().click();
    await page.waitForURL(/\/admin$/, { timeout: 15_000, waitUntil: "commit" });
  }).toPass({ timeout: 90_000 });
}

/** /join up to the payment step: group, type, details, plan. */
export async function joinToPayment(page: Page, v: Vendor) {
  await page.goto("/join");
  await page.getByRole("button", { name: new RegExp(v.group) }).click();
  await page.getByRole("button", { name: v.type, exact: true }).click();
  await page.locator("#j-name").fill(v.name);
  await page.locator("#j-username").fill(v.username);
  await page.locator("#j-email").fill(v.email);
  await page.locator("#j-phone").fill(v.phone);
  await shot(page, `Sign-up details for ${v.name}`);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { name: "Your listing plan" })).toBeVisible();
  await shot(page, "The listing plan and its price");
  await page.getByRole("button", { name: /Continue/ }).click();
}

export async function fillBilling(scope: Page | ReturnType<Page["locator"]>) {
  await scope.locator("#billing_address").fill("12 Galle Road");
  await scope.locator("#billing_city").fill("Colombo");
}

/** The password step after a confirmed payment, ending on "Check your email". */
export async function createAccount(page: Page, v: Vendor) {
  await expect(page.locator("#j-pw")).toBeVisible({ timeout: 90_000 });
  await shot(page, "Payment confirmed: choose a password");
  await page.locator("#j-pw").fill(v.password);
  await page.locator("#j-pw2").fill(v.password);
  await page.getByRole("button", { name: "Create my account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByText(v.email)).toBeVisible();
  await shot(page, "Account created: check your email");
}

/**
 * The guided setup, step by step, whatever questions the vendor type has: every question gets its
 * first answer (and, for Category, the first specialty under it), a real profile picture and two
 * portfolio images are uploaded, and the vendor finishes on the overview.
 */
export async function completeSetup(page: Page, v: Vendor, opts: { companyName?: string } = {}) {
  const { location, language } = state();
  await expect(page).toHaveURL(/\/dashboard\/setup/);
  for (let guard = 0; guard < 15; guard++) {
    const heading = page.getByRole("heading", { name: /Step \d+ of \d+: / });
    await expect(heading).toBeVisible();
    const title = (await heading.textContent())!.replace(/^Step \d+ of \d+: /, "");
    if (title === "About you") {
      await page.locator("#bio").fill(`${v.name} is a test vendor created by the live end-to-end suite (run ${state().run}). Not a real business.`);
      if (opts.companyName) await page.locator("#company_name").fill(opts.companyName);
    } else if (title === "Where you work") {
      await page.locator("#f-locations").getByLabel(location.name, { exact: true }).check();
    } else if (title === "Languages") {
      await page.locator("#f-languages").getByLabel(language.name, { exact: true }).check();
    } else if (title === "Links") {
      await page.locator("#link-website").fill("https://example.com");
      await page.locator("#link-instagram").fill("https://instagram.com/example");
    } else if (title === "Photos") {
      await page.locator('input[type="file"]:not([multiple])').setInputFiles(png(640, 640, [232, 154, 12], `${v.key}-profile.png`));
      await uploadWithRetry(page, () => page.getByRole("button", { name: "Use this picture" }).click(), page.getByRole("button", { name: "Replace picture" }));
      const portfolio = [png(800, 600, [227, 74, 56], `${v.key}-1.png`), png(800, 600, [79, 70, 229], `${v.key}-2.png`)];
      await uploadWithRetry(page, () => page.locator('input[type="file"][multiple]').setInputFiles(portfolio), page.getByAltText("Portfolio image 2"));
      await shot(page, `Setup: ${title}`);
      await page.getByRole("button", { name: "Continue" }).click();
      continue;
    } else if (title === "Availability") {
      await shot(page, "Setup: Availability");
      await page.getByRole("button", { name: "Finish setup" }).click();
      await page.waitForURL(/\/dashboard$/);
      return;
    } else {
      // a question step (and its dependent question, e.g. Category then Specialties): first answers
      for (let pass = 0; pass < 3; pass++) {
        for (const fs of await page.locator("form fieldset.fl").all()) {
          if (await fs.locator("input:checked").count()) continue;
          const first = fs.locator("input:not([disabled])").first();
          if (await first.count()) await first.check();
        }
      }
    }
    await shot(page, `Setup: ${title}`);
    await page.getByRole("button", { name: "Save and continue" }).click();
    await expect(heading).not.toHaveText(new RegExp(`: ${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
  }
  throw new Error("The guided setup did not finish");
}

/**
 * Real uploads go to Cloudflare Images over the network. When a call times out the app says
 * "Something went wrong. Please try again." and, like a person would, the test tries again (up to
 * three times); a real upload fault still fails.
 */
export async function uploadWithRetry(page: Page, start: () => Promise<unknown>, done: ReturnType<Page["locator"]>) {
  const failed = page.getByRole("alert").filter({ hasText: "Something went wrong" });
  for (let attempt = 1; ; attempt++) {
    await start();
    const outcome = await Promise.race([
      done.waitFor({ state: "visible", timeout: 90_000 }).then(() => "done" as const),
      failed.waitFor({ state: "visible", timeout: 90_000 }).then(() => "failed" as const),
    ]).catch(() => "timeout" as const);
    if (outcome === "done") return;
    if (attempt === 3 || outcome === "timeout") await expect(done).toBeVisible({ timeout: 1000 });
    console.warn(`upload failed (attempt ${attempt}), trying again`);
  }
}

/** Opens a vendor's profile with the date, time and location chosen, and the booking pop-up open. */
export async function openBooking(page: Page, username: string, date: string, start = "10:00", end = "12:00") {
  await page.goto(`/v/${username}?date=${date}&start=${start}&end=${end}&loc=${state().location.id}`);
  await page.getByRole("button", { name: "Request tentative booking" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('button[type="submit"]')).toContainText(`${start} to ${end}`);
  return dialog;
}

export async function fillCustomer(page: Page, c: Customer) {
  const dialog = page.getByRole("dialog");
  await dialog.locator("#customer_name").fill(c.name);
  await dialog.locator("#customer_phone").fill(c.phone);
  await dialog.locator("#customer_email").fill(c.email);
}

export async function fillEvent(page: Page) {
  const dialog = page.getByRole("dialog");
  await dialog.locator("#occasion").selectOption("Wedding");
  await dialog.locator("#b-type").selectOption({ index: 1 });
  await dialog.locator("#location_detail").fill("Live test venue, 1 Main Street");
}

/** Sends the open booking form (the Turnstile test key passes on its own) and returns the Booking ID. */
export async function submitBooking(page: Page) {
  const dialog = page.getByRole("dialog");
  await dialog.locator('button[type="submit"]').click();
  const ref = dialog.locator(".ref-box");
  await expect(ref).toHaveText(BOOKING_ID, { timeout: 60_000 });
  return (await ref.textContent())!.trim();
}

export async function book(page: Page, v: Vendor, date: string, c: Customer, start = "10:00", end = "12:00") {
  await openBooking(page, v.username, date, start, end);
  await fillCustomer(page, c);
  await fillEvent(page);
  return submitBooking(page);
}

/** Vendor (signed in): confirm a pending request with the standard fee. */
export async function vendorConfirm(page: Page, ref: string, fee: string) {
  const b = await bookingByRef(ref);
  await page.goto(`/dashboard/requests/${b.id}`);
  await page.locator("#ba-status").selectOption("confirmed");
  await page.locator("#ba-fee").fill(fee);
  await page.getByRole("button", { name: "Save and send to customer" }).click();
  await expect(page.getByText("Waiting for the customer to confirm by email.")).toBeVisible();
}

/** Opens a page and fails on a server error or a crash screen. */
export async function visit(page: Page, path: string) {
  const res = await page.goto(path);
  expect(res?.status(), `${path} should load`).toBeLessThan(400);
  await expect(page.locator("text=Application error")).toHaveCount(0);
}
