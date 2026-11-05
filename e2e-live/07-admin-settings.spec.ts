import { expect, test } from "@playwright/test";
import { shot } from "./support/doc";
import { day, db, inbox } from "./support/live";
import { receive } from "./support/mail";
import { adminSignIn } from "./support/ui";

/**
 * 07 · Admin settings: option lists (locations, a specialty under its category), plans and
 * promotions, member discount settings and their limits, notification emails (a real test email),
 * and platform settings. Everything changed here is put back by the test.
 */

test.describe.configure({ mode: "serial" });

test.beforeEach(async ({ page }) => adminSignIn(page));

test("option lists: add, rename, hide, show and delete a location", async ({ page }) => {
  await page.goto("/admin/options");
  await shot(page, "Admin: option lists");
  const locations = page.locator("section", { has: page.getByRole("heading", { name: "Locations" }) });
  await locations.getByPlaceholder("New location").fill("LIVE Testville");
  await locations.getByRole("button", { name: "Add" }).click();
  await expect.poll(async () => (await db().from("locations").select("id").eq("name", "LIVE Testville")).data?.length).toBe(1);
  await page.reload();
  const row = locations.locator("li", { has: page.locator('input[value="LIVE Testville"]') });
  await row.getByLabel("Label").fill("LIVE Testville North");
  // React mirrors the typed text into the value attribute, so the row is now found by its new value
  await locations.locator("li", { has: page.locator('input[value="LIVE Testville North"]') }).getByRole("button", { name: "Rename" }).click();
  await expect.poll(async () => (await db().from("locations").select("id").eq("name", "LIVE Testville North")).data?.length).toBe(1);
  await page.reload();
  const renamed = locations.locator("li", { has: page.locator('input[value="LIVE Testville North"]') });
  await renamed.getByRole("button", { name: "Hide" }).click();
  await expect(renamed).toContainText("hidden");
  await renamed.getByRole("button", { name: "Show" }).click();
  await expect(renamed.locator(".badge", { hasText: "hidden" })).toHaveCount(0);
  page.once("dialog", (d) => d.accept());
  await renamed.getByRole("button", { name: "Delete" }).click();
  await expect.poll(async () => (await db().from("locations").select("id").eq("name", "LIVE Testville North")).data?.length).toBe(0);
});

test("option lists: a specialty is added under its category, and a category with specialties cannot be deleted", async ({ page }) => {
  await page.goto("/admin/options");
  await page.locator("#oe-type").selectOption("physical_fitness");
  const add = page.getByPlaceholder("New option under Pilates studio");
  await add.fill("LIVE Barre");
  await add.locator("xpath=..").getByRole("button", { name: "Add" }).click();
  await expect.poll(async () => (await db().from("attribute_options").select("value").eq("label", "LIVE Barre").maybeSingle()).data?.value).toBe("pilates_studio_live_barre");
  await shot(page, "Admin: specialties listed and added under each category");
  page.once("dialog", (d) => d.accept());
  await page.locator("li", { has: page.locator('input[value="Pilates studio"]') }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("This option has options under it")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.locator("li", { has: page.locator('input[value="LIVE Barre"]') }).getByRole("button", { name: "Delete" }).click();
  await expect.poll(async () => (await db().from("attribute_options").select("id").eq("label", "LIVE Barre")).data?.length).toBe(0);
});

test("plans: a promotional price needs its end date; saved, then cleared again", async ({ page }) => {
  await page.goto("/admin/plans");
  const row = page.locator("section", { has: page.getByRole("heading", { name: "Plans", exact: true }) }).locator("tr", { hasText: "Profile video" });
  await row.getByLabel("Profile video promotional price").fill("4000");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.locator(".alert.err")).toContainText("Enter both the promotional price and the date it ends, or neither.");
  await row.getByLabel("Profile video promotion ends").fill(day(10));
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.getByText("Plan saved.")).toBeVisible();
  await shot(page, "Admin: plans with a promotional price");
  await row.getByLabel("Profile video promotional price").fill("");
  await row.getByLabel("Profile video promotion ends").fill("");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.getByText("Plan saved.")).toBeVisible();
});

test("member discount settings: values shown, limits checked, a change saved and logged", async ({ page }) => {
  await page.goto("/admin/discounts");
  await expect(page.locator("#ds-gold_other_bookings")).toHaveValue("1");
  await shot(page, "Admin: member discount settings");
  const window = page.locator("#ds-gold_window_months");
  const before = await window.inputValue();
  await window.fill(String(Number(before) + 1));
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  const { count } = await db().from("audit_log").select("id", { count: "exact", head: true }).eq("table", "settings").eq("row_id", "gold_window_months");
  expect(count).toBeGreaterThan(0);

  await page.locator("#ds-flash_max_pct").fill("50");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.locator(".alert.err")).toContainText("Flash offers are capped at 40%.");

  await page.reload();
  await page.locator("#ds-gold_window_months").fill(before);
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
});

test("notification emails: add an address, send a real test email, pause, resume, remove", async ({ page, browser }) => {
  const email = inbox("notify-extra");
  const since = new Date();
  await page.goto("/admin/settings");
  await page.locator("#ae-new").fill(email);
  await page.getByRole("button", { name: "Add" }).click();
  const row = page.locator("li", { hasText: email });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Send test" }).click();
  await expect(page.getByText("Test email sent")).toBeVisible();
  await receive(browser, email, "Test email from eventvendors.lk", since, "Admin notification test email");
  await row.getByRole("button", { name: "Pause" }).click();
  await expect(row).toContainText("paused");
  await shot(page, "Admin: notification emails (the real addresses are paused for the run)");
  await row.getByRole("button", { name: "Resume" }).click();
  await expect(row.locator(".badge", { hasText: "paused" })).toHaveCount(0);
  page.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Remove" }).click();
  await expect(page.locator("li", { hasText: email })).toHaveCount(0);
});

test("platform settings save", async ({ page }) => {
  await page.goto("/admin/settings");
  const horizon = page.locator("#st-booking_horizon_months");
  await horizon.fill(await horizon.inputValue());
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await shot(page, "Admin: platform settings");
});
