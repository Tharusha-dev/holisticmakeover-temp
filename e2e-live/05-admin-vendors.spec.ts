import { expect, test } from "@playwright/test";
import { shot } from "./support/doc";
import { day, db, state, vendorRow } from "./support/live";
import { receive } from "./support/mail";
import { adminSignIn, newSession } from "./support/ui";

/**
 * 05 · The admin and vendors: sign-in, the console, the vendor list and filters, Verify (with its
 * confirmation), and on a vendor's page the listing period, a manual payment (real receipt email),
 * a password reset link (real email), account fields, suspend / restore and editing the profile.
 */

test.describe.configure({ mode: "serial" });

test("admin sign-in: a wrong password is refused, the right one opens the console", async ({ page }) => {
  await page.goto("/admin/login");
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(async () => {
    await page.locator("#ad-email:visible").fill(state().admin.email);
    await page.locator("#ad-pw:visible").fill("wrong-password-1");
    await page.getByRole("button", { name: "Sign in", exact: true }).locator("visible=true").first().click();
    await expect(page.locator(".alert.err")).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 60_000 });
  await shot(page, "Admin sign-in refuses a wrong password");

  // a vendor login does not open the admin
  const v = state().vendors.venue;
  await page.locator("#ad-email:visible").fill(v.email);
  await page.locator("#ad-pw:visible").fill(v.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).locator("visible=true").first().click();
  await expect(page).not.toHaveURL(/\/admin$/);

  await page.context().clearCookies();
  await adminSignIn(page);
  for (const label of ["Vendors", "Customers", "Booking requests", "Bookings to review", "Flash offers", "Plans and payments", "Profile videos", "Sign-up drafts", "Email log", "Settings: member discounts", "Settings: emails", "Settings: option lists", "Audit log", "Account"]) {
    await expect(page.getByRole("link", { name: label, exact: true }).first()).toBeAttached();
  }
  await shot(page, "Admin dashboard");
});

test("the vendor list searches and filters, and Verify asks before changing anything", async ({ page }) => {
  const { band, venue } = state().vendors;
  await adminSignIn(page);
  await page.goto(`/admin/vendors?q=LIVE`);
  for (const v of [band, venue]) await expect(page.locator("tr", { hasText: v.name })).toBeVisible();
  await page.goto(`/admin/vendors?q=LIVE&type=venue`);
  await expect(page.locator("tr", { hasText: venue.name })).toBeVisible();
  await expect(page.locator("tr", { hasText: band.name })).toHaveCount(0);
  await page.goto(`/admin/vendors?q=LIVE&verified=no`);
  await expect(page.locator("tr", { hasText: band.name })).toBeVisible();
  await shot(page, "Vendor list filtered to unverified LIVE vendors");

  await page.goto(`/admin/vendors?q=LIVE`);
  const row = page.locator("tr", { hasText: band.name });
  // cancelling the confirmation changes nothing
  page.once("dialog", (d) => d.dismiss());
  await row.getByRole("button", { name: "Verify" }).click();
  await expect(row.getByRole("button", { name: "Verify" })).toBeVisible();
  expect((await vendorRow(band.email)).verified).toBe(false);
  for (const v of [band, venue]) {
    const r = page.locator("tr", { hasText: v.name });
    page.once("dialog", (d) => d.accept());
    await r.getByRole("button", { name: "Verify" }).click();
    await expect(r.getByRole("button", { name: "Mark Unverified" })).toBeVisible();
  }
  expect((await vendorRow(band.email)).verified).toBe(true);
  await shot(page, "Both LIVE vendors verified");

  // the verified badge shows on the public profile
  await page.goto(`/v/${band.username}`);
  await expect(page.locator(".prof-hero").last().locator(".badge.v")).toHaveText("Verified");
});

test("vendor page: listing period, a manual payment with its receipt email, and a reset-link email", async ({ page, browser }) => {
  const v = state().vendors.venue;
  const since = new Date();
  await adminSignIn(page);
  await page.goto(`/admin/vendors/${v.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(v.name);
  await expect(page.getByRole("switch", { name: "Loyalty Partner" })).toBeChecked();
  await shot(page, "Admin: the vendor page");

  await page.locator("#ad-until").fill(day(200));
  await page.getByRole("button", { name: "Set listing period" }).click();
  await expect(page.getByText(/Listing paid until/)).toBeVisible();

  await page.locator("#ad-amt").fill("6000");
  await page.locator("#ad-note").fill("LIVE bank transfer");
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText(/Payment recorded\. Listing paid until/)).toBeVisible();
  const { data: pay } = await db().from("payments").select("provider, amount_lkr").eq("vendor_id", v.id!).eq("note", "LIVE bank transfer").single();
  expect(pay).toEqual({ provider: "manual", amount_lkr: 6000 });
  await receive(browser, v.email, "Payment receipt", since, "Receipt for a payment the admin recorded", ["LKR 6,000"]);

  await page.getByRole("button", { name: "Send password reset link" }).click();
  await expect(page.getByText(`Password reset link sent to ${v.email}.`)).toBeVisible();
  await receive(browser, v.email, "Reset your eventvendors.lk password", since, "Reset link sent by the admin");

  await page.locator("#aa-phone").fill(v.phone.replace(/^0/, "+94"));
  await page.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByText("Saved.").first()).toBeVisible();

  await page.goto(`/admin/vendors/${v.id}?tab=payments`);
  await expect(page.getByText("LIVE bank transfer")).toBeVisible();
  await shot(page, "Admin: the vendor's payments (PayHere sign-up and the manual payment)");
});

test("suspend hides the vendor from customers; restore shows them again", async ({ page, browser }) => {
  const v = state().vendors.venue;
  const customer = await newSession(browser);
  await adminSignIn(page);
  await page.goto(`/admin/vendors/${v.id}`);
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Suspend (hide from customers)" }).click();
  await expect(page.getByText("Suspended: hidden from customers.")).toBeVisible();
  await customer.goto(`/search/event_services?q=${encodeURIComponent(v.name)}`);
  await expect(customer.locator("a.card", { hasText: v.name })).toHaveCount(0);
  await shot(customer, "Customer search while the venue is suspended");

  await page.getByRole("button", { name: "Restore (show to customers)" }).click();
  await expect(page.getByText("Restored.")).toBeVisible();
  await customer.reload();
  await expect(customer.locator("a.card", { hasText: v.name })).toBeVisible();
});

test("the admin edits a vendor's profile from the vendor page", async ({ page }) => {
  const v = state().vendors.band;
  await adminSignIn(page);
  await page.goto(`/admin/vendors/${v.id}?tab=profile`);
  await page.locator("#bio").fill(`${v.name} plays live music (edited by the admin in the live run).`);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.goto(`/v/${v.username}`);
  await expect(page.locator(".bio")).toContainText("edited by the admin");
});
