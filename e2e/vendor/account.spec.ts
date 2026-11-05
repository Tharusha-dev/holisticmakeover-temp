import { expect, test } from "@playwright/test";
import { day, db, PASSWORD, seed, VENDORS } from "../support/env";
import { png } from "../support/png";
import { fillBilling } from "../support/ui";

/** Vendors (signed in as the band): photos (real uploads), the availability calendar, account settings, renewal. */

test.describe.configure({ mode: "serial" });

test("photos: upload portfolio images, reorder them and delete one", async ({ page }) => {
  await page.goto("/dashboard/photos");
  await expect(page.getByRole("heading", { name: "Portfolio" })).toBeVisible();
  await page.locator('input[type="file"][multiple]').setInputFiles([png(800, 600, [227, 74, 56], "red.png"), png(800, 600, [79, 70, 229], "blue.png")]);
  await expect(page.getByAltText("Portfolio image 2")).toBeVisible({ timeout: 60_000 });
  const ids = async () => (await db().from("vendor_images").select("id, sort").eq("vendor_id", seed().vendorIds.band).eq("kind", "portfolio").order("sort")).data!.map((r) => r.id);
  const before = await ids();
  expect(before).toHaveLength(2);

  await page.getByRole("button", { name: "Move later" }).first().click();
  await expect.poll(ids).toEqual([before[1], before[0]]);

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Delete image" }).first().click();
  await expect(page.getByAltText("Portfolio image 2")).toHaveCount(0);
  await expect.poll(async () => (await ids()).length).toBe(1);
});

test("photos: replace the profile picture through the cropper", async ({ page }) => {
  await page.goto("/dashboard/photos");
  await page.locator('input[type="file"]:not([multiple])').setInputFiles(png(600, 600, [14, 159, 110], "me.png"));
  await expect(page.getByLabel("Zoom")).toBeVisible();
  await page.getByLabel("Zoom").fill("1.5");
  await page.getByRole("button", { name: "Use this picture" }).click();
  // the seeded placeholder is replaced by the uploaded image
  await expect
    .poll(async () => (await db().from("vendor_images").select("cf_image_id").eq("vendor_id", seed().vendorIds.band).eq("kind", "profile").single()).data?.cf_image_id, { timeout: 60_000 })
    .not.toMatch(/^e2e\//);
  await expect(page.getByRole("button", { name: "Replace picture" })).toBeVisible();
});

test("calendar: a day marked not available is left out of search for that date", async ({ page }) => {
  const d = day(25);
  await page.goto("/dashboard/availability");
  const cell = page.locator(`button.mday[data-d="${d}"]`);
  for (let i = 0; i < 3 && !(await cell.isVisible()); i++) await page.getByRole("button", { name: "Next" }).click();
  await cell.click();
  const panel = page.locator(".cal-side");
  // the switch follows the saved state, so it flips only once the server has answered
  await panel.getByLabel("Not available all day").click();
  await expect(panel.getByText("Marked not available all day.")).toBeVisible();
  await expect(panel.getByLabel("Not available all day")).toBeChecked();

  const search = await page.context().newPage();
  await search.goto(`/search/event_services?q=E2E&date=${d}`);
  await expect(search.locator("a.card", { hasText: VENDORS.coordinator.name })).toBeVisible();
  await expect(search.locator("a.card", { hasText: VENDORS.band.name })).toHaveCount(0);

  await panel.getByLabel("Not available all day").click();
  await expect(panel.getByText("Now available all day.")).toBeVisible();
  await expect(panel.getByLabel("Not available all day")).not.toBeChecked();
  await search.reload();
  await expect(search.locator("a.card", { hasText: VENDORS.band.name })).toBeVisible();
  await search.close();
});

test("calendar: block a time slot on a day, then remove it", async ({ page }) => {
  const d = day(26);
  await page.goto("/dashboard/availability");
  const cell = page.locator(`button.mday[data-d="${d}"]`);
  for (let i = 0; i < 3 && !(await cell.isVisible()); i++) await page.getByRole("button", { name: "Next" }).click();
  await cell.click();
  const panel = page.locator(".cal-side");
  await panel.locator('select[id="sp-s-Add slot"]').selectOption("09:00");
  await panel.locator('select[id="sp-e-Add slot"]').selectOption("11:00");
  await panel.getByRole("button", { name: "Add slot" }).click();
  await expect(panel.getByText("Slot added.")).toBeVisible();
  await panel.getByRole("button", { name: "Remove 09:00 to 11:00" }).click();
  await expect(panel.getByText("Slot removed; that time is available again.")).toBeVisible();
});

test("calendar: add a weekly repeat and stop it", async ({ page }) => {
  await page.goto("/dashboard/availability");
  const rules = page.locator("section", { has: page.getByRole("heading", { name: "Repeat weekly" }) });
  await rules.getByLabel("Mon", { exact: true }).check();
  await rules.locator("#rr-s").selectOption("14:00");
  await rules.locator("#rr-e").selectOption("15:00");
  await rules.getByRole("button", { name: "Add weekly repeat" }).click();
  await expect(page.getByText("Weekly repeat added.")).toBeVisible();
  await expect(rules).toContainText("Every Monday 14:00–15:00");
  await rules.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByText("Weekly repeat stopped from today.")).toBeVisible();
});

