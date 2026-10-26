"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminSavePlan } from "@/app/actions/admin";
import { Alert, useAction } from "@/components/ui/form";
import type { Plan } from "@/lib/catalog-types";

/** Price, period, promotional price and promotion end for every plan and the profile video add-on. */
export default function PlansEditor({ plans }: { plans: Plan[] }) {
  return (
    <div className="tbl-wrap">
      <table className="tbl">
        <thead>
          <tr>
            <th>Plan</th>
            <th>Price (LKR)</th>
            <th>Period</th>
            <th>Promotional price (LKR)</th>
            <th>Promotion ends</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {plans.map((p) => (
            <PlanRow key={p.id} plan={p} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PlanRow({ plan }: { plan: Plan }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  const [v, setV] = useState({
    amount: String(plan.amountLkr),
    period: String(plan.periodMonths),
    promoAmount: plan.promoAmountLkr == null ? "" : String(plan.promoAmountLkr),
    promoUntil: plan.promoUntil ?? "",
  });
  const addon = plan.kind === "addon";
  return (
    <tr>
      <td>
        <strong>{plan.name}</strong>
        <div className="small muted">{addon ? "Add-on" : "Listing plan"}</div>
        {addon && Number(v.amount) === 0 && !v.promoAmount && <div className="small" style={{ color: "var(--warn)" }}>Set a price to offer it at sign-up.</div>}
      </td>
      <td>
        <input className="in in-sm" aria-label={plan.name + " price"} type="number" min={0} value={v.amount} onChange={(e) => setV({ ...v, amount: e.target.value })} style={{ width: 120 }} />
      </td>
      <td>
        {addon ? (
          <span className="muted">One time</span>
        ) : (
          <div className="suffix-in">
            <input className="in in-sm" aria-label={plan.name + " period"} type="number" min={1} max={60} value={v.period} onChange={(e) => setV({ ...v, period: e.target.value })} style={{ width: 72, flex: "none" }} />
            <span>months</span>
          </div>
        )}
      </td>
      <td>
        <input className="in in-sm" aria-label={plan.name + " promotional price"} type="number" min={0} value={v.promoAmount} placeholder="none" onChange={(e) => setV({ ...v, promoAmount: e.target.value })} style={{ width: 120 }} />
      </td>
      <td>
        <input className="in in-sm" aria-label={plan.name + " promotion ends"} type="date" value={v.promoUntil} onChange={(e) => setV({ ...v, promoUntil: e.target.value })} style={{ width: 170 }} />
      </td>
      <td>
        <button type="button" className="btn-s btn-sm" disabled={pending} onClick={() => run(() => adminSavePlan({ id: plan.id, ...v }), (r) => r.ok && router.refresh())}>
          Save
        </button>
        <Alert result={result} />
      </td>
    </tr>
  );
}
