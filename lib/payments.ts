import "server-only";
import { randomBytes } from "node:crypto";
import { ActionError } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { formatLkr } from "@/lib/catalog-types";
import { sendEmail } from "@/lib/email/send";
import { SITE_URL } from "@/lib/env";
import { checkoutHash, payhereAmount } from "@/lib/payhere";
import { PAYHERE_MERCHANT_ID, PAYHERE_MERCHANT_SECRET, PAYHERE_MODE, PAYHERE_NOTIFY_URL, PAYMENT_PROVIDER } from "@/lib/server-env";
import type { Json } from "@/lib/supabase/database.types";
import { createServiceClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/time";
import { expireVendor } from "@/lib/vendors";

/**
 * Payment gateway boundary. Every payment is an order: one or more `pending` payments rows sharing
 * an order_id. PayHere confirms an order through its server notification (app/api/payhere/notify);
 * the test provider confirms it at once. Either way fulfilOrder() applies the result exactly once.
 */

export type GatewayRedirect = { action: string; fields: Record<string, string> };
/** What a pay action returns: a form to post to the gateway, or nothing when the order is already complete. */
export type CheckoutStart = { redirect?: GatewayRedirect; orderId: string };

export type OrderLine = { planId: number; purpose: "listing" | "profile_video"; amountLkr: number };
export type Payer = { name: string; email: string; phone: string; address: string; city: string };

/** True while payments are recorded as test payments (no gateway configured). */
export function testPayments() {
  return PAYMENT_PROVIDER !== "payhere";
}

/** The test method shown on receipts and in the payments table. */
const TEST_METHOD = "Card (test payment)";

function newOrderId() {
  // unambiguous characters only; PayHere shows it to the customer
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return "EV-" + Array.from(randomBytes(10), (b) => abc[b % abc.length]).join("");
}

/**
 * Creates the order (pending rows for a vendor or a sign-up draft) and starts the payment. Lines that
 * cost nothing are part of the order but never reach the gateway; an order that costs nothing in
 * total completes at once.
 */
export async function startCheckout(input: {
  owner: { vendorId: string } | { draftToken: string };
  lines: OrderLine[];
  payer: Payer;
  /** what the customer sees on PayHere's page */
  items: string;
}): Promise<CheckoutStart> {
  const svc = createServiceClient();
  const orderId = newOrderId();
  const total = input.lines.reduce((s, l) => s + l.amountLkr, 0);
  const gateway = total > 0 && !testPayments();
  const notifyUrl = PAYHERE_NOTIFY_URL || `${SITE_URL}/api/payhere/notify`;
  if (gateway) {
    if (!PAYHERE_MERCHANT_ID || !PAYHERE_MERCHANT_SECRET) throw new Error("PayHere is selected but PAYHERE_MERCHANT_ID or PAYHERE_MERCHANT_SECRET is not set");
    // PayHere refuses a notification URL it cannot reach ("Something went wrong" on its page)
    if (/^https?:\/\/(localhost|127\.|0\.0\.0\.0|\[::1\])/i.test(notifyUrl)) {
      throw new ActionError("PayHere cannot reach this computer. Set PAYHERE_NOTIFY_URL to a public tunnel to /api/payhere/notify (local development only).");
    }
  }
  const owner = "vendorId" in input.owner ? { vendor_id: input.owner.vendorId } : { draft_token: input.owner.draftToken };
  const { error } = await svc.from("payments").insert(
    input.lines.map((l) => ({
      ...owner,
      order_id: orderId,
      plan_id: l.planId,
      purpose: l.purpose,
      amount_lkr: l.amountLkr,
      provider: l.amountLkr === 0 ? "free" : gateway ? "payhere" : "dummy",
      status: "pending",
    })),
  );
  if (error) throw error;

  if (!gateway) {
    await fulfilOrder(orderId, { method: total > 0 ? TEST_METHOD : "Free offer", providerRef: "TEST-" + orderId });
    return { orderId };
  }

  const [first, ...rest] = input.payer.name.trim().split(/\s+/);
  const amount = payhereAmount(total);
  const fields: Record<string, string> = {
    merchant_id: PAYHERE_MERCHANT_ID,
    return_url: `${SITE_URL}/pay/return?order=${orderId}`,
    cancel_url: `${SITE_URL}/pay/cancel?order=${orderId}`,
    notify_url: notifyUrl,
    order_id: orderId,
    items: input.items.slice(0, 100),
    currency: "LKR",
    amount,
    first_name: first || input.payer.name,
    last_name: rest.join(" ") || first || input.payer.name,
    email: input.payer.email,
    phone: input.payer.phone,
    address: input.payer.address,
    city: input.payer.city,
    country: "Sri Lanka",
    hash: checkoutHash(PAYHERE_MERCHANT_ID, orderId, amount, "LKR", PAYHERE_MERCHANT_SECRET),
  };
  return {
    orderId,
    redirect: { action: PAYHERE_MODE === "live" ? "https://www.payhere.lk/pay/checkout" : "https://sandbox.payhere.lk/pay/checkout", fields },
  };
}

/**
 * Marks an order's pending rows succeeded and applies what was bought: a vendor's listing is extended
 * from the end of the current period, a profile video is booked, and the receipt is emailed. A sign-up
 * order only gets its listing period here; completeSignup() creates the vendor from it. Safe to call
 * twice: only rows still pending change, so the second call does nothing.
 */
export async function fulfilOrder(orderId: string, info: { method: string; providerRef?: string | null; gatewayPaymentId?: string | null; raw?: Json }) {
  const svc = createServiceClient();
  const { data: rows, error } = await svc
    .from("payments")
    .update({
      status: "succeeded",
      paid_at: new Date().toISOString(),
      method: info.method,
      provider_ref: info.providerRef ?? info.gatewayPaymentId ?? null,
      gateway_payment_id: info.gatewayPaymentId ?? null,
      raw_notify: info.raw ?? null,
    })
    .eq("order_id", orderId)
    .eq("status", "pending")
    .select("*");
  if (error) throw error;
  if (!rows?.length) return false;

  const catalog = await getCatalog();
  const listing = rows.find((r) => r.purpose === "listing");
  const video = rows.find((r) => r.purpose === "profile_video");
  const plan = listing ? catalog.plans.find((p) => p.id === listing.plan_id) : undefined;

  // a sign-up: only the listing period, counted from now
  if (!rows[0].vendor_id) {
    if (listing && plan) {
      const period = nextPeriod(null, plan.periodMonths);
      await svc.from("payments").update({ period_start: period.start, period_end: period.end }).eq("id", listing.id);
    }
    return true;
  }

  const { data: v } = await svc.from("vendors").select("id, username, display_name, email, listing_paid_until").eq("id", rows[0].vendor_id).single();
  if (!v) return true;
  let periodText = "";
  if (listing && plan) {
    const period = nextPeriod(v.listing_paid_until, plan.periodMonths);
    await svc.from("payments").update({ period_start: period.start, period_end: period.end }).eq("id", listing.id);
    await svc.from("vendors").update({ listing_paid_until: period.end }).eq("id", v.id);
    await expireVendor(v.id, v.username);
    periodText = formatDay(period.start) + " to " + formatDay(period.end);
  }
  if (video) {
    const { data: existing } = await svc.from("profile_videos").select("id").eq("vendor_id", v.id).maybeSingle();
    if (!existing) await svc.from("profile_videos").insert({ vendor_id: v.id, payment_id: video.id, source: "dashboard", amount_lkr: video.amount_lkr });
  }
  await sendEmail({
    to: v.email,
    template: "payment_receipt",
    vendorId: v.id,
    data: {
      name: v.display_name,
      amount: listing ? formatLkr(listing.amount_lkr) : "",
      plan: plan?.name ?? "",
      period: periodText,
      ...(video ? { video: formatLkr(video.amount_lkr) } : {}),
      ...(listing && video ? { total: formatLkr(listing.amount_lkr + video.amount_lkr) } : {}),
      reference: orderId,
      paid_on: formatDay(new Date().toISOString()),
      method: info.method,
    },
  }).catch((e) => console.error(e));
  return true;
}

/** Ends an order that did not go through (cancelled on PayHere's page, declined, or never confirmed). */
export async function closeOrder(orderId: string, status: "failed" | "cancelled", note?: string, raw?: Json) {
  const svc = createServiceClient();
  const { error } = await svc
    .from("payments")
    .update({ status, ...(note ? { note } : {}), ...(raw ? { raw_notify: raw } : {}) })
    .eq("order_id", orderId)
    .eq("status", "pending");
  if (error) throw error;
}

/** The order's overall state for the return page: succeeded only when every row has. */
export function orderState(rows: { status: string }[]): "succeeded" | "pending" | "failed" | "cancelled" | "missing" {
  if (!rows.length) return "missing";
  if (rows.every((r) => r.status === "succeeded" || r.status === "refunded")) return "succeeded";
  if (rows.some((r) => r.status === "pending")) return "pending";
  return rows.some((r) => r.status === "cancelled") ? "cancelled" : "failed";
}

/** The listing period that a payment made now buys, continuing from any unexpired period. */
export function nextPeriod(paidUntil: string | null, months: number, now = new Date()) {
  const start = paidUntil && new Date(paidUntil) > now ? new Date(paidUntil) : now;
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + months);
  return { start: start.toISOString(), end: end.toISOString() };
}
