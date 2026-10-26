import { NextResponse } from "next/server";
import { sendConfirmRequest } from "@/lib/bookings";
import { cronAuthorized } from "@/lib/cron";
import { sendEmail } from "@/lib/email/send";
import { SITE_URL } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";
import { numberSetting } from "@/lib/request";
import { formatDay } from "@/lib/time";
import { expireVendor } from "@/lib/vendors";

/**
 * Daily (pg_cron, 08:00 in Sri Lanka): listing expiry reminders 14 days and 1 day before listing_paid_until (each sent once per
 * period), refresh of cached profiles whose listing ended in the last day, and the booking
 * confirmation reminder (once, on day 3) plus moving unanswered links past 14 days to review.
 */
export async function POST(request: Request) {
  if (!cronAuthorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const svc = createServiceClient();
  const now = Date.now();
  let sent = 0;

  for (const days of [14, 1]) {
    const from = new Date(now + (days - 1) * 86_400_000).toISOString();
    const to = new Date(now + days * 86_400_000).toISOString();
    const { data: vendors } = await svc
      .from("vendors")
      .select("id, display_name, email, listing_paid_until")
      .eq("suspended", false)
      .gt("listing_paid_until", from)
      .lte("listing_paid_until", to);
    for (const v of vendors ?? []) {
      const until = formatDay(v.listing_paid_until!);
      const { count } = await svc
        .from("email_log")
        .select("id", { count: "exact", head: true })
        .eq("vendor_id", v.id)
        .eq("template", "expiry_reminder")
        .contains("payload", { days, until });
      if (count) continue;
      await sendEmail({
        to: v.email,
        template: "expiry_reminder",
        vendorId: v.id,
        data: { name: v.display_name, days, until, renew_url: SITE_URL + "/dashboard/account#renew" },
      }).catch((e) => console.error("reminder", v.id, e));
      sent++;
    }
  }

  const { data: ended } = await svc
    .from("vendors")
    .select("id, username")
    .gt("listing_paid_until", new Date(now - 2 * 86_400_000).toISOString())
    .lte("listing_paid_until", new Date(now).toISOString());
  for (const v of ended ?? []) await expireVendor(v.id, v.username);

  const reminderDay = await numberSetting("confirm_reminder_day", 3);
  const { data: due } = await svc
    .from("booking_requests")
    .select("id, booking_tokens!inner(expires_at, used_at)")
    .eq("status", "confirmed")
    .is("reminder_sent_at", null)
    .lte("vendor_confirmed_at", new Date(now - reminderDay * 86_400_000).toISOString())
    .is("booking_tokens.used_at", null)
    .gt("booking_tokens.expires_at", new Date(now).toISOString())
    .limit(200);
  let reminded = 0;
  for (const b of due ?? []) {
    try {
      if (await sendConfirmRequest(b.id, true)) reminded++;
      await svc.from("booking_requests").update({ reminder_sent_at: new Date().toISOString() }).eq("id", b.id);
    } catch (e) {
      console.error("booking reminder", b.id, e);
    }
  }
  const { data: toReview } = await svc.rpc("bookings_expire_unanswered");

  return NextResponse.json({ sent, refreshed: ended?.length ?? 0, reminded, to_review: toReview ?? 0 });
}

/** Also callable with GET (by hand, or from another scheduler). */
export const GET = POST;
