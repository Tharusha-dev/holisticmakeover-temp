"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { buyProfileVideo } from "@/app/actions/vendor";
import PayForm, { type BillingValues } from "@/components/payments/PayForm";

/** "Add a profile video": the one-time add-on, bought later from the dashboard. */
export default function BuyVideo({ amount, was, note, billing, testMode }: { amount: string; was?: string; note: string | null; billing: BillingValues; testMode: boolean }) {
  const router = useRouter();
  const [done, setDone] = useState<string | null>(null);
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
      {done ? (
        <div className="alert ok">{done}</div>
      ) : (
        <PayForm
          billing={billing}
          needsBilling
          testMode={testMode}
          label="Add a profile video"
          pay={(b) => buyProfileVideo(b)}
          onComplete={(r) => {
            setDone((r.ok && r.message) || "Thank you. Your profile video is booked.");
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
