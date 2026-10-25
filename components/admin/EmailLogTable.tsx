"use client";

import { useRouter } from "next/navigation";
import { adminRetryEmail } from "@/app/actions/admin";
import { Alert, useAction } from "@/components/ui/form";
import { formatStamp } from "@/lib/time";

type Row = { id: string; to: string; template: string; subject: string; status: string; attempts: number; last_error: string | null; sent_at: string | null; created_at: string };

const STATUS_CLS: Record<string, string> = { sent: "v", skipped: "n", queued: "u", failed: "s-expired" };

/** Delivery status per email, with a manual retry. */
export default function EmailLogTable({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  if (!rows.length) return <div className="empty-s">No emails.</div>;
  return (
    <div className="stack">
      <Alert result={result} />
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>To</th>
              <th>Email</th>
              <th>Status</th>
              <th className="tnum">Tries</th>
              <th>When</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => (
              <tr key={e.id}>
                <td style={{ overflowWrap: "anywhere" }}>{e.to}</td>
                <td>
                  {e.subject}
                  <div className="small muted">{e.template}</div>
                  {e.last_error && <div className="small err-text">{e.last_error}</div>}
                </td>
                <td>
                  <span className={"badge " + (STATUS_CLS[e.status] ?? "n")}>{e.status}</span>
                </td>
                <td className="tnum">{e.attempts}</td>
                <td className="nowrap small">{formatStamp(e.sent_at ?? e.created_at)}</td>
                <td>
                  {(e.status === "failed" || e.status === "queued") && (
                    <button type="button" className="btn-s btn-sm" disabled={pending} onClick={() => run(() => adminRetryEmail(e.id), () => router.refresh())}>
                      Retry
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
