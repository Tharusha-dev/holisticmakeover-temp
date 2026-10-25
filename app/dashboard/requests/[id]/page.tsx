import Link from "next/link";
import { notFound } from "next/navigation";
import BookingActions from "@/components/vendor/BookingActions";
import RequestDetail from "@/components/vendor/RequestDetail";
import RequestFlags from "@/components/vendor/RequestFlags";
import { discountLabel } from "@/lib/discount-labels";
import { requireVendorPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function RequestPage({ params }: PageProps<"/dashboard/requests/[id]">) {
  const { id } = await params;
  const user = await requireVendorPage("/dashboard/requests/" + id);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sb = await createClient();
  const { data: r } = await sb.from("booking_requests").select("*, locations(name, country)").eq("id", id).eq("vendor_id", user.id).maybeSingle();
  if (!r) notFound();

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <div className="crumbs">
          <Link href="/dashboard/requests">Booking requests</Link> / {r.ref_no}
        </div>
        <h1>Request {r.ref_no}</h1>
        <p>A tentative request. Contact the customer to agree the details. When it is agreed, set it to Confirmed and enter your standard fee; the customer then confirms by email and the booking is verified.</p>
      </div>
      <RequestFlags r={r} />
      <div className="req-grid">
        <section className="panel">
          <RequestDetail r={r as never} />
        </section>
        <section className="panel">
          <h2>Update status</h2>
          <BookingActions id={r.id} status={r.status} discountPct={Number(r.discount_pct)} discountLabel={discountLabel(r)} />
          {r.status !== "pending" && r.status !== "confirmed" && r.status !== "verified" && r.status !== "disputed" && <p className="muted small">No further changes for this request.</p>}
          {r.status === "confirmed" && <p className="muted small">Waiting for the customer to confirm by email.</p>}
          {r.status === "disputed" && <p className="muted small">Our team is reviewing this booking.</p>}
        </section>
      </div>
      <div className="inline">
        <a className="btn-p" href={`mailto:${r.customer_email}?subject=${encodeURIComponent("Your booking request " + r.ref_no)}`}>
          Email the customer
        </a>
        <Link className="btn-s" href="/dashboard/availability">
          Block this time
        </Link>
      </div>
    </div>
  );
}
