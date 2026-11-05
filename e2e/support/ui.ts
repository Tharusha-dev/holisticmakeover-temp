import { expect, type Page } from "@playwright/test";
import { db, PASSWORD, seed } from "./env";

export const BOOKING_ID = /EV-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}/;

/**
 * Sign-in forms render twice while they stream (the Suspense fallback and the real form), and
 * typing before hydration can be lost, so fill the visible form and retry until the redirect.
 */
export async function vendorSignIn(page: Page, email: string) {
  await page.goto("/signin");
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(async () => {
    await page.locator("#sio-id:visible").fill(email);
    await page.locator("#sio-pw:visible").fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in", exact: true }).locator("visible=true").first().click();
    await page.waitForURL(/\/dashboard/, { timeout: 8000 });
  }).toPass({ timeout: 60_000 });
}

export async function adminSignIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/admin/login");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.locator("#ad-email:visible").fill(email);
  await page.locator("#ad-pw:visible").fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).locator("visible=true").first().click();
}

/** Admin sign-in that must succeed (retried while the page hydrates). */
export async function adminSignInOk(page: Page, email: string) {
  await expect(async () => {
    await adminSignIn(page, email);
    await page.waitForURL(/\/admin$/, { timeout: 8000 });
  }).toPass({ timeout: 60_000 });
}

/** Opens a vendor's profile with the date, time and location already chosen (as from a search) and the booking pop-up open. */
export async function openBooking(page: Page, username: string, date: string, start = "10:00", end = "12:00") {
  const { locationId } = seed();
  await page.goto(`/v/${username}?date=${date}&start=${start}&end=${end}&loc=${locationId}`);
  await page.getByRole("button", { name: "Request tentative booking" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // the date and time from the URL are carried in once the month's free times load
  await expect(dialog.locator('button[type="submit"]')).toContainText(`${start} to ${end}`);
  return dialog;
}

export async function fillCustomer(page: Page, c: { name: string; email: string; phone: string }) {
  const dialog = page.getByRole("dialog");
  await dialog.locator("#customer_name").fill(c.name);
  await dialog.locator("#customer_phone").fill(c.phone);
  await dialog.locator("#customer_email").fill(c.email);
}

/** "Check for discounts": the tier message only appears when the customer asks for it. */
export async function checkDiscounts(page: Page) {
  await page.getByRole("dialog").getByRole("button", { name: "Check for discounts" }).click();
}

export async function fillEvent(page: Page) {
  const dialog = page.getByRole("dialog");
  await dialog.locator("#occasion").selectOption("Wedding");
  await dialog.locator("#b-type").selectOption("Reception");
}

/** Sends the open booking form and returns the Booking ID shown on screen. */
export async function submitBooking(page: Page) {
  const dialog = page.getByRole("dialog");
  await dialog.locator('button[type="submit"]').click();
  const ref = dialog.locator(".ref-box");
  await expect(ref).toHaveText(BOOKING_ID);
  return (await ref.textContent())!.trim();
}

/** A full request from a new customer: profile, details, event, send. */
export async function bookAs(page: Page, username: string, date: string, c: { name: string; email: string; phone: string }, start = "10:00", end = "12:00") {
  await openBooking(page, username, date, start, end);
  await fillCustomer(page, c);
  await fillEvent(page);
  return submitBooking(page);
}

export async function bookingByRef(ref: string) {
  const { data, error } = await db().from("booking_requests").select("*").eq("ref_no", ref).single();
  if (error) throw error;
  return data;
}

/** The customer's Yes / No link, as the confirmation email carries it. */
export async function confirmLinkFor(ref: string) {
  const b = await bookingByRef(ref);
  const { data } = await db().from("booking_tokens").select("token").eq("booking_request_id", b.id).single();
  return `/b/confirm/${data!.token}`;
}

/** Vendor (signed in): set a pending request to Confirmed with a standard fee. */
export async function vendorConfirm(page: Page, ref: string, fee: string) {
  const b = await bookingByRef(ref);
  await page.goto(`/dashboard/requests/${b.id}`);
  await page.locator("#ba-status").selectOption("confirmed");
  await page.locator("#ba-fee").fill(fee);
  await page.getByRole("button", { name: "Save and send to customer" }).click();
  await expect(page.getByText("Waiting for the customer to confirm by email.")).toBeVisible();
}

/** The billing address and city PayHere needs, asked on every pay form. */
export async function fillBilling(scope: Page | import("@playwright/test").Locator) {
  await scope.locator("#billing_address").fill("12 Galle Road");
  await scope.locator("#billing_city").fill("Colombo");
}
