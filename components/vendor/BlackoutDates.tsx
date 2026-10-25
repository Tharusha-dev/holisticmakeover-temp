"use client";

import { useCallback, useEffect, useState } from "react";
import { addBlackout, listBlackouts, removeBlackout, type Blackout } from "@/app/actions/vendor";
import { Alert, Field, useAction } from "@/components/ui/form";
import { formatDate } from "@/lib/time";

/** Dashboard › Availability › Blackout dates: single dates or ranges, with an optional reason. */
export default function BlackoutDates({ vendorId }: { vendorId?: string }) {
  const [data, setData] = useState<{ list: Blackout[]; maxPerYear: number | null; today: string } | null>(null);
  const [form, setForm] = useState({ from: "", to: "", reason: "" });
  const { pending, result, run } = useAction();

  const load = useCallback(async () => {
    const r = await listBlackouts(vendorId);
    if (r.ok && r.data) setData(r.data);
  }, [vendorId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  return (
    <section className="panel stack">
      <div>
        <h2>Blackout dates</h2>
        <p className="muted mt0">
          Member discounts and flash offers do not apply on these dates. Bookings are still allowed at your standard fee. Shown on your public profile for the next 12 months.
          {data?.maxPerYear ? ` You can add up to ${data.maxPerYear} days a year.` : ""}
        </p>
      </div>

      {!data ? (
        <p className="muted">Loading…</p>
      ) : data.list.length ? (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Dates</th>
                <th>Reason</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.list.map((b) => (
                <tr key={b.id}>
                  <td className="nowrap">
                    <strong>{b.start_date === b.end_date ? formatDate(b.start_date) : `${formatDate(b.start_date)} to ${formatDate(b.end_date)}`}</strong>
                  </td>
                  <td>{b.reason || <span className="muted">—</span>}</td>
                  <td className="nowrap" style={{ textAlign: "right" }}>
                    <button type="button" className="btn-g" disabled={pending} onClick={() => run(() => removeBlackout(b.id, vendorId), (r) => r.ok && load())}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty-s">No blackout dates yet.</div>
      )}

      <form
        className="fm"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => addBlackout(form, vendorId),
            (r) => {
              if (r.ok) {
                setForm({ from: "", to: "", reason: "" });
                load();
              }
            },
          );
        }}
      >
        <div className="fm-row">
          <Field id="bo-from" label="From" required error={!result?.ok ? result?.fields?.from : undefined}>
            <input id="bo-from" type="date" min={data?.today} required value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} />
          </Field>
          <Field id="bo-to" label="To" hint="Leave empty for a single date." error={!result?.ok ? result?.fields?.to : undefined}>
            <input id="bo-to" type="date" min={form.from || data?.today} value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} />
          </Field>
        </div>
        <Field id="bo-reason" label="Reason" hint="Optional, shown on your profile.">
          <input id="bo-reason" type="text" maxLength={120} placeholder="For example: peak season" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        </Field>
        <Alert result={result} />
        <div>
          <button className="btn-p" disabled={pending || !form.from}>
            Add blackout dates
          </button>
        </div>
      </form>
    </section>
  );
}
