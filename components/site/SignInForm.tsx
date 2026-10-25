"use client";

import Link from "next/link";
import { useState } from "react";
import { forgotPassword, signIn } from "@/app/actions/auth";
import { Alert, useAction } from "@/components/ui/form";

/** Vendor sign-in with a self-service "forgot password" link. Used by the pop-up and /signin. */
export default function SignInForm({ next, onNew, compact, autoFocus }: { next?: string; onNew?: () => void; compact?: boolean; autoFocus?: boolean }) {
  const [mode, setMode] = useState<"signin" | "forgot">("signin");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const { pending, result, setResult, run } = useAction();

  if (mode === "forgot") {
    return (
      <form
        className={compact ? undefined : "fm"}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          run(() => forgotPassword({ email: identifier }));
        }}
      >
        <p className={compact ? "sgn-sub" : "muted mt0"}>Enter your account email and we will send you a link to choose a new password.</p>
        <div className={compact ? undefined : "fl"}>
          <label htmlFor="fp-email">Email</label>
          <input id="fp-email" type="email" autoComplete="email" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
        </div>
        <button type="submit" className={compact ? "go" : "btn-p btn-block"} disabled={pending}>
          {pending ? "Sending…" : "Send reset link"}
        </button>
        <div style={{ marginTop: 12 }}>
          <Alert result={result} />
        </div>
        <p className="small" style={{ marginTop: 12 }}>
          <button
            type="button"
            className="btn-g"
            onClick={() => {
              setResult(null);
              setMode("signin");
            }}
          >
            Back to sign in
          </button>
        </p>
      </form>
    );
  }

  return (
    <>
      <form
        className={compact ? undefined : "fm"}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          run(() => signIn({ identifier, password, next }));
        }}
      >
        <div className={compact ? undefined : "fl"}>
          <label htmlFor="sio-id">Email or mobile number</label>
          <input id="sio-id" type="text" autoComplete="username" inputMode="email" autoFocus={autoFocus} value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
        </div>
        <div className={compact ? undefined : "fl"}>
          <label htmlFor="sio-pw">Password</label>
          <input id="sio-pw" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button type="submit" className={compact ? "go" : "btn-p btn-block"} disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <div className={compact ? "links2" : "row-between small"} style={compact ? undefined : { marginTop: 14 }}>
        <a
          href="#forgot"
          onClick={(e) => {
            e.preventDefault();
            setResult(null);
            setMode("forgot");
          }}
        >
          Forgot your password?
        </a>
        {!compact && (
          <span>
            <span>New here?</span>{" "}
            <Link href="/join" onClick={onNew}>
              List your service
            </Link>
          </span>
        )}
      </div>
      <div className={compact ? "hnote" : undefined} role="status" style={compact ? undefined : { marginTop: 12 }}>
        {result && !result.ok && (compact ? result.error : <Alert result={result} />)}
      </div>
    </>
  );
}
