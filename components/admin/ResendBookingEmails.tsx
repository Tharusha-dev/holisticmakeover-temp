"use client";

import { useRouter } from "next/navigation";
import { adminResendBookingEmails } from "@/app/actions/admin";
import { Alert, confirmAction, useAction } from "@/components/ui/form";

export default function ResendBookingEmails({ requestId }: { requestId: string }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  return (
    <div className="inline">
      <button
        type="button"
        className="btn-s btn-sm"
        disabled={pending}
        onClick={() => {
          if (confirmAction("Send all three emails again (vendor, admin list and customer)?")) run(() => adminResendBookingEmails(requestId), () => router.refresh());
        }}
      >
        {pending ? "Sending…" : "Resend all emails"}
      </button>
      <Alert result={result} />
    </div>
  );
}
