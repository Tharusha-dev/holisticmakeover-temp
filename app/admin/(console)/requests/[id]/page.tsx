import Link from "next/link";
import { notFound } from "next/navigation";
import EmailLogTable from "@/components/admin/EmailLogTable";
import ResendBookingEmails from "@/components/admin/ResendBookingEmails";
import RemoveDiscount from "@/components/admin/RemoveDiscount";
import ReviewButtons from "@/components/admin/ReviewButtons";
import BookingActions from "@/components/vendor/BookingActions";
import RequestDetail from "@/components/vendor/RequestDetail";
import RequestFlags from "@/components/vendor/RequestFlags";
import { discountLabel } from "@/lib/discount-labels";
import { requireAdminPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function AdminRequestPage({ params }: PageProps<"/admin/requests/[id]">) {
  const { id } = await params;
  await requireAdminPage("/admin/requests/" + id);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const sb = await createClient();
  const [{ data: r }, { data: emails }] = await Promise.all([
    sb.from("booking_requests").select("*, locations(name, country), vendors(id, display_name, vendor_types(name))").eq("id", id).maybeSingle(),
    sb.from("email_log").select("id, to, template, subject, status, attempts, last_error, sent_at, created_at").eq("booking_request_id", id).order("created_at"),
  ]);
  if (!r) notFound();
  const v = r.vendors as unknown as { id: string; display_name: string; vendor_types: { name: string } };

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <div className="crumbs">
          <Link href="/admin/requests">Booking requests</Link> / {r.ref_no}
        </div>
        <h1>Request {r.ref_no}</h1>
        <p>
          To <Link href={`/admin/vendors/${v.id}`}>{v.display_name}</Link> ({v.vendor_types.name})
        </p>
      </div>
      <RequestFlags r={r} />
      <div className="req-grid">
        <section className="panel">
          <RequestDetail r={r as never} />
        </section>
        <section className="panel stack">
          <h2>Status</h2>
          {r.status === "disputed" && (
            <div className="stack">
              <p className="mt0 muted">This booking is waiting for your decision.</p>
              <ReviewButtons id={r.id} withNote />
            </div>
          )}
          <BookingActions id={r.id} status={r.status} discountPct={Number(r.discount_pct)} discountLabel={discountLabel(r)} vendorId={v.id} />
          {Number(r.discount_pct) > 0 && <RemoveDiscount id={r.id} />}
          <p className="small muted mt0">
            Customer: <Link href={`/admin/customers/${encodeURIComponent(r.customer_key ?? "")}`}>{r.customer_name}</Link>
          </p>
        </section>
      </div>
      <section className="panel stack">
        <div className="row-between">
          <h2>Emails</h2>
          <ResendBookingEmails requestId={r.id} />
        </div>
        <EmailLogTable rows={emails ?? []} />
      </section>
    </div>
  );
}
