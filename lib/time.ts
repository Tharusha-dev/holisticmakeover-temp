/**
 * Dates and times in Asia/Colombo (UTC+05:30, no daylight saving). Calendar dates are handled as
 * "YYYY-MM-DD" strings and times as "HH:MM" so the browser's own time zone never leaks in.
 */

export const TZ = "Asia/Colombo";
const OFFSET = "+05:30";

const pad = (n: number) => String(n).padStart(2, "0");

/** Today's date in Colombo. */
export function colomboToday(now = new Date()) {
  return colomboDate(now.toISOString());
}

/** The Colombo calendar date of an instant. */
export function colomboDate(iso: string) {
  const d = new Date(new Date(iso).getTime() + 330 * 60_000);
  return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
}

/** The Colombo wall-clock time of an instant, "HH:MM". */
export function colomboTime(iso: string) {
  const d = new Date(new Date(iso).getTime() + 330 * 60_000);
  return pad(d.getUTCHours()) + ":" + pad(d.getUTCMinutes());
}

/** An instant from a Colombo date and "HH:MM" (24:00 is midnight at the end of the day). */
export function toInstant(date: string, time: string) {
  if (time === "24:00") return new Date(addDays(date, 1) + "T00:00:00" + OFFSET).toISOString();
  return new Date(date + "T" + time + ":00" + OFFSET).toISOString();
}

export function addDays(date: string, n: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function addMonths(date: string, n: number) {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = Sunday ... 6 = Saturday */
export function weekday(date: string) {
  return new Date(date + "T00:00:00Z").getUTCDay();
}

export function monthStart(date: string) {
  return date.slice(0, 8) + "01";
}

export function daysInMonth(date: string) {
  const d = new Date(date.slice(0, 8) + "01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.getUTCDate();
}

export function isDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + "T00:00:00Z"));
}

export function isTime(s: unknown): s is string {
  return typeof s === "string" && /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/.test(s);
}

export function minutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function fromMinutes(m: number) {
  return pad(Math.floor(m / 60)) + ":" + pad(m % 60);
}

/** Every half hour from 00:00 to 24:00. */
export const HALF_HOURS = Array.from({ length: 49 }, (_, i) => fromMinutes(i * 30));

const dateFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" });
const longFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const stampFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false });
const dayFmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" });

/** "Fri, 23 Oct 2026" for a "YYYY-MM-DD" date */
export function formatDate(date: string, long = false) {
  return (long ? longFmt : dateFmt).format(new Date(date + "T00:00:00Z"));
}

/** "23 Oct 2026, 14:00" in Colombo time for an instant */
export function formatStamp(iso: string) {
  return stampFmt.format(new Date(iso));
}

/** "23 Oct 2026" in Colombo time for an instant */
export function formatDay(iso: string) {
  return dayFmt.format(new Date(iso));
}

/** "Fri, 23 Oct 2026, 14:00 to 16:00" for a request's start and end */
export function formatRange(startsAt: string, endsAt: string) {
  const d = colomboDate(startsAt);
  // an end at midnight closes the day before it ("24:00")
  const midnight = colomboTime(endsAt) === "00:00" && colomboDate(endsAt) !== d;
  const lastDay = midnight ? addDays(colomboDate(endsAt), -1) : colomboDate(endsAt);
  const end = midnight ? "24:00" : colomboTime(endsAt);
  if (lastDay <= d) return formatDate(d) + ", " + colomboTime(startsAt) + " to " + end;
  // a multi-day booking (venues)
  const days = Math.round((Date.parse(lastDay) - Date.parse(d)) / 86_400_000) + 1;
  return `${formatDate(d)}, ${colomboTime(startsAt)} to ${formatDate(lastDay)}, ${end} (${days} days)`;
}
