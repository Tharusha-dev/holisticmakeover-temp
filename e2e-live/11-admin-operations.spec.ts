import { expect, test } from "@playwright/test";
import { shot } from "./support/doc";
import { bookingByRef, day, db, inbox, mobile, NEW_PASSWORD, saveState, state } from "./support/live";
import { adminSignIn, fillCustomer, newSession, openBooking } from "./support/ui";

/**
 * 11 · The admin's day-to-day: customers (search, the tier and its bookings, a manual tier, blocking
 * an email), booking requests (search by Booking ID, remove a discount), payments (PayHere orders,
 * Mark refunded, CSV), profile videos, analytics, the email and audit logs, sign-up drafts, changing
 * a vendor's type, and the admin's own password.
 */

test.describe.configure({ mode: "serial" });

test.beforeEach(async ({ page }) => adminSignIn(page));

test("customers: found by email, mobile and Booking ID; Gold with its bookings", async ({ page }) => {
  const g = state().customers.gold;
  await page.goto(`/admin/customers?q=${encodeURIComponent(g.email)}`);
  const row = page.locator("tr", { hasText: g.email });
  await expect(row).toContainText("Gold");
  await expect(row).toContainText("(1 venue)");
  await shot(page, "Admin: customers");
  await page.goto(`/admin/customers?q=${g.phone}`);
  await expect(page.locator("tr", { hasText: g.email })).toBeVisible();
  await page.goto(`/admin/customers?q=${state().refs.goldPending.toLowerCase()}`);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.locator("tr", { hasText: g.email }).getByRole("link", { name: "View" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(g.name);
  await expect(page.locator(".facts")).toContainText("(includes a venue)");
  await shot(page, "Admin: a Gold customer and the bookings behind the tier");
});

test("customers: a manual tier needs a reason; back to automatic; blocking removes discounts until lifted", async ({ page, browser }) => {
  const g = state().customers.gold;
  await page.goto(`/admin/customers?q=${encodeURIComponent(g.email)}`);
  await page.locator("tr", { hasText: g.email }).getByRole("link", { name: "View" }).click();
  await page.locator("#ca-tier").selectOption("silver");
  await page.getByRole("button", { name: "Save tier" }).click();
  await expect(page.locator(".alert.err")).toContainText("Give a reason");
  await page.locator("#ca-reason").fill("LIVE: checking the manual tier");
  await page.getByRole("button", { name: "Save tier" }).click();
  await expect(page.getByText("Tier set to Silver.")).toBeVisible();
  await page.locator("#ca-tier").selectOption("auto");
  await page.getByRole("button", { name: "Save tier" }).click();
  await expect(page.getByText("The tier is worked out automatically again.")).toBeVisible();

  await page.locator("#ca-breason").fill("LIVE: suspected misuse");
  await page.getByRole("button", { name: "Block this email" }).click();
  await expect(page.getByText("Blocked from discounts. They can still send booking requests.")).toBeVisible();
  await shot(page, "Admin: customer blocked from discounts");
  const customer = await newSession(browser);
  await openBooking(customer, state().vendors.band.username, day(21));
  await fillCustomer(customer, g);
  await customer.getByRole("dialog").getByRole("button", { name: "Check for discounts" }).click();
  await expect(customer.getByRole("dialog")).toContainText("No member discount shows for this booking.");
  await page.getByRole("button", { name: "Lift block" }).click();
  await expect(page.getByText("Block lifted.")).toBeVisible();
});

test("booking requests: search by Booking ID (any format) and remove a discount with a reason", async ({ page }) => {
  const ref = state().refs.goldPending;
  await page.goto("/admin/requests");
  await page.locator("#r-q").fill(ref.replace(/-/g, "").toLowerCase());
  await page.getByRole("button", { name: "Filter" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("link", { name: ref }).click();
  await expect(page.getByRole("heading", { name: `Request ${ref}` })).toBeVisible();
  await shot(page, "Admin: a booking request");
  await page.getByRole("button", { name: "Remove the discount" }).click();
  await page.getByPlaceholder("Reason (logged)").fill("LIVE: removed for the test");
  await page.getByRole("button", { name: "Remove discount", exact: true }).click();
  await expect(page.locator(".facts")).toContainText("No discount (removed by the admin)");
  expect(Number((await bookingByRef(ref)).discount_pct)).toBe(0);
});

test("payments: PayHere orders with the card, Mark refunded, and the CSV export", async ({ page }) => {
  const order = state().refs.bandSignupOrder;
  await page.goto("/admin/plans");
  const row = page.locator("tr", { hasText: order }).first();
  await expect(row).toContainText("payhere");
  await expect(row).toContainText("Visa ending");
  await shot(page, "Admin: payments, including PayHere orders");
  await row.getByRole("button", { name: "Mark refunded" }).click();
  await row.getByLabel("Refund note").fill("LIVE: refunded in the PayHere portal");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(page.locator("tr", { hasText: order }).first()).toContainText("Refunded");
  const csv = await page.request.get("/admin/payments.csv");
  const text = await csv.text();
  expect(text.split("\r\n")[0]).toContain('"order_id"');
  expect(text).toContain(order);
});

test("profile videos: the admin marks the band's video delivered", async ({ page }) => {
  const { band } = state().vendors;
  await page.goto("/admin/videos?status=not_delivered");
  const row = page.locator("tr", { hasText: band.name });
  await expect(row).toBeVisible();
  await shot(page, "Admin: profile videos to deliver");
  await row.getByLabel("Video status").selectOption("delivered");
  await expect.poll(async () => (await db().from("profile_videos").select("status").eq("vendor_id", band.id!).single()).data?.status).toBe("delivered");
});

test("analytics, the email log (what the run really sent) and the audit log", async ({ page }) => {
  await page.goto("/admin");
  const panel = page.locator("section", { has: page.getByRole("heading", { name: "Booking analytics" }) });
  for (const k of ["Booking IDs issued", "Verified bookings", "Verification rate", "Gold customers"]) await expect(panel.locator(".kpi", { hasText: k })).toBeVisible();
  await shot(page, "Admin: booking analytics");
  await page.goto("/admin/emails");
  // delivered through Resend, not just logged
  await expect(page.locator("tr", { hasText: state().vendors.venue.email }).filter({ has: page.locator(".badge", { hasText: "sent" }) }).first()).toBeVisible();
  await shot(page, "Admin: email log (sent through Resend)");
  await page.goto("/admin/audit");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await shot(page, "Admin: audit log");
});

test("sign-up drafts: a visitor who stops after the details step is listed", async ({ page, browser }) => {
  const email = inbox("draft");
  const visitor = await newSession(browser);
  await visitor.goto("/join");
  await visitor.getByRole("button", { name: /Event Prep/ }).click();
  await visitor.getByRole("button", { name: "Skin care", exact: true }).click();
  await visitor.locator("#j-name").fill(`LIVE Draft ${state().run}`);
  await visitor.locator("#j-email").fill(email);
  await visitor.locator("#j-phone").fill(mobile(41));
  await visitor.getByRole("button", { name: "Continue" }).click();
  await expect(visitor.getByRole("heading", { name: "Your listing plan" })).toBeVisible();
  await page.goto("/admin/drafts");
  await expect(page.getByText(email)).toBeVisible();
  await shot(page, "Admin: unfinished sign-ups");
});

test("change a vendor's type and change it back", async ({ page }) => {
  const { band } = state().vendors;
  await page.goto(`/admin/vendors/${band.id}`);
  await page.locator("#ad-type").selectOption({ label: "Soloist" });
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Change type" }).click();
  await expect(page.getByText("Changed to Soloist.")).toBeVisible();
  await page.locator("#ad-type").selectOption({ label: "Band" });
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Change type" }).click();
  await expect(page.getByText("Changed to Band.")).toBeVisible();
});

test("the admin changes the password, signs in with it, and changes it back; then signs out", async ({ page }) => {
  const change = async (from: string, to: string) => {
    await page.goto("/admin/account");
    await page.locator("#ac-cur").fill(from);
    await page.locator("#ac-pw").fill(to);
    await page.locator("#ac-pw2").fill(to);
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByText("Your password has been changed.")).toBeVisible();
  };
  const { password } = state().admin;
  await change(password, NEW_PASSWORD);
  await page.context().clearCookies();
  await adminSignIn(page, state().admin.email, NEW_PASSWORD);
  await change(NEW_PASSWORD, password);
  saveState((s) => (s.admin.password = password));
  await page.getByRole("button", { name: "Sign out" }).click();
  // the sign-out finishes with a redirect away from the admin
  await page.waitForURL((u) => !u.pathname.startsWith("/admin"));
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
});
