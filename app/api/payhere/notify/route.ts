import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { adminRecipients, sendEmail } from "@/lib/email/send";
import { SITE_URL } from "@/lib/env";
import { methodLabel, notifySignature, PAYHERE_STATUS, payhereAmount } from "@/lib/payhere";
import { closeOrder, fulfilOrder } from "@/lib/payments";
import { PAYHERE_MERCHANT_ID, PAYHERE_MERCHANT_SECRET } from "@/lib/server-env";
import type { Json } from "@/lib/supabase/database.types";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * PayHere's server-to-server payment notification (notify_url). Nothing changes unless the signature,
 * merchant, currency and amount all match the pending order. Always answers 200 once the message is
 * understood, so PayHere does not keep resending; repeats are harmless because only pending rows change.
 */
export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const f = (k: string) => String(form?.get(k) ?? "");
  const orderId = f("order_id");
  const status = f("status_code");
  // the card number arrives masked; keep it out of the stored copy all the same
  const raw = Object.fromEntries([...(form?.entries() ?? [])].filter(([k]) => k !== "card_no").map(([k, v]) => [k, String(v)])) as Json;

  if (!PAYHERE_MERCHANT_ID || !PAYHERE_MERCHANT_SECRET) {
    console.error("payhere notify: PAYHERE_MERCHANT_ID or PAYHERE_MERCHANT_SECRET is not set");
    return NextResponse.json({ error: "not configured" }, { status: 503 });
  }
  const expected = notifySignature(PAYHERE_MERCHANT_ID, orderId, f("payhere_amount"), f("payhere_currency"), status, PAYHERE_MERCHANT_SECRET);
  const given = Buffer.from(f("md5sig").toUpperCase());
  if (given.length !== expected.length || !timingSafeEqual(given, Buffer.from(expected)) || f("merchant_id") !== PAYHERE_MERCHANT_ID) {
    console.error("payhere notify: bad signature", { orderId });
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }

  const svc = createServiceClient();
  const { data: rows } = await svc.from("payments").select("id, status, amount_lkr, vendor_id").eq("order_id", orderId);
  if (!rows?.length) {
    console.error("payhere notify: unknown order", { orderId });
    return NextResponse.json({ error: "unknown order" }, { status: 404 });
  }
  const total = rows.reduce((s, r) => s + r.amount_lkr, 0);

  if (status === PAYHERE_STATUS.success) {
    if (f("payhere_currency") !== "LKR" || f("payhere_amount") !== payhereAmount(total)) {
      // paid, but not what we asked for: leave the order alone and tell the admin
      console.error("payhere notify: amount mismatch", { orderId, amount: f("payhere_amount"), expected: payhereAmount(total) });
      await alertAdmin(orderId, `Paid ${f("payhere_currency")} ${f("payhere_amount")}, expected LKR ${payhereAmount(total)}. Not applied.`);
      return NextResponse.json({ ok: true, applied: false });
    }
    await fulfilOrder(orderId, { method: methodLabel(f("method"), f("card_no")), gatewayPaymentId: f("payment_id") || null, raw });
  } else if (status === PAYHERE_STATUS.cancelled) {
    await closeOrder(orderId, "cancelled", f("status_message") || "Cancelled", raw);
  } else if (status === PAYHERE_STATUS.failed) {
    await closeOrder(orderId, "failed", f("status_message") || "Declined", raw);
  } else if (status === PAYHERE_STATUS.chargedback) {
    // the money went back to the card holder: record it and let the admin decide about the listing
    await svc.from("payments").update({ status: "refunded", note: "Chargeback reported by PayHere", raw_notify: raw }).eq("order_id", orderId).eq("status", "succeeded");
    await alertAdmin(orderId, "PayHere reported a chargeback. The payment is now marked refunded; the listing period was not changed.");
  }
  // status 0 (pending): nothing to do until the final notification
  return NextResponse.json({ ok: true });
}

async function alertAdmin(orderId: string, what: string) {
  for (const to of await adminRecipients()) {
    await sendEmail({ to, template: "payment_alert", data: { order_id: orderId, what, admin_url: SITE_URL + "/admin/plans" } }).catch((e) => console.error(e));
  }
}
