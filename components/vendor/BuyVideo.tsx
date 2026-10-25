"use client";

import { useRouter } from "next/navigation";
import { buyProfileVideo } from "@/app/actions/vendor";
import { Alert, useAction } from "@/components/ui/form";

/** "Add a profile video": the one-time add-on, bought later from the dashboard (test payment). */
export default function BuyVideo({ amount, was, note }: { amount: string; was?: string; note: string | null }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  return (
    <div className="stack">
      <div className="paybox">
        <div className="small muted">Profile video (one-time)</div>
        <div className="amt">
          {amount}
          {was && <span className="was">{was}</span>}
        </div>
        <div className="muted">{note || "We film a short video for your profile."}</div>
      </div>
      <div className="alert info small">Test payment: the payment gateway is not connected yet, so this records a successful test payment. No card is charged.</div>
      <Alert result={result} />
      <div>
        <button type="button" className="btn-p" disabled={pending || !!result?.ok} onClick={() => run(() => buyProfileVideo(), (r) => r.ok && router.refresh())}>
          {pending ? "Processing…" : "Add a profile video"}
        </button>
      </div>
    </div>
  );
}
