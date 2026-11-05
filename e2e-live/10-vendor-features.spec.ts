import { expect, test } from "@playwright/test";
import { png } from "../e2e/support/png";
import { shot } from "./support/doc";
import { CARDS, day, db, state, vendorRow } from "./support/live";
import { receive } from "./support/mail";
import { latestOrder, onPayHere, orderSettles, payWithCard, returnToSite } from "./support/payhere";
import { fillBilling, newSession, uploadWithRetry, vendorSignIn } from "./support/ui";

/**
 * 10 · The vendor's own tools: availability (a whole day, a time slot, a weekly repeat; search
 * follows), request filters, photos, editing the profile (an Event Prep category change drops its
 * specialties), and paying from the dashboard through PayHere: renewing the listing and buying the
 * profile video later, plus leaving PayHere without paying.
 */

test.describe.configure({ mode: "serial" });

test("availability: a day marked not available leaves search for that date; a slot and a weekly repeat", async ({ browser }) => {
  const { band } = state().vendors;
  const page = await newSession(browser);
  await vendorSignIn(page, band.email, band.password);
  const d = day(25);
  await page.goto("/dashboard/availability");
  await page.waitForLoadState("networkidle").catch(() => {});
  const cell = page.locator(`button.mday[data-d="${d}"]`);
  // the calendar loads its month first, then the next months are a click away
  await expect(page.locator(".mgrid")).toBeVisible();
  for (let i = 0; i < 3 && !(await cell.isVisible()); i++) {
    await page.getByRole("button", { name: "Next" }).click();
    await page.waitForTimeout(800);
  }
  await cell.click();
  const panel = page.locator(".cal-side");
  await panel.getByLabel("Not available all day").click();
  await expect(panel.getByText("Marked not available all day.")).toBeVisible();
  await shot(page, "Vendor calendar: a day marked not available");

  const search = await newSession(browser);
  await search.goto(`/search/event_services?q=${encodeURIComponent(band.name)}&date=${d}`);
  await expect(search.locator("a.card", { hasText: band.name })).toHaveCount(0);
  await panel.getByLabel("Not available all day").click();
  await expect(panel.getByText("Now available all day.")).toBeVisible();
  await search.reload();
  await expect(search.locator("a.card", { hasText: band.name })).toBeVisible();

  await panel.locator('select[id="sp-s-Add slot"]').selectOption("09:00");
  await panel.locator('select[id="sp-e-Add slot"]').selectOption("11:00");
  await panel.getByRole("button", { name: "Add slot" }).click();
  await expect(panel.getByText("Slot added.")).toBeVisible();
  await shot(page, "Vendor calendar: a blocked time slot");
  await panel.getByRole("button", { name: "Remove 09:00 to 11:00" }).click();
  await expect(panel.getByText("Slot removed; that time is available again.")).toBeVisible();

  const rules = page.locator("section", { has: page.getByRole("heading", { name: "Repeat weekly" }) });
  await rules.getByLabel("Mon", { exact: true }).check();
  await rules.locator("#rr-s").selectOption("14:00");
  await rules.locator("#rr-e").selectOption("15:00");
  await rules.getByRole("button", { name: "Add weekly repeat" }).click();
  await expect(page.getByText("Weekly repeat added.")).toBeVisible();
  await expect(rules).toContainText("Every Monday 14:00–15:00");
  await shot(page, "Vendor calendar: a weekly repeat");
  await rules.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByText("Weekly repeat stopped from today.")).toBeVisible();
});

test("requests: the list filters by status and tier", async ({ page }) => {
  const { band } = state().vendors;
  await vendorSignIn(page, band.email, band.password);
  await page.goto("/dashboard/requests");
  await shot(page, "Vendor: booking requests");
  await page.locator("#rf-status").selectOption("verified");
  await page.getByRole("button", { name: "Filter" }).click();
  await expect(page).toHaveURL(/status=verified/);
  for (const text of await page.locator("tbody tr").allTextContents()) expect(text).toContain("Verified");
  await page.locator("#rf-status").selectOption("");
  await page.locator("#rf-tier").selectOption("gold");
  await page.getByRole("button", { name: "Filter" }).click();
  await expect(page.locator("tr", { hasText: state().refs.goldPending })).toBeVisible();
});

