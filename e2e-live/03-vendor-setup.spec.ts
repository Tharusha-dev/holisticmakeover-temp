import { expect, test } from "@playwright/test";
import { shot } from "./support/doc";
import { db, state } from "./support/live";
import { completeSetup, vendorSignIn } from "./support/ui";

/**
 * 03 · The guided setup after sign-up: every step (about, the type's questions, where they work,
 * languages, links, a real profile picture and portfolio upload, availability), then Live on the
 * dashboard, the public profile and search.
 */

test.describe.configure({ mode: "serial" });

for (const key of ["band", "venue"] as const) {
  test(`the ${key} completes the guided setup and goes live`, async ({ page }) => {
    const v = state().vendors[key];
    await vendorSignIn(page, v.email, v.password);
    await expect(page).toHaveURL(/\/dashboard\/setup/);
    await shot(page, `${v.name}: guided setup, step 1`);
    await completeSetup(page, v);

    await expect(page.getByRole("heading", { name: `Hello, ${v.name}` })).toBeVisible();
    await expect(page.locator(".kpi", { hasText: "Status" })).toContainText("Live");
    await expect(page.locator(".kpi", { hasText: "Verification" })).toContainText("Unverified");
    await shot(page, `${v.name}: dashboard overview, Live`);

    const { data } = await db().from("vendor_public").select("username").eq("username", v.username).maybeSingle();
    expect(data?.username).toBe(v.username);

    await page.goto(`/v/${v.username}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(v.name);
    await expect(page.locator("dl.facts")).toContainText(state().location.name);
    await shot(page, `${v.name}: public profile`);

    await page.goto(`/search/event_services?q=${encodeURIComponent(v.name)}`);
    await expect(page.locator("a.card", { hasText: v.name })).toBeVisible();
    await shot(page, `${v.name}: found in search`);
  });
}
