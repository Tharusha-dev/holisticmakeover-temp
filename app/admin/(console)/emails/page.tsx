import Link from "next/link";
import EmailLogTable from "@/components/admin/EmailLogTable";
import { requireAdminPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Every email the app sent, with delivery status. Failed sends are retried 3 times with back-off. */
export default async function EmailLogPage({ searchParams }: PageProps<"/admin/emails">) {
  await requireAdminPage("/admin/emails");
  const status = one((await searchParams).status);
  const sb = await createClient();
  let q = sb.from("email_log").select("id, to, template, subject, status, attempts, last_error, sent_at, created_at").order("created_at", { ascending: false }).limit(200);
  if (["sent", "failed", "queued", "skipped"].includes(status)) q = q.eq("status", status);
  const { data } = await q;
  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Email log</h1>
        <p>The latest 200 emails. “Skipped” means the email was only logged because RESEND_API_KEY is not set.</p>
      </div>
      <nav className="search-top">
        {["", "failed", "queued", "sent", "skipped"].map((s) => (
          <Link key={s} href={s ? `/admin/emails?status=${s}` : "/admin/emails"} aria-current={status === s ? "page" : undefined}>
            {s ? s[0].toUpperCase() + s.slice(1) : "All"}
          </Link>
        ))}
      </nav>
      <EmailLogTable rows={data ?? []} />
    </div>
  );
}
