import { expect, test, type Browser } from "@playwright/test";
import { shot } from "./support/doc";
import { bookingByRef, day, db, env, saveState, state, type Customer, type Vendor } from "./support/live";
import { linkIn, receive } from "./support/mail";
import { adminSignIn, book, fillCustomer, fillEvent, newSession, openBooking, submitBooking, vendorConfirm, vendorSignIn } from "./support/ui";

/**
 * 09 · Bookings, with every email read from the real inbox: the customer's request (customer, vendor
 * and admin emails), the vendor confirms (customer's Yes / No email), Yes verifies (both get the
 * verified email), a decline (declined email), No goes to review (admin verifies or not), Silver
 * then Gold earned through verified bookings (venue + another), a shared mobile number, a blackout
 * date, a vendor that is not a Loyalty Partner, and the day-3 reminder and listing expiry emails.
 */

test.describe.configure({ mode: "serial" });

async function vendorPage(browser: Browser, v: Vendor) {
  const page = await newSession(browser);
  await vendorSignIn(page, v.email, v.password);
  return page;
}

/** Customer sends a request; checks the three emails it triggers. */
async function requestWithEmails(browser: Browser, v: Vendor, c: Customer, date: string, start = "10:00", end = "12:00") {
  const since = new Date();
  const page = await newSession(browser);
  const ref = await book(page, v, date, c, start, end);
  await receive(browser, c.email, `Your tentative booking request to ${v.name} — ${ref}`, since, `Customer's copy of request ${ref}`, [ref]);
  await receive(browser, v.email, `New tentative booking request — ${ref}`, since, `Vendor's new-request email ${ref}`, [ref, c.name]);
  await receive(browser, state().adminInbox, `New booking request: ${v.name} — ${ref}`, since, `Admin's new-request email ${ref}`, [ref]);
  return { ref, page };
}

/** Vendor confirms; the customer answers from the emailed link. */
async function confirmAndAnswer(browser: Browser, v: Vendor, c: Customer, ref: string, fee: string, answer: "Yes" | "No") {
  const since = new Date();
  const vp = await vendorPage(browser, v);
  await vendorConfirm(vp, ref, fee);
  const mail = await receive(browser, c.email, `${v.name} confirmed your booking — ${ref}`, since, `Customer asked to confirm ${ref}`);
  const customer = await newSession(browser);
  await customer.goto(linkIn(mail, "/b/confirm/"));
  await expect(customer.getByRole("heading", { name: `Did you book ${v.name}?` })).toBeVisible();
  await shot(customer, `Customer's Yes / No page for ${ref}`);
  await customer.getByRole("button", { name: answer === "Yes" ? "Yes, I booked" : "No, I did not book" }).click();
  return { customer, vendor: vp, link: linkIn(mail, "/b/confirm/") };
}

test("a new customer: Silver message, request emails, vendor confirms, customer taps Yes from the email, verified emails", async ({ browser }) => {
  const { band } = state().vendors;
  const c = state().customers.silver;
  const r = state().rates;

  // the discount check (Silver for a new customer)
  const page = await newSession(browser);
  await openBooking(page, band.username, day(10));
  await fillCustomer(page, c);
  await page.getByRole("dialog").getByRole("button", { name: "Check for discounts" }).click();
  await expect(page.getByRole("dialog").locator(".tier-msg")).toContainText("Congratulations, you are a Silver member.");
  await shot(page, "Booking form: Silver member discount");
  await fillEvent(page);
  const since = new Date();
  const ref = await submitBooking(page);
  await shot(page, "Booking request sent: the Booking ID");
  expect((await bookingByRef(ref)).tier).toBe("silver");
  await receive(browser, c.email, `Your tentative booking request to ${band.name} — ${ref}`, since, "Customer's copy of the request", [ref]);
  await receive(browser, band.email, `New tentative booking request — ${ref}`, since, "Vendor's new-request email", [ref]);
  await receive(browser, state().adminInbox, `New booking request: ${band.name} — ${ref}`, since, "Admin's new-request email", [ref]);

  // the vendor sees it with the discount due, confirms with the standard fee
  const vp = await vendorPage(browser, band);
  await vp.goto("/dashboard/requests");
  await expect(vp.locator("tr", { hasText: ref })).toContainText("Pending");
  const b = await bookingByRef(ref);
  await vp.goto(`/dashboard/requests/${b.id}`);
  await expect(vp.locator(".req-flags")).toContainText(`Discount due: ${r.silverServices}% of your standard fee`);
  await vp.locator("#ba-status").selectOption("confirmed");
  await vp.locator("#ba-fee").fill("80000");
  await expect(vp.locator("#ba-val")).toHaveValue(`LKR ${(80000 * (1 - r.silverServices / 100)).toLocaleString("en-LK")}`);
  await shot(vp, "Vendor confirms with the standard fee; the booking value is worked out");
  const confirmSince = new Date();
  await vp.getByRole("button", { name: "Save and send to customer" }).click();
  await expect(vp.getByText("Waiting for the customer to confirm by email.")).toBeVisible();

  const mail = await receive(browser, c.email, `${band.name} confirmed your booking — ${ref}`, confirmSince, "Customer asked to confirm the booking");
  const customer = await newSession(browser);
  await customer.goto(linkIn(mail, "/b/confirm/"));
  await expect(customer.getByText(`Booking ID ${ref}`)).toBeVisible();
  await customer.getByRole("button", { name: "Yes, I booked" }).click();
  await expect(customer.getByText(`Your booking with ${band.name} is verified.`)).toBeVisible();
  await shot(customer, "Customer confirmed: the booking is verified");
  expect((await bookingByRef(ref)).status).toBe("verified");
  await receive(browser, c.email, `Booking verified — ${ref}`, confirmSince, "Booking verified email to the customer");
  await receive(browser, band.email, `Booking verified — ${ref}`, confirmSince, "Booking verified email to the vendor");

  // the link works once
  await customer.goto(linkIn(mail, "/b/confirm/"));
  await expect(customer.getByText("You already confirmed this booking. Thank you.")).toBeVisible();
  saveState((s) => (s.refs.silverVerified = ref));
});

