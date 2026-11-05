import { expect, test } from "@playwright/test";
import { shot } from "./support/doc";
import { CARDS, db, lkr, saveState, state, vendorRow } from "./support/live";
import { linkIn, receive } from "./support/mail";
import { expectDeclined, orderSettles, payWithCard, returnToSite } from "./support/payhere";
import { createAccount, fillBilling, joinToPayment } from "./support/ui";

/**
 * 02 · Vendors sign up and pay through the PayHere sandbox, then confirm their email from the real
 * email. The band also buys the profile video at sign-up; the venue's first card is declined.
 */

test.describe.configure({ mode: "serial" });

test("a band signs up, pays the listing and the profile video with PayHere, and confirms the email", async ({ page, browser }) => {
  const v = state().vendors.band;
  const since = new Date();
  await joinToPayment(page, v);

  // the payment step: the optional video adds its price to the total
  const due = page.locator(".paybox .amt").last();
  const before = (await due.textContent())!;
  await page.locator("label.addon input").check();
  await expect(due).not.toHaveText(before);
  await expect(page.getByText(`Profile video: ${lkr(state().videoPrice)}`)).toBeVisible();
  await expect(page.getByText("You pay securely on PayHere")).toBeVisible();

  // PayHere needs a billing address and city
  await page.getByRole("button", { name: "Pay now" }).click();
  await expect(page.getByText("Enter your billing address.")).toBeVisible();
  await expect(page.getByText("Enter your city.")).toBeVisible();
  await shot(page, "Payment step: billing details are required");
  await fillBilling(page);
  await shot(page, "Payment step with the profile video ticked");
  await page.getByRole("button", { name: "Pay now" }).click();

  await payWithCard(page, CARDS.success, "listing + profile video");
  await returnToSite(page);
  // the return page waits for PayHere's server notification, then continues to the password step
  await orderSettles({ draftEmail: v.email });
  await createAccount(page, v);

  const vendor = await vendorRow(v.email);
  saveState((s) => (s.vendors.band.id = vendor.id));
  expect(vendor.verified).toBe(false);
  expect(vendor.billing_address).toBe("12 Galle Road");
  const { data: pays } = await db().from("payments").select("purpose, status, provider, method, order_id, amount_lkr").eq("vendor_id", vendor.id);
  expect(pays!.map((p) => p.purpose).sort()).toEqual(["listing", "profile_video"]);
  expect(pays!.every((p) => p.status === "succeeded" && p.provider === "payhere")).toBe(true);
  expect(pays![0].method).toBe(`Visa ending ${CARDS.success.slice(-4)}`);
  expect(new Set(pays!.map((p) => p.order_id)).size).toBe(1);
  saveState((s) => (s.refs.bandSignupOrder = pays![0].order_id!));
  const { data: video } = await db().from("profile_videos").select("source, status").eq("vendor_id", vendor.id).single();
  expect(video).toEqual({ source: "signup", status: "not_delivered" });

  // the emails: confirmation link and the receipt (with the card, the order and the video)
  const confirm = await receive(browser, v.email, "Confirm your email for eventvendors.lk", since, "Sign-up: confirm your email");
  await receive(browser, v.email, `Payment receipt — ${pays![0].order_id}`, since, "Sign-up receipt (listing + profile video)", [`ending ${CARDS.success.slice(-4)}`, "Profile video"]);

  await page.goto(linkIn(confirm, "/auth/confirm"));
  await expect(page).toHaveURL(/\/dashboard\/setup/);
  expect((await vendorRow(v.email)).email_confirmed_at).not.toBeNull();
  await shot(page, "Email confirmed: the guided setup opens");
});

test("a venue's first card is declined; it pays with another card and asks for the confirmation email again", async ({ page, browser }) => {
  const v = state().vendors.venue;
  const since = new Date();
  await joinToPayment(page, v);
  await expect(page.locator("label.addon")).toBeVisible();
  await fillBilling(page);
  await page.getByRole("button", { name: "Pay now" }).click();

  await payWithCard(page, CARDS.insufficientFunds, "a card with insufficient funds");
  await expectDeclined(page);

  // back on the site, the sign-up waits at the plan step; pay again with a good card
  await page.goto("/join");
  await page.getByRole("button", { name: /Continue/ }).click();
  await expect(page.locator("#billing_address")).toHaveValue("12 Galle Road"); // kept from the first try
  await page.getByRole("button", { name: "Pay now" }).click();
  await payWithCard(page, CARDS.success, "second try with a good card");
  await returnToSite(page);
  await orderSettles({ draftEmail: v.email });
  await createAccount(page, v);

  const vendor = await vendorRow(v.email);
  saveState((s) => (s.vendors.venue.id = vendor.id));
  // the declined order never became a payment for the vendor
  const { data: pays } = await db().from("payments").select("status").eq("vendor_id", vendor.id);
  expect(pays!.map((p) => p.status)).toEqual(["succeeded"]);

  // "Send the link again" sends a second, working confirmation email
  await receive(browser, v.email, "Confirm your email for eventvendors.lk", since, "Venue: first confirmation email");
  const again = new Date();
  await page.getByRole("button", { name: "Send the link again" }).click();
  await expect(page.getByText("If that account still needs confirming, we sent a new link.")).toBeVisible();
  const second = await receive(browser, v.email, "Confirm your email for eventvendors.lk", again, "Venue: confirmation email sent again");
  await page.goto(linkIn(second, "/auth/confirm"));
  await expect(page).toHaveURL(/\/dashboard/);
  await receive(browser, v.email, "Payment receipt", since, "Venue sign-up receipt");
});
