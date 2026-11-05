"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminMarkRefunded } from "@/app/actions/admin";
import { useAction } from "@/components/ui/form";

/** Records a refund already made in the PayHere merchant portal, with a note (e.g. its refund number). */
export default function MarkRefunded({ paymentId }: { paymentId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const { pending, result, run } = useAction();
  if (!open) {
    return (
      <button type="button" className="btn-g btn-sm" onClick={() => setOpen(true)}>
        Mark refunded
      </button>
    );
  }
  return (
    <form
      className="stack"
      style={{ gap: 6, minWidth: 220 }}
      onSubmit={(e) => {
        e.preventDefault();
        run(() => adminMarkRefunded(paymentId, note), (r) => r.ok && router.refresh());
      }}
    >
      <input className="in in-sm" aria-label="Refund note" placeholder="Refund note, e.g. PayHere refund no." value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
      <span className="inline" style={{ gap: 4 }}>
        <button className="btn-s btn-sm" disabled={pending}>
          {pending ? "Saving…" : "Save"}
        </button>
        <button type="button" className="btn-g btn-sm" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </span>
      {result && !result.ok && <span className="err-text">{result.error}</span>}
    </form>
  );
}
