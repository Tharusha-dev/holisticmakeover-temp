"use client";

import { useState } from "react";
import { adminSignIn, forgotPassword } from "@/app/actions/auth";
import { Alert, Field, useAction } from "@/components/ui/form";

export default function AdminLoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { pending, result, run } = useAction();
  return (
    <form
      className="fm"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        run(() => adminSignIn({ email, password, next }));
      }}
    >
      <Field id="ad-email" label="Email">
        <input id="ad-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field id="ad-pw" label="Password">
        <input id="ad-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      <Alert result={result} />
      <button className="btn-p btn-block" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <button type="button" className="btn-g" disabled={pending || !email} onClick={() => run(() => forgotPassword({ email }))}>
        Forgot your password? Send a reset link to the email above
      </button>
    </form>
  );
}
