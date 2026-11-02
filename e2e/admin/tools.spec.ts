import { expect, test } from "@playwright/test";
import { day, db, DOMAIN, PASSWORD, seed, VENDORS } from "../support/env";

/**
 * Admin (v1 tools): the vendor list and filters, every action on a vendor, option lists,
 * notification emails, the email log, the audit log, sign-up drafts and the admin password.
 */

test.describe.configure({ mode: "serial" });

const vendorPage = (id: string) => `/admin/vendors/${id}`;

test("the vendor list searches and filters, and verifies from the list", async ({ page }) => {
  await page.goto("/admin/vendors?q=E2E");
  for (const v of Object.values(VENDORS)) await expect(page.locator("tr", { hasText: v.name })).toBeVisible();

  await page.goto("/admin/vendors?q=E2E&type=event_coordinator");
  await expect(page.locator("tr", { hasText: VENDORS.coordinator.name })).toBeVisible();
  await expect(page.locator("tr", { hasText: VENDORS.band.name })).toHaveCount(0);

  await page.goto("/admin/vendors?q=E2E&verified=no");
  await expect(page.locator("tr", { hasText: VENDORS.venue.name })).toBeVisible();
  // without the filter, so the row stays once it is verified
  await page.goto("/admin/vendors?q=E2E");
  const row = page.locator("tr", { hasText: VENDORS.venue.name });
  page.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Verify" }).click();
  await expect(row.getByRole("button", { name: "Mark Unverified" })).toBeVisible();
  expect((await db().from("vendors").select("verified").eq("id", seed().vendorIds.venue).single()).data!.verified).toBe(true);
  page.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Mark Unverified" }).click();
  await expect(row.getByRole("button", { name: "Verify" })).toBeVisible();
});

test("suspend hides a vendor from customers, restore shows them again", async ({ page, browser }) => {
  const customer = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  await page.goto(vendorPage(seed().vendorIds.venue));
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Suspend (hide from customers)" }).click();
  await expect(page.getByText("Suspended: hidden from customers.")).toBeVisible();
  await customer.goto(`/search/event_services?q=E2E`);
  await expect(customer.locator("a.card", { hasText: VENDORS.venue.name })).toHaveCount(0);

  await page.getByRole("button", { name: "Restore (show to customers)" }).click();
  await expect(page.getByText("Restored.")).toBeVisible();
  await customer.reload();
  await expect(customer.locator("a.card", { hasText: VENDORS.venue.name })).toBeVisible();
});

test("listing period, a manual payment, a reset link and the account fields", async ({ page }) => {
  const id = seed().vendorIds.band;
  await page.goto(vendorPage(id));

  await page.locator("#ad-until").fill(day(300));
  await page.getByRole("button", { name: "Set listing period" }).click();
  await expect(page.getByText(/Listing paid until/)).toBeVisible();

  await page.locator("#ad-amt").fill("6000");
  await page.locator("#ad-note").fill("E2E bank transfer");
  await page.getByRole("button", { name: "Record payment" }).click();
  await expect(page.getByText(/Payment recorded\. Listing paid until/)).toBeVisible();
  const { data: pay } = await db().from("payments").select("provider, amount_lkr").eq("vendor_id", id).eq("note", "E2E bank transfer").single();
  expect(pay).toEqual({ provider: "manual", amount_lkr: 6000 });

  await page.getByRole("button", { name: "Send password reset link" }).click();
  await expect(page.getByText(`Password reset link sent to band@${DOMAIN}.`)).toBeVisible();

  await page.locator("#aa-phone").fill("0719999002");
  await page.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByText("Saved.").first()).toBeVisible();
  await page.reload();
  await page.locator("#aa-phone").fill(VENDORS.band.phone);
  await page.getByRole("button", { name: "Save account" }).click();
  await expect(page.getByText("Saved.").first()).toBeVisible();

  await page.goto(vendorPage(id) + "?tab=payments");
  await expect(page.getByText("E2E bank transfer")).toBeVisible();
});

test("change a vendor's type and change it back", async ({ page }) => {
  const id = seed().vendorIds.band;
  await page.goto(vendorPage(id));
  await page.locator("#ad-type").selectOption({ label: "Soloist" });
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Change type" }).click();
  await expect(page.getByText("Changed to Soloist.")).toBeVisible();
  await page.locator("#ad-type").selectOption({ label: "Band" });
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Change type" }).click();
  await expect(page.getByText("Changed to Band.")).toBeVisible();
});

