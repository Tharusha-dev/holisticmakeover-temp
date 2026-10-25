"use client";

import { useRouter } from "next/navigation";
import { adminSetVerified } from "@/app/actions/admin";
import { useAction } from "@/components/ui/form";

/** One button: Unverified -> Verified, or back. */
export default function VerifyButton({ vendorId, verified, small }: { vendorId: string; verified: boolean; small?: boolean }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  return (
    <>
      <button
        type="button"
        className={(verified ? "btn-s" : "btn-p") + (small ? " btn-sm" : "")}
        disabled={pending}
        onClick={() => run(() => adminSetVerified(vendorId, !verified), (r) => r.ok && router.refresh())}
      >
        {pending ? "Saving…" : verified ? "Mark Unverified" : "Verify"}
      </button>
      {result && !result.ok && <span className="err-text">{result.error}</span>}
    </>
  );
}
