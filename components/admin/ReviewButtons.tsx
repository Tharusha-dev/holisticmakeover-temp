"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminReviewBooking } from "@/app/actions/bookings";
import { Alert, useAction } from "@/components/ui/form";

/** Verify / Not verified on a booking under review; the decision records the admin and the time. */
export default function ReviewButtons({ id, withNote }: { id: string; withNote?: boolean }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  const [note, setNote] = useState("");
  const decide = (verified: boolean) => run(() => adminReviewBooking({ id, verified, note }), (r) => r.ok && router.refresh());
  return (
    <div className="stack" style={{ gap: 8 }}>
      {withNote && <input className="in in-sm" aria-label="Note (optional)" placeholder="Note (optional)" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />}
      <div className="inline">
        <button type="button" className="btn-p btn-sm" disabled={pending} onClick={() => decide(true)}>
          Verify
        </button>
        <button type="button" className="btn-s btn-sm" disabled={pending} onClick={() => decide(false)}>
          Not verified
        </button>
      </div>
      {result && !result.ok && <Alert result={result} />}
    </div>
  );
}