test("the admin edits a vendor's profile and requests from the vendor page", async ({ page }) => {
  const id = seed().vendorIds.band;
  await page.goto(vendorPage(id) + "?tab=profile");
  await page.locator("#bio").fill(`${VENDORS.band.name} is a test vendor created by the end-to-end suite (edited by the admin).`);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.goto(vendorPage(id) + "?tab=requests");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  await page.goto(vendorPage(id) + "?tab=photos");
  await expect(page.getByRole("heading", { name: "Profile picture" })).toBeVisible();
});

test("option lists: add, rename, hide, show and delete a location", async ({ page }) => {
  await page.goto("/admin/options");
  const locations = page.locator("section", { has: page.getByRole("heading", { name: "Locations" }) });
  await locations.getByPlaceholder("New location").fill("E2E Testville");
  await locations.getByRole("button", { name: "Add" }).click();
  const row = locations.locator("li", { has: page.locator('input[value="E2E Testville"]') });
  await expect(row).toBeVisible();

  await row.getByLabel("Label").fill("E2E Testville North");
  // the row is now found by its new value
  const renamed = locations.locator("li", { has: page.locator('input[value="E2E Testville North"]') });
  await renamed.getByRole("button", { name: "Rename" }).click();
  await expect(renamed.getByRole("button", { name: "Rename" })).toHaveCount(0);
  await expect(renamed).toBeVisible();
  await renamed.getByRole("button", { name: "Hide" }).click();
  await expect(renamed).toContainText("hidden");
  await renamed.getByRole("button", { name: "Show" }).click();
  await expect(renamed.locator(".badge", { hasText: "hidden" })).toHaveCount(0);
  page.once("dialog", (d) => d.accept());
  await renamed.getByRole("button", { name: "Delete" }).click();
  await expect(locations.locator('input[value="E2E Testville North"]')).toHaveCount(0);
});

test("option lists: a new answer for a question appears for that vendor type", async ({ page }) => {
  await page.goto("/admin/options");
  await page.locator("#oe-type").selectOption("venue");
  const add = page.getByPlaceholder(/New option for Venue type/);
  await add.fill("E2E Rooftop");
  await add.locator("xpath=..").getByRole("button", { name: "Add" }).click();
  await expect(page.locator('input[value="E2E Rooftop"]')).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.locator("li", { has: page.locator('input[value="E2E Rooftop"]') }).getByRole("button", { name: "Delete" }).click();
  await expect(page.locator('input[value="E2E Rooftop"]')).toHaveCount(0);
});

test("option lists: a specialty is added under its category", async ({ page }) => {
  await page.goto("/admin/options");
  await page.locator("#oe-type").selectOption("physical_fitness");
  const add = page.getByPlaceholder("New option under Pilates studio");
  await add.fill("E2E Barre");
  await add.locator("xpath=..").getByRole("button", { name: "Add" }).click();
  // the add box itself carries the typed value, so wait for the saved row in the database
  await expect.poll(async () => (await db().from("attribute_options").select("value").eq("label", "E2E Barre").maybeSingle()).data?.value).toBe("pilates_studio_e2e_barre");
  const { data } = await db().from("attribute_options").select("parent_option_id").eq("label", "E2E Barre").single();
  const { data: parent } = await db().from("attribute_options").select("value").eq("id", data!.parent_option_id!).single();
  expect(parent!.value).toBe("pilates_studio");
  await expect(add).toHaveValue("");
  // a category with specialties under it cannot be deleted
  page.once("dialog", (d) => d.accept());
  await page.locator("li", { has: page.locator('input[value="Pilates studio"]') }).getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("This option has options under it")).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.locator("li", { has: page.locator('input[value="E2E Barre"]') }).getByRole("button", { name: "Delete" }).click();
  await expect(page.locator('input[value="E2E Barre"]')).toHaveCount(0);
});

