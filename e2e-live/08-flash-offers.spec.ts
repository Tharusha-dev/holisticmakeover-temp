import { expect, test } from "@playwright/test";
import { shot } from "./support/doc";
import { bookingByRef, day, db, saveState, state } from "./support/live";
import { receive } from "./support/mail";
import { adminSignIn, fillCustomer, fillEvent, newSession, openBooking, submitBooking, vendorSignIn } from "./support/ui";

/**
 * 08 · Flash offers end to end: the admin invites only the run's vendors (never real ones), the
 * vendors get the real invite email, the band joins with its own % and the venue skips, the offer
 * goes live (its start is moved to now: offers must be created in the future), customers see the
 * banner, the badge and the flash discount on a booking, and the admin ends it early.
 */

test.describe.configure({ mode: "serial" });

const OFFER = () => `LIVE Flash ${state().run}`;

test("the admin must choose who to invite; then invites the run's vendors by name", async ({ page, browser }) => {
  const { band, venue } = state().vendors;
  const since = new Date();
  const starts = new Date(Date.now() + 330 * 60_000 + 10 * 60_000).toISOString().slice(0, 16); // in 10 minutes, Sri Lanka time
  const ends = new Date(Date.now() + 330 * 60_000 + 6 * 3_600_000).toISOString().slice(0, 16);
  await adminSignIn(page);
  await page.goto("/admin/flash");
  await page.locator("#fo-name").fill(OFFER());
  await page.locator("#fo-max").fill("30");
  await page.locator("#fo-start").fill(starts);
  await page.locator("#fo-end").fill(ends);
  // the default audience is "By vendor type", with nothing chosen: nobody is invited by accident
  await expect(page.getByLabel("By vendor type")).toBeChecked();
  await page.getByRole("button", { name: "Create and invite vendors" }).click();
  await expect(page.locator(".alert.err")).toContainText("Choose at least one vendor type.");

  await page.getByLabel("Specific vendors").check();
  for (const v of [band, venue]) {
    await page.locator("#fo-q").fill(v.name);
    await page.getByRole("button", { name: new RegExp(`\\+ ${v.name}`) }).click();
  }
  await shot(page, "Admin: flash offer for two vendors picked by name");
  await page.getByRole("button", { name: "Create and invite vendors" }).click();
  await expect(page.getByText("Flash offer created.")).toBeVisible();
  const { data: offer } = await db().from("flash_offers").select("id, audience").eq("name", OFFER()).single();
  expect(offer!.audience).toBe("vendors");
  const { data: invited } = await db().from("flash_offer_vendors").select("vendor_id").eq("offer_id", offer!.id);
  expect(invited!.map((r) => r.vendor_id).sort()).toEqual([band.id, venue.id].sort());
  saveState((s) => (s.refs.flashOffer = offer!.id));

  for (const v of [band, venue]) await receive(browser, v.email, `You are invited: ${OFFER()}`, since, `Flash offer invite to ${v.name}`);
});

test("the band joins with its own %, the venue skips", async ({ browser }) => {
  const { band, venue } = state().vendors;
  const bandPage = await newSession(browser);
  await vendorSignIn(bandPage, band.email, band.password);
  await expect(bandPage.getByRole("status").filter({ hasText: `You are invited to a flash offer: ${OFFER()}.` })).toBeVisible();
  await bandPage.goto("/dashboard/flash");
  const card = bandPage.locator("section", { has: bandPage.getByRole("heading", { name: OFFER() }) });
  await expect(card).toContainText("up to 30%");
  await card.getByLabel("Your flash discount").selectOption("20");
  await card.getByRole("button", { name: "Join flash offer" }).click();
  await expect(card.getByText("You joined with 20% off.").first()).toBeVisible();
  await shot(bandPage, "Band joins the flash offer with 20%");

  const venuePage = await newSession(browser);
  await vendorSignIn(venuePage, venue.email, venue.password);
  await venuePage.goto("/dashboard/flash");
  const vcard = venuePage.locator("section", { has: venuePage.getByRole("heading", { name: OFFER() }) });
  await vcard.getByRole("button", { name: "Skip" }).click();
  await expect(vcard.getByText("Skipped. You can still join until the offer starts.")).toBeVisible();
});

test("once live: banner, badge and the flash discount on a customer's booking; then the admin ends it early", async ({ page, browser }) => {
  const { band, venue } = state().vendors;
  const id = state().refs.flashOffer;
  // time shift: the offer starts now (it had to be created in the future)
  await db().from("flash_offers").update({ starts_at: new Date(Date.now() - 60_000).toISOString() }).eq("id", id);

  const customer = await newSession(browser);
  await customer.goto("/");
  await expect(customer.locator(".flash-banner")).toContainText(OFFER());
  await shot(customer, "Home: the live flash offer banner with its countdown");
  await customer.goto(`/search/event_services?q=LIVE&flash=1`);
  await expect(customer.locator("a.card", { hasText: band.name }).locator(".flash-tag")).toHaveText("Flash offer: 20% off");
  await expect(customer.locator("a.card", { hasText: venue.name })).toHaveCount(0);
  await shot(customer, "Search: flash offer vendors only");

  const c = state().customers.other;
  await openBooking(customer, band.username, day(20));
  await fillCustomer(customer, c);
  await customer.getByRole("dialog").getByRole("button", { name: "Check for discounts" }).click();
  await expect(customer.getByRole("dialog").locator(".tier-msg.flash")).toContainText("Flash offer: you get 20% off this vendor's standard fee.");
  await shot(customer, "Booking form: the flash discount replaces the member discount");
  await fillEvent(customer);
  const ref = await submitBooking(customer);
  const b = await bookingByRef(ref);
  expect(b.discount_source).toBe("flash");
  expect(Number(b.discount_pct)).toBe(20);
  saveState((s) => (s.refs.flashBooking = ref));

  await adminSignIn(page);
  await page.goto(`/admin/flash/${id}`);
  await expect(page.locator("tr", { hasText: band.name })).toContainText("Joined");
  await expect(page.locator("tr", { hasText: venue.name })).toContainText("Skipped");
  await shot(page, "Admin: the flash offer's vendors, answers and requests");
  await page.goto("/admin/flash");
  page.once("dialog", (d) => d.accept());
  await page.locator("tr", { hasText: OFFER() }).getByRole("button", { name: "End early" }).click();
  await expect(page.locator("tr", { hasText: OFFER() })).toContainText("Ended");
  await customer.goto("/");
  await expect(customer.locator(".flash-banner", { hasText: OFFER() })).toHaveCount(0);
});
