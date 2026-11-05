import { expect, test } from "@playwright/test";
import { shot } from "./support/doc";
import { db, saveState, state, vendorRow } from "./support/live";
import { linkIn, receive } from "./support/mail";
import { adminSignIn, completeSetup } from "./support/ui";

/**
 * 06 · Register new vendor (no payment): the admin signs up an Event Prep vendor with the profile
 * video included, the vendor receives the real invite email, sets a password from it and completes
 * the setup, including Category and the Specialties under it.
 */

test.describe.configure({ mode: "serial" });

test("the admin registers an Event Prep vendor, resends the invite, and a duplicate is refused", async ({ page, browser }) => {
  const v = state().vendors.trainer;
  const since = new Date();
  await adminSignIn(page);
  await page.goto("/admin/vendors");
  await page.getByRole("link", { name: "Register new vendor" }).click();
  await expect(page.getByRole("heading", { name: "Register new vendor" })).toBeVisible();
  await expect(page.locator(".steps-ind")).not.toContainText("Payment");

  await page.getByRole("button", { name: /Event Prep/ }).click();
  await page.getByRole("button", { name: v.type, exact: true }).click();
  await page.locator("#j-name").fill(v.name);
  if (await page.locator("#j-username").isVisible()) await page.locator("#j-username").fill(v.username);
  await page.locator("#j-email").fill(v.email);
  await page.locator("#j-phone").fill(v.phone);
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.locator(".paybox")).toContainText("Free first period");
  await page.locator("label.addon input").check();
  await shot(page, "Register new vendor: free first period, profile video included");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator(".facts")).toContainText(v.email);
  await page.getByRole("button", { name: "Send invite link" }).click();
  await expect(page.getByRole("heading", { name: "Invite sent" })).toBeVisible();

  const row = await vendorRow(v.email);
  saveState((s) => {
    s.vendors.trainer.id = row.id;
    s.vendors.trainer.username = row.username;
  });
  expect(row.created_by_admin).toBe(true);
  const { data: video } = await db().from("profile_videos").select("source").eq("vendor_id", row.id).single();
  expect(video!.source).toBe("admin");
  await receive(browser, v.email, "Your eventvendors.lk listing is ready: set your password", since, "Invite email from Register new vendor");

  await page.getByRole("link", { name: "Open the vendor" }).click();
  await expect(page.getByText("Invited, not yet accepted.")).toBeVisible();
  const again = new Date();
  await page.getByRole("button", { name: "Resend invite" }).click();
  await expect(page.getByText(`A new invite link was sent to ${v.email}.`)).toBeVisible();
  const invite = await receive(browser, v.email, "Your eventvendors.lk listing is ready: set your password", again, "Invite email sent again");
  saveState((s) => (s.refs.trainerInvite = linkIn(invite, "/auth/confirm")));

  // the same email cannot be registered twice
  await page.goto("/admin/vendors/new");
  await page.getByRole("button", { name: /Event Prep/ }).click();
  await page.getByRole("button", { name: v.type, exact: true }).click();
  await page.locator("#j-name").fill(`${v.name} duplicate`);
  await page.locator("#j-email").fill(v.email);
  await page.locator("#j-phone").fill(v.phone);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("A vendor already uses this email.")).toBeVisible();
});

test("the invited vendor sets a password from the email, completes the setup with Category and Specialties, and goes live", async ({ page }) => {
  const v = state().vendors.trainer;
  await page.goto(state().refs.trainerInvite);
  await expect(page).toHaveURL(/\/reset-password/);
  await page.locator("#np").fill(v.password);
  await page.locator("#np2").fill(v.password);
  await shot(page, "Invited vendor chooses a password");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Your password has been changed.")).toBeVisible();

  await page.goto("/dashboard");
  await completeSetup(page, v);
  await expect(page.locator(".kpi", { hasText: "Status" })).toContainText("Live");

  const { data: answers } = await db().from("vendor_attributes").select("attribute_options(value, parent_option_id, attribute_defs(key))").eq("vendor_id", v.id!);
  const keys = (answers ?? []).map((a) => (a.attribute_options as unknown as { attribute_defs: { key: string } }).attribute_defs.key);
  expect(keys).toContain("provider_category");
  expect(keys).toContain("specialty");

  await page.goto(`/v/${v.username}`);
  const facts = page.locator("dl.facts");
  await expect(facts).toContainText("Category");
  await expect(facts).toContainText("Specialties");
  await shot(page, "Event Prep profile: each specialty under its category");

  await page.goto(`/search/event_prep?type=physical_fitness&q=${encodeURIComponent(v.name)}`);
  await expect(page.locator("a.card", { hasText: v.name })).toBeVisible();
});
