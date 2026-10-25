"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  adminChangeType,
  adminExtendListing,
  adminRecordPayment,
  adminResendConfirmation,
  adminSendPasswordReset,
  adminSetSuspended,
  adminUpdateAccount,
} from "@/app/actions/admin";
import { Alert, confirmAction, Field, useAction } from "@/components/ui/form";
import type { ActionResult } from "@/lib/auth";
import type { Catalog } from "@/lib/catalog-types";
import UsernameField from "@/components/ui/UsernameField";

type V = {
  id: string;
  displayName: string;
  username: string;
  email: string;
  phone: string;
  suspended: boolean;
  emailConfirmed: boolean;
  vendorTypeId: number;
  paidUntilDate: string;
};

/** Suspend or restore, reset links, listing period, payments and type changes for one vendor. */
export function VendorActions({ v, catalog, planAmount }: { v: V; catalog: Catalog; planAmount: number }) {
  const router = useRouter();
  const { pending, result, run } = useAction();
  const [until, setUntil] = useState(v.paidUntilDate);
  const [amount, setAmount] = useState(String(planAmount));
  const [note, setNote] = useState("");
  const [typeId, setTypeId] = useState(String(v.vendorTypeId));
  const go = (fn: () => Promise<ActionResult>) => run(fn, (r) => r.ok && router.refresh());

  return (
    <div className="stack">
      <Alert result={result} />
      <section className="panel stack">
        <h2>Visibility and sign-in</h2>
        <div className="inline">
          <button
            type="button"
            className={v.suspended ? "btn-p" : "btn-d"}
            disabled={pending}
            onClick={() => {
              if (v.suspended || confirmAction("Suspend this vendor? They will be hidden from customers until restored.")) go(() => adminSetSuspended(v.id, !v.suspended));
            }}
          >
            {v.suspended ? "Restore (show to customers)" : "Suspend (hide from customers)"}
          </button>
          <button type="button" className="btn-s" disabled={pending} onClick={() => go(() => adminSendPasswordReset(v.id))}>
            Send password reset link
          </button>
          {!v.emailConfirmed && (
            <button type="button" className="btn-s" disabled={pending} onClick={() => go(() => adminResendConfirmation(v.id))}>
              Resend confirmation email
            </button>
          )}
        </div>
      </section>

      <section className="panel stack">
        <h2>Listing period</h2>
        <div className="fm-row">
          <Field id="ad-until" label="Paid until (end of this day)">
            <input id="ad-until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} />
          </Field>
          <div className="fl" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn-s" disabled={pending || !until} onClick={() => go(() => adminExtendListing(v.id, until))}>
              Set listing period
            </button>
          </div>
        </div>
        <h3 style={{ fontSize: "1rem", margin: "8px 0 0" }}>Mark a payment as received</h3>
        <p className="small muted mt0">Records the payment and extends the listing by one period from the current end date.</p>
        <div className="fm-row">
          <Field id="ad-amt" label="Amount (LKR)">
            <input id="ad-amt" type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field id="ad-note" label="Note (optional)">
            <input id="ad-note" type="text" maxLength={300} placeholder="For example, bank transfer ref." value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        <div>
          <button type="button" className="btn-s" disabled={pending} onClick={() => go(() => adminRecordPayment(v.id, { amount: Number(amount), note }))}>
            Record payment
          </button>
        </div>
      </section>

      <section className="panel stack">
        <h2>Category and type</h2>
        <p className="small muted mt0">Only the admin can change these. Answers that do not apply to the new type are removed, and the plan follows the type.</p>
        <div className="fm-row">
          <Field id="ad-type" label="Vendor type">
            <select id="ad-type" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
              {catalog.categories.map((c) => (
                <optgroup key={c.key} label={c.name}>
                  {catalog.types
                    .filter((t) => t.categoryKey === c.key)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <div className="fl" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn-s"
              disabled={pending || typeId === String(v.vendorTypeId)}
              onClick={() => {
                if (confirmAction("Change this vendor's type? Answers that do not apply will be removed.")) go(() => adminChangeType(v.id, Number(typeId)));
              }}
            >
              Change type
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

/** Account fields the admin can edit: display name, username, email and phone. */
export function AccountFields({ v }: { v: V }) {
  const router = useRouter();
  const [f, setF] = useState({ display_name: v.displayName, username: v.username, email: v.email, phone: v.phone });
  const { pending, result, run } = useAction();
  return (
    <form
      className="panel fm"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(() => adminUpdateAccount(v.id, f), (r) => r.ok && router.refresh());
      }}
    >
      <h2>Account</h2>
      <div className="fm-row">
        <Field id="aa-name" label="Display name">
          <input id="aa-name" type="text" value={f.display_name} onChange={(e) => setF({ ...f, display_name: e.target.value })} />
        </Field>
        <UsernameField id="aa-username" value={f.username} current={v.username} onChange={(u) => setF({ ...f, username: u })} />
        <Field id="aa-email" label="Email" hint="Changes the sign-in email at once.">
          <input id="aa-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Field>
        <Field id="aa-phone" label="Phone">
          <input id="aa-phone" type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
        </Field>
      </div>
      <Alert result={result} />
      <div>
        <button className="btn-p" disabled={pending}>
          {pending ? "Saving…" : "Save account"}
        </button>
      </div>
    </form>
  );
}
