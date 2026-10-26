"use client";

import { useState } from "react";
import { adminSaveDiscountSettings } from "@/app/actions/discounts";
import { Alert, Field, useAction } from "@/components/ui/form";

const GROUPS: [key: string, label: string][] = [
  ["event_services", "Event service vendors"],
  ["event_prep", "Event prep vendors"],
];

/** Every discount value and rule; nothing is hard-coded. */
export default function DiscountSettingsForm({ values, types }: { values: Record<string, string>; types: { key: string; name: string }[] }) {
  const [v, setV] = useState(values);
  const { pending, result, run } = useAction();
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const num = (k: string, label: string, hint?: string, suffix?: string) => (
    <Field id={"ds-" + k} label={label} hint={hint}>
      <div className="suffix-in">
        <input id={"ds-" + k} type="number" inputMode="decimal" min={0} step="any" value={v[k] ?? ""} onChange={set(k)} />
        {suffix && <span>{suffix}</span>}
      </div>
    </Field>
  );

  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(() => adminSaveDiscountSettings(v));
      }}
    >
      <section className="panel stack">
        <h2>Discount by tier and vendor group</h2>
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Tier</th>
                {GROUPS.map(([, l]) => (
                  <th key={l}>{l}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(["silver", "gold"] as const).map((t) => (
                <tr key={t}>
                  <td>
                    <strong>{t === "silver" ? "Silver (every customer)" : "Gold"}</strong>
                  </td>
                  {GROUPS.map(([g, l]) => (
                    <td key={g}>
                      <div className="suffix-in" style={{ maxWidth: 140 }}>
                        <input className="in in-sm" aria-label={`${t} ${l}`} type="number" inputMode="decimal" min={0} max={100} step="any" value={v[`discount_${t}_${g}`] ?? ""} onChange={set(`discount_${t}_${g}`)} />
                        <span>%</span>
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted mt0">Event coordinators are in the event service group. Vendor Support (academies and coaches) gets no member discount.</p>
      </section>

      <section className="panel stack hl-panel">
        <h2>Gold requirement</h2>
        <div className="fm-row">
          <Field id="ds-req" label="Must include a verified booking with">
            <select id="ds-req" value={v.gold_required_type ?? "venue"} onChange={set("gold_required_type")}>
              {types.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          {num("gold_other_bookings", "Plus other verified bookings (any vendors)")}
          {num("gold_window_months", "Within the last", "Event dates in this window count.", "months")}
        </div>
        <p className="small muted mt0">Bookings are matched by the customer&apos;s email and mobile together. Cancelled and unverified bookings never count.</p>
      </section>

      <section className="panel stack">
        <h2>Rules and limits</h2>
        <div className="fm-row">
          <Field id="ds-start" label="Discounts apply to requests sent from" hint="Leave empty to apply from now.">
            <input id="ds-start" type="date" value={v.discount_start_date ?? ""} onChange={set("discount_start_date")} />
          </Field>
          {num("flash_max_pct", "Maximum flash offer", "Never more than 40%.", "%")}
        </div>
        <div className="fm-row">
          <Field id="ds-bo" label="Maximum blackout days per vendor per year" hint="Leave empty for no limit.">
            <input id="ds-bo" type="number" min={1} max={366} placeholder="blank = no limit" value={v.blackout_max_days_per_year ?? ""} onChange={set("blackout_max_days_per_year")} />
          </Field>
          {num("tier_checks_per_hour", "Checks allowed per hour", "Per email + mobile and per device, on the booking form.")}
        </div>
        <div className="fm-row">
          {num("confirm_link_days", "Customer confirmation link lasts", "No answer by then sends the booking to review.", "days")}
          {num("confirm_reminder_day", "Send the one reminder on day")}
        </div>
      </section>

      <Alert result={result} />
      <div className="inline">
        <button className="btn-p" disabled={pending}>
          Save settings
        </button>
        <span className="small muted">Every change is logged with the admin&apos;s name and time.</span>
      </div>
    </form>
  );
}
