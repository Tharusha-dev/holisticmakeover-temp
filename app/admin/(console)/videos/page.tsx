import Link from "next/link";
import VideoStatus from "@/components/admin/VideoStatus";
import { requireAdminPage } from "@/lib/auth";
import { formatLkr } from "@/lib/catalog-types";
import { createClient } from "@/lib/supabase/server";
import { formatDay, formatStamp } from "@/lib/time";

const SOURCE: Record<string, string> = { signup: "At sign-up", dashboard: "From the dashboard", admin: "Added by the admin" };

/** Vendors who bought the one-time profile video, and whether it has been delivered. */
export default async function VideosPage({ searchParams }: PageProps<"/admin/videos">) {
  await requireAdminPage("/admin/videos");
  const sp = await searchParams;
  const status = sp.status === "delivered" || sp.status === "not_delivered" ? sp.status : "";
  const sb = await createClient();
  let q = sb.from("profile_videos").select("id, status, source, amount_lkr, created_at, delivered_at, vendors(id, display_name, email, phone, vendor_types(name))").order("created_at", { ascending: false });
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw error;

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Profile videos</h1>
        <p>Vendors who have registered for the one-time profile video. Change the status when the video is delivered.</p>
      </div>
      <nav className="pill-row" aria-label="Status">
        <Link href="/admin/videos" aria-current={!status ? "page" : undefined}>
          All
        </Link>
        <Link href="/admin/videos?status=not_delivered" aria-current={status === "not_delivered" ? "page" : undefined}>
          Not delivered
        </Link>
        <Link href="/admin/videos?status=delivered" aria-current={status === "delivered" ? "page" : undefined}>
          Delivered
        </Link>
      </nav>
      {!data?.length ? (
        <div className="empty-s">No profile videos yet.</div>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Vendor</th>
                <th>Contact</th>
                <th>Registered</th>
                <th>Paid</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((r) => {
                const v = r.vendors as unknown as { id: string; display_name: string; email: string; phone: string; vendor_types: { name: string } };
                return (
                  <tr key={r.id}>
                    <td>
                      <Link href={`/admin/vendors/${v.id}`}>{v.display_name}</Link>
                      <div className="small muted">{v.vendor_types.name}</div>
                    </td>
                    <td className="small">
                      {v.email}
                      <div>{v.phone}</div>
                    </td>
                    <td className="small">
                      {formatDay(r.created_at)}
                      <div className="muted">{SOURCE[r.source] ?? r.source}</div>
                    </td>
                    <td className="nowrap">{formatLkr(r.amount_lkr)}</td>
                    <td>
                      <VideoStatus id={r.id} status={r.status} />
                      {r.delivered_at && <div className="small muted">{formatStamp(r.delivered_at)}</div>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