test("account: change the phone, the username (and back) and the password (and back)", async ({ page }) => {
  await page.goto("/dashboard/account");
  await page.locator("#ac-phone").fill("0719999001");
  await page.getByRole("button", { name: "Save phone" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.reload();
  await page.locator("#ac-phone").fill(VENDORS.band.phone);
  await page.getByRole("button", { name: "Save phone" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  const temp = "e2e-band-renamed";
  await page.locator("#ac-username").fill(temp);
  await page.getByRole("button", { name: "Change username" }).click();
  await expect(page.getByText(`Your username is now @${temp}.`)).toBeVisible();
  await page.goto(`/v/${temp}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(VENDORS.band.name);
  await page.goto("/dashboard/account");
  await page.locator("#ac-username").fill(VENDORS.band.username);
  await page.getByRole("button", { name: "Change username" }).click();
  await expect(page.getByText(`Your username is now @${VENDORS.band.username}.`)).toBeVisible();

  const changePw = async (from: string, to: string) => {
    await page.locator("#ac-cur").fill(from);
    await page.locator("#ac-pw").fill(to);
    await page.locator("#ac-pw2").fill(to);
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByText("Your password has been changed.")).toBeVisible();
    await page.reload();
  };
  await changePw(PASSWORD, "E2e-another-password-2");
  await changePw("E2e-another-password-2", PASSWORD);
});

test("account: asking for an email change sends a confirmation link and keeps the old email", async ({ page }) => {
  await page.goto("/dashboard/account");
  const next = `band-new-${Date.now().toString().slice(-6)}@e2e.eventvendors.test`;
  await page.locator("#ac-email").fill(next);
  await page.getByRole("button", { name: "Change email" }).click();
  await expect(page.getByText(`We sent a confirmation link to ${next}.`)).toBeVisible();
  const { data } = await db().from("vendors").select("email").eq("id", seed().vendorIds.band).single();
  expect(data!.email).not.toBe(next);
});

test("account: renew the listing (test payment) extends it by one period", async ({ page }) => {
  const before = (await db().from("vendors").select("listing_paid_until").eq("id", seed().vendorIds.band).single()).data!.listing_paid_until!;
  await page.goto("/dashboard/account");
  await page.getByRole("button", { name: "Renew listing" }).click();
  await fillBilling(page.locator("#renew"));
  await page.locator("#renew").getByRole("button", { name: "Pay now" }).click();
  await expect(page.getByText(/Your listing is now paid until/)).toBeVisible();
  const after = (await db().from("vendors").select("listing_paid_until").eq("id", seed().vendorIds.band).single()).data!.listing_paid_until!;
  expect(new Date(after).getTime()).toBeGreaterThan(new Date(before).getTime());
});

test("account: back from PayHere, a confirmed order continues to the account page and a cancelled one says so", async ({ page }) => {
  const sb = db();
  const { data: v } = await sb.from("vendors").select("plan_id, vendor_types(price_plan_id)").eq("id", seed().vendorIds.band).single();
  const planId = v!.plan_id ?? (v!.vendor_types as unknown as { price_plan_id: number }).price_plan_id;
  const order = (tag: string) => `EV-E2E${tag}${Date.now().toString().slice(-6)}`;
  const paid = order("PD");
  const left = order("LF");
  await sb.from("payments").insert([
    { vendor_id: seed().vendorIds.band, plan_id: planId, amount_lkr: 6000, provider: "payhere", status: "succeeded", order_id: paid, paid_at: new Date().toISOString() },
    { vendor_id: seed().vendorIds.band, plan_id: planId, amount_lkr: 6000, provider: "payhere", status: "pending", order_id: left },
  ]);

  await page.goto(`/pay/return?order=${paid}`);
  await expect(page).toHaveURL(/\/dashboard\/account\?payment=ok/);
  await expect(page.getByText("Your payment is confirmed")).toBeVisible();

  await page.goto(`/pay/cancel?order=${left}`);
  await expect(page.getByText("The payment was cancelled. Nothing was charged.")).toBeVisible();
  expect((await sb.from("payments").select("status").eq("order_id", left).single()).data!.status).toBe("cancelled");
});
