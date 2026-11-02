import { expect, test } from "@playwright/test";
import { day, db, DOMAIN, newCustomer, RATES, seed, VENDORS } from "../support/env";
import { bookingByRef } from "../support/ui";

/** Admin: Register new vendor (invite link), the vendor page, and booking requests (search, remove a discount). */

test("Register new vendor runs the sign-up funnel without payment and sends an invite", async ({ page }) => {
  const stamp = Date.now().toString().slice(-6);
  const email = `invited-${stamp}@${DOMAIN}`;
  await page.goto("/admin/vendors");
  await page.getByRole("link", { name: "Register new vendor" }).click();
  await expect(page.getByRole("heading", { name: "Register new vendor" })).toBeVisible();
  // no payment or password steps
  await expect(page.locator(".steps-ind")).not.toContainText("Payment");
  await expect(page.locator(".steps-ind")).toContainText("Send invite");

  await page.getByRole("button", { name: /Event Services/ }).click();
  await page.getByRole("button", { name: "Florist", exact: true }).click();
  await page.locator("#j-name").fill(`E2E Invited Florist ${stamp}`);
  await page.locator("#j-email").fill(email);
  await page.locator("#j-phone").fill("0713" + stamp);
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.locator(".paybox")).toContainText("Free first period");
  await page.locator("label.addon input").check();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.locator(".facts")).toContainText(email);
  await expect(page.locator(".facts")).toContainText("Included");
  await page.getByRole("button", { name: "Send invite link" }).click();
  await expect(page.getByRole("heading", { name: "Invite sent" })).toBeVisible();

  const { data: v } = await db().from("vendors").select("id, created_by_admin, verified, listing_paid_until").eq("email", email).single();
  expect(v!.created_by_admin).toBe(true);
  expect(v!.verified).toBe(false);
  expect(new Date(v!.listing_paid_until!).getTime()).toBeGreaterThan(Date.now());
  const { data: video } = await db().from("profile_videos").select("source").eq("vendor_id", v!.id).single();
  expect(video!.source).toBe("admin");

  await page.getByRole("link", { name: "Open the vendor" }).click();
  await expect(page.getByText("Invited, not yet accepted.")).toBeVisible();
  await page.getByRole("button", { name: "Resend invite" }).click();
  await expect(page.getByText(`A new invite link was sent to ${email}.`)).toBeVisible();

  // the same email cannot be registered twice
  await page.goto("/admin/vendors/new");
  await page.getByRole("button", { name: /Event Services/ }).click();
  await page.getByRole("button", { name: "Florist", exact: true }).click();
  await page.locator("#j-name").fill(`E2E Duplicate ${stamp}`);
  await page.locator("#j-email").fill(email);
  await page.locator("#j-phone").fill("0714" + stamp);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("A vendor already uses this email.")).toBeVisible();
});

test("the vendor page has the Loyalty Partner switch, verification and blackout dates", async ({ page }) => {
  const id = seed().vendorIds.band;
  await page.goto(`/admin/vendors/${id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(VENDORS.band.name);
  await expect(page.getByRole("switch", { name: "Loyalty Partner" })).toBeChecked();

  // both directions ask first; dismissing changes nothing
  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page.getByRole("button", { name: "Verify", exact: true })).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Verify", exact: true }).click();
  await expect(page.getByRole("button", { name: "Mark Unverified" })).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Mark Unverified" }).click();
  await expect(page.getByRole("button", { name: "Verify", exact: true })).toBeVisible();

  await page.goto(`/admin/vendors/${id}?tab=availability`);
  await page.getByRole("button", { name: "Blackout dates" }).click();
  await expect(page.locator("tr", { hasText: "E2E peak day" })).toBeVisible();
});

test("booking requests: search by Booking ID and remove a discount with a reason", async ({ page }) => {
  const s = seed();
  const c = newCustomer("Removed");
  // a request saved the way the booking form saves it (the trigger fixes the Silver discount)
  const { data: row, error } = await db()
    .from("booking_requests")
    .insert({
      ref_no: "pending",
      vendor_id: s.vendorIds.band,
      vendor_type_id: 1,
      customer_name: c.name,
      customer_email: c.email,
      customer_phone: c.phone,
      occasion: "Wedding",
      event_type: "Reception",
      location_id: s.locationId,
      starts_at: new Date(`${day(19)}T10:00:00+05:30`).toISOString(),
      ends_at: new Date(`${day(19)}T12:00:00+05:30`).toISOString(),
    })
    .select("ref_no")
    .single();
  if (error) throw error;
  expect(Number((await bookingByRef(row.ref_no)).discount_pct)).toBe(RATES.silverServices);

  await page.goto("/admin/requests");
  // typed without the dashes and in lower case
  await page.locator("#r-q").fill(row.ref_no.replace(/-/g, "").toLowerCase());
  await page.getByRole("button", { name: "Filter" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("link", { name: row.ref_no }).click();
  await expect(page.getByRole("heading", { name: `Request ${row.ref_no}` })).toBeVisible();
  await expect(page.locator(".facts")).toContainText(`${RATES.silverServices}% (Silver)`);

  await page.getByRole("button", { name: "Remove the discount" }).click();
  await page.getByPlaceholder("Reason (logged)").fill("E2E: removed for the test");
  await page.getByRole("button", { name: "Remove discount", exact: true }).click();
  await expect(page.locator(".facts")).toContainText("No discount (removed by the admin)");
  const b = await bookingByRef(row.ref_no);
  expect(Number(b.discount_pct)).toBe(0);
  expect(b.discount_removed_reason).toBe("E2E: removed for the test");
});

test("bookings to review loads", async ({ page }) => {
  await page.goto("/admin/reviews");
  await expect(page.getByRole("heading", { name: "Bookings to review" })).toBeVisible();
  await expect(page.getByText("Only exceptions land here.")).toBeVisible();
});
