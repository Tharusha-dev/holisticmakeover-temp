"use client";

import { fromMinutes, minutes } from "@/lib/time";
import { busyWindows, endOptions, halfHourFree, startOptions, type Windows } from "@/lib/windows";

const PERIODS: [label: string, from: number, to: number][] = [
  ["Night", 0, 6],
  ["Morning", 6, 12],
  ["Afternoon", 12, 17],
  ["Evening", 17, 24],
];

const pct = (t: string) => (minutes(t) / 1440) * 100;
const list = (w: Windows) => w.map(([a, b]) => `${a}–${b}`).join(", ");

/**
 * Time choice for one day. A 24-hour bar shows free and unavailable time at a glance; every half hour
 * is listed, with unavailable ones struck through, and end times are limited to the same free window.
 */
export default function DayTimePicker({
  windows,
  earliest,
  start,
  end,
  onStart,
  onEnd,
  errors,
}: {
  windows: Windows;
  earliest: number;
  start: string;
  end: string;
  onStart: (t: string) => void;
  onEnd: (t: string) => void;
  errors: { start?: string; end?: string };
}) {
  const busy = busyWindows(windows);
  const starts = new Set(startOptions(windows, earliest));
  const ends = endOptions(windows, start);
  const windowEnd = ends[ends.length - 1];

  return (
    <div className="dtp">
      <div className="tl" aria-hidden="true">
        <div className="tl-bar">
          {earliest > 0 && <span className="tl-seg past" style={{ left: 0, width: (Math.min(earliest, 1440) / 1440) * 100 + "%" }} />}
          {busy.map(([a, b]) => (
            <span key={a} className="tl-seg busy" style={{ left: pct(a) + "%", width: pct(b) - pct(a) + "%" }} />
          ))}
          {start && end && <span className="tl-seg pick" style={{ left: pct(start) + "%", width: pct(end) - pct(start) + "%" }} />}
        </div>
        <div className="tl-ticks">
          {["00:00", "06:00", "12:00", "18:00", "24:00"].map((t) => (
            <span key={t} style={{ left: pct(t) + "%" }}>
              {t.slice(0, 2)}
            </span>
          ))}
        </div>
      </div>

      <p className="dtp-sum">
        {busy.length ? (
          <>
            <span className="dot busy" /> <strong>Not available:</strong> {list(busy)}
            <br />
          </>
        ) : null}
        <span className="dot free" /> <strong>Free:</strong> {windows.length ? list(windows) : "no free time"}
        {earliest > 0 && (
          <>
            <br />
            <span className="muted">Times before {fromMinutes(Math.ceil(earliest / 30) * 30)} today have passed.</span>
          </>
        )}
      </p>

      <fieldset className={"fl" + (errors.start ? " has-err" : "")} id="f-start">
        <legend className="dtp-step">
          Start time<span className="req">*</span>
          {start && <span className="dtp-val">{start}</span>}
        </legend>
        {PERIODS.map(([label, from, to]) => {
          const slots = Array.from({ length: (to - from) * 2 }, (_, i) => fromMinutes(from * 60 + i * 30));
          if (!slots.some((t) => starts.has(t)) && label === "Night") return null;
          return (
            <div key={label} className="dtp-group">
              <div className="dtp-label">{label}</div>
              <div className="dtp-chips">
                {slots.map((t) => {
                  const ok = starts.has(t);
                  const isBusy = !halfHourFree(windows, t);
                  return (
                    <button
                      key={t}
                      type="button"
                      className={"tchip" + (isBusy ? " busy" : !ok ? " off" : "")}
                      disabled={!ok}
                      aria-pressed={start === t}
                      aria-label={`${t}${isBusy ? ", not available" : !ok ? ", not possible" : ""}`}
                      title={isBusy ? "Not available" : !ok ? "Not possible" : undefined}
                      onClick={() => onStart(t)}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        {errors.start && <p className="err">{errors.start}</p>}
      </fieldset>

      {start && (
        <fieldset className={"fl" + (errors.end ? " has-err" : "")} id="f-end">
          <legend className="dtp-step">
            End time<span className="req">*</span>
            {end && <span className="dtp-val">{end}</span>}
          </legend>
          <p className="hint">Free from {start} until {windowEnd}. Choose when your event or session ends.</p>
          <div className="dtp-chips">
            {ends.map((t) => (
              <button key={t} type="button" className="tchip" aria-pressed={end === t} onClick={() => onEnd(t)}>
                {t}
              </button>
            ))}
          </div>
          {errors.end && <p className="err">{errors.end}</p>}
        </fieldset>
      )}
    </div>
  );
}
