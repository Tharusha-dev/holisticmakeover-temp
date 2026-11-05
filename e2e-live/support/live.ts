import fs from "node:fs";
import path from "node:path";
import { db, env } from "../../e2e/support/env";

export { db, env };

/**
 * One live run: every account, customer and record it creates carries the run id, uses an address
 * on the Mailosaur test inbox and a "LIVE" name, so cleanup finds exactly what the run made.
 */

export const MAILOSAUR_SERVER = env.MAILOSAUR_SERVER_ID ?? "";
export const INBOX_DOMAIN = `${MAILOSAUR_SERVER}.mailosaur.net`;
export const PASSWORD = "Live-test-password-1";
export const NEW_PASSWORD = "Live-test-password-2";

/** Approved PayHere sandbox cards (support.payhere.lk › Sandbox & Testing). */
export const CARDS = {
  success: "4916217501611292",
  insufficientFunds: "4024007194349121",
};

export type Vendor = { key: string; type: string; group: string; name: string; username: string; email: string; phone: string; password: string; id?: string };
export type Customer = { name: string; email: string; phone: string };

export type RunState = {
  run: string;
  startedAt: string;
  admin: { email: string; password: string; id: string };
  /** the inbox the admin notification list points at during the run */
  adminInbox: string;
  location: { id: number; name: string };
  language: { id: number; name: string };
  rates: { silverServices: number; goldServices: number; silverPrep: number; goldPrep: number };
  videoPrice: number;
  vendors: Record<"band" | "venue" | "trainer", Vendor>;
  customers: Record<"silver" | "gold" | "other", Customer>;
  /** Booking IDs and orders the specs hand on to later ones */
  refs: Record<string, string>;
  backups: {
    settings: Record<string, unknown>;
    videoPlan: { amount_lkr: number; promo_amount_lkr: number | null; promo_until: string | null } | null;
    pausedNotificationIds: string[];
  };
};

const STATE_FILE = path.join(__dirname, "..", ".state", "run.json");

export function state(): RunState {
  return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
}

export function saveState(patch: (s: RunState) => void) {
  const s = state();
  patch(s);
  writeState(s);
}

export function writeState(s: RunState) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2));
}

/** A test inbox address for this run, e.g. live-band-K3P9@<server>.mailosaur.net. */
export function inbox(tag: string, run = state().run) {
  return `live-${tag}-${run}`.toLowerCase() + "@" + INBOX_DOMAIN;
}

/** Colombo calendar date `days` from today, "YYYY-MM-DD". */
export function day(days: number) {
  const d = new Date(Date.now() + 330 * 60_000);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** A mobile number unique to this run and person, e.g. 0771234501. */
export function mobile(seed: number, run = state().run) {
  const digits = (parseInt(run, 36) % 100000).toString().padStart(5, "0");
  return "077" + digits + String(seed).padStart(2, "0");
}

export const lkr = (n: number) => "LKR " + n.toLocaleString("en-LK");

export async function bookingByRef(ref: string) {
  const { data, error } = await db().from("booking_requests").select("*").eq("ref_no", ref).single();
  if (error) throw error;
  return data;
}

export async function vendorRow(email: string) {
  const { data, error } = await db().from("vendors").select("*").eq("email", email).single();
  if (error) throw error;
  return data;
}
