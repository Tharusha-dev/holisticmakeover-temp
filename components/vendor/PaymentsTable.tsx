import { formatLkr } from "@/lib/catalog-types";
import { formatDay } from "@/lib/time";

type Row = { id: string; amount_lkr: number; provider: string; status: string; period_start: string | null; period_end: string | null; created_at: string; note?: string | null };

const PROVIDERS: Record<string, string> = { dummy: "Test payment", manual: "Recorded by admin", free: "Free offer", payhere: "PayHere" };

export default function PaymentsTable({ rows }: { rows: Row[] }) {
  if (!rows.length) return <div className="empty-s">No payments yet.</div>;
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Date</th>
            <th>Reference</th>
            <th className="tnum">Amount</th>
            <th>Method</th>
            <th>Status</th>
            <th>Period</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td className="nowrap">{formatDay(p.created_at)}</td>
              <td className="code">{p.id.slice(0, 8).toUpperCase()}</td>
              <td className="tnum">{formatLkr(p.amount_lkr)}</td>
              <td>
                {PROVIDERS[p.provider] ?? p.provider}
                {p.note && <div className="small muted">{p.note}</div>}
              </td>
              <td>{p.status}</td>
              <td className="nowrap small">{p.period_start && p.period_end ? `${formatDay(p.period_start)} – ${formatDay(p.period_end)}` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
