import { expect, test, type Browser, type Page } from "@playwright/test";
import { CRON_SECRET, CUSTOMERS, day, newCustomer, RATES, VENDORS } from "./support/env";
import { bookAs, bookingByRef, confirmLinkFor, vendorConfirm } from "./support/ui";

/**
 * The two-step confirmation across all three users: the customer requests (no account), the vendor
 * confirms with the standard fee, the customer answers Yes or No from the emailed link, and the
 * admin decides the bookings that land in review.
 */

test.describe.configure({ mode: "serial" });

async function as(browser: Browser, who: "vendor" | "admin" | "customer"): Promise<Page> {
  const ctx = await browser.newContext({ storageState: who === "customer" ? { cookies: [], origins: [] } : `e2e/.auth/${who}.json` });
  return ctx.newPage();
}

test("customer books, vendor confirms, customer taps Yes: the booking is verified", async ({ browser }) => {
  const customer = await as(browser, "customer");
  const vendor = await as(browser, "vendor");
  const c = newCustomer("Yes");
  const ref = await bookAs(customer, VENDORS.band.username, day(11), c);

  // the vendor's list and request card show the Booking ID, status, tier and discount due
  await vendor.goto("/dashboard/requests");
  const row = vendor.locator("tr", { hasText: ref });
  await expect(row).toContainText("Pending");
  await expect(row).toContainText("Silver");
  const b = await bookingByRef(ref);
  await vendor.goto(`/dashboard/requests/${b.id}`);
  await expect(vendor.getByRole("heading", { name: `Request ${ref}` })).toBeVisible();
  await expect(vendor.locator(".req-flags")).toContainText(`Discount due: ${RATES.silverServices}% of your standard fee`);

  // Confirmed opens the form: standard fee, discount filled in, booking value calculated
  await vendor.locator("#ba-status").selectOption("confirmed");
  await expect(vendor.locator("#ba-disc")).toHaveValue(`${RATES.silverServices}% (Silver)`);
  await vendor.locator("#ba-fee").fill("80000");
  await expect(vendor.locator("#ba-val")).toHaveValue("LKR 72,000");
  await vendor.getByRole("button", { name: "Save and send to customer" }).click();
  await expect(vendor.getByText("Waiting for the customer to confirm by email.")).toBeVisible();
  expect((await bookingByRef(ref)).status).toBe("confirmed");

  // the customer's link: no login, single use
  const link = await confirmLinkFor(ref);
  await customer.goto(link);
  await expect(customer.getByRole("heading", { name: `Did you book ${VENDORS.band.name}?` })).toBeVisible();
  await expect(customer.getByText(`Booking ID ${ref}`)).toBeVisible();
  await customer.getByRole("button", { name: "Yes, I booked" }).click();
  await expect(customer.getByText(`Your booking with ${VENDORS.band.name} is verified.`)).toBeVisible();
  const done = await bookingByRef(ref);
  expect(done.status).toBe("verified");
  expect(done.booking_value_lkr).toBe(72000);

  await customer.goto(link);
  await expect(customer.getByText("You already confirmed this booking. Thank you.")).toBeVisible();
  await expect(customer.getByRole("button", { name: "Yes, I booked" })).toHaveCount(0);

  await vendor.goto(`/dashboard/requests/${b.id}`);
  await expect(vendor.locator(".facts")).toContainText("Verified");

  // a verified booking can still be cancelled; a cancelled one never counts
  vendor.once("dialog", (d) => d.accept());
  await vendor.getByRole("button", { name: "Mark as cancelled" }).click();
  await expect(vendor.locator(".facts")).toContainText("Cancelled");
  expect((await bookingByRef(ref)).status).toBe("cancelled");
});

test("customer taps No: the booking goes to Bookings to review, and the admin verifies it", async ({ browser }) => {
  const customer = await as(browser, "customer");
  const vendor = await as(browser, "vendor");
  const admin = await as(browser, "admin");
  const c = newCustomer("No");
  const ref = await bookAs(customer, VENDORS.band.username, day(12), c);
  await vendorConfirm(vendor, ref, "50000");

  await customer.goto(await confirmLinkFor(ref));
  await customer.getByRole("button", { name: "No, I did not book" }).click();
  await expect(customer.getByText("Our team will review this booking.")).toBeVisible();
  const b = await bookingByRef(ref);
  expect(b.status).toBe("disputed");
  expect(b.review_reason).toBe("customer_no");

  await admin.goto("/admin/reviews");
  const row = admin.locator("tr", { hasText: c.name });
  await expect(row).toContainText("Customer tapped No");
  await expect(row).toContainText(VENDORS.band.name);
  await row.getByRole("button", { name: "Verify" }).click();
  await expect(admin.locator("tr", { hasText: c.name })).toHaveCount(0);
  const after = await bookingByRef(ref);
  expect(after.status).toBe("verified");
  expect(after.reviewed_at).not.toBeNull();
});

