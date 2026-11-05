"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Field, useAction } from "@/components/ui/form";
import type { ActionResult } from "@/lib/auth";
import type { CheckoutStart, GatewayRedirect } from "@/lib/payments";

export type BillingValues = { address: string; city: string };

/**
 * The pay button for every payment (sign-up, renewal, profile video). It asks for the billing address
 * and city PayHere needs, then either posts to PayHere's checkout or, for free and test payments,
 * reports the payment as complete straight away.
 */
export default function PayForm({
  billing,
  needsBilling,
  testMode,
  label,
  pay,
  onComplete,
  secondary,
}: {
  billing: BillingValues;
  /** false when nothing is charged (a free first period) */
  needsBilling: boolean;
  /** no gateway configured: say so, so nobody thinks a card was charged */
  testMode: boolean;
  label: string;
  pay: (billing: BillingValues) => Promise<ActionResult<CheckoutStart>>;
  onComplete: (r: ActionResult<CheckoutStart>) => void;
  secondary?: React.ReactNode;
}) {
  const [b, setB] = useState(billing);
  const [redirect, setRedirect] = useState<GatewayRedirect | null>(null);
  const { pending, result, run } = useAction<CheckoutStart>();
  const errors = result && !result.ok ? (result.fields ?? {}) : {};

  if (redirect) return <GatewayPost redirect={redirect} />;
  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => pay(b),
          (r) => {
            if (r.ok && r.data?.redirect) setRedirect(r.data.redirect);
            else if (r.ok) onComplete(r);
          },
        );
      }}
    >
      {needsBilling && (
        <div className="fm-row">
          <Field id="billing_address" label="Billing address" required error={errors.billing_address}>
            <input id="billing_address" autoComplete="street-address" maxLength={200} value={b.address} onChange={(e) => setB({ ...b, address: e.target.value })} />
          </Field>
          <Field id="billing_city" label="City" required error={errors.billing_city}>
            <input id="billing_city" autoComplete="address-level2" maxLength={80} value={b.city} onChange={(e) => setB({ ...b, city: e.target.value })} />
          </Field>
        </div>
      )}
      {needsBilling &&
        (testMode ? (
          <div className="alert info small">Test payment: the payment gateway is not connected yet, so this records a successful test payment. No card is charged.</div>
        ) : (
          <p className="small muted mt0">You pay securely on PayHere&apos;s page (Visa, Mastercard, Amex and more), then come back here.</p>
        ))}
      <Alert result={result} />
      <div className="inline">
        {secondary}
        <button className="btn-p" disabled={pending || !!result?.ok}>
          {pending ? "Processing…" : label}
        </button>
      </div>
    </form>
  );
}

/** Posts the signed order to PayHere's checkout (a top-level navigation, so its page opens in place). */
function GatewayPost({ redirect }: { redirect: GatewayRedirect }) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => form.current?.submit(), []);
  return (
    <div role="status" className="alert info">
      Taking you to PayHere to pay…
      <form ref={form} method="post" action={redirect.action} hidden>
        {Object.entries(redirect.fields).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <noscript>
          <button type="submit">Continue to PayHere</button>
        </noscript>
      </form>
    </div>
  );
}
