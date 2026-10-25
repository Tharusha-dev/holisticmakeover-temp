import { expect, test } from "@playwright/test";
import { db, NEWBIE, seed, USERS } from "../support/env";
import { png } from "../support/png";
import { vendorSignIn } from "../support/ui";

/** A vendor who has just signed up: the guided setup (with a real profile picture upload) takes them live; then sign out. */

test.use({ storageState: { cookies: [], origins: [] } });

test("the guided setup completes the profile and the vendor goes live", async ({ page }) => {
  await vendorSignIn(page, USERS.newbie);
  await expect(page).toHaveURL(/\/dashboard\/setup/);
  await expect(page.getByRole("heading", { name: /Step 1 of \d+: About you/ })).toBeVisible();

  await page.locator("#bio").fill("E2E Newbie takes wedding and event photographs across Sri Lanka. Created by the end-to-end suite.");
  await page.getByRole("button", { name: "Save and continue" }).click();

  await expect(page.getByRole("heading", { name: /Where you work/ })).toBeVisible();
  await page.locator("#f-locations").getByLabel(seed().locationName, { exact: true }).check();
  await page.getByRole("button", { name: "Save and continue" }).click();

  await expect(page.getByRole("heading", { name: /Languages/ })).toBeVisible();
  await page.locator("#f-languages input").first().check();
  await page.getByRole("button", { name: "Save and continue" }).click();

  await expect(page.getByRole("heading", { name: /Links/ })).toBeVisible();
  await page.getByRole("button", { name: "Skip for now" }).click();

  await expect(page.getByRole("heading", { name: /Photos/ })).toBeVisible();
  await page.locator('input[type="file"]:not([multiple])').setInputFiles(png(640, 640, [232, 154, 12], "newbie.png"));
  await page.getByRole("button", { name: "Use this picture" }).click();
  await expect(page.getByRole("button", { name: "Replace picture" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: /Availability/ })).toBeVisible();
  await page.getByRole("button", { name: "Finish setup" }).click();
  await page.waitForURL(/\/dashboard$/);
  await expect(page.locator(".kpi", { hasText: "Status" })).toContainText("Live");

  const { data } = await db().from("vendor_public").select("username").eq("username", NEWBIE.username).maybeSingle();
  expect(data?.username).toBe(NEWBIE.username);
  await page.goto(`/v/${NEWBIE.username}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(NEWBIE.name);
});

test("sign out ends the session", async ({ page }) => {
  await vendorSignIn(page, USERS.newbie);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/dashboard"));
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/signin/);
});
