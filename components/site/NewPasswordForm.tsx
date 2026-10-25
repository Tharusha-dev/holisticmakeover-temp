"use client";

import Link from "next/link";
import { useState } from "react";
import { setNewPassword } from "@/app/actions/auth";
import { Alert, Field, useAction } from "@/components/ui/form";

export default function NewPasswordForm({ email, home }: { email: string; home: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const { pending, result, run } = useAction();

  if (result?.ok) {
    return (
      <div className="stack">
        <Alert result={result} />
        <Link href={home} className="btn-p">
          Continue
        </Link>
      </div>
    );
  }

  return (
    <form
      className="fm"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(() => setNewPassword({ password, confirm }));
      }}
    >
      <p className="muted mt0">For {email}</p>
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <Field id="np" label="New password" hint="At least 8 characters, with a letter and a number.">
        <input id="np" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Field id="np2" label="Repeat the new password">
        <input id="np2" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </Field>
      <Alert result={result} />
      <button className="btn-p btn-block" disabled={pending}>
        {pending ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
