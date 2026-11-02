"use client";

import { useRouter } from "next/navigation";
import { adminSetVerified } from "@/app/actions/admin";
import { confirmAction, useAction } from "@/components/ui/form";

/** One button: Unverified -> Verified, or back, after a confirmation. */
export default function VerifyButton({ vendorId, name, verified, small }: { vendorId: string; name: string; verified: boolean; small?: boolean }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  return (
    <>
      <button
        type="button"
        className={(verified ? "btn-s" : "btn-p") + (small ? " btn-sm" : "")}
        disabled={pending}
        onClick={() => {
          const msg = verified ? `Mark ${name} as unverified? The Verified badge is removed from their profile.` : `Verify ${name}? Customers will see the Verified badge on their profile.`;
          if (confirmAction(msg)) run(() => adminSetVerified(vendorId, !verified), (r) => r.ok && router.refresh());
        }}
      >
        {pending ? "Saving…" : verified ? "Mark Unverified" : "Verify"}
      </button>
      {result && !result.ok && <span className="err-text">{result.error}</span>}
    </>
  );
}
