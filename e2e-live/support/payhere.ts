import { expect, type Page } from "@playwright/test";
import { shot } from "./doc";
import { db } from "./live";

/**
 * PayHere's sandbox checkout, filled in like a customer would: choose Visa, type the test card in
 * PayHere's secure card frame, submit. The card form lives in an iframe (#pg_iframe, served from
 * sandbox.payhere.lk/pay/test_ipg) with #cardHolderName, #cardNo, #cardExpiry and #cardSecureId.
 */

export async function onPayHere(page: Page) {
  await page.waitForURL(/sandbox\.payhere\.lk\/pay/, { timeout: 90_000 });
  await expect(page.locator("#payment_container_VISA").first()).toBeVisible({ timeout: 60_000 });
}

/** Pays with `card` on PayHere's page and returns once PayHere has accepted or declined it. */
export async function payWithCard(page: Page, card: string, caption: string) {
  await onPayHere(page);
  await shot(page, `PayHere sandbox checkout: ${caption}`);
  await page.locator("#payment_container_VISA").first().click();
  const frame = page.frameLocator("#pg_iframe");
  await expect(frame.locator("#cardNo")).toBeVisible({ timeout: 60_000 });
  await frame.locator("#cardHolderName").fill("Live Test");
  await frame.locator("#cardNo").fill(card);
  await frame.locator("#cardExpiry").fill("12/30");
  await frame.locator("#cardSecureId").fill("123");
  await shot(page, `Card details entered (${card.slice(-4)})`);
  await frame.getByRole("button", { name: "Submit" }).click();
}

/** After a successful card: PayHere shows its success page and sends the customer back to /pay/return. */
export async function returnToSite(page: Page) {
  const back = /localhost:\d+\/(pay\/return|join|dashboard)/;
  await expect(async () => {
    if (back.test(page.url())) return;
    // some sandbox versions wait for a click on their success page
    const button = page.getByRole("link", { name: /return|continue|back/i }).or(page.getByRole("button", { name: /return|continue|back/i }));
    if (await button.first().isVisible().catch(() => false)) await button.first().click();
    expect(back.test(page.url())).toBe(true);
  }).toPass({ timeout: 120_000, intervals: [2000] });
}

/** The declined screen PayHere shows for a refused test card. */
export async function expectDeclined(page: Page) {
  await expect(page.locator("#error_payment_page")).toBeVisible({ timeout: 90_000 });
  await shot(page, "PayHere declines the card");
}

/** Waits until PayHere's server notification has reached the app (through the tunnel) and set the order. */
export async function orderSettles(orderMatch: { vendorId?: string; draftEmail?: string }, status: "succeeded" | "failed" | "cancelled" = "succeeded") {
  const sb = db();
  await expect
    .poll(
      async () => {
        let q = sb.from("payments").select("status, order_id, method, provider").eq("provider", "payhere").order("created_at", { ascending: false }).limit(1);
        if (orderMatch.vendorId) q = q.eq("vendor_id", orderMatch.vendorId);
        if (orderMatch.draftEmail) {
          const { data: d } = await sb.from("signup_drafts").select("token").eq("email", orderMatch.draftEmail).maybeSingle();
          if (!d) return "no draft";
          q = q.eq("draft_token", d.token);
        }
        const { data } = await q;
        return data?.[0]?.status ?? "none";
      },
      { timeout: 120_000, intervals: [2000], message: `the PayHere notification should mark the order ${status} (tunnel: ${process.env.LIVE_TUNNEL_URL})` },
    )
    .toBe(status);
}

/** The run's latest PayHere order for a vendor. */
export async function latestOrder(vendorId: string) {
  const { data } = await db().from("payments").select("*").eq("vendor_id", vendorId).eq("provider", "payhere").order("created_at", { ascending: false }).limit(1).single();
  return data!;
}
