import "server-only";

/**
 * Payment gateway boundary. v1 uses the dummy provider, which succeeds at once. A real gateway
 * (PayHere or similar) returns a redirect instead and confirms the payment later through a webhook
 * that marks the payments row succeeded; nothing else in the sign-up flow changes.
 */
export interface PaymentProvider {
  key: "dummy" | "payhere";
  start(input: { amountLkr: number; reference: string; description: string; returnUrl: string }): Promise<
    { status: "succeeded"; providerRef: string } | { status: "redirect"; providerRef: string; redirectUrl: string }
  >;
}

const dummy: PaymentProvider = {
  key: "dummy",
  async start({ reference }) {
    return { status: "succeeded", providerRef: "DUMMY-" + reference };
  },
};

export function paymentProvider(): PaymentProvider {
  return dummy;
}

/** The listing period that a payment made now buys, continuing from any unexpired period. */
export function nextPeriod(paidUntil: string | null, months: number, now = new Date()) {
  const start = paidUntil && new Date(paidUntil) > now ? new Date(paidUntil) : now;
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + months);
  return { start: start.toISOString(), end: end.toISOString() };
}
