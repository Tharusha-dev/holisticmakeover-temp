"use client";

import { useCallback, useState, useTransition } from "react";
import type { ActionResult } from "@/app/actions/public";

/** Runs a server action in a transition and keeps its last result for display. */
export function useAction<T = undefined>() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult<T> | null>(null);
  const run = useCallback(
    (fn: () => Promise<ActionResult<T>>, onDone?: (r: ActionResult<T>) => void) =>
      start(async () => {
        try {
          const r = await fn();
          setResult(r);
          onDone?.(r);
        } catch (e) {
          // a redirect() inside the action is a navigation, not a failure
          if (e && typeof e === "object" && "digest" in e && String((e as { digest: unknown }).digest).startsWith("NEXT_REDIRECT")) return;
          setResult({ ok: false, error: "Something went wrong. Please try again." });
        }
      }),
    [],
  );
  return { pending, result, setResult, run };
}

export function Alert({ result, okText }: { result: ActionResult<unknown> | null; okText?: string }) {
  if (!result) return null;
  if (result.ok) {
    const msg = result.message ?? okText;
    return msg ? (
      <div className="alert ok" role="status">
        {msg}
      </div>
    ) : null;
  }
  return (
    <div className="alert err" role="alert">
      {result.error}
    </div>
  );
}

export function Field({
  id,
  label,
  required,
  hint,
  error,
  children,
  className,
}: {
  id?: string;
  label: string;
  required?: boolean;
  hint?: React.ReactNode;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={"fl" + (error ? " has-err" : "") + (className ? " " + className : "")} id={id ? "f-" + id : undefined}>
      <label htmlFor={id}>
        {label}
        {required && (
          <span className="req" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {hint && <p className="hint">{hint}</p>}
      {error && <p className="err">{error}</p>}
    </div>
  );
}

export type ChipOption = { value: string; label: string; disabled?: boolean; group?: string };

/** Checkbox (multi) or radio (single) chips inside a fieldset. */
export function ChipGroup({
  id,
  legend,
  options,
  value,
  onChange,
  multi = true,
  required,
  hint,
  error,
}: {
  id: string;
  legend: string;
  options: ChipOption[];
  value: string[];
  onChange: (v: string[]) => void;
  multi?: boolean;
  required?: boolean;
  hint?: React.ReactNode;
  error?: string;
}) {
  return (
    <fieldset className={"fl" + (error ? " has-err" : "")} id={"f-" + id}>
      <legend>
        {legend}
        {required && (
          <span className="req" aria-hidden="true">
            *
          </span>
        )}
      </legend>
      {hint && <p className="hint">{hint}</p>}
      <div className="chips-in">
        {options.map((o, i) => {
          const head = o.group && o.group !== options[i - 1]?.group ? o.group : null;
          const checked = value.includes(o.value);
          return (
            <span key={o.value} style={{ display: "contents" }}>
              {head && <span className="chk-group-title">{head}</span>}
              <label className="chk">
                <input
                  type={multi ? "checkbox" : "radio"}
                  name={id}
                  value={o.value}
                  checked={checked}
                  disabled={o.disabled}
                  onChange={(e) => {
                    if (!multi) onChange([o.value]);
                    else onChange(e.target.checked ? [...value, o.value] : value.filter((x) => x !== o.value));
                  }}
                />
                <span>{o.label}</span>
              </label>
            </span>
          );
        })}
      </div>
      {error && <p className="err">{error}</p>}
    </fieldset>
  );
}

/** Asks before running something destructive. */
export function confirmAction(message: string) {
  return typeof window === "undefined" ? false : window.confirm(message);
}
