import { expect, test } from "@playwright/test";
import { CUSTOMERS, day, newCustomer, RATES, seed, VENDORS } from "../support/env";
import { BOOKING_ID, bookingByRef, checkDiscounts, fillCustomer, fillEvent, openBooking, submitBooking } from "../support/ui";

/**
 * Customers: the two-tab booking form with no account. The tier message comes from the server when
 * the customer taps "Check for discounts"; the same rule fixes the discount on the saved booking.
 */

const tierMsg = (page: import("@playwright/test").Page) => page.getByRole("dialog").locator(".tier-msg");

test("a new customer sees the Silver message with the admin's percentages", async ({ page }) => {
  await openBooking(page, VENDORS.band.username, day(9));
  await fillCustomer(page, newCustomer("Silver"));
  await checkDiscounts(page);
  await expect(tierMsg(page)).toContainText("Congratulations, you are a Silver member.");
  await expect(tierMsg(page)).toContainText(`${RATES.silverServices}% off event service vendors and ${RATES.silverPrep}% off event prep vendors`);
});

test("a Gold customer is recognised from email + mobile on either tab, with no Booking IDs", async ({ page }) => {
  const dialog = await openBooking(page, VENDORS.band.username, day(9));
  // tab 1, "I am new": the server still finds the history
  await fillCustomer(page, CUSTOMERS.gold);
  await checkDiscounts(page);
  await expect(tierMsg(page)).toContainText("Congratulations, you are a Gold member.");
  await expect(tierMsg(page)).toContainText(`${RATES.goldServices}% off event service vendors`);
  // tab 2 says how it was found, without any booking details
  await dialog.getByRole("tab", { name: /Already booked any vendor before/ }).click();
  await expect(dialog.getByText("We find them for you; no Booking IDs or password needed.")).toBeVisible();
  await expect(tierMsg(page)).toContainText("Gold member");
  await expect(dialog).not.toContainText(VENDORS.venue.name);
});

test("the same email with a different mobile is a different customer (Silver)", async ({ page }) => {
  await openBooking(page, VENDORS.band.username, day(9));
  await fillCustomer(page, { ...CUSTOMERS.gold, phone: "0779999001" });
  await checkDiscounts(page);
  await expect(tierMsg(page)).toContainText("Silver member");
});

test("tab 2 explains what is missing for Gold when nothing is found", async ({ page }) => {
  const dialog = await openBooking(page, VENDORS.band.username, day(9));
  await dialog.getByRole("tab", { name: /Already booked any vendor before/ }).click();
  await fillCustomer(page, newCustomer("NoHistory"));
  await checkDiscounts(page);
  await expect(tierMsg(page)).toContainText("We could not find verified bookings for this email and mobile.");
});

test("a blackout date shows the notice and no discount message", async ({ page }) => {
  const dialog = await openBooking(page, VENDORS.band.username, seed().blackout);
  await expect(dialog.getByRole("status").filter({ hasText: "This is a blackout date for this vendor," })).toContainText("discounts do not apply. You can still request the booking.");
  await fillCustomer(page, newCustomer("Blackout"));
  await expect(dialog.getByRole("button", { name: "Check for discounts" })).toHaveCount(0);
  await expect(dialog.locator(".tier-msg")).toHaveCount(0);
});

test("during a flash offer the higher flash discount replaces the Silver or Gold message", async ({ page }) => {
  await openBooking(page, VENDORS.coordinator.username, day(9));
  await fillCustomer(page, CUSTOMERS.gold);
  await checkDiscounts(page);
  await expect(tierMsg(page)).toContainText(`Flash offer: you get ${RATES.flashCoordinator}% off this vendor's standard fee.`);
  await expect(tierMsg(page)).toContainText("This replaces your Silver or Gold discount because it is higher.");
});

test("discounts are checked only when the customer asks, and again after the email changes", async ({ page }) => {
  const dialog = await openBooking(page, VENDORS.band.username, day(9));
  const button = dialog.getByRole("button", { name: "Check for discounts" });
  await expect(button).toBeDisabled();
  const c = newCustomer("Ask");
  await fillCustomer(page, c);
  await page.waitForTimeout(1500);
  await expect(dialog.locator(".tier-msg")).toHaveCount(0);
  await checkDiscounts(page);
  await expect(tierMsg(page)).toContainText("Silver member");
  await dialog.locator("#customer_email").fill("x" + c.email);
  await expect(tierMsg(page)).toHaveCount(0);
  await expect(button).toBeEnabled();
});

test("the form checks required fields before sending", async ({ page }) => {
  const dialog = await openBooking(page, VENDORS.band.username, day(9));
  await dialog.locator('button[type="submit"]').click();
  await expect(dialog.locator(".alert.err")).toContainText("Please check the highlighted fields.");
  await expect(dialog.getByText("Enter your name.")).toBeVisible();
  await expect(dialog.getByText("Choose the occasion.")).toBeVisible();
});

test("sending a request shows the Booking ID and saves the Silver discount on the booking", async ({ page }) => {
  const c = newCustomer("Sender");
  await openBooking(page, VENDORS.band.username, day(9));
  await fillCustomer(page, c);
  await fillEvent(page);
  await expect(page.getByRole("dialog").getByText("No account or password needed.")).toBeVisible();
  const ref = await submitBooking(page);
  expect(ref).toMatch(BOOKING_ID);
  await expect(page.getByRole("dialog")).toContainText("Keep this Booking ID.");

  const b = await bookingByRef(ref);
  expect(b.status).toBe("pending");
  expect(b.tier).toBe("silver");
  expect(Number(b.discount_pct)).toBe(RATES.silverServices);
  expect(b.discount_source).toBe("tier");
  expect(b.customer_mobile).toBe("+94" + c.phone.slice(1));
});

test("a flash request saves the flash discount, and a blackout request saves none", async ({ page }) => {
  await openBooking(page, VENDORS.coordinator.username, day(9));
  await fillCustomer(page, newCustomer("Flash"));
  await fillEvent(page);
  const flashRef = await submitBooking(page);
  const flash = await bookingByRef(flashRef);
  expect(flash.discount_source).toBe("flash");
  expect(Number(flash.discount_pct)).toBe(RATES.flashCoordinator);
  expect(flash.flash_offer_id).not.toBeNull();

  await openBooking(page, VENDORS.band.username, seed().blackout);
  await fillCustomer(page, newCustomer("Blackout"));
  await fillEvent(page);
  const boRef = await submitBooking(page);
  const bo = await bookingByRef(boRef);
  expect(Number(bo.discount_pct)).toBe(0);
  expect(bo.no_discount_reason).toBe("blackout");
});

test("a vendor that is not a Loyalty Partner gives no member discount", async ({ page }) => {
  await openBooking(page, VENDORS.venue.username, day(9));
  await fillCustomer(page, newCustomer("NoLoyalty"));
  await checkDiscounts(page);
  await expect(tierMsg(page)).toContainText("This vendor does not give member discounts.");
  await fillEvent(page);
  const ref = await submitBooking(page);
  const b = await bookingByRef(ref);
  expect(Number(b.discount_pct)).toBe(0);
  expect(b.no_discount_reason).toBe("loyalty_off");
});

test("a confirmation link that does not exist says so", async ({ page }) => {
  await page.goto("/b/confirm/" + "0".repeat(48));
  await expect(page.getByRole("heading", { name: "Link not found" })).toBeVisible();
});
