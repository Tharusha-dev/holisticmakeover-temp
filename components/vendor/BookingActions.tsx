"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { setBookingStatus } from "@/app/actions/bookings";
import { Alert, Field, useAction } from "@/components/ui/form";
import { formatLkr } from "@/lib/catalog-types";

type Props = {
  id: string;
  status: string;
  discountPct: number;
  discountLabel: string;
  /** set when the admin acts from the console */
  vendorId?: string;
};

/**
 * Update status on a request: Pending -> Confirmed (standard fee, discount filled in, booking value
 * calculated; saving emails the customer the Yes / No link) or Declined; a confirmed booking can be cancelled.
 */
export default function BookingActions({ id, status, discountPct, discountLabel, vendorId }: Props) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  const [choice, setChoice] = useState<"" | "confirmed" | "declined">("");
  const [fee, setFee] = useState("");
  const feeN = Number(fee.replace(/[,\s]/g, ""));
  const value = Number.isFinite(feeN) && feeN > 0 ? Math.round((feeN * (100 - discountPct)) / 100) : null;
  const refresh = (r: { ok: boolean }) => r.ok && router.refresh();

  if (status === "pending") {
    return (
      <div className="stack">
        <Field id="ba-status" label="Update status">
          <select id="ba-status" value={choice} onChange={(e) => setChoice(e.target.value as typeof choice)}>
            <option value="">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="declined">Declined</option>
          </select>
        </Field>
        {choice === "confirmed" && (
          <form
            className="stack panel-inset"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => setBookingStatus({ id, status: "confirmed", fee: feeN }, vendorId), refresh);
            }}
          >
            <h3 className="mt0">Confirm booking</h3>
            <Field id="ba-fee" label="Standard fee (LKR)" required error={!result?.ok ? result?.fields?.fee : undefined}>
              <input id="ba-fee" inputMode="numeric" required value={fee} onChange={(e) => setFee(e.target.value)} placeholder="80,000" />
            </Field>
            <Field id="ba-disc" label="Discount applied">
              <input id="ba-disc" readOnly value={discountLabel} />
            </Field>
            <Field id="ba-val" label="Booking value after discount">
              <input id="ba-val" readOnly value={value === null ? "Fee less discount" : formatLkr(value)} />
            </Field>
            <button className="btn-p" disabled={pending || value === null}>
              Save and send to customer
            </button>
            <p className="small muted mt0">The customer gets an email to confirm they booked you. When they do, the booking is verified.</p>
          </form>
        )}
        {choice === "declined" && (
          <button type="button" className="btn-d" disabled={pending} onClick={() => run(() => setBookingStatus({ id, status: "declined" }, vendorId), refresh)}>
            Decline and tell the customer
          </button>
        )}
        <Alert result={result} />
      </div>
    );
  }

  if (status === "confirmed" || status === "verified" || status === "disputed") {
    return (
      <div className="stack">
        <Alert result={result} />
        <button
          type="button"
          className="btn-d btn-sm"
          disabled={pending}
          onClick={() => {
            if (confirm("Mark this booking as cancelled? A cancelled booking does not count toward the customer's membership.")) {
              run(() => setBookingStatus({ id, status: "cancelled" }, vendorId), refresh);
            }
          }}
        >
          Mark as cancelled
        </button>
      </div>
    );
  }

  return null;
}