test("the vendor declines a request; the customer gets the declined email", async ({ browser }) => {
  const { venue } = state().vendors;
  const c = state().customers.other;
  const { ref } = await requestWithEmails(browser, venue, c, day(11));
  const since = new Date();
  const vp = await vendorPage(browser, venue);
  const b = await bookingByRef(ref);
  await vp.goto(`/dashboard/requests/${b.id}`);
  await vp.locator("#ba-status").selectOption("declined");
  await vp.getByRole("button", { name: "Decline and tell the customer" }).click();
  await expect(vp.getByText("No further changes for this request.")).toBeVisible();
  expect((await bookingByRef(ref)).status).toBe("declined");
  await receive(browser, c.email, `${venue.name} cannot take your booking — ${ref}`, since, "Declined email to the customer");
});

test("the customer taps No: Bookings to review; the admin verifies one and marks another not verified", async ({ browser }) => {
  const { band } = state().vendors;
  const c = state().customers.other;
  const admin = await newSession(browser);
  await adminSignIn(admin);

  const first = await requestWithEmails(browser, band, c, day(12));
  const { customer } = await confirmAndAnswer(browser, band, c, first.ref, "50000", "No");
  await expect(customer.getByText("Our team will review this booking.")).toBeVisible();
  expect((await bookingByRef(first.ref)).review_reason).toBe("customer_no");
  await admin.goto("/admin/reviews");
  const row = admin.locator("tr", { hasText: first.ref });
  await expect(row).toContainText("Customer tapped No");
  await shot(admin, "Admin: bookings to review");
  await row.getByRole("button", { name: "Verify" }).click();
  await expect(admin.locator("tr", { hasText: first.ref })).toHaveCount(0);
  expect((await bookingByRef(first.ref)).status).toBe("verified");

  const second = await requestWithEmails(browser, band, c, day(13), "13:00", "15:00");
  await confirmAndAnswer(browser, band, c, second.ref, "40000", "No");
  const b = await bookingByRef(second.ref);
  await admin.goto(`/admin/requests/${b.id}`);
  await expect(admin.getByText("This booking is waiting for your decision.")).toBeVisible();
  await admin.getByPlaceholder("Note (optional)").fill("LIVE: the customer says it was cancelled");
  await admin.getByRole("button", { name: "Not verified" }).click();
  await expect(admin.locator(".facts")).toContainText("Not verified");
});

test("Gold: a verified venue booking plus one more makes the customer Gold, recognised from email + mobile", async ({ browser }) => {
  const { band, venue } = state().vendors;
  const g = state().customers.gold;
  const r = state().rates;

  const v1 = await requestWithEmails(browser, venue, g, day(14));
  await confirmAndAnswer(browser, venue, g, v1.ref, "300000", "Yes");
  await expect.poll(async () => (await bookingByRef(v1.ref)).status).toBe("verified");
  const b1 = await requestWithEmails(browser, band, g, day(15));
  await confirmAndAnswer(browser, band, g, b1.ref, "90000", "Yes");
  await expect.poll(async () => (await bookingByRef(b1.ref)).status).toBe("verified");

  // the next request: Gold, on either tab, with no Booking IDs needed
  const page = await newSession(browser);
  await openBooking(page, band.username, day(16));
  await page.getByRole("dialog").getByRole("tab", { name: /Already booked any vendor before/ }).click();
  await fillCustomer(page, g);
  await page.getByRole("dialog").getByRole("button", { name: "Check for discounts" }).click();
  await expect(page.getByRole("dialog").locator(".tier-msg.gold")).toContainText("Congratulations, you are a Gold member.");
  await expect(page.getByRole("dialog").locator(".tier-msg.gold")).toContainText(`${r.goldServices}% off event service vendors`);
  await shot(page, "Booking form: the customer is now Gold");
  await fillEvent(page);
  const ref = await submitBooking(page);
  const b = await bookingByRef(ref);
  expect(b.tier).toBe("gold");
  expect(Number(b.discount_pct)).toBe(r.goldServices);
  expect(b.returning_count).toBe(1);

  const vp = await vendorPage(browser, band);
  await vp.goto(`/dashboard/requests/${b.id}`);
  await expect(vp.locator(".req-flags")).toContainText("Gold");
  await expect(vp.locator(".req-flags")).toContainText("Returning client");
  await shot(vp, "Vendor sees Gold, the returning client and the Gold discount due");
  saveState((s) => (s.refs.goldPending = ref));
});

