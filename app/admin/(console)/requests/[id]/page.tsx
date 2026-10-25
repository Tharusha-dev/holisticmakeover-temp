import Link from "next/link";
import { notFound } from "next/navigation";
import EmailLogTable from "@/components/admin/EmailLogTable";
import ResendBookingEmails from "@/components/admin/ResendBookingEmails";
import RequestDetail from "@/components/vendor/RequestDetail";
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
      <section className="panel">
        <RequestDetail r={r as never} />
      </section>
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
