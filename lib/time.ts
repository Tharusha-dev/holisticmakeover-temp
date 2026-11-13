/**
 * Dates and times in Asia/Colombo (UTC+05:30, no daylight saving). Calendar dates are handled as
 * "YYYY-MM-DD" strings and times as "HH:MM" so the browser's own time zone never leaks in.
 */

const OFFSET = "+05:30";

const pad = (n: number) => String(n).padStart(2, "0");

/** Today's date in Colombo. */
export function colomboToday(now = new Date()) {
  const d = new Date(now.getTime() + 330 * 60_000);
  return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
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

/** Every half hour from 00:00 to 24:00. */
export const HALF_HOURS = Array.from({ length: 49 }, (_, i) => pad(Math.floor((i * 30) / 60)) + ":" + pad((i * 30) % 60));

const dateFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" });

/** "Fri, 23 Oct 2026" for a "YYYY-MM-DD" date */
export function formatDate(date: string) {
  return dateFmt.format(new Date(date + "T00:00:00Z"));
}
