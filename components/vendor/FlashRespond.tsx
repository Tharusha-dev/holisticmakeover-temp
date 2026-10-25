"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { respondToFlashOffer } from "@/app/actions/vendor";
import { Alert, useAction } from "@/components/ui/form";

/** "Your flash discount", Join flash offer, Skip. */
export default function FlashRespond({ offerId, maxPct, current }: { offerId: string; maxPct: number; current: { status: string; pct: number | null } }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  const options = Array.from({ length: Math.floor(maxPct) }, (_, i) => i + 1).reverse();
  const [pct, setPct] = useState(String(current.pct ?? Math.floor(maxPct)));
  const done = (r: { ok: boolean }) => r.ok && router.refresh();
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="flash-row">
        <label className="fl" style={{ margin: 0 }}>
          <span className="lbl">Your flash discount</span>
          <select value={pct} onChange={(e) => setPct(e.target.value)} disabled={pending}>
            {options.map((n) => (
              <option key={n} value={n}>
                {n}%
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="btn-p" disabled={pending} onClick={() => run(() => respondToFlashOffer({ offerId, join: true, pct: Number(pct) }), done)}>
          {current.status === "joined" ? "Update my discount" : "Join flash offer"}
        </button>
        <button type="button" className="btn-s" disabled={pending || current.status === "skipped"} onClick={() => run(() => respondToFlashOffer({ offerId, join: false }), done)}>
          Skip
        </button>
      </div>
      <Alert result={result} />
    </div>
  );
}
