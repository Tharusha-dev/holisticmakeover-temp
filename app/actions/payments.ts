"use server";

import { ActionError, getSessionUser, run, type ActionResult } from "@/lib/auth";
import { closeOrder, orderState } from "@/lib/payments";
import { draftToken } from "@/lib/signup";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * The customer's side of a PayHere order: the return page polls its state and the cancel page closes
 * it. Only the sign-up draft or the vendor that owns the order (or the admin) may see it.
 */

export type OrderStatus = { state: ReturnType<typeof orderState>; next: string };

async function ownedOrder(orderId: string) {
  if (!/^EV-[A-Z0-9]{6,20}$/.test(String(orderId))) throw new ActionError("Payment not found.");
  const svc = createServiceClient();
  const { data: rows } = await svc.from("payments").select("status, vendor_id, draft_token").eq("order_id", orderId);
  if (!rows?.length) throw new ActionError("Payment not found.");
  const [user, token] = await Promise.all([getSessionUser(), draftToken()]);
  const r = rows[0];
  const mine = (!!token && r.draft_token === token) || (!!user && (user.isAdmin || r.vendor_id === user.id));
  if (!mine) throw new ActionError("Payment not found.");
  // a sign-up goes on to the password step; a vendor back to the account page
  return { rows, next: r.vendor_id ? "/dashboard/account" : "/join" };
}

export async function checkOrder(orderId: string): Promise<ActionResult<OrderStatus>> {
  return run(async () => {
    const { rows, next } = await ownedOrder(orderId);
    return { ok: true, data: { state: orderState(rows), next } };
  });
}

/** PayHere's cancel_url: the customer left the checkout without paying. */
export async function cancelOrder(orderId: string): Promise<ActionResult<OrderStatus>> {
  return run(async () => {
    const { next } = await ownedOrder(orderId);
    await closeOrder(orderId, "cancelled", "Cancelled on the payment page");
    const { rows } = await ownedOrder(orderId);
    return { ok: true, data: { state: orderState(rows), next } };
  });
}
