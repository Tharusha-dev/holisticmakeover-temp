import { expect, test } from "@playwright/test";
import { CUSTOMERS, day, db, RATES, VENDORS } from "../support/env";
import { checkDiscounts, fillCustomer, openBooking } from "../support/ui";

/** Admin › Customers: one row per email + mobile, the tier and its bookings, manual tier changes and blocks. */

test.describe.configure({ mode: "serial" });

const openGold = async (page: import("@playwright/test").Page) => {
  await page.goto(`/admin/customers?q=${encodeURIComponent(CUSTOMERS.gold.email)}`);
  const row = page.locator("tr", { hasText: CUSTOMERS.gold.email });
  await expect(row).toContainText("Gold");
  await expect(row).toContainText("(1 venue)");
  await row.getByRole("link", { name: "View" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(CUSTOMERS.gold.name);
};

test("customers are found by email, mobile or Booking ID", async ({ page }) => {
  await openGold(page);
  await expect(page.locator(".facts")).toContainText("(includes a venue)");
  await expect(page.locator("section", { has: page.getByRole("heading", { name: "Bookings" }) })).toContainText(VENDORS.venue.name);

  await page.goto(`/admin/customers?q=${CUSTOMERS.gold.phone}`);
  await expect(page.locator("tr", { hasText: CUSTOMERS.gold.email })).toBeVisible();

  const { data } = await db().from("booking_requests").select("ref_no").eq("customer_email", CUSTOMERS.gold.email).limit(1).single();
  await page.goto(`/admin/customers?q=${data!.ref_no.toLowerCase()}`);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText(CUSTOMERS.gold.email);
});

test("a manual tier change needs a reason, shows as set by admin, and can go back to automatic", async ({ page }) => {
  await openGold(page);
  await page.locator("#ca-tier").selectOption("silver");
  await page.getByRole("button", { name: "Save tier" }).click();
  await expect(page.locator(".alert.err")).toContainText("Give a reason");
  await page.locator("#ca-reason").fill("E2E: checking the manual tier");
  await page.getByRole("button", { name: "Save tier" }).click();
  await expect(page.getByText("Tier set to Silver.")).toBeVisible();
  await expect(page.locator(".facts")).toContainText("Silver: E2E: checking the manual tier");

  await page.goto(`/admin/customers?q=${encodeURIComponent(CUSTOMERS.gold.email)}`);
  await expect(page.locator("tr", { hasText: CUSTOMERS.gold.email })).toContainText("set by admin");

  await page.locator("tr", { hasText: CUSTOMERS.gold.email }).getByRole("link", { name: "View" }).click();
  await page.locator("#ca-tier").selectOption("auto");
  await page.getByRole("button", { name: "Save tier" }).click();
  await expect(page.getByText("The tier is worked out automatically again.")).toBeVisible();
});

test("blocking an email removes every discount until the block is lifted", async ({ page, browser }) => {
  await openGold(page);
  await page.locator("#ca-breason").fill("E2E: suspected misuse");
  await page.getByRole("button", { name: "Block this email" }).click();
  await expect(page.getByText("Blocked from discounts. They can still send booking requests.")).toBeVisible();
  await expect(page.locator(".panel .badge", { hasText: "Blocked from discounts" })).toBeVisible();

  // the customer can still use the form but no discount message appears
  const customer = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  const dialog = await openBooking(customer, VENDORS.band.username, day(18));
  await fillCustomer(customer, CUSTOMERS.gold);
  await checkDiscounts(customer);
  await expect(dialog).toContainText("No member discount shows for this booking.");
  await expect(dialog.locator(".tier-msg")).toHaveCount(0);

  await page.getByRole("button", { name: "Lift block" }).click();
  await expect(page.getByText("Block lifted.")).toBeVisible();

  const again = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await openBooking(again, VENDORS.band.username, day(18));
  await fillCustomer(again, CUSTOMERS.gold);
  await checkDiscounts(again);
  await expect(again.getByRole("dialog").locator(".tier-msg.gold")).toContainText(`${RATES.goldServices}%`);
});
