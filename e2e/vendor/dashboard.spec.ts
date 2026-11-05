import { expect, test } from "@playwright/test";
import { day, db, FLASH, RATES, seed, USERS, VENDORS } from "../support/env";
import { fillBilling, vendorSignIn } from "../support/ui";

/** Vendors (signed in as the band): overview, flash offers, blackout dates, Loyalty Partner, requests, profile video. */

test("the overview shows Live, Unverified and the flash offer invitation", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: `Hello, ${VENDORS.band.name}` })).toBeVisible();
  await expect(page.locator(".kpi", { hasText: "Status" })).toContainText("Live");
  await expect(page.locator(".kpi", { hasText: "Verification" })).toContainText("Unverified");
  const invite = page.getByRole("status").filter({ hasText: `You are invited to a flash offer: ${FLASH.upcoming}.` });
  await expect(invite).toBeVisible();
  await invite.getByRole("link", { name: "Join or skip" }).click();
  await expect(page).toHaveURL(/\/dashboard\/flash/);
});

test("the vendor joins a flash offer with their own %, then skips it", async ({ page }) => {
  await page.goto("/dashboard/flash");
  const card = page.locator("section", { has: page.getByRole("heading", { name: FLASH.upcoming }) });
  await expect(card).toContainText("Upcoming");
  await expect(card).toContainText("up to 30%");
  await card.getByLabel("Your flash discount").selectOption("20");
  await card.getByRole("button", { name: "Join flash offer" }).click();
  await expect(card.getByText("You joined with 20% off.").first()).toBeVisible();

  const { data: row } = await db().from("flash_offer_vendors").select("status, pct, flash_offers!inner(name)").eq("vendor_id", seed().vendorIds.band).eq("flash_offers.name", FLASH.upcoming).single();
  expect(row).toMatchObject({ status: "joined", pct: 20 });

  await card.getByRole("button", { name: "Skip" }).click();
  await expect(card.getByText("Skipped. You can still join until the offer starts.")).toBeVisible();
});

test("blackout dates: add a range, overlaps are refused, remove it", async ({ page }) => {
  await page.goto("/dashboard/availability");
  await page.getByRole("button", { name: "Blackout dates" }).click();
  await expect(page.getByRole("heading", { name: "Blackout dates" })).toBeVisible();
  await expect(page.locator("tr", { hasText: "E2E peak day" })).toBeVisible();

  const from = day(30);
  const to = day(31);
  await page.locator("#bo-from").fill(from);
  await page.locator("#bo-to").fill(to);
  await page.locator("#bo-reason").fill("E2E season");
  await page.getByRole("button", { name: "Add blackout dates" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Added" })).toBeVisible();
  const row = page.locator("tr", { hasText: "E2E season" });
  await expect(row).toBeVisible();

  await page.locator("#bo-from").fill(to);
  await page.getByRole("button", { name: "Add blackout dates" }).click();
  await expect(page.locator(".alert.err")).toContainText("These dates overlap blackout dates you already added.");

  await row.getByRole("button", { name: "Remove" }).click();
  await expect(page.locator("tr", { hasText: "E2E season" })).toHaveCount(0);

  // the calendar marks blackout days "No discount"
  await page.getByRole("button", { name: "Calendar" }).click();
  await expect(page.locator(".mgrid")).toBeVisible();
});

test("the Loyalty Partner switch turns member discounts off and on", async ({ page }) => {
  await page.goto("/dashboard/profile");
  const sw = page.getByRole("switch", { name: "Loyalty Partner" });
  await expect(sw).toBeChecked();
  await sw.click();
  await expect(page.getByText("Loyalty Partner is off: no member discounts on your bookings.")).toBeVisible();
  const off = await db().from("vendors").select("loyalty_partner").eq("id", seed().vendorIds.band).single();
  expect(off.data!.loyalty_partner).toBe(false);
  await page.reload();
  await page.getByRole("switch", { name: "Loyalty Partner" }).click();
  await expect(page.getByText("Loyalty Partner is on")).toBeVisible();
});

test("requests can be filtered by status and tier", async ({ page }) => {
  await page.goto("/dashboard/requests");
  await page.locator("#rf-status").selectOption("verified");
  await page.getByRole("button", { name: "Filter" }).click();
  await expect(page).toHaveURL(/status=verified/);
  // the Gold customer's seeded bookings with the band are verified
  const rows = page.locator("tbody tr");
  await expect(rows.first()).toContainText("Verified");
  for (const text of await rows.allTextContents()) expect(text).toContain("Verified");

  await page.locator("#rf-status").selectOption("");
  await page.locator("#rf-tier").selectOption("silver");
  await page.getByRole("button", { name: "Filter" }).click();
  await expect(page).toHaveURL(/tier=silver/);
  for (const text of await page.locator("tbody tr").allTextContents()) expect(text).toContain("Silver");
});

test("the vendor adds the profile video later from Account", async ({ page }) => {
  await page.goto("/dashboard/account");
  const video = page.locator("#video");
  await expect(video).toContainText("Profile video (one-time)");
  await expect(video).toContainText("LKR " + RATES.video.toLocaleString("en-LK"));
  await fillBilling(video);
  await video.getByRole("button", { name: "Add a profile video" }).click();
  // the page refreshes into the "booked" state (the buy button and its message go away)
  await expect(page.locator("#video")).toContainText("Our team will contact you to arrange the filming.");
  await page.reload();
  await expect(page.locator("#video")).toContainText("Our team will contact you to arrange the filming.");
  const { data } = await db().from("profile_videos").select("source").eq("vendor_id", seed().vendorIds.band).single();
  expect(data!.source).toBe("dashboard");
});

test.describe("event coordinator", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("edits the Company name on the profile", async ({ page }) => {
    await vendorSignIn(page, USERS.coordinator);
    await page.goto("/dashboard/profile");
    const company = page.locator("#company_name");
    await expect(company).toHaveValue(VENDORS.coordinator.company);
    await company.fill("E2E Events Lanka (Pvt) Ltd");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
    await page.goto(`/v/${VENDORS.coordinator.username}`);
    await expect(page.locator(".prof-hero").last()).toContainText("E2E Events Lanka (Pvt) Ltd");

    // put it back for the other specs
    await page.goto("/dashboard/profile");
    await page.locator("#company_name").fill(VENDORS.coordinator.company);
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page.getByText("Saved.")).toBeVisible();
  });
});

test("signed-out visitors are sent to sign in", async ({ browser }) => {
  const page = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await page.goto("/dashboard/requests");
  await expect(page).toHaveURL(/\/signin\?next=/);
});
