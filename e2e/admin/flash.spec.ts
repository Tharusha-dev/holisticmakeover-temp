import { expect, test } from "@playwright/test";
import { day, db, FLASH, VENDORS } from "../support/env";

/** Admin › Flash offers: create (vendors in the groups are invited), list with results, detail, end early. */

test("the admin creates a flash offer, sees who was invited, and ends it early", async ({ page }) => {
  const name = "E2E Admin Flash " + Date.now().toString().slice(-5);
  await page.goto("/admin/flash");
  await page.locator("#fo-name").fill(name);
  await page.locator("#fo-max").fill("20");
  await page.locator("#fo-start").fill(`${day(3)}T10:00`);
  await page.locator("#fo-end").fill(`${day(3)}T18:00`);
  await page.getByLabel(/Event prep vendors/).uncheck();
  await page.getByRole("button", { name: "Create and invite vendors" }).click();
  await expect(page.getByText("Flash offer created.")).toBeVisible();

  const row = page.locator("tr", { hasText: name });
  await expect(row).toContainText("Scheduled");
  await expect(row).toContainText("up to 20%");

  // every Event Services vendor that is not suspended is invited
  const { data: offer } = await db().from("flash_offers").select("id, groups, max_pct").eq("name", name).single();
  expect(offer!.groups).toEqual(["event_services"]);
  await row.getByRole("link", { name: "View" }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  for (const v of [VENDORS.band.name, VENDORS.venue.name, VENDORS.coordinator.name]) await expect(page.locator("tr", { hasText: v })).toContainText("No answer");

  await page.goto("/admin/flash");
  page.once("dialog", (d) => d.accept());
  await page.locator("tr", { hasText: name }).getByRole("button", { name: "End early" }).click();
  await expect(page.locator("tr", { hasText: name })).toContainText("Ended");
});

test("the live offer lists its vendors, requests and verified bookings", async ({ page }) => {
  await page.goto("/admin/flash");
  const row = page.locator("tr", { hasText: FLASH.live });
  await expect(row).toContainText("Live");
  await row.getByRole("link", { name: "View" }).click();
  const coord = page.locator("tr", { hasText: VENDORS.coordinator.name });
  await expect(coord).toContainText("Joined");
  await expect(coord).toContainText("25%");
});

test("a flash offer cannot start in the past or go over 40%", async ({ page }) => {
  await page.goto("/admin/flash");
  await page.locator("#fo-name").fill("E2E Bad Flash");
  await page.locator("#fo-start").fill(`${day(-1)}T10:00`);
  await page.locator("#fo-end").fill(`${day(1)}T10:00`);
  await page.locator("#fo-max").fill("20");
  await page.getByRole("button", { name: "Create and invite vendors" }).click();
  await expect(page.locator(".alert.err")).toContainText("must start in the future");

  await page.locator("#fo-start").fill(`${day(2)}T10:00`);
  await page.locator("#fo-end").fill(`${day(2)}T12:00`);
  // the form refuses more than the maximum before anything is sent (the server checks again)
  await page.locator("#fo-max").fill("45");
  expect(await page.locator("#fo-max").evaluate((el: HTMLInputElement) => el.validity.rangeOverflow)).toBe(true);
  await expect(page.locator("#fo-max")).toHaveAttribute("max", "40");
});
