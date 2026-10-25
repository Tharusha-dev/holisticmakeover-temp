import type { Metadata } from "next";
import { Suspense } from "react";
import ConfirmBooking from "@/components/booking/ConfirmBooking";
import { SkForm } from "@/components/ui/Skeleton";
import { createServiceClient } from "@/lib/supabase/server";
import { formatRange } from "@/lib/time";

export const metadata: Metadata = { title: "Confirm your booking | eventvendors.lk", robots: { index: false } };

/** The customer's single-use Yes / No page, opened from the "Confirm my booking" email. No login. */
export default function ConfirmBookingPage(props: PageProps<"/b/confirm/[token]">) {
  return (
    <div className="wrap page">
      <div className="auth-wrap">
        <Suspense fallback={<div className="panel"><SkForm fields={2} /></div>}>
          <Body {...props} />
        </Suspense>
      </div>
    </div>
  );
}

async function Body({ params }: PageProps<"/b/confirm/[token]">) {
  const { token } = await params;
  const row = /^[0-9a-f]{48}$/.test(token)
    ? (
        await createServiceClient()
          .from("booking_tokens")
          .select("expires_at, used_at, booking_requests(ref_no, status, customer_response, starts_at, ends_at, location_detail, vendors(display_name), locations(name))")
          .eq("token", token)
          .maybeSingle()
      ).data
    : null;
  const r = row?.booking_requests as unknown as {
    ref_no: string;
    status: string;
    customer_response: string | null;
    starts_at: string;
    ends_at: string;
    location_detail: string | null;
    vendors: { display_name: string };
    locations: { name: string };
  } | null;

  if (!row || !r) {
    return (
      <div className="panel">
        <h1 className="mt0">Link not found</h1>
        <p className="muted">This confirmation link is not valid. Check that you opened the whole link from the email.</p>
      </div>
    );
  }

  const when = formatRange(r.starts_at, r.ends_at) + " · " + r.locations.name + (r.location_detail ? ", " + r.location_detail : "");
  const closed = row.used_at
    ? r.customer_response === "yes"
      ? "You already confirmed this booking. Thank you."
      : r.customer_response === "no"
        ? "You told us you did not book. Our team is reviewing it."
        : "This booking can no longer be confirmed."
    : new Date(row.expires_at) < new Date()
      ? "This link has expired. Our team will review the booking."
      : r.status !== "confirmed"
        ? "This booking can no longer be confirmed."
        : null;

  return (
    <div className="panel stack">
      <h1 className="mt0">Did you book {r.vendors.display_name}?</h1>
      <div className="alert info">
        {when}
        <div className="small">Booking ID {r.ref_no}</div>
      </div>
      {closed ? <p className="mt0">{closed}</p> : <ConfirmBooking token={token} vendorName={r.vendors.display_name} />}
    </div>
  );
}
