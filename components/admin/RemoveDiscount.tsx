"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminRemoveDiscount } from "@/app/actions/discounts";
import { Alert, useAction } from "@/components/ui/form";

/** Take the discount off a booking (for example one under review), with a reason that is logged. */
export default function RemoveDiscount({ id }: { id: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const { pending, result, run } = useAction();
  if (!open)
    return (
      <button type="button" className="btn-g" onClick={() => setOpen(true)}>
        Remove the discount
      </button>
    );
  return (
    <div className="stack" style={{ gap: 8 }}>
      <input className="in in-sm" aria-label="Reason" placeholder="Reason (logged)" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
      <div className="inline">
        <button type="button" className="btn-d btn-sm" disabled={pending || reason.trim().length < 3} onClick={() => run(() => adminRemoveDiscount({ id, reason }), (r) => r.ok && router.refresh())}>
          Remove discount
        </button>
        <button type="button" className="btn-g" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
      <Alert result={result} />
    </div>
  );
}
