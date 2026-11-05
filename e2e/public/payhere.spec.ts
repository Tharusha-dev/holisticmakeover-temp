import { expect, test, type APIRequestContext } from "@playwright/test";
import { notifySignature, payhereAmount } from "../../lib/payhere";
import { db, PAYHERE_TEST, seed } from "../support/env";

/**
 * PayHere's server notification (notify_url). The suite runs with test payments, so these orders are
 * written straight to the database as PayHere would have left them (pending), then confirmed by
 * signed notifications exactly as PayHere sends them.
 */

test.describe.configure({ mode: "serial" });

const orderId = (tag: string) => `EV-E2E${tag}${Date.now().toString().slice(-6)}`;

async function pendingRenewal(id: string, amount = 6000) {
  const sb = db();
  const { data: v } = await sb.from("vendors").select("plan_id, vendor_type_id, vendor_types(price_plan_id)").eq("id", seed().vendorIds.band).single();
  const planId = v!.plan_id ?? (v!.vendor_types as unknown as { price_plan_id: number }).price_plan_id;
  const { error } = await sb.from("payments").insert({ vendor_id: seed().vendorIds.band, plan_id: planId, purpose: "listing", amount_lkr: amount, provider: "payhere", status: "pending", order_id: id });
  if (error) throw error;
}

function notify(request: APIRequestContext, order: string, opts: { amount?: string; status?: string; sig?: string; currency?: string } = {}) {
  const amount = opts.amount ?? payhereAmount(6000);
  const currency = opts.currency ?? "LKR";
  const status = opts.status ?? "2";
  return request.post("/api/payhere/notify", {
    form: {
      merchant_id: PAYHERE_TEST.merchantId,
      order_id: order,
      payment_id: "320025071278",
      payhere_amount: amount,
      payhere_currency: currency,
      status_code: status,
      md5sig: opts.sig ?? notifySignature(PAYHERE_TEST.merchantId, order, amount, currency, status, PAYHERE_TEST.secret),
      method: "VISA",
      status_message: "Successfully completed the payment.",
      card_holder_name: "E2E Band",
      card_no: "************4564",
      card_expiry: "1230",
    },
  });
}

const rows = async (order: string) => (await db().from("payments").select("status, method, provider_ref, paid_at, period_end, note").eq("order_id", order)).data ?? [];
const paidUntil = async () => (await db().from("vendors").select("listing_paid_until").eq("id", seed().vendorIds.band).single()).data!.listing_paid_until!;

test("a confirmed notification extends the listing once, however often it arrives", async ({ request }) => {
  const order = orderId("OK");
  await pendingRenewal(order);
  const before = await paidUntil();

  // a forged notification changes nothing
  expect((await notify(request, order, { sig: "0".repeat(32) })).status()).toBe(400);
  expect((await rows(order))[0].status).toBe("pending");

  // signed, but not the amount we asked for: left alone for the admin to check
  expect((await notify(request, order, { amount: "10.00" })).status()).toBe(200);
  expect((await rows(order))[0].status).toBe("pending");
  expect(await paidUntil()).toBe(before);

  // the real one
  expect((await notify(request, order)).status()).toBe(200);
  const [paid] = await rows(order);
  expect(paid).toMatchObject({ status: "succeeded", method: "Visa ending 4564", provider_ref: "320025071278" });
  expect(paid.paid_at).not.toBeNull();
  const after = await paidUntil();
  expect(new Date(after).getTime()).toBeGreaterThan(new Date(before).getTime());
  expect(paid.period_end).toBe(after);

  // PayHere may send it again; the listing is not extended twice
  expect((await notify(request, order)).status()).toBe(200);
  expect(await paidUntil()).toBe(after);

  // a later chargeback marks it refunded and leaves the listing for the admin to decide
  expect((await notify(request, order, { status: "-3" })).status()).toBe(200);
  expect((await rows(order))[0]).toMatchObject({ status: "refunded", note: "Chargeback reported by PayHere" });
  expect(await paidUntil()).toBe(after);
});

test("cancelled and declined payments close the order without changing the listing", async ({ request }) => {
  const before = await paidUntil();
  const cancelled = orderId("CX");
  await pendingRenewal(cancelled);
  expect((await notify(request, cancelled, { status: "-1" })).status()).toBe(200);
  expect((await rows(cancelled))[0].status).toBe("cancelled");

  const declined = orderId("NO");
  await pendingRenewal(declined);
  expect((await notify(request, declined, { status: "-2" })).status()).toBe(200);
  expect((await rows(declined))[0].status).toBe("failed");
  expect(await paidUntil()).toBe(before);
});

test("an order that is not yours cannot be looked up from the return page", async ({ page }) => {
  const order = orderId("RT");
  await pendingRenewal(order);
  await page.goto(`/pay/return?order=${order}`);
  await expect(page.locator(".alert.err")).toContainText("Payment not found.");
});
