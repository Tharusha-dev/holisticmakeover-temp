"use client";

import { respondToBooking } from "@/app/actions/bookings";
import { Alert, useAction } from "@/components/ui/form";

/** "Yes, I booked" / "No, I did not book" on the customer's confirmation page. */
export default function ConfirmBooking({ token, vendorName }: { token: string; vendorName: string }) {
  const { pending, result, run } = useAction<{ status: string }>();

  if (result?.ok) {
    const status = result.data?.status;
    return (
      <div className="alert ok" role="status">
        {status === "verified"
          ? `Thank you. Your booking with ${vendorName} is verified.`
          : status === "disputed"
            ? "Thank you. Our team will review this booking."
            : "Thank you. We have recorded your answer."}
      </div>
    );
  }

  return (
    <div className="stack">
      <Alert result={result} />
      <button type="button" className="btn-ok btn-block" disabled={pending} onClick={() => run(() => respondToBooking({ token, answer: "yes" }))}>
        Yes, I booked
      </button>
      <button type="button" className="btn-s btn-block" disabled={pending} onClick={() => run(() => respondToBooking({ token, answer: "no" }))}>
        No, I did not book
      </button>
      <p className="small muted mt0">Yes: the booking is verified. No: our team reviews it.</p>
    </div>
  );
}