test("an event prep profile picks specialties for each chosen category", async ({ page }) => {
  const id = seed().vendorIds.trainer;
  await page.goto(vendorPage(id) + "?tab=profile");
  const specs = page.locator("#f-specialty");
  // only the chosen category's specialties are offered
  await expect(specs.locator(".chk-group-title")).toHaveText(["Gym and fitness centre"]);
  await page.locator("#f-provider_category").getByLabel("Pilates studio").check();
  await expect(specs.locator(".chk-group-title")).toHaveText(["Gym and fitness centre", "Pilates studio"]);
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(specs).toContainText("Choose at least one for Pilates studio.");
  await specs.getByLabel("Mat").check();
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  // removing a category removes its specialties too
  await page.locator("#f-provider_category").getByLabel("Pilates studio").uncheck();
  await expect(specs.getByLabel("Mat")).toHaveCount(0);
  await page.getByRole("button", { name: "Save profile" }).click();
  const values = async () => {
    const { data } = await db().from("vendor_attributes").select("attribute_options(value)").eq("vendor_id", id);
    return (data ?? []).map((r) => (r.attribute_options as unknown as { value: string }).value).sort();
  };
  // "Saved." is still showing from the first save, so wait on the database instead
  await expect.poll(values).not.toContain("pilates_studio");
  expect(await values()).toContain("gym_fitness_centre_gym_membership");
  expect(await values()).not.toContain("pilates_studio_mat");
});

test("notification emails: add, test, pause, resume and remove an address", async ({ page }) => {
  const email = `notify-${Date.now().toString().slice(-6)}@${DOMAIN}`;
  await page.goto("/admin/settings");
  await page.locator("#ae-new").fill(email);
  await page.getByRole("button", { name: "Add" }).click();
  const row = page.locator("li", { hasText: email });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Send test" }).click();
  await expect(page.getByText(/Logged only|Test email sent/)).toBeVisible();
  await row.getByRole("button", { name: "Pause" }).click();
  await expect(row).toContainText("paused");
  await row.getByRole("button", { name: "Resume" }).click();
  await expect(row.locator(".badge", { hasText: "paused" })).toHaveCount(0);
  page.once("dialog", (d) => d.accept());
  await row.getByRole("button", { name: "Remove" }).click();
  await expect(page.locator("li", { hasText: email })).toHaveCount(0);
});

test("platform settings save", async ({ page }) => {
  await page.goto("/admin/settings");
  const horizon = page.locator("#st-booking_horizon_months");
  const value = await horizon.inputValue();
  await horizon.fill(value);
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
});

test("the email log lists what the run sent (logged, not delivered)", async ({ page }) => {
  await page.goto("/admin/emails");
  await expect(page.getByRole("heading", { name: "Email log" })).toBeVisible();
  await expect(page.locator("tr", { hasText: `@${DOMAIN}` }).first()).toBeVisible();
});

test("the audit log records admin changes", async ({ page }) => {
  await page.goto("/admin/audit");
  await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
  await expect(page.locator("tbody tr").first()).toBeVisible();
});

test("sign-up drafts list unfinished sign-ups", async ({ page, browser }) => {
  // a visitor who stops after the details step leaves a draft
  const visitor = await (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
  const email = `draft-${Date.now().toString().slice(-6)}@${DOMAIN}`;
  await visitor.goto("/join");
  await visitor.getByRole("button", { name: /Event Prep/ }).click();
  await visitor.getByRole("button", { name: "Skin care", exact: true }).click();
  await visitor.locator("#j-name").fill("E2E Draft Skin Care");
  await visitor.locator("#j-email").fill(email);
  await visitor.locator("#j-phone").fill("0715551234");
  await visitor.getByRole("button", { name: "Continue" }).click();
  await expect(visitor.getByRole("heading", { name: "Your listing plan" })).toBeVisible();

  await page.goto("/admin/drafts");
  await expect(page.getByRole("heading", { name: "Sign-up drafts" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
});

test("the admin changes the password and changes it back", async ({ page }) => {
  await page.goto("/admin/account");
  const change = async (from: string, to: string) => {
    await page.locator("#ac-cur").fill(from);
    await page.locator("#ac-pw").fill(to);
    await page.locator("#ac-pw2").fill(to);
    await page.getByRole("button", { name: "Change password" }).click();
    await expect(page.getByText("Your password has been changed.")).toBeVisible();
    await page.reload();
  };
  await change(PASSWORD, "E2e-admin-password-2");
  await change("E2e-admin-password-2", PASSWORD);
});
