"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminAddEmail, adminRemoveEmail, adminSaveSettings, adminTestEmail, adminToggleEmail } from "@/app/actions/admin";
import { Alert, confirmAction, Field, useAction } from "@/components/ui/form";
import type { ActionResult } from "@/lib/auth";

/** The admin email list: every active address receives each booking request. */
export function AdminEmails({ rows, fallback }: { rows: { id: string; email: string; active: boolean }[]; fallback: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const { pending, result, run } = useAction();
  const go = (fn: () => Promise<ActionResult>, after?: () => void) =>
    run(fn, (r) => {
      if (r.ok) {
        after?.();
        router.refresh();
      }
    });
  return (
    <section className="panel stack">
      <div>
        <h2>Admin notification emails</h2>
        <p className="lead2 mt0">
          These addresses receive every booking request. If the list has no active address, the admin login&#39;s own email
          {fallback ? ` (${fallback})` : ""} is used.
        </p>
      </div>
      {rows.length > 0 && (
        <ul className="slot-list">
          {rows.map((r) => (
            <li key={r.id}>
              <span style={r.active ? undefined : { opacity: 0.55 }}>
                {r.email} {!r.active && <span className="badge n">paused</span>}
              </span>
              <span className="inline" style={{ gap: 4 }}>
                <button type="button" className="btn-g btn-sm" disabled={pending} onClick={() => go(() => adminTestEmail(r.id))}>
                  Send test
                </button>
                <button type="button" className="btn-g btn-sm" disabled={pending} onClick={() => go(() => adminToggleEmail(r.id, !r.active))}>
                  {r.active ? "Pause" : "Resume"}
                </button>
                <button
                  type="button"
                  className="btn-g btn-sm"
                  disabled={pending}
                  onClick={() => confirmAction(`Remove ${r.email}?`) && go(() => adminRemoveEmail(r.id))}
                >
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <form
        className="fbar"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          go(() => adminAddEmail(email), () => setEmail(""));
        }}
      >
        <div className="fl" style={{ flexBasis: 280 }}>
          <label htmlFor="ae-new">Add an address</label>
          <input id="ae-new" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <button className="btn-p" disabled={pending || !email}>
          Add
        </button>
      </form>
      <Alert result={result} />
    </section>
  );
}

const FIELDS: [key: string, label: string, hint: string][] = [
  ["support_email", "Support email", "Reply-to address on customer emails."],
  ["booking_horizon_months", "Booking horizon (months)", "How far ahead customers can book."],
  ["rate_limit_email_per_hour", "Requests per customer email per hour", "Abuse protection."],
  ["rate_limit_ip_per_hour", "Requests per IP address per hour", "Abuse protection."],
  ["duplicate_window_minutes", "Duplicate window (minutes)", "Same email, vendor and date within this time is rejected."],
];

export function PlatformSettings({ values }: { values: Record<string, string> }) {
  const [v, setV] = useState(Object.fromEntries(FIELDS.map(([k]) => [k, values[k] ?? ""])));
  const { pending, result, run } = useAction();
  return (
    <form
      className="panel fm"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(() => adminSaveSettings(v));
      }}
    >
      <h2>Platform settings</h2>
      <div className="fm-row">
        {FIELDS.map(([k, label, hint]) => (
          <Field key={k} id={"st-" + k} label={label} hint={hint}>
            <input id={"st-" + k} type={k === "support_email" ? "email" : "number"} value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
          </Field>
        ))}
      </div>
      <Alert result={result} />
      <div>
        <button className="btn-p" disabled={pending}>
          Save settings
        </button>
      </div>
    </form>
  );
}
