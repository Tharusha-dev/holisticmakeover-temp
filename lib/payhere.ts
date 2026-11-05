import { createHash } from "node:crypto";

/**
 * PayHere's two signatures (support.payhere.lk › Checkout API). Kept free of "server-only" so the
 * end-to-end tests can sign notifications the same way; the secret itself only ever comes from the
 * server environment.
 */

const md5 = (s: string) => createHash("md5").update(s, "utf8").digest("hex").toUpperCase();

/** Amounts are sent and signed with two decimals and no thousands separator, e.g. "6000.00". */
export function payhereAmount(lkr: number) {
  return lkr.toFixed(2);
}

/** The checkout hash: md5(merchant_id + order_id + amount + currency + md5(secret)), upper case. */
export function checkoutHash(merchantId: string, orderId: string, amount: string, currency: string, secret: string) {
  return md5(merchantId + orderId + amount + currency + md5(secret));
}

/** The notification signature: md5(merchant_id + order_id + amount + currency + status_code + md5(secret)). */
export function notifySignature(merchantId: string, orderId: string, amount: string, currency: string, statusCode: string, secret: string) {
  return md5(merchantId + orderId + amount + currency + statusCode + md5(secret));
}

export const PAYHERE_STATUS = { success: "2", pending: "0", cancelled: "-1", failed: "-2", chargedback: "-3" } as const;

/** "VISA" + "************4564" -> "Visa ending 4564"; other methods by name. */
export function methodLabel(method: string | null | undefined, cardNo: string | null | undefined) {
  const names: Record<string, string> = { VISA: "Visa", MASTER: "Mastercard", AMEX: "American Express" };
  const m = String(method ?? "").toUpperCase();
  const name = names[m] ?? (m ? m.charAt(0) + m.slice(1).toLowerCase() : "PayHere");
  const last4 = String(cardNo ?? "").replace(/\D/g, "").slice(-4);
  return last4 ? `${name} ending ${last4}` : name;
}
