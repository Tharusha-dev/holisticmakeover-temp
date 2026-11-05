import { expect, test } from "@playwright/test";
import { shot } from "./support/doc";
import { db, inbox, mobile, NEW_PASSWORD, PASSWORD, saveState, state, vendorRow } from "./support/live";
import { linkIn, receive } from "./support/mail";
import { vendorSignIn } from "./support/ui";

/**
 * 04 · Signing in and the vendor's account: sign out, protected pages, a wrong password, a real
 * password reset by email, then phone, username, password and email changes (confirmed from the
 * real emails sent to both the new and the current address).
 */

test.describe.configure({ mode: "serial" });

test("sign out ends the session and the dashboard asks to sign in again", async ({ page }) => {
  const v = state().vendors.band;
  await vendorSignIn(page, v.email, v.password);
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/dashboard"));
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/signin/);
});

test("a wrong password is refused", async ({ page }) => {
  await page.goto("/signin");
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(async () => {
    await page.locator("#sio-id:visible").fill(state().vendors.band.email);
    await page.locator("#sio-pw:visible").fill("not-the-password-1");
    await page.getByRole("button", { name: "Sign in", exact: true }).locator("visible=true").first().click();
    await expect(page.locator(".alert.err")).toBeVisible({ timeout: 5000 });
  }).toPass({ timeout: 60_000 });
  await expect(page).toHaveURL(/\/signin/);
  await shot(page, "Sign-in refuses a wrong password");
});

test("forgot password: the reset email's link sets a new password, which then signs in", async ({ page, browser }) => {
  const v = state().vendors.band;
  const since = new Date();
  await page.goto("/signin");
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await page.locator("#fp-email").fill(v.email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("If an account uses that email, we sent a link to reset your password.")).toBeVisible();
  await shot(page, "Forgot password: the same answer whether or not the account exists");

  const mail = await receive(browser, v.email, "Reset your eventvendors.lk password", since, "Password reset email");
  await page.goto(linkIn(mail, "/auth/confirm"));
  await expect(page).toHaveURL(/\/reset-password/);
  await page.locator("#np").fill(NEW_PASSWORD);
  await page.locator("#np2").fill(NEW_PASSWORD);
  await shot(page, "Choosing a new password from the reset link");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Your password has been changed.")).toBeVisible();
  saveState((s) => (s.vendors.band.password = NEW_PASSWORD));

  // a reset link works once
  await page.context().clearCookies();
  await page.goto(linkIn(mail, "/auth/confirm"));
  await expect(page).toHaveURL(/\/signin\?notice=link-expired/);

  await vendorSignIn(page, v.email, NEW_PASSWORD);
  await expect(page).toHaveURL(/\/dashboard/);
});

test("account: phone, username (public link follows) and password changes", async ({ page }) => {
  const v = state().vendors.band;
  await vendorSignIn(page, v.email, state().vendors.band.password);
  await page.goto("/dashboard/account");
  await shot(page, "Vendor account page");

  const phone = mobile(31);
  await page.locator("#ac-phone").fill(phone);
  await page.getByRole("button", { name: "Save phone" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  expect((await vendorRow(v.email)).phone).toContain(phone.slice(1));
  await page.reload();
  await page.locator("#ac-phone").fill(v.phone);
  await page.getByRole("button", { name: "Save phone" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();

  const temp = `${v.username}-x`;
  await page.locator("#ac-username").fill(temp);
  await page.getByRole("button", { name: "Change username" }).click();
  await expect(page.getByText(`Your username is now @${temp}.`)).toBeVisible();
  await page.goto(`/v/${temp}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(v.name);
  await page.goto("/dashboard/account");
  await page.locator("#ac-username").fill(v.username);
  await page.getByRole("button", { name: "Change username" }).click();
  await expect(page.getByText(`Your username is now @${v.username}.`)).toBeVisible();

  // a wrong current password is refused, then the password goes back to the original
  await page.locator("#ac-cur").fill("not-the-password-1");
  await page.locator("#ac-pw").fill(PASSWORD);
  await page.locator("#ac-pw2").fill(PASSWORD);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your current password is not correct.")).toBeVisible();
  await page.locator("#ac-cur").fill(NEW_PASSWORD);
  await page.getByRole("button", { name: "Change password" }).click();
  await expect(page.getByText("Your password has been changed.")).toBeVisible();
  saveState((s) => (s.vendors.band.password = PASSWORD));
});

test("account: an email change is confirmed from the emails to the new and the current address", async ({ page, browser }) => {
  const v = state().vendors.band;
  const next = inbox("band-new");
  const since = new Date();
  await vendorSignIn(page, v.email, v.password);
  await page.goto("/dashboard/account");
  await page.locator("#ac-email").fill(next);
  await page.getByRole("button", { name: "Change email" }).click();
  await expect(page.getByText(`We sent a confirmation link to ${next}.`)).toBeVisible();
  // nothing changes until it is confirmed
  expect((await vendorRow(v.email)).email).toBe(v.email);

  const toNew = await receive(browser, next, "Confirm your new email for eventvendors.lk", since, "Email change: link sent to the new address");
  const toCurrent = await receive(browser, v.email, "Confirm your new email for eventvendors.lk", since, "Email change: link sent to the current address");
  await page.goto(linkIn(toCurrent, "/auth/confirm"));
  await page.goto(linkIn(toNew, "/auth/confirm"));
  await expect
    .poll(async () => (await db().from("vendors").select("email").eq("id", v.id!).single()).data?.email, { timeout: 60_000 })
    .toBe(next);
  saveState((s) => (s.vendors.band.email = next));

  await page.context().clearCookies();
  await vendorSignIn(page, next, v.password);
  await page.goto("/dashboard/account");
  await expect(page.getByText(next).first()).toBeVisible();
  await shot(page, "Signed in with the new email address");
});
