"use client";

import { useRouter } from "next/navigation";
import { adminResendInvite } from "@/app/actions/admin";
import { Alert, useAction } from "@/components/ui/form";

export default function ResendInvite({ vendorId }: { vendorId: string }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div>
        <button type="button" className="btn-s" disabled={pending} onClick={() => run(() => adminResendInvite(vendorId), (r) => r.ok && router.refresh())}>
          Resend invite
        </button>
      </div>
      <Alert result={result} />
    </div>
  );
}
