import "server-only";
import type { CategoryKey } from "@/lib/catalog-types";
import { noticeFor, PRIOR_BOOKINGS } from "@/lib/content";
import { adminRecipients, deliverEmail, queueEmail, supportEmail } from "@/lib/email/send";
import type { BookingEmail } from "@/lib/email/templates";
import { SITE_URL } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";
import { formatRange, formatStamp } from "@/lib/time";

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
    prior_bookings: PRIOR_BOOKINGS[r.prior_bookings] + (r.prior_bookings === 3 ? ` (${r.prior_bookings_count} times)` : ""),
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
