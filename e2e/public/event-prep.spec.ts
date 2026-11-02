import { expect, test } from "@playwright/test";
import { VENDORS } from "../support/env";

/**
 * Event prep vendors answer Category, then Specialties under each chosen category. The seeded
 * trainer is a Gym and fitness centre with Gym membership (the first of each list).
 */

const card = (page: import("@playwright/test").Page, name: string) => page.locator("a.card", { hasText: name });

test("the profile lists each specialty under its category", async ({ page }) => {
  await page.goto(`/v/${VENDORS.trainer.username}`);
  const facts = page.locator("dl.facts");
  await expect(facts).toContainText("Category");
  await expect(facts).toContainText("Gym and fitness centre");
  await expect(facts).toContainText("Gym and fitness centre: Gym membership");
});

test("search filters by category and by specialty", async ({ page }) => {
  await page.goto("/search/event_prep?type=physical_fitness&q=E2E&a_provider_category=gym_fitness_centre");
  await expect(card(page, VENDORS.trainer.name)).toBeVisible();
  await page.goto("/search/event_prep?type=physical_fitness&q=E2E&a_provider_category=pilates_studio");
  await expect(card(page, VENDORS.trainer.name)).toHaveCount(0);
  await page.goto("/search/event_prep?type=physical_fitness&q=E2E&a_specialty=gym_fitness_centre_gym_membership");
  await expect(card(page, VENDORS.trainer.name)).toBeVisible();
  await page.goto("/search/event_prep?type=physical_fitness&q=E2E&a_specialty=pilates_studio_mat");
  await expect(card(page, VENDORS.trainer.name)).toHaveCount(0);
});

test("the Specialties filter narrows to the chosen categories", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/search/event_prep?type=physical_fitness");
  const filters = page.getByRole("search");
  // no category chosen: every specialty, grouped by category
  await expect(filters.locator("#sf-specialty optgroup[label='Pilates studio']")).toHaveCount(1);
  await expect(filters.locator("#sf-specialty optgroup[label='Running club'] option")).toHaveText(["5K", "10K", "Half marathon", "Beginners"]);
  // one category: only its specialties
  await filters.getByRole("group", { name: "Category" }).getByLabel("Pilates studio").check();
  const specs = filters.getByRole("group", { name: "Specialties" });
  await expect(specs.locator("label.f-opt")).toHaveText(["Mat", "Reformer", "Posture"]);
  await specs.getByLabel("Reformer").check();
  await filters.getByRole("button", { name: "Show results" }).click();
  await expect(page).toHaveURL(/a_provider_category=pilates_studio/);
  await expect(page).toHaveURL(/a_specialty=pilates_studio_reformer/);
});
