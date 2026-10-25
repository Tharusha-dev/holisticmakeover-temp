import "server-only";
import { sendEmail } from "@/lib/email/send";
import { SITE_URL } from "@/lib/env";
import { pct } from "@/lib/discount-labels";
import { createServiceClient } from "@/lib/supabase/server";
import { formatStamp } from "@/lib/time";

/** Emails every vendor invited to a flash offer (each once). */
export async function sendFlashInvites(offerId: string) {
  const svc = createServiceClient();
  const { data: o } = await svc.from("flash_offers").select("id, name, starts_at, ends_at, max_pct").eq("id", offerId).single();
  if (!o) return 0;
  const { data: invited } = await svc.from("flash_offer_vendors").select("vendors(id, display_name, email)").eq("offer_id", offerId).eq("status", "invited");
  let n = 0;
  for (const row of invited ?? []) {
    const v = row.vendors as unknown as { id: string; display_name: string; email: string };
    await sendEmail({
      to: v.email,
      template: "flash_invite",
      vendorId: v.id,
      data: {
        name: v.display_name,
        offer: o.name,
        window: `from ${formatStamp(o.starts_at)} to ${formatStamp(o.ends_at)} (Sri Lanka time)`,
        max_pct: pct(Number(o.max_pct)),
        join_by: formatStamp(o.starts_at),
        url: `${SITE_URL}/dashboard/flash`,
      },
    }).catch((e) => console.error("flash invite", v.id, e));
    n++;
  }
  return n;
}
