import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron";
import { sendEmail } from "@/lib/email/send";
import { SITE_URL } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";
import { formatDay } from "@/lib/time";
import { expireVendor } from "@/lib/vendors";

/**
 * Daily: listing expiry reminders 14 days and 1 day before listing_paid_until (each sent once per
 * period), and refresh of cached profiles whose listing ended in the last day.
 */
export async function GET(request: Request) {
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

  return NextResponse.json({ sent, refreshed: ended?.length ?? 0 });
}
