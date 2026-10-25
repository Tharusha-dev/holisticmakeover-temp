"use server";

import { after } from "next/server";
import { z } from "zod";
import { ActionError, run, type ActionResult } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { sendBookingEmails } from "@/lib/bookings";
import { clientIp, hashIp, logEvent, numberSetting, verifyCaptcha } from "@/lib/request";
import { createAnonClient, createServiceClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { addDays, addMonths, colomboToday, isDate, toInstant } from "@/lib/time";
import { bookingSchema, fieldIssues, firstIssue, type BookingInput } from "@/lib/validation";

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
        prior_bookings: b.prior_bookings,
        prior_bookings_count: b.prior_bookings === 3 ? b.prior_bookings_count! : null,
        source_search: (b.source_search ?? null) as Json,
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
