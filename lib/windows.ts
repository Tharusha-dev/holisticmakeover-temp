import { fromMinutes, minutes } from "./time";

/** Free windows for one day: [["HH:MM","HH:MM"], ...] (end may be "24:00"). */
export type Windows = [string, string][];

/** Start times on the half hour that leave at least 30 free minutes, from `earliest` (minutes) on. */
export function startOptions(windows: Windows, earliest = 0) {
  const out: string[] = [];
  for (const [a, b] of windows) {
    const from = Math.max(Math.ceil(minutes(a) / 30) * 30, Math.ceil(earliest / 30) * 30);
    for (let t = from; t + 30 <= minutes(b); t += 30) out.push(fromMinutes(t));
  }
  return out;
}

/** End times inside the same free window as the start. */
export function endOptions(windows: Windows, start: string) {
  if (!start) return [];
  const s = minutes(start);
  const w = windows.find(([a, b]) => minutes(a) <= s && s < minutes(b));
  if (!w) return [];
  const out: string[] = [];
  for (let t = s + 30; t <= minutes(w[1]); t += 30) out.push(fromMinutes(t));
  return out;
}

export function isFullDay(windows: Windows) {
  return windows.length === 1 && windows[0][0] === "00:00" && windows[0][1] === "24:00";
}

/** The unavailable periods of a day: everything outside the free windows. */
export function busyWindows(windows: Windows): Windows {
  const out: Windows = [];
  let at = 0;
  for (const [a, b] of [...windows].sort((x, y) => minutes(x[0]) - minutes(y[0]))) {
    if (minutes(a) > at) out.push([fromMinutes(at), a]);
    at = Math.max(at, minutes(b));
  }
  if (at < 24 * 60) out.push([fromMinutes(at), "24:00"]);
  return out;
}

/** Whether the half hour starting at `t` is inside a free window. */
export function halfHourFree(windows: Windows, t: string) {
  const s = minutes(t);
  return windows.some(([a, b]) => minutes(a) <= s && s + 30 <= minutes(b));
}

// ---------------------------------------------------------------------------
// Multi-day events (venues): from a start time on the first day to an end time on the last day,
// so the first day must be free until midnight, every day between free all day, and the last day
// free from midnight.
// ---------------------------------------------------------------------------

/** The longest event a venue can be asked for, in days. */
export const MAX_EVENT_DAYS = 14;

/** Start times on the first day of a multi-day event: inside the free window that runs to midnight. */
export function startsToMidnight(windows: Windows, earliest = 0) {
  const w = windows.find(([, b]) => b === "24:00");
  return w ? startOptions([w], earliest) : [];
}

/** End times on the last day of a multi-day event: inside the free window that starts at midnight. */
export function endsFromMidnight(windows: Windows) {
  const w = windows.find(([a]) => a === "00:00");
  if (!w) return [];
  const out: string[] = [];
  for (let t = 30; t <= minutes(w[1]); t += 30) out.push(fromMinutes(t));
  return out;
}

/**
 * The days a multi-day event starting on `first` can end on, given each day's free windows (days not
 * loaded yet stop the list). `addDay` steps one calendar day.
 */
export function lastDayOptions(first: string, windows: Record<string, Windows>, earliest: number, addDay: (d: string) => string, until: string) {
  const out: string[] = [];
  if (!startsToMidnight(windows[first] ?? [], earliest).length) return out;
  let d = first;
  for (let i = 1; i < MAX_EVENT_DAYS; i++) {
    const prev = d;
    d = addDay(d);
    if (d > until || !windows[d]) break;
    // every day before this one (after the first) had to be free all day
    if (i > 1 && !isFullDay(windows[prev])) break;
    if (endsFromMidnight(windows[d]).length) out.push(d);
  }
  return out;
}
