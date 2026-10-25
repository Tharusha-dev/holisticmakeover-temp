"use server";

import { after } from "next/server";
import { z } from "zod";
import { ActionError, run, type ActionResult } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { sendBookingEmails } from "@/lib/bookings";
import { analyticsSessionId, clientIp, hashIp, logEvent, numberSetting, verifyCaptcha } from "@/lib/request";
import { createAnonClient, createServiceClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { addDays, addMonths, colomboToday, isDate, toInstant } from "@/lib/time";
import { bookingSchema, fieldIssues, firstIssue, normalizeMobile, phoneSchema, type BookingInput } from "@/lib/validation";

const uuid = z.uuid();

export type DayWindows = { day: string; free: [string, string][] };

/** Free windows per day of a month, for the booking form's date and time pickers. */
export async function getFreeWindows(vendorId: string, month: string): Promise<ActionResult<{ days: DayWindows[]; today: string; horizon: string }>> {
  return run(async () => {
    if (!uuid.safeParse(vendorId).success || !/^\d{4}-\d{2}$/.test(month)) throw new ActionError("Invalid request.");
    const today = colomboToday();
    const horizon = addMonths(today, await numberSetting("booking_horizon_months", 24));
    const from = month + "-01";
    const to = addDays(addMonths(from, 1), -1);
    const { data, error } = await createAnonClient().rpc("vendor_free_windows", { p_vendor: vendorId, p_from: from, p_to: to });
    if (error) throw error;
    return {
      ok: true,
      data: {
        today,
        horizon,
        days: (data ?? []).map((d) => ({
          day: d.day,
          free: d.day < today || d.day > horizon ? [] : (d.free as [string, string][]),
        })),
      },
    };
  });
}

export async function logProfileView(vendorId: string, categoryId: number) {
  if (!uuid.safeParse(vendorId).success) return;
  await logEvent({ type: "profile_view", vendorId, categoryId: Number(categoryId) || null });
}

export async function logBookClick(vendorId: string, categoryId: number) {
  if (!uuid.safeParse(vendorId).success) return;
  await logEvent({ type: "book_click", vendorId, categoryId: Number(categoryId) || null });
}

/**
 * Section 7: validate, check captcha and rate limits, re-check the vendor is live and free, save the
 * request with a reference number, then send the three emails after the response.
 */
export async function submitBookingRequest(
  input: BookingInput,
): Promise<{ ok: true; ref: string } | { ok: false; error: string; fields?: Record<string, string> }> {
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error), fields: fieldIssues(parsed.error) };
  const b = parsed.data;

  try {
    const ip = await clientIp();
    if (!(await verifyCaptcha(b.captcha, ip))) return { ok: false, error: "Please complete the security check and try again." };

    const anon = createAnonClient();
    const { data: vendor } = await anon.from("vendor_public").select("id, username, display_name, vendor_type_id, type_name, category_key, category_name").eq("id", b.vendor_id).maybeSingle();
    if (!vendor?.id) return { ok: false, error: "This vendor is not taking booking requests right now." };

    const today = colomboToday();
    const horizon = addMonths(today, await numberSetting("booking_horizon_months", 24));
    if (!isDate(b.date) || b.date < today || b.date > horizon) return { ok: false, error: "Choose a date between today and " + horizon + ".", fields: { date: "Choose another date." } };
    const startsAt = toInstant(b.date, b.start);
    const endsAt = toInstant(b.date, b.end);
    if (new Date(startsAt) <= new Date()) return { ok: false, error: "Choose a start time in the future.", fields: { start: "Choose a later time." } };

    const { data: free, error: freeErr } = await anon.rpc("vendor_is_free", { p_vendor: b.vendor_id, p_starts_at: startsAt, p_ends_at: endsAt });
    if (freeErr) throw freeErr;
    if (!free) {
      return { ok: false, error: "The vendor is not available for all of that time. Please choose another time.", fields: { start: "Not available." } };
    }

    const catalog = await getCatalog();
    const location = catalog.locations.find((l) => l.id === b.location_id && !l.hidden);
    if (!location) return { ok: false, error: "Choose the event location.", fields: { location_id: "Choose a location." } };

    const svc = createServiceClient();
    const ipHash = hashIp(ip);
    const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
    const [perEmail, perIp, dupMinutes] = await Promise.all([numberSetting("rate_limit_email_per_hour", 5), numberSetting("rate_limit_ip_per_hour", 20), numberSetting("duplicate_window_minutes", 10)]);
    const [{ count: byEmail }, { count: byIp }, { count: dup }] = await Promise.all([
      svc.from("booking_requests").select("id", { count: "exact", head: true }).eq("customer_email", b.customer_email).gte("created_at", hourAgo),
      svc.from("booking_requests").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", hourAgo),
      svc
        .from("booking_requests")
        .select("id", { count: "exact", head: true })
        .eq("customer_email", b.customer_email)
        .eq("vendor_id", b.vendor_id)
        .gte("starts_at", toInstant(b.date, "00:00"))
        .lt("starts_at", toInstant(b.date, "24:00"))
        .gte("created_at", new Date(Date.now() - dupMinutes * 60_000).toISOString()),
    ]);
    if ((dup ?? 0) > 0) return { ok: false, error: "You already sent this vendor a request for that date a few minutes ago." };
    if ((byEmail ?? 0) >= perEmail || (byIp ?? 0) >= perIp) return { ok: false, error: "You have sent several requests in the last hour. Please try again later." };

    const { data: row, error } = await svc
      .from("booking_requests")
      .insert({
        ref_no: "pending",
        vendor_id: b.vendor_id,
        // snapshot set again by the insert trigger
        vendor_type_id: vendor.vendor_type_id!,
        customer_name: b.customer_name,
        customer_email: b.customer_email,
        customer_phone: b.customer_phone,
        occasion: b.occasion,
        event_type: b.event_type,
        location_id: b.location_id,
        location_detail: b.location_detail || null,
        starts_at: startsAt,
        ends_at: endsAt,
        special_requirements: b.special_requirements || null,
        source_search: { ...(b.source_search ?? {}), tab: b.returning ? "returning" : "new" } as Json,
        ip_hash: ipHash,
      })
      .select("id, ref_no, created_at")
      .single();
    if (error) throw error;

    after(() =>
      sendBookingEmails(row.id).catch((e) => console.error("booking emails", row.ref_no, e)),
    );
    return { ok: true, ref: row.ref_no };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "We could not send your request. Please try again." };
  }
}

