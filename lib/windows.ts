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
