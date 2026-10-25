"use client";

import { useRef } from "react";
import { addDays, daysInMonth, formatDate, weekday } from "@/lib/time";

export type DayState = "free" | "partial" | "blocked";

/**
 * Month grid for the booking form. Whole-day blocked, past and out-of-range dates are disabled.
 * Arrow keys move between days (WAI-ARIA grid pattern, simplified to buttons).
 */
export default function DatePicker({
  month,
  value,
  days,
  blackout,
  loading,
  canPrev,
  canNext,
  onMonth,
  onPick,
}: {
  month: string; // YYYY-MM
  value: string;
  days: Record<string, DayState>;
  /** the vendor's blackout dates: still bookable, marked "no discount" */
  blackout?: Set<string>;
  loading: boolean;
  canPrev: boolean;
  canNext: boolean;
  onMonth: (delta: number) => void;
  onPick: (d: string) => void;
}) {
  const first = month + "-01";
  const lead = (weekday(first) + 6) % 7; // weeks start on Monday
  const count = daysInMonth(first);
  const grid = useRef<HTMLDivElement>(null);
  const title = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(first + "T00:00:00Z"));

  const move = (from: string, delta: number) => {
    const target = addDays(from, delta);
    const btn = grid.current?.querySelector<HTMLButtonElement>(`button[data-d="${target}"]`);
    if (btn) btn.focus();
  };

  return (
    <div className="dp">
      <div className="dp-head">
        <button type="button" aria-label="Previous month" disabled={!canPrev} onClick={() => onMonth(-1)}>
          ‹
        </button>
        <strong aria-live="polite">
          {title}
        </strong>
        <button type="button" aria-label="Next month" disabled={!canNext} onClick={() => onMonth(1)}>
          ›
        </button>
      </div>
      <div className="dp-grid" ref={grid} role="group" aria-label={title}>
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => (
          <div key={d} className="dow" aria-hidden="true">
            {d}
          </div>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={"x" + i} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const d = first.slice(0, 8) + String(i + 1).padStart(2, "0");
          const st = days[d];
          if (loading && !st) return <span key={d} className="skel" aria-hidden="true" />;
          const disabled = loading || !st || st === "blocked";
          return (
            <button
              key={d}
              type="button"
              data-d={d}
              className={[st === "partial" && "partial", blackout?.has(d) && "bo"].filter(Boolean).join(" ") || undefined}
              disabled={disabled}
              aria-pressed={value === d}
              aria-label={formatDate(d, true) + (st === "blocked" || !st ? ", not available" : st === "partial" ? ", partly available" : "") + (blackout?.has(d) ? ", blackout date: no discount" : "")}
              onClick={() => onPick(d)}
              onKeyDown={(e) => {
                const k = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
                if (k) {
                  e.preventDefault();
                  move(d, k);
                }
              }}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <div className="dp-legend">
        <span>
          <i style={{ background: "var(--field-bg)" }} />
          Available
        </span>
        <span>
          <i style={{ background: "var(--gold)" }} />
          Partly available
        </span>
        <span>
          <i style={{ background: "transparent", border: "1px solid var(--line)" }} />
          Not available
        </span>
        {!!blackout?.size && (
          <span>
            <i style={{ background: "var(--blocked)" }} />
            Blackout date: no discount
          </span>
        )}
      </div>
    </div>
  );
}