export type Membership = {
  tier: "silver" | "gold";
  pct: number;
  source: "tier" | "flash" | "none";
  reason: string | null;
  group: string | null;
  loyaltyPartner: boolean;
  flashPct: number | null;
  rates: { silver: { event_services: number; event_prep: number }; gold: { event_services: number; event_prep: number } };
  /** Gold progress, without any booking details */
  progress: { verified: number; hasVenue: boolean; others: number; needOthers: number; windowMonths: number };
};

const membershipInput = z.object({
  vendorId: z.uuid(),
  email: z.email().max(254),
  phone: z.string().max(30),
  date: z.string().optional(),
});

/**
 * The booking form's background check once email and mobile are filled in: the customer's tier and
 * the discount this request would get. Only the tier, the % and a count come back, never booking
 * details. Limited per hour per email + mobile and per device; the server applies the same rule
 * again when the request is sent.
 */
export async function checkMembership(input: z.input<typeof membershipInput>): Promise<ActionResult<Membership | null>> {
  return run(async () => {
    const parsed = membershipInput.safeParse({ ...input, email: String(input.email ?? "").trim().toLowerCase() });
    if (!parsed.success || phoneSchema.safeParse(parsed.data.phone).success === false) return { ok: true, data: null };
    const { vendorId, email, phone } = parsed.data;
    const date = isDate(parsed.data.date) ? parsed.data.date : null;

    const svc = createServiceClient();
    const [ip, sid, limit] = await Promise.all([clientIp(), analyticsSessionId(), numberSetting("tier_checks_per_hour", 10)]);
    const device = hashIp(ip + "|" + (sid ?? ""));
    const key = email + " " + normalizeMobile(phone);
    const hourAgo = new Date(Date.now() - 3_600_000).toISOString();
    const [{ count: byKey }, { count: byDevice }] = await Promise.all([
      svc.from("tier_checks").select("id", { count: "exact", head: true }).eq("customer_key", key).gte("created_at", hourAgo),
      svc.from("tier_checks").select("id", { count: "exact", head: true }).eq("device", device).gte("created_at", hourAgo),
    ]);
    if ((byKey ?? 0) >= limit || (byDevice ?? 0) >= limit) throw new ActionError("You have checked several times in the last hour. Your discount is still worked out when you send the request.");
    await svc.from("tier_checks").insert({ customer_key: key, device });

    const { data, error } = await svc.rpc("booking_quote", { p_vendor: vendorId, p_email: email, p_phone: phone, p_day: date ?? undefined });
    if (error) throw error;
    const q = data as unknown as {
      tier: "silver" | "gold";
      pct: number;
      source: Membership["source"];
      reason: string | null;
      group: string | null;
      loyalty_partner: boolean;
      flash_pct: number | null;
      rates: Membership["rates"];
      progress: { verified: number; has_venue: boolean; others: number; need_others: number; window_months: number };
    };
    return {
      ok: true,
      data: {
        tier: q.tier,
        pct: Number(q.pct),
        source: q.source,
        // a block is never shown to the customer
        reason: q.reason === "blocked" ? "hidden" : q.reason,
        group: q.group,
        loyaltyPartner: q.loyalty_partner,
        flashPct: q.flash_pct == null ? null : Number(q.flash_pct),
        rates: q.rates,
        progress: {
          verified: q.progress.verified,
          hasVenue: q.progress.has_venue,
          others: q.progress.others,
          needOthers: q.progress.need_others,
          windowMonths: q.progress.window_months,
        },
      },
    };
  });
}