test("a vendor and customer sharing a mobile number go to review even after Yes", async ({ browser }) => {
  const { band } = state().vendors;
  const shared: Customer = { ...state().customers.other, name: `LIVE Shared Phone ${state().run}`, phone: band.phone };
  const { ref } = await requestWithEmails(browser, band, shared, day(17));
  expect((await bookingByRef(ref)).shared_contact).toBe(true);
  const { customer } = await confirmAndAnswer(browser, band, shared, ref, "30000", "Yes");
  await expect(customer.getByText("Our team will review this booking.")).toBeVisible();
  expect((await bookingByRef(ref)).review_reason).toBe("shared_contact");
});

test("a blackout date: the vendor adds it, customers see the notice and get no discount", async ({ browser }) => {
  const { band } = state().vendors;
  const date = day(18);
  const vp = await vendorPage(browser, band);
  await vp.goto("/dashboard/availability");
  await vp.getByRole("button", { name: "Blackout dates" }).click();
  await vp.locator("#bo-from").fill(date);
  await vp.locator("#bo-to").fill(date);
  await vp.locator("#bo-reason").fill("LIVE peak day");
  await vp.getByRole("button", { name: "Add blackout dates" }).click();
  await expect(vp.locator("tr", { hasText: "LIVE peak day" })).toBeVisible();
  await shot(vp, "Vendor: blackout dates");

  const page = await newSession(browser);
  const dialog = await openBooking(page, band.username, date);
  await expect(dialog.getByRole("status").filter({ hasText: "This is a blackout date for this vendor," })).toBeVisible();
  await shot(page, "Booking form on a blackout date: no discount");
  await fillCustomer(page, state().customers.silver);
  await fillEvent(page);
  const ref = await submitBooking(page);
  const b = await bookingByRef(ref);
  expect(Number(b.discount_pct)).toBe(0);
  expect(b.no_discount_reason).toBe("blackout");
});

test("Loyalty Partner off: no member discount; back on afterwards", async ({ browser }) => {
  const { venue } = state().vendors;
  const vp = await vendorPage(browser, venue);
  await vp.goto("/dashboard/profile");
  await vp.getByRole("switch", { name: "Loyalty Partner" }).click();
  await expect(vp.getByText("Loyalty Partner is off: no member discounts on your bookings.")).toBeVisible();
  await shot(vp, "Vendor: Loyalty Partner switched off");

  const page = await newSession(browser);
  await openBooking(page, venue.username, day(19));
  await fillCustomer(page, state().customers.silver);
  await page.getByRole("dialog").getByRole("button", { name: "Check for discounts" }).click();
  await expect(page.getByRole("dialog").locator(".tier-msg")).toContainText("This vendor does not give member discounts.");
  await fillEvent(page);
  const ref = await submitBooking(page);
  expect((await bookingByRef(ref)).no_discount_reason).toBe("loyalty_off");

  await vp.reload();
  await vp.getByRole("switch", { name: "Loyalty Partner" }).click();
  await expect(vp.getByText("Loyalty Partner is on")).toBeVisible();
});

test("the daily job: the day-3 reminder and the 14-day listing expiry email (LIVE_CRON=1)", async ({ browser, request }) => {
  test.skip(process.env.LIVE_CRON !== "1", "Runs the real daily job, which also acts on real vendors and bookings that are due; opt in with LIVE_CRON=1.");
  const { band, trainer } = state().vendors;
  const c = state().customers.other;
  const ref = state().refs.flashBooking;
  const vp = await vendorPage(browser, band);
  await vendorConfirm(vp, ref, "60000");
  // time shift: the vendor confirmed 4 days ago, and the trainer's listing ends in 13.5 days
  await db().from("booking_requests").update({ vendor_confirmed_at: new Date(Date.now() - 4 * 86_400_000).toISOString() }).eq("ref_no", ref);
  await db().from("vendors").update({ listing_paid_until: new Date(Date.now() + 13.5 * 86_400_000).toISOString() }).eq("id", trainer.id!);
  const since = new Date();

  expect((await request.post("/api/cron/reminders")).status()).toBe(401);
  const res = await request.post("/api/cron/reminders", { headers: { Authorization: `Bearer ${env.CRON_SECRET}` } });
  expect(res.ok()).toBeTruthy();
  await receive(browser, c.email, `Reminder: please confirm your booking with ${band.name} — ${ref}`, since, "Day-3 reminder to the customer");
  await receive(browser, trainer.email, "Your eventvendors.lk listing ends in 14 days", since, "Listing expiry reminder (14 days)");
});