test("photos: add a portfolio image, reorder, delete", async ({ page }) => {
  const { venue } = state().vendors;
  await vendorSignIn(page, venue.email, venue.password);
  await page.goto("/dashboard/photos");
  await uploadWithRetry(page, () => page.locator('input[type="file"][multiple]').setInputFiles([png(800, 600, [20, 160, 120], "green.png")]), page.getByAltText("Portfolio image 3"));
  const ids = async () => (await db().from("vendor_images").select("id").eq("vendor_id", venue.id!).eq("kind", "portfolio").order("sort")).data!.map((r) => r.id);
  const before = await ids();
  await page.getByRole("button", { name: "Move later" }).first().click();
  await expect.poll(ids).toEqual([before[1], before[0], ...before.slice(2)]);
  await shot(page, "Vendor: photos (profile picture and portfolio)");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete image" }).last().click();
  await expect.poll(async () => (await ids()).length).toBe(before.length - 1);
});

test("profile: an Event Prep vendor changes category; the old category's specialties go with it", async ({ page }) => {
  const { trainer } = state().vendors;
  await vendorSignIn(page, trainer.email, trainer.password);
  await page.goto("/dashboard/profile");
  const cats = page.locator("#f-provider_category");
  const specs = page.locator("#f-specialty");
  const first = cats.locator("input:checked").first();
  const firstLabel = (await first.locator("xpath=following-sibling::span").textContent())!.trim();
  await cats.getByLabel("Pilates studio").check();
  await expect(specs.locator(".chk-group-title")).toHaveText([firstLabel, "Pilates studio"]);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(specs).toContainText("Choose at least one for Pilates studio.");
  await specs.getByLabel("Reformer").check();
  await cats.getByLabel(firstLabel).uncheck();
  await expect(specs.locator(".chk-group-title")).toHaveText(["Pilates studio"]);
  await shot(page, "Event Prep profile: Category and the Specialties under it");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.goto(`/v/${trainer.username}`);
  await expect(page.locator("dl.facts")).toContainText("Pilates studio: Reformer");
});

test("renew the listing through PayHere: the listing is extended and the receipt emailed", async ({ page, browser }) => {
  const { band } = state().vendors;
  const since = new Date();
  await vendorSignIn(page, band.email, band.password);
  const before = (await vendorRow(band.email)).listing_paid_until!;
  await page.goto("/dashboard/account");
  await page.getByRole("button", { name: "Renew listing" }).click();
  const renew = page.locator("#renew");
  // the billing details from sign-up are filled in already
  await expect(renew.locator("#billing_address")).toHaveValue("12 Galle Road");
  await shot(page, "Renew listing: pay now");
  await renew.getByRole("button", { name: "Pay now" }).click();
  await payWithCard(page, CARDS.success, "listing renewal");
  await returnToSite(page);
  await expect(page).toHaveURL(/\/dashboard\/account\?payment=ok/, { timeout: 120_000 });
  await expect(page.getByText("Thank you. Your payment is confirmed")).toBeVisible();
  await shot(page, "Back from PayHere: renewal confirmed");
  const after = (await vendorRow(band.email)).listing_paid_until!;
  expect(new Date(after).getTime()).toBeGreaterThan(new Date(before).getTime());
  const order = await latestOrder(band.id!);
  expect(order).toMatchObject({ status: "succeeded", method: `Visa ending ${CARDS.success.slice(-4)}` });
  await receive(browser, band.email, `Payment receipt — ${order.order_id}`, since, "Renewal receipt", ["Listing period"]);
});

test("leaving PayHere without paying cancels the order; then the venue buys the profile video", async ({ page, browser }) => {
  const { venue } = state().vendors;
  await vendorSignIn(page, venue.email, venue.password);
  await page.goto("/dashboard/account");
  const video = page.locator("#video");
  await expect(video).toContainText("Profile video (one-time)");
  await video.getByRole("button", { name: "Add a profile video" }).click();
  await onPayHere(page);
  // PayHere's cancel button sends the customer to our cancel_url
  const pending = await latestOrder(venue.id!);
  expect(pending.status).toBe("pending");
  await page.goto(`/pay/cancel?order=${pending.order_id}`);
  await expect(page.getByText("The payment was cancelled. Nothing was charged.")).toBeVisible();
  await shot(page, "Payment cancelled: nothing charged");
  expect((await latestOrder(venue.id!)).status).toBe("cancelled");

  const since = new Date();
  await page.goto("/dashboard/account");
  await fillBilling(page.locator("#video"));
  await page.locator("#video").getByRole("button", { name: "Add a profile video" }).click();
  await payWithCard(page, CARDS.success, "profile video");
  await returnToSite(page);
  await orderSettles({ vendorId: venue.id! });
  await page.goto("/dashboard/account");
  await expect(page.locator("#video")).toContainText("Our team will contact you to arrange the filming.");
  await shot(page, "Profile video booked after payment");
  const { data } = await db().from("profile_videos").select("source").eq("vendor_id", venue.id!).single();
  expect(data!.source).toBe("dashboard");
  await receive(browser, venue.email, "Payment receipt", since, "Profile video receipt", ["Profile video"]);
});
