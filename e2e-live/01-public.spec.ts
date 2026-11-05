import { expect, test } from "@playwright/test";
import { shot } from "./support/doc";
import { visit } from "./support/ui";

/** 01 · The public site, as a visitor: home, search, legal pages, languages, errors and protected pages. */

test.describe.configure({ mode: "serial" });

const noSideScroll = async (page: import("@playwright/test").Page) => {
  const [scroll, width] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(scroll).toBeLessThanOrEqual(width + 1);
};

test("home page: hero, the three vendor groups, the tiles and the footer", async ({ page }) => {
  await visit(page, "/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Find availability of an event vendor");
  for (const group of ["Event Services", "Event Prep", "Vendor Support"]) await expect(page.locator(".ghead", { hasText: group })).toBeVisible();
  await expect(page.locator('a.tile[data-k="coordinators"]')).toContainText("Event coordinators");
  await expect(page.locator('a.tile[data-k="venues"]')).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
  await noSideScroll(page);
  await shot(page, "Home page (desktop)");
});

test("home page on a phone (360 px) has no sideways scrolling", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await visit(page, "/");
  await noSideScroll(page);
  await shot(page, "Home page on a 360 px phone");
  await ctx.close();
});

test("a home tile opens the search pop-up and searches that vendor type", async ({ page }) => {
  await visit(page, "/");
  await page.locator('a.tile[data-k="coordinators"]').click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await shot(page, "Search pop-up from a home tile");
  await dialog.locator("button.fp-go").click();
  await expect(page).toHaveURL(/\/search\/event_services\?.*type=event_coordinator/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Event coordinators");
  await shot(page, "Search results for Event coordinators");
});

test("search: every group, type tabs, filters and the Event prep Category / Specialties filters", async ({ page }) => {
  for (const group of ["event_services", "event_prep", "vendor_support"]) {
    await visit(page, `/search/${group}`);
    await expect(page.getByRole("search")).toBeVisible();
  }
  await visit(page, "/search/event_prep?type=physical_fitness");
  const filters = page.getByRole("search");
  await expect(filters.locator("#sf-specialty")).toBeVisible();
  await filters.getByRole("group", { name: "Category" }).locator("input").first().check();
  await expect(filters.getByRole("group", { name: "Specialties" })).toBeVisible();
  await shot(page, "Event prep search: Specialties narrow to the chosen Category");
  await filters.getByRole("button", { name: "Show results" }).click();
  await expect(page).toHaveURL(/a_provider_category=/);

  await visit(page, "/search/event_services?discount=1");
  // the filter is ticked from the link (the flash pills only show while an offer is live)
  await expect(page.getByRole("search").getByLabel("Member discount vendors only")).toBeChecked();
  await shot(page, "Search: member discount vendors only");
});

test("legal pages load", async ({ page }) => {
  for (const [path, title] of [
    ["/terms", "Terms and Conditions"],
    ["/privacy-policy", "Privacy Policy"],
    ["/refund-policy", "Refund policy"],
  ]) {
    await visit(page, path);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(title);
  }
  await shot(page, "Refund policy page");
});

test("the language switcher translates the page (Sinhala, Tamil) and remembers the choice", async ({ page }) => {
  await visit(page, "/");
  const english = await page.getByRole("heading", { level: 1 }).textContent();
  await page.locator('.lang-strip button[data-lang="si"]').first().click();
  await expect(page.locator("html")).toHaveAttribute("lang", "si");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(english!);
  await shot(page, "Home page in Sinhala");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "si");
  await page.locator('.lang-strip button[data-lang="ta"]').first().click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ta");
  await shot(page, "Home page in Tamil");
  await page.locator('.lang-strip button[data-lang="en"]').first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(english!);
});

test("an unknown vendor shows the not-found page", async ({ page }) => {
  await page.goto("/v/live-nobody-here");
  // the profile streams inside a Suspense boundary, so check the page rather than the status code
  await expect(page.getByText(/could not be found|404/i).first()).toBeVisible();
  await shot(page, "Unknown vendor: not found");
});

test("signed-out visitors are sent to sign in from the dashboard and the admin", async ({ page }) => {
  await page.goto("/dashboard/requests");
  await expect(page).toHaveURL(/\/signin\?next=/);
  await shot(page, "Vendor sign-in (redirected from the dashboard)");
  await page.goto("/admin/customers");
  await expect(page).toHaveURL(/\/admin\/login/);
  await shot(page, "Admin sign-in (redirected from the admin)");
});

test("a payment page for an order that is not yours shows nothing", async ({ page }) => {
  await page.goto("/pay/return?order=EV-NOTYOURS1");
  await expect(page.locator(".alert.err")).toContainText("Payment not found.");
});
