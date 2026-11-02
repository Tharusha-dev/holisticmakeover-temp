"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { adminCreateFlashOffer, adminEndFlashOffer, adminSearchFlashVendors, type FlashVendorHit } from "@/app/actions/discounts";
import { Alert, ChipGroup, Field, useAction } from "@/components/ui/form";

type Group = "event_services" | "event_prep";
type Audience = "types" | "vendors" | "groups";
export type FlashType = { id: number; name: string; group: string };

const AUDIENCES: { value: Audience; label: string }[] = [
  { value: "types", label: "By vendor type" },
  { value: "vendors", label: "Specific vendors" },
  { value: "groups", label: "Every vendor in a group" },
];

/**
 * Create a flash offer. Nobody is invited by default: the admin picks vendor types, specific vendors,
 * or (as an explicit choice) every vendor in the groups. Invited vendors choose their own % up to the maximum.
 */
export function FlashOfferForm({ maxPct, types }: { maxPct: number; types: FlashType[] }) {
  const router = useRouter();
  const { pending, result, run } = useAction<{ id: string }>();
  const [f, setF] = useState({ name: "", starts: "", ends: "", max_pct: String(maxPct) });
  const [audience, setAudience] = useState<Audience>("types");
  const [typeIds, setTypeIds] = useState<string[]>([]);
  const [groups, setGroups] = useState<string[]>([]);
  const [picked, setPicked] = useState<FlashVendorHit[]>([]);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<FlashVendorHit[] | null>(null);

  // search as the admin types, once they pause
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    let live = true;
    const t = setTimeout(() => adminSearchFlashVendors(term).then((r) => live && setHits(r), () => live && setHits([])), 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);

  const add = (v: FlashVendorHit) => !picked.some((p) => p.id === v.id) && setPicked([...picked, v]);
  const shownHits = q.trim().length >= 2 ? hits?.filter((h) => !picked.some((p) => p.id === h.id)) : null;

  return (
    <form
      className="panel fm hl-panel"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            adminCreateFlashOffer({
              ...f,
              audience,
              groups: audience === "groups" ? (groups as Group[]) : [],
              type_ids: audience === "types" ? typeIds.map(Number) : [],
              vendor_ids: audience === "vendors" ? picked.map((p) => p.id) : [],
            }),
          (r) => {
            if (r.ok) {
              setF({ ...f, name: "", starts: "", ends: "" });
              setTypeIds([]);
              setGroups([]);
              setPicked([]);
              setQ("");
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
      <ChipGroup id="fo-aud" legend="Who to invite" multi={false} required options={AUDIENCES} value={[audience]} onChange={(v) => setAudience(v[0] as Audience)} />
      {audience === "types" && (
        <ChipGroup
          id="fo-types"
          legend="Vendor types"
          hint="Every vendor of the chosen types is invited."
          options={types.map((t) => ({ value: String(t.id), label: t.name, group: t.group }))}
          value={typeIds}
          onChange={setTypeIds}
        />
      )}
      {audience === "groups" && (
        <ChipGroup
          id="fo-groups"
          legend="Vendor groups"
          hint="Every vendor in the chosen groups is invited."
          options={[
            { value: "event_services", label: "Event service vendors (includes event coordinators)" },
            { value: "event_prep", label: "Event prep vendors" },
          ]}
          value={groups}
          onChange={setGroups}
        />
      )}
      {audience === "vendors" && (
        <div className="stack" style={{ gap: 10 }}>
          <Field id="fo-q" label="Find vendors" hint="Search by business name, email or username, then add them one by one.">
            <input id="fo-q" type="search" value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)} />
          </Field>
          {shownHits && (
            <div className="chips-in" aria-live="polite">
              {shownHits.length === 0 ? (
                <span className="small muted">No vendors match.</span>
              ) : (
                shownHits.map((h) => (
                  <button key={h.id} type="button" className="btn-s btn-sm" onClick={() => add(h)}>
                    + {h.name} <span className="muted">({h.type})</span>
                  </button>
                ))
              )}
            </div>
          )}
          <ChipGroup
            id="fo-picked"
            legend={`Invited vendors (${picked.length})`}
            hint={picked.length ? "Untick a vendor to remove them." : "Nobody added yet."}
            options={picked.map((p) => ({ value: p.id, label: `${p.name} (${p.type})` }))}
            value={picked.map((p) => p.id)}
            onChange={(ids) => setPicked(picked.filter((p) => ids.includes(p.id)))}
          />
        </div>
      )}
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
