import Link from "next/link";
import { notFound } from "next/navigation";
import RequestDetail from "@/components/vendor/RequestDetail";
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
        <p>A tentative request. Contact the customer to agree the details. If you accept, block that time in your availability.</p>
      </div>
      <section className="panel">
        <RequestDetail r={r as never} />
      </section>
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
