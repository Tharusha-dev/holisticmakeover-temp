import { expect, test } from "@playwright/test";
import { FLASH } from "../support/env";

/** Customers: the home page, its search pop-up, the live flash offer banner and the legal pages. */

const noSideScroll = async (page: import("@playwright/test").Page) => {
  const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(scroll).toBeLessThanOrEqual(width + 1);
};

test("home page shows the hero, every vendor group and the Event coordinators tile", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Find availability of an event vendor");
  for (const group of ["Event Services", "Event Prep", "Vendor Support"]) {
    await expect(page.locator(".ghead", { hasText: group })).toBeVisible();
  }
  await expect(page.locator('a.tile[data-k="coordinators"]')).toContainText("Event coordinators");
  await expect(page.locator('a.tile[data-k="venues"]')).toBeVisible();
  await noSideScroll(page);
});

test("a live flash offer shows a banner with a countdown and a link to its vendors", async ({ page }) => {
  await page.goto("/");
  const banner = page.locator(".flash-banner");
  await expect(banner).toContainText(`${FLASH.live}: up to 30% off selected vendors`);
  await expect(banner.getByRole("timer")).toBeVisible();
  // the countdown ticks
  const first = await banner.locator(".cd-n").textContent();
  await expect.poll(async () => banner.locator(".cd-n").textContent(), { timeout: 5000 }).not.toBe(first);
  await banner.getByRole("link", { name: "See flash offer vendors" }).click();
  await expect(page).toHaveURL(/\/search\/event_services\?flash=1/);
});

test("a home tile opens the search pop-up and searches that vendor type", async ({ page }) => {
  await page.goto("/");
  await page.locator('a.tile[data-k="coordinators"]').click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.locator("button.fp-go").click();
  await expect(page).toHaveURL(/\/search\/event_services\?.*type=event_coordinator/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Event coordinators");
});

test("legal pages load", async ({ page }) => {
  for (const [path, title] of [
    ["/terms", "Terms and Conditions"],
    ["/privacy-policy", "Privacy Policy"],
    ["/refund-policy", "Refund policy"],
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(title);
  }
});
