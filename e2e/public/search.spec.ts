import { expect, test } from "@playwright/test";
import { RATES, VENDORS } from "../support/env";

/** Customers: search results, the flash offer filter and badges, and the member discount filter. */

const card = (page: import("@playwright/test").Page, name: string) => page.locator("a.card", { hasText: name });

test("search lists live vendors, with the flash badge on vendors taking part", async ({ page }) => {
  await page.goto("/search/event_services?q=E2E");
  await expect(card(page, VENDORS.band.name)).toBeVisible();
  await expect(card(page, VENDORS.venue.name)).toBeVisible();
  await expect(card(page, VENDORS.coordinator.name).locator(".flash-tag")).toHaveText(`Flash offer: ${RATES.flashCoordinator}% off`);
  await expect(card(page, VENDORS.band.name).locator(".flash-tag")).toHaveCount(0);
  await expect(page.locator(".flash-banner")).toBeVisible();
});

test("'Flash offer vendors' shows only the vendors in the live offer", async ({ page }) => {
  await page.goto("/search/event_services?q=E2E");
  await page.locator(".pill-row").getByRole("link", { name: "Flash offer vendors" }).click();
  await expect(page).toHaveURL(/flash=1/);
  await expect(card(page, VENDORS.coordinator.name)).toBeVisible();
  await expect(card(page, VENDORS.band.name)).toHaveCount(0);
  await page.locator(".pill-row").getByRole("link", { name: "All vendors" }).click();
  await expect(card(page, VENDORS.band.name)).toBeVisible();
});

test("'Member discount vendors only' leaves out vendors that are not Loyalty Partners", async ({ page }) => {
  await page.goto("/search/event_services?q=E2E&discount=1");
  await expect(card(page, VENDORS.band.name)).toBeVisible();
  await expect(card(page, VENDORS.venue.name)).toHaveCount(0);
});

test("Event coordinators have their own type tab", async ({ page }) => {
  await page.goto("/search/event_services");
  await page.locator(".search-top").getByRole("link", { name: "Event coordinators" }).click();
  await expect(page).toHaveURL(/type=event_coordinator/);
  await expect(card(page, VENDORS.coordinator.name)).toBeVisible();
  await expect(card(page, VENDORS.band.name)).toHaveCount(0);
});

test("a result card opens the vendor profile", async ({ page }) => {
  await page.goto("/search/event_services?q=E2E");
  await card(page, VENDORS.band.name).click();
  await expect(page).toHaveURL(new RegExp(`/v/${VENDORS.band.username}`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(VENDORS.band.name);
});
