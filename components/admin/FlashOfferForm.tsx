"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminCreateFlashOffer, adminEndFlashOffer } from "@/app/actions/discounts";
import { Alert, Field, useAction } from "@/components/ui/form";

/** Create a flash offer: vendors in the chosen groups are invited and choose their own % up to the maximum. */
export function FlashOfferForm({ maxPct }: { maxPct: number }) {
  const router = useRouter();
  const { pending, result, run } = useAction<{ id: string }>();
  const [f, setF] = useState({ name: "", starts: "", ends: "", max_pct: String(maxPct), groups: ["event_services", "event_prep"] as ("event_services" | "event_prep")[] });
  const toggle = (g: "event_services" | "event_prep") => setF({ ...f, groups: f.groups.includes(g) ? f.groups.filter((x) => x !== g) : [...f.groups, g] });
  return (
    <form
      className="panel fm hl-panel"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => adminCreateFlashOffer(f),
          (r) => {
            if (r.ok) {
              setF({ ...f, name: "", starts: "", ends: "" });
              router.refresh();
            }
          },
        );
      }}
    >
      <h2>Create a flash offer</h2>
      <div className="fm-row">
        <Field id="fo-name" label="Offer name" required>
          <input id="fo-name" value={f.name} maxLength={120} placeholder="11.11 Wedding Flash Day" onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field id="fo-max" label="Maximum discount" required hint={`Up to ${maxPct}%. Vendors choose their own %, up to this.`}>
          <div className="suffix-in">
            <input id="fo-max" type="number" min={1} max={maxPct} value={f.max_pct} onChange={(e) => setF({ ...f, max_pct: e.target.value })} />
            <span>%</span>
          </div>
        </Field>
      </div>
      <div className="fm-row">
        <Field id="fo-start" label="Starts (Sri Lanka time)" required hint="Vendors can join until the offer starts.">
          <input id="fo-start" type="datetime-local" value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value })} />
        </Field>
        <Field id="fo-end" label="Ends (Sri Lanka time)" required>
          <input id="fo-end" type="datetime-local" value={f.ends} min={f.starts} onChange={(e) => setF({ ...f, ends: e.target.value })} />
        </Field>
      </div>
      <fieldset className="fl">
        <legend className="lbl">Vendor groups that can join</legend>
        <div className="inline">
          <label className="f-opt">
            <input type="checkbox" checked={f.groups.includes("event_services")} onChange={() => toggle("event_services")} /> Event service vendors (includes event coordinators)
          </label>
          <label className="f-opt">
            <input type="checkbox" checked={f.groups.includes("event_prep")} onChange={() => toggle("event_prep")} /> Event prep vendors
          </label>
        </div>
      </fieldset>
      <Alert result={result} />
      <div>
        <button className="btn-p" disabled={pending}>
          Create and invite vendors
        </button>
      </div>
    </form>
  );
}

export function EndFlashButton({ id }: { id: string }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  return (
    <>
      <button
        type="button"
        className="btn-g"
        disabled={pending}
        onClick={() => {
          if (confirm("End this flash offer now? Requests sent from now on get the member discount only.")) run(() => adminEndFlashOffer(id), (r) => r.ok && router.refresh());
        }}
      >
        End early
      </button>
      {result && !result.ok && <Alert result={result} />}
    </>
  );
}
