"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { changePassword } from "@/app/actions/auth";
import { changeEmail, changeUsername, renewListing, updatePhone } from "@/app/actions/vendor";
import UsernameField from "@/components/ui/UsernameField";
import { Alert, Field, useAction } from "@/components/ui/form";

export function EmailForm({ current }: { current: string }) {
  const [email, setEmail] = useState("");
  const { pending, result, run } = useAction();
  return (
    <form
      className="fm"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(() => changeEmail({ email }));
      }}
    >
      <p className="mt0">
        Current email: <strong>{current}</strong>
      </p>
      <Field id="ac-email" label="New email" hint="We send a confirmation link. Your email changes when you open it.">
        <input id="ac-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Alert result={result} />
      <div>
        <button className="btn-s" disabled={pending || !email}>
          {pending ? "Sending…" : "Change email"}
        </button>
      </div>
    </form>
  );
}

export function UsernameForm({ current }: { current: string }) {
  const router = useRouter();
  const [username, setUsername] = useState(current);
  const [error, setError] = useState("");
  const { pending, result, run } = useAction();
  return (
    <form
      className="fm"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        run(
          () => changeUsername({ username }),
          (r) => (r.ok ? router.refresh() : setError(r.fields?.username ?? "")),
        );
      }}
    >
      <UsernameField id="ac-username" value={username} current={current} error={error} onChange={setUsername} />
      <p className="small muted mt0">Changing it changes your profile link. Links you shared with the old username stop working.</p>
      <Alert result={result} />
      <div>
        <button className="btn-s" disabled={pending || username === current}>
          {pending ? "Saving…" : "Change username"}
        </button>
      </div>
    </form>
  );
}

export function PasswordForm() {
  const [f, setF] = useState({ current: "", password: "", confirm: "" });
  const { pending, result, run } = useAction();
  return (
    <form
      className="fm"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () => changePassword(f),
          (r) => r.ok && setF({ current: "", password: "", confirm: "" }),
        );
      }}
    >
      <Field id="ac-cur" label="Current password">
        <input id="ac-cur" type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} />
      </Field>
      <div className="fm-row">
        <Field id="ac-pw" label="New password" hint="At least 8 characters, with a letter and a number.">
          <input id="ac-pw" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        </Field>
        <Field id="ac-pw2" label="Repeat the new password">
          <input id="ac-pw2" type="password" autoComplete="new-password" value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} />
        </Field>
      </div>
      <Alert result={result} />
      <div>
        <button className="btn-s" disabled={pending}>
          {pending ? "Saving…" : "Change password"}
        </button>
      </div>
    </form>
  );
}

export function PhoneForm({ current }: { current: string }) {
  const [phone, setPhone] = useState(current);
  const { pending, result, run } = useAction();
  return (
    <form
      className="fm"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(() => updatePhone({ phone }));
      }}
    >
      <Field id="ac-phone" label="Phone" hint="Only shared in booking request emails, never on your public profile.">
        <input id="ac-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </Field>
      <Alert result={result} />
      <div>
        <button className="btn-s" disabled={pending}>
          {pending ? "Saving…" : "Save phone"}
        </button>
      </div>
    </form>
  );
}

/** Renewal uses the same stub payment as sign-up. */
export function RenewBox({ amount, period }: { amount: string; period: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { pending, result, run } = useAction();
  if (!open) {
    return (
      <button type="button" className="btn-p" onClick={() => setOpen(true)}>
        Renew listing
      </button>
    );
  }
  return (
    <div className="paybox stack">
      <div>
        <div className="small muted">Amount due</div>
        <div className="amt">{amount}</div>
        <div className="muted small">Adds {period} to your listing, starting when the current period ends.</div>
      </div>
      <div className="alert info">Test payment: the payment gateway is not connected yet, so &quot;Pay now&quot; records a successful test payment. No card is charged.</div>
      <Alert result={result} />
      <div className="inline">
        <button type="button" className="btn-p" disabled={pending || !!result?.ok} onClick={() => run(() => renewListing(), (r) => r.ok && router.refresh())}>
          {pending ? "Processing…" : "Pay now"}
        </button>
        <button type="button" className="btn-g" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </div>
  );
}
