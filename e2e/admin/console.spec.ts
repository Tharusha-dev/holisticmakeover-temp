import { expect, test } from "@playwright/test";
import { day, db, RATES, seed, USERS } from "../support/env";
import { adminSignIn } from "../support/ui";

/** Admin: sign-in, the new navigation, booking analytics, member discount settings, plans and payments, profile videos. */

test.describe("sign-in", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("a wrong password is refused, and /admin needs the admin", async ({ page }) => {
    await page.goto("/admin/customers");
    await expect(page).toHaveURL(/\/admin\/login/);
    await expect(async () => {
      await adminSignIn(page, USERS.admin, "wrong-password-1");
      await expect(page.locator(".alert.err")).toBeVisible({ timeout: 5000 });
    }).toPass({ timeout: 60_000 });
    await expect(page).toHaveURL(/\/admin\/login/);
  });
});

test("the console has every new section", async ({ page }) => {
  await page.goto("/admin");
  for (const label of [
    "Customers",
    "Booking requests",
    "Bookings to review",
    "Flash offers",
    "Plans and payments",
    "Profile videos",
    "Settings: member discounts",
    "Audit log",
  ]) {
    await expect(page.getByRole("link", { name: label, exact: true }).first()).toBeAttached();
  }
});

test("booking analytics show the new figures and filter by vendor type", async ({ page }) => {
  await page.goto("/admin");
  const panel = page.locator("section", { has: page.getByRole("heading", { name: "Booking analytics" }) });
  for (const k of ["Booking IDs issued", "Verified bookings", "Verification rate", "Gold customers"]) await expect(panel.locator(".kpi", { hasText: k })).toBeVisible();
  await expect(panel.getByRole("heading", { name: "Tier split" })).toBeVisible();
  await expect(panel.getByRole("img", { name: /Silver \d+, Gold \d+/ })).toBeVisible();
  // at least the seeded Gold customer
  await expect(panel.locator(".kpi", { hasText: "Gold customers" }).locator(".k-v")).not.toHaveText("0");
  await panel.locator("#bs-type").selectOption("event_coordinator");
  await panel.getByRole("button", { name: "Show" }).click();
  await expect(page).toHaveURL(/type=event_coordinator/);
});

test("member discount settings show the values and save changes (logged)", async ({ page }) => {
  await page.goto("/admin/discounts");
  await expect(page.getByLabel("silver Event service vendors")).toHaveValue(String(RATES.silverServices));
  await expect(page.getByLabel("gold Event service vendors")).toHaveValue(String(RATES.goldServices));
  await expect(page.locator("#ds-req")).toHaveValue("venue");
  await expect(page.locator("#ds-gold_other_bookings")).toHaveValue("4");

  await page.locator("#ds-gold_window_months").fill("25");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  const { data } = await db().from("settings").select("value").eq("key", "gold_window_months").single();
  expect(Number(data!.value)).toBe(25);
  const { count } = await db().from("audit_log").select("id", { count: "exact", head: true }).eq("table", "settings").eq("row_id", "gold_window_months");
  expect(count).toBeGreaterThan(0);

  // limits are checked
  await page.locator("#ds-flash_max_pct").fill("50");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.locator(".alert.err")).toContainText("Flash offers are capped at 40%.");

  await page.reload();
  await page.locator("#ds-gold_window_months").fill("24");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
});

test("plans and payments: promotional price for the video, and CSV export", async ({ page }) => {
  await page.goto("/admin/plans");
  const row = page.locator("section", { has: page.getByRole("heading", { name: "Plans", exact: true }) }).locator("tr", { hasText: "Profile video" });
  await expect(row).toContainText("Add-on");
  await expect(row.getByLabel("Profile video price")).toHaveValue(String(RATES.video));

  // a promotional price needs its end date
  await row.getByLabel("Profile video promotional price").fill("9000");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.locator(".alert.err")).toContainText("Enter both the promotional price and the date it ends, or neither.");

  await row.getByLabel("Profile video promotion ends").fill(day(10));
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.getByText("Plan saved.")).toBeVisible();
  const { data } = await db().from("price_plans").select("promo_amount_lkr, promo_until").eq("key", "profile_video").single();
  expect(data).toEqual({ promo_amount_lkr: 9000, promo_until: day(10) });

  await row.getByLabel("Profile video promotional price").fill("");
  await row.getByLabel("Profile video promotion ends").fill("");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.getByText("Plan saved.")).toBeVisible();

  await expect(page.getByRole("heading", { name: "Payments", exact: true })).toBeVisible();
  const csv = await page.request.get("/admin/payments.csv");
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect((await csv.text()).split("\r\n")[0]).toContain('"gateway_reference"');
});

test("profile videos: the admin marks a video delivered", async ({ page }) => {
  const sb = db();
  const vendorId = seed().vendorIds.coordinator;
  await sb.from("profile_videos").upsert({ vendor_id: vendorId, source: "admin", amount_lkr: 0, status: "not_delivered" }, { onConflict: "vendor_id" });

  await page.goto("/admin/videos?status=not_delivered");
  const row = page.locator("tr", { hasText: "E2E Coordinator" });
  await expect(row).toContainText("Added by the admin");
  await row.getByLabel("Video status").selectOption("delivered");
  await expect.poll(async () => (await sb.from("profile_videos").select("status").eq("vendor_id", vendorId).single()).data?.status).toBe("delivered");
  await page.goto("/admin/videos?status=delivered");
  await expect(page.locator("tr", { hasText: "E2E Coordinator" })).toBeVisible();
});
