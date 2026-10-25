import "server-only";
import type { CategoryKey } from "@/lib/catalog-types";
import { noticeFor } from "@/lib/content";
import { discountDue, discountLabel, ordinal, TIER_LABELS } from "@/lib/discount-labels";
import { adminRecipients, deliverEmail, queueEmail, sendEmail, supportEmail } from "@/lib/email/send";
import type { BookingEmail, BookingStep } from "@/lib/email/templates";
import { SITE_URL } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";
import { formatDay, formatRange, formatStamp } from "@/lib/time";

/** Email data for a saved booking request; also used by the admin's "resend". */
export async function bookingEmailData(requestId: string) {
  const svc = createServiceClient();
  const { data: r, error } = await svc
    .from("booking_requests")
    .select("*, vendors(id, username, display_name, email, vendor_types(key, name, categories(key, name))), locations(name, country)")
    .eq("id", requestId)
    .single();
  if (error) throw error;
  const v = r.vendors as unknown as {
    id: string;
    username: string;
    display_name: string;
    email: string;
    vendor_types: { key: string; name: string; categories: { key: CategoryKey; name: string } };
  };
  const loc = r.locations as unknown as { name: string; country: string };
  const data: BookingEmail = {
    ref_no: r.ref_no,
    vendor_name: v.display_name,
    vendor_type: v.vendor_types.name,
    category: v.vendor_types.categories.name,
    customer_name: r.customer_name,
    customer_email: r.customer_email,
    customer_phone: r.customer_phone,
    occasion: r.occasion,
    event_type: r.event_type,
    location: loc.name + (loc.country !== "Sri Lanka" && loc.country !== "Online" ? ", " + loc.country : ""),
    location_detail: r.location_detail ?? "",
    when: formatRange(r.starts_at, r.ends_at) + " (Sri Lanka time)",
    special_requirements: r.special_requirements ?? "",
    tier: TIER_LABELS[r.tier] ?? r.tier,
    flags: [r.returning_count > 0 && `Returning client · ${ordinal(r.returning_count + 1)} booking with you`, r.discount_source === "flash" && "Flash offer"]
      .filter(Boolean)
      .join(" · "),
    discount_due: discountDue(r),
    discount: discountLabel(r),
    received: formatStamp(r.created_at),
  };
  return { request: r, vendor: v, data };
}

/** Queues and sends the vendor, admin-list and customer emails for a request (section 8). */
export async function sendBookingEmails(requestId: string) {
  const { request, vendor, data } = await bookingEmailData(requestId);
  const ids: string[] = [];
  ids.push(
    await queueEmail({
      to: vendor.email,
      template: "booking_vendor",
      data: { ...data, dashboard_url: `${SITE_URL}/dashboard/requests/${request.id}` },
      replyTo: request.customer_email,
      bookingRequestId: request.id,
      vendorId: vendor.id,
    }),
  );
  for (const to of await adminRecipients()) {
    ids.push(
      await queueEmail({
        to,
        template: "booking_admin",
        data: { ...data, admin_url: `${SITE_URL}/admin/vendors/${vendor.id}` },
        replyTo: request.customer_email,
        bookingRequestId: request.id,
        vendorId: vendor.id,
      }),
    );
  }
  ids.push(
    await queueEmail({
      to: request.customer_email,
      template: "booking_customer",
      data: { ...data, notice: noticeFor(vendor.vendor_types.categories.key, vendor.vendor_types.key), support_email: await supportEmail() },
      replyTo: await supportEmail(),
      bookingRequestId: request.id,
      vendorId: vendor.id,
    }),
  );
  for (const id of ids) await deliverEmail(id);
  return ids.length;
}

/** Summary of a request for the follow-up emails, with the customer's link if one is open. */
async function stepData(requestId: string) {
  const svc = createServiceClient();
  const { data: r, error } = await svc
    .from("booking_requests")
    .select("id, ref_no, customer_name, customer_email, starts_at, ends_at, location_detail, vendors(id, display_name, email), locations(name), booking_tokens(token, expires_at, used_at)")
    .eq("id", requestId)
    .single();
  if (error) throw error;
  const v = r.vendors as unknown as { id: string; display_name: string; email: string };
  const loc = r.locations as unknown as { name: string };
  const tok = r.booking_tokens as unknown as { token: string; expires_at: string; used_at: string | null } | null;
  const step: BookingStep = {
    ref_no: r.ref_no,
    customer_name: r.customer_name,
    vendor_name: v.display_name,
    when: formatRange(r.starts_at, r.ends_at),
    location: loc.name + (r.location_detail ? ", " + r.location_detail : ""),
  };
  return { r, v, tok, step };
}

/** After the vendor confirms (and once more as the reminder): the customer's Yes / No link. */
export async function sendConfirmRequest(requestId: string, reminder = false) {
  const { r, v, tok, step } = await stepData(requestId);
  if (!tok || tok.used_at) return false;
  await sendEmail({
    to: r.customer_email,
    template: "booking_confirm",
    data: { ...step, url: `${SITE_URL}/b/confirm/${tok.token}`, reminder, expires: formatDay(tok.expires_at) },
    replyTo: await supportEmail(),
    bookingRequestId: r.id,
    vendorId: v.id,
  });
  return true;
}

export async function sendDeclined(requestId: string) {
  const { r, v, step } = await stepData(requestId);
  await sendEmail({
    to: r.customer_email,
    template: "booking_declined",
    data: { ...step, support_email: await supportEmail() },
    bookingRequestId: r.id,
    vendorId: v.id,
  });
}

/** "Booking verified" to the customer and the vendor. */
export async function sendVerified(requestId: string) {
  const { r, v, step } = await stepData(requestId);
  const dashboard_url = `${SITE_URL}/dashboard/requests/${r.id}`;
  await sendEmail({ to: r.customer_email, template: "booking_verified", data: { ...step, to_vendor: false, dashboard_url }, bookingRequestId: r.id, vendorId: v.id });
  await sendEmail({ to: v.email, template: "booking_verified", data: { ...step, to_vendor: true, dashboard_url }, bookingRequestId: r.id, vendorId: v.id });
}