test("the admin can mark a disputed booking as not verified, with a note", async ({ browser }) => {
  const customer = await as(browser, "customer");
  const vendor = await as(browser, "vendor");
  const admin = await as(browser, "admin");
  const ref = await bookAs(customer, VENDORS.band.username, day(13), newCustomer("NotVerified"));
  await vendorConfirm(vendor, ref, "40000");
  await customer.goto(await confirmLinkFor(ref));
  await customer.getByRole("button", { name: "No, I did not book" }).click();
  await expect(customer.getByText("Our team will review this booking.")).toBeVisible();

  const b = await bookingByRef(ref);
  await admin.goto(`/admin/requests/${b.id}`);
  await expect(admin.getByText("This booking is waiting for your decision.")).toBeVisible();
  await admin.getByPlaceholder("Note (optional)").fill("E2E: customer says it was cancelled");
  await admin.getByRole("button", { name: "Not verified" }).click();
  await expect(admin.locator(".facts")).toContainText("Not verified");
  expect((await bookingByRef(ref)).review_note).toBe("E2E: customer says it was cancelled");
});

test("the vendor declines a request", async ({ browser }) => {
  const customer = await as(browser, "customer");
  const vendor = await as(browser, "vendor");
  const ref = await bookAs(customer, VENDORS.band.username, day(14), newCustomer("Declined"));
  const b = await bookingByRef(ref);
  await vendor.goto(`/dashboard/requests/${b.id}`);
  await vendor.locator("#ba-status").selectOption("declined");
  await vendor.getByRole("button", { name: "Decline and tell the customer" }).click();
  await expect(vendor.getByText("No further changes for this request.")).toBeVisible();
  expect((await bookingByRef(ref)).status).toBe("declined");
});

test("the vendor sees Gold, the returning-client badge and the Gold discount due", async ({ browser }) => {
  const customer = await as(browser, "customer");
  const vendor = await as(browser, "vendor");
  // the Gold customer has 4 verified bookings with the band already
  const ref = await bookAs(customer, VENDORS.band.username, day(15), CUSTOMERS.gold, "14:00", "16:00");
  const b = await bookingByRef(ref);
  expect(b.tier).toBe("gold");
  expect(b.returning_count).toBe(4);
  expect(Number(b.discount_pct)).toBe(RATES.goldServices);

  await vendor.goto(`/dashboard/requests/${b.id}`);
  const flags = vendor.locator(".req-flags");
  await expect(flags).toContainText("Gold");
  await expect(flags).toContainText("Returning client · 5th booking with you");
  await expect(flags).toContainText(`Discount due: ${RATES.goldServices}% of your standard fee`);

  await vendor.goto("/dashboard/requests?tier=gold");
  await expect(vendor.locator("tr", { hasText: ref })).toBeVisible();
});

test("a vendor and customer sharing a mobile number go to review even after Yes", async ({ browser }) => {
  const customer = await as(browser, "customer");
  const vendor = await as(browser, "vendor");
  const ref = await bookAs(customer, VENDORS.band.username, day(16), { ...newCustomer("Shared"), phone: VENDORS.band.phone });
  expect((await bookingByRef(ref)).shared_contact).toBe(true);
  await vendorConfirm(vendor, ref, "30000");
  await customer.goto(await confirmLinkFor(ref));
  await customer.getByRole("button", { name: "Yes, I booked" }).click();
  await expect(customer.getByText("Our team will review this booking.")).toBeVisible();
  const b = await bookingByRef(ref);
  expect(b.status).toBe("disputed");
  expect(b.review_reason).toBe("shared_contact");
});

test("the daily job runs (reminders on day 3, unanswered links to review)", async ({ request }) => {
  expect((await request.get("/api/cron/reminders")).status()).toBe(401);
  const res = await request.get("/api/cron/reminders", { headers: { Authorization: `Bearer ${CRON_SECRET}` } });
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  expect(body).toHaveProperty("reminded");
  expect(body).toHaveProperty("to_review");
});
