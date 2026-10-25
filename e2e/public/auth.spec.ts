import { expect, test } from "@playwright/test";
import { USERS } from "../support/env";

/** Signing in (wrong password, forgot password) and the language switcher. */

test("a wrong password is refused on the vendor sign-in", async ({ page }) => {
  await page.goto("/signin");
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(async () => {
    await page.locator("#sio-id:visible").fill(USERS.band);
    await page.locator("#sio-pw:visible").fill("not-the-password-1");
    await page.getByRole("button", { name: "Sign in", exact: true }).locator("visible=true").first().click();
    await expect(page.locator(".alert.err")).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 60_000 });
  await expect(page).toHaveURL(/\/signin/);
});

test("forgot password sends a reset link without saying whether the account exists", async ({ page }) => {
  await page.goto("/signin");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await page.locator("#fp-email").fill(USERS.band);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("If an account uses that email, we sent a link to reset your password.")).toBeVisible();
});

test("the language switcher translates the page and remembers the choice", async ({ page }) => {
  await page.goto("/");
  const english = await page.getByRole("heading", { level: 1 }).textContent();
  await page.locator('.lang-strip button[data-lang="si"]').first().click();
  await expect(page.locator("html")).toHaveAttribute("lang", "si");
  await expect(page.locator('.lang-strip button[data-lang="si"]').first()).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(english!);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "si");
  await page.locator('.lang-strip button[data-lang="ta"]').first().click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ta");
  await page.locator('.lang-strip button[data-lang="en"]').first().click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(english!);
});
