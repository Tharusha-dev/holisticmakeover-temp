import { expect, test as setup } from "@playwright/test";
import { RATES, USERS } from "./support/env";
import { adminSignInOk, vendorSignIn } from "./support/ui";

/** Signs in once as the band vendor and as the admin; the vendor and admin projects reuse these sessions. */

setup("vendor signs in", async ({ page }) => {
  await vendorSignIn(page, USERS.band);
  await expect(page.getByRole("heading", { name: "Hello, E2E Band" })).toBeVisible();
  await page.context().storageState({ path: "e2e/.auth/vendor.json" });
});

setup("admin signs in", async ({ page }) => {
  await adminSignInOk(page, USERS.admin);
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.context().storageState({ path: "e2e/.auth/admin.json" });

  // the admin prices the profile video add-on for the run (Plans and payments refreshes the cached catalog)
  await page.goto("/admin/plans");
  const row = page.locator("section", { has: page.getByRole("heading", { name: "Plans", exact: true }) }).locator("tr", { hasText: "Profile video" });
  await row.getByLabel("Profile video price").fill(String(RATES.video));
  await row.getByLabel("Profile video promotional price").fill("");
  await row.getByLabel("Profile video promotion ends").fill("");
  await row.getByRole("button", { name: "Save" }).click();
  await expect(row.getByText("Plan saved.")).toBeVisible();
});
