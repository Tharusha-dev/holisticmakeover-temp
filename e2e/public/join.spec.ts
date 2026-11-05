import { expect, test } from "@playwright/test";
import { db, DOMAIN, PASSWORD, RATES } from "../support/env";
import { fillBilling } from "../support/ui";

/** New vendors: the sign-up funnel (unchanged), with the optional one-time profile video on the payment step. */

const lkr = (n: number) => "LKR " + n.toLocaleString("en-LK");

test("a new Event Coordinator signs up with the profile video add-on", async ({ page }) => {
  const stamp = Date.now().toString().slice(-6);
  const email = `join-${stamp}@${DOMAIN}`;

  await page.goto("/join");
  await page.getByRole("button", { name: /Event Services/ }).click();
  await page.getByRole("button", { name: "Event Coordinator", exact: true }).click();

  await page.locator("#j-name").fill(`E2E Joiner ${stamp}`);
  await expect(page.locator("#j-username")).not.toHaveValue("");
  await page.locator("#j-email").fill(email);
  await page.locator("#j-phone").fill("0712" + stamp);
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Your listing plan" })).toBeVisible();
  await page.getByRole("button", { name: /Continue/ }).click();

  // payment step: the video adds its one-time price to the total
  const due = page.locator(".paybox .amt").last();
  const before = (await due.textContent())!;
  const addon = page.locator("label.addon");
  await expect(addon).toContainText("Add a profile video (optional)");
  await expect(addon).toContainText(lkr(RATES.video));
  await addon.locator("input").check();
  await expect(due).not.toHaveText(before);
  await expect(page.getByText(`Profile video: ${lkr(RATES.video)}`)).toBeVisible();
  await expect(page.getByText("Test payment: the payment gateway is not connected yet")).toBeVisible();
  // PayHere needs a billing address and city
  await page.getByRole("button", { name: /Pay now|Activate free listing/ }).click();
  await expect(page.getByText("Enter your billing address.")).toBeVisible();
  await fillBilling(page);
  await page.getByRole("button", { name: /Pay now|Activate free listing/ }).click();

  await page.locator("#j-pw").fill(PASSWORD);
  await page.locator("#j-pw2").fill(PASSWORD);
  await page.getByRole("button", { name: "Create my account" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();

  // the vendor starts Unverified, with the listing and the video paid (test payments)
  const sb = db();
  const { data: v } = await sb.from("vendors").select("id, verified, vendor_types(key)").eq("email", email).single();
  expect(v!.verified).toBe(false);
  expect((v!.vendor_types as unknown as { key: string }).key).toBe("event_coordinator");
  const { data: video } = await sb.from("profile_videos").select("source, status, amount_lkr").eq("vendor_id", v!.id).single();
  expect(video).toMatchObject({ source: "signup", status: "not_delivered", amount_lkr: RATES.video });
  const { data: pays } = await sb.from("payments").select("purpose, status, order_id").eq("vendor_id", v!.id);
  expect(pays!.map((p) => p.purpose).sort()).toEqual(["listing", "profile_video"]);
  // one order for both, and the billing details are kept for next time
  expect(new Set(pays!.map((p) => p.order_id)).size).toBe(1);
  expect(pays!.every((p) => p.status === "succeeded")).toBe(true);
  const { data: bill } = await sb.from("vendors").select("billing_address, billing_city").eq("id", v!.id).single();
  expect(bill).toEqual({ billing_address: "12 Galle Road", billing_city: "Colombo" });
});
