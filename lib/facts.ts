import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * The numbers this site quotes: the Event Prep listing price, the profile video price and the member
 * discounts. They are the eventvendors.lk admin's plans and settings (price_plans and the
 * site_facts() function), read here so the wording always matches what is charged.
 */
export type Plan = { amountLkr: number; periodMonths: number; note: string | null   /** the currency of amountLkr (the name is from when every fee was in rupees) */
  currency: string;
  /** rupees to one unit of the currency; 0 when not known */
  lkrRate: number;
};
export type Facts = {
  /** Event Prep customer discounts: silver is every customer, gold a repeat customer, in percent (0: none) */
  silver: number;
  gold: number;
  /** verified bookings needed to be a repeat customer */
  goldBookings: number;
  listing: Plan | null;
  /** the optional profile video, when the admin offers it */
  video: Plan | null;
};

const EMPTY: Facts = { silver: 0, gold: 0, goldBookings: 5, listing: null, video: null };

type PlanRow = { key: string; amount_lkr: number; period_months: number; note: string | null; promo_amount_lkr: number | null; promo_until: string | null };
type FactsRow = { silver?: { event_prep?: number }; gold?: { event_prep?: number }; gold_bookings?: number; profile_video_enabled?: boolean; fee_currency?: string; usd_lkr_rate?: number };

async function readFacts(): Promise<Facts> {
  "use cache";
  cacheTag("catalog");
  cacheLife("hours");

  const headers = { apikey: SUPABASE_PUBLISHABLE_KEY, authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`, "content-type": "application/json" };
  const [plansRes, factsRes] = await Promise.all([
    fetch(`${SUPABASE_URL}/rest/v1/price_plans?select=key,amount_lkr,period_months,note,promo_amount_lkr,promo_until&key=in.(event_prep_standard,profile_video)`, { headers }),
    fetch(`${SUPABASE_URL}/rest/v1/rpc/site_facts`, { method: "POST", headers, body: "{}" }),
  ]);
  // a failed read throws, so it is not cached
  if (!plansRes.ok || !factsRes.ok) throw new Error(`site facts: ${plansRes.status} ${factsRes.status}`);
  const plans = (await plansRes.json()) as PlanRow[];
  const f = (await factsRes.json()) as FactsRow;
  const plan = (key: string): Plan | null => {
    const p = plans.find((x) => x.key === key);
    // the price is in the fee currency; the rate is only for the "about LKR …" beside a dollar price
    const currency = f.fee_currency === "USD" ? "USD" : "LKR";
    return p ? { amountLkr: p.amount_lkr, periodMonths: p.period_months, note: p.note, currency, lkrRate: currency === "USD" ? Number(f.usd_lkr_rate ?? 0) : 0 } : null;
  };
  return {
    silver: Number(f.silver?.event_prep ?? 0),
    gold: Number(f.gold?.event_prep ?? 0),
    goldBookings: Number(f.gold_bookings ?? 5),
    listing: plan("event_prep_standard"),
    video: f.profile_video_enabled ? plan("profile_video") : null,
  };
}

/** The facts, or none of them when they cannot be read: the pages then leave the numbers out. */
export async function getFacts(): Promise<Facts> {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) return EMPTY;
  try {
    return await readFacts();
  } catch {
    return EMPTY;
  }
}

export const hasMemberDiscount = (f: Facts) => f.silver > 0 || f.gold > 0;
export const pct = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)}%`;
export const lkr = (n: number) => "LKR " + n.toLocaleString("en-LK");
/** "LKR 12,750" or "Free". */
export const planPrice = (p: Plan | null) => (!p ? "" : p.amountLkr === 0 ? "Free" : `${p.currency} ${p.amountLkr.toLocaleString("en-LK")}`);
/** " (about LKR 3,300)" after a dollar price; nothing for a rupee price. */
export const planAbout = (p: Plan | null) => (!p || p.currency === "LKR" || !(p.lkrRate > 0) || p.amountLkr <= 0 ? "" : ` (about ${lkr(Math.round((p.amountLkr * p.lkrRate) / 100) * 100)})`);
/** "a year" / "every 6 months". */
export const planEvery = (p: Plan | null) => (!p ? "" : p.periodMonths === 12 ? "a year" : p.periodMonths === 1 ? "a month" : `every ${p.periodMonths} months`);
