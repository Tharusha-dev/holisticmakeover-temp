import { expect, test } from "@playwright/test";
import { RATES, seed, VENDORS } from "../support/env";

/** Customers: vendor profiles with the member discount and flash badges, blackout dates and company name. */

test("a Loyalty Partner shows the member discount badge and its blackout dates", async ({ page }) => {
  await page.goto(`/v/${VENDORS.band.username}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(VENDORS.band.name);
  await expect(page.locator(".prof-hero").last().locator(".badge", { hasText: "Member discounts" })).toBeVisible();
  await expect(page.locator(".prof-hero").last().getByText("Unverified")).toBeVisible();
  const blackouts = page.locator("section", { has: page.getByRole("heading", { name: "Discount blackout dates" }) });
  await expect(blackouts).toContainText("E2E peak day");
  await expect(page.getByRole("button", { name: "Request tentative booking" })).toBeEnabled();
});

test("a vendor that is not a Loyalty Partner has no discount badge", async ({ page }) => {
  await page.goto(`/v/${VENDORS.venue.username}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(VENDORS.venue.name);
  await expect(page.locator(".prof-hero").last().locator(".badge", { hasText: "Member discounts" })).toHaveCount(0);
});

test("an event coordinator shows the company name and the flash offer badge", async ({ page }) => {
  await page.goto(`/v/${VENDORS.coordinator.username}`);
  await expect(page.locator(".prof-hero").last()).toContainText(VENDORS.coordinator.company);
  await expect(page.locator(".prof-hero").last()).toContainText("Event Coordinator");
  await expect(page.locator(".prof-hero").last().locator(".badge", { hasText: `Flash offer: ${RATES.flashCoordinator}% off` })).toBeVisible();
});

test("the booking calendar marks the blackout date", async ({ page }) => {
  const { blackout } = seed();
  await page.goto(`/v/${VENDORS.band.username}?date=${blackout}`);
  await page.getByRole("button", { name: "Request tentative booking" }).first().click();
  const day = page.getByRole("dialog").locator(`button[data-d="${blackout}"]`);
  await expect(day).toHaveClass(/\bbo\b/);
  await expect(day).toHaveAttribute("aria-label", /blackout date: no discount/);
  await expect(page.getByRole("dialog").locator(".dp-legend")).toContainText("Blackout date: no discount");
});

test("an unknown vendor shows the not-found page", async ({ page }) => {
  await page.goto("/v/e2e-nobody-here");
  // the profile streams inside a Suspense boundary, so check the page rather than the status code
  await expect(page.getByText(/could not be found|404/i).first()).toBeVisible();
});
