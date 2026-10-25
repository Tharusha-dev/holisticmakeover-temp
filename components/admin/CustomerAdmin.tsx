"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminBlock, adminSetTier, adminUnblock } from "@/app/actions/discounts";
import { Alert, Field, useAction } from "@/components/ui/form";

type Block = { id: number; kind: string; value: string; reason: string; blocked_at: string };

/** Manual tier change (with a reason) and blocking the email or mobile from discounts. */
export default function CustomerAdmin({ email, mobile, override, blocks }: { email: string; mobile: string; override: string | null; blocks: Block[] }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  const [tier, setTier] = useState<"silver" | "gold" | "auto">((override as "silver" | "gold") ?? "auto");
  const [reason, setReason] = useState("");
  const [blockReason, setBlockReason] = useState("");
  const done = (r: { ok: boolean }) => {
    if (r.ok) {
      setReason("");
      setBlockReason("");
      router.refresh();
    }
  };
  const blocked = (kind: string) => blocks.find((b) => b.kind === kind);

  return (
    <div className="stack">
      <section className="panel stack">
        <h2>Change the tier by hand</h2>
        <div className="fm-row">
          <Field id="ca-tier" label="Tier">
            <select id="ca-tier" value={tier} onChange={(e) => setTier(e.target.value as typeof tier)}>
              <option value="auto">Automatic (from verified bookings)</option>
              <option value="silver">Silver</option>
              <option value="gold">Gold</option>
            </select>
          </Field>
          <Field id="ca-reason" label="Reason" hint={tier === "auto" ? "Not needed to go back to automatic." : "Required; it is logged."}>
            <input id="ca-reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
          </Field>
        </div>
        <div>
          <button type="button" className="btn-p" disabled={pending} onClick={() => run(() => adminSetTier({ email, mobile, tier, reason }), done)}>
            Save tier
          </button>
        </div>
      </section>

      <section className="panel stack">
        <h2>Block from discounts</h2>
        <p className="muted mt0">A blocked customer can still send booking requests but gets no discount at all, flash offers included.</p>
        <Field id="ca-breason" label="Reason" hint="Required; it is logged.">
          <input id="ca-breason" value={blockReason} maxLength={500} onChange={(e) => setBlockReason(e.target.value)} />
        </Field>
        {(["email", "mobile"] as const).map((kind) => {
          const b = blocked(kind);
          const value = kind === "email" ? email : mobile;
          return (
            <div key={kind} className="row-between">
              <span>
                <strong>{value}</strong>{" "}
                {b ? (
                  <span className="small">
                    <span className="badge b-disputed">Blocked</span> {b.reason}
                  </span>
                ) : (
                  <span className="small muted">not blocked</span>
                )}
              </span>
              {b ? (
                <button type="button" className="btn-s btn-sm" disabled={pending} onClick={() => run(() => adminUnblock(b.id), done)}>
                  Lift block
                </button>
              ) : (
                <button type="button" className="btn-d btn-sm" disabled={pending} onClick={() => run(() => adminBlock({ kind, value, reason: blockReason }), done)}>
                  Block this {kind}
                </button>
              )}
            </div>
          );
        })}
      </section>
      <Alert result={result} />
    </div>
  );
}
