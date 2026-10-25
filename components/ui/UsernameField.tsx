"use client";

import { useEffect, useState } from "react";
import { checkUsername } from "@/app/actions/signup";
import { normalizeUsername, USERNAME_HELP, usernameProblem } from "@/lib/username";

type Status = { state: "idle" | "checking" | "ok" | "bad"; message?: string; suggestion?: string | null };

/**
 * Username input with instant format feedback and a debounced availability check against the
 * server. `current` is the vendor's own username, which counts as available.
 */
export default function UsernameField({
  id,
  value,
  onChange,
  current,
  error,
  label = "Username",
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  current?: string;
  error?: string;
  label?: string;
}) {
  const u = normalizeUsername(value);
  // format problems are known at once; only availability needs the server
  const local: Status | null = !u
    ? { state: "idle" }
    : u === current
      ? { state: "ok", message: "This is your current username." }
      : usernameProblem(u)
        ? { state: "bad", message: usernameProblem(u)! }
        : null;
  const needsCheck = local === null;
  const [remote, setRemote] = useState<{ u: string; status: Status } | null>(null);

  useEffect(() => {
    if (!needsCheck) return;
    let alive = true;
    const t = window.setTimeout(async () => {
      try {
        const r = await checkUsername({ username: u });
        if (alive) setRemote({ u, status: r.problem ? { state: "bad", message: r.problem, suggestion: r.suggestion } : { state: "ok", message: `@${u} is available.` } });
      } catch {
        if (alive) setRemote({ u, status: { state: "idle" } });
      }
    }, 400);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [u, needsCheck]);

  const status: Status = local ?? (remote?.u === u ? remote.status : { state: "checking" });
  const shown = error && status.state !== "ok" ? error : status.message;
  const bad = status.state === "bad" || (!!error && status.state !== "ok");

  return (
    <div className={"fl" + (bad ? " has-err" : "")} id={"f-" + id}>
      <label htmlFor={id}>
        {label}
        <span className="req" aria-hidden="true">
          *
        </span>
      </label>
      <div className="handle-in">
        <span aria-hidden="true">@</span>
        <input
          id={id}
          type="text"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={30}
          value={value}
          aria-describedby={id + "-st"}
          onChange={(e) => onChange(normalizeUsername(e.target.value).replace(/\s+/g, ""))}
        />
      </div>
      <p className="hint">
        Your profile link: eventvendors.lk/v/<strong>{normalizeUsername(value) || "username"}</strong>. {USERNAME_HELP}
      </p>
      <p id={id + "-st"} className={bad ? "err" : status.state === "ok" ? "ok-text" : "hint"} role="status" aria-live="polite">
        {status.state === "checking" ? "Checking…" : shown}
        {status.suggestion && (
          <>
            {" "}
            <button type="button" className="btn-g btn-sm" onClick={() => onChange(status.suggestion!)}>
              Use @{status.suggestion}
            </button>
          </>
        )}
      </p>
    </div>
  );
}
