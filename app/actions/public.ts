"use server";

import { partner } from "@/lib/partner";
import type { BookingInput } from "@/lib/validation";

/**
 * The profile page's public actions, with the same names and replies as eventvendors.lk's
 * app/actions/public.ts (so components/profile/BookingPanel.tsx is the same file on both sites).
 * Each one asks eventvendors.lk's partner API, where the work happens.
 */

export type ActionResult<T = undefined> = { ok: true; data?: T; message?: string } | { ok: false; error: string; fields?: Record<string, string> };

export type DayWindows = { day: string; free: [string, string][] };

export type Membership = {
  tier: "silver" | "gold";
  pct: number;
  source: "tier" | "flash" | "none";
  reason: string | null;
  group: string | null;
  loyaltyPartner: boolean;
  /** a venue: the same discount for every customer (never on this site) */
  venue: boolean;
  flashPct: number | null;
  rates: { silver: { event_services: number; event_prep: number }; gold: { event_services: number; event_prep: number } };
  progress: { verified: number; hasVenue: boolean; others: number; needOthers: number; windowMonths: number };
};

const failed = { ok: false as const, error: "We could not reach the booking service. Please try again." };

/** Free windows per day of a month, for the booking form's date and time pickers. */
export async function getFreeWindows(vendorId: string, month: string): Promise<ActionResult<{ days: DayWindows[]; today: string; horizon: string }>> {
  try {
    return await partner("free-windows", { vendorId, month });
  } catch (e) {
    console.error(e);
    return failed;
  }
}

export async function logProfileView(vendorId: string, categoryId: number) {
  await partner("event", { type: "profile_view", vendorId: String(vendorId), categoryId: Number(categoryId) }).catch((e) => console.error(e));
}

export async function logBookClick(vendorId: string, categoryId: number) {
  await partner("event", { type: "book_click", vendorId: String(vendorId), categoryId: Number(categoryId) }).catch((e) => console.error(e));
}

/** The booking request form: eventvendors.lk checks it, saves it and sends the emails. */
export async function submitBookingRequest(input: BookingInput): Promise<{ ok: true; ref: string } | { ok: false; error: string; fields?: Record<string, string> }> {
  try {
    return await partner("booking", { input });
  } catch (e) {
    console.error(e);
    return { ok: false, error: "We could not send your request. Please try again." };
  }
}

/** The booking form's member discount check once email and mobile are filled in. */
export async function checkMembership(input: { vendorId: string; email: string; phone: string; date?: string }): Promise<ActionResult<Membership | null>> {
  try {
    return await partner("membership", { input });
  } catch (e) {
    console.error(e);
    return failed;
  }
}
