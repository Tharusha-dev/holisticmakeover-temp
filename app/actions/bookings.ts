"use server";

import { after } from "next/server";
import { z } from "zod";
import { ActionError, dbMessage, requireAdmin, resolveVendorTarget, run, type ActionResult } from "@/lib/auth";
import { sendConfirmRequest, sendDeclined, sendVerified } from "@/lib/bookings";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * The two-step confirmation: the vendor confirms (with the standard fee) or declines, the customer
 * answers Yes or No from the emailed link, and the admin decides anything that lands in review.
 * The rules live in the database functions; these actions check input and send the emails.
 */

const uuid = z.uuid();

const statusInput = z.object({
  id: z.uuid(),
  status: z.enum(["confirmed", "declined", "cancelled"]),
  fee: z.coerce.number().int("Enter the fee in whole rupees.").positive("Enter your standard fee in LKR.").max(100_000_000).optional(),
});

/** Vendor (own requests) or admin with vendorId. */
export async function setBookingStatus(input: z.input<typeof statusInput>, vendorId?: string | null): Promise<ActionResult> {
  return run(async () => {
    const parsed = statusInput.safeParse(input);
    if (!parsed.success) throw new ActionError(parsed.error.issues[0]?.message ?? "Please check the form.");
    const ctx = await resolveVendorTarget(vendorId && uuid.safeParse(vendorId).success ? vendorId : null);
    const { id, status, fee } = parsed.data;
    if (status === "confirmed" && !fee) return { ok: false, error: "Enter your standard fee in LKR.", fields: { fee: "Enter your standard fee." } };

    const { error } = await ctx.sb.rpc("booking_set_status", { p_id: id, p_status: status, p_fee: fee });
    if (error) throw error;

    if (status === "confirmed") after(() => sendConfirmRequest(id).catch((e) => console.error("confirm email", id, e)));
    if (status === "declined") after(() => sendDeclined(id).catch((e) => console.error("declined email", id, e)));
    return {
      ok: true,
      message:
        status === "confirmed"
          ? "Confirmed. We emailed the customer to confirm the booking too."
          : status === "declined"
            ? "Declined. We told the customer."
            : "Marked as cancelled.",
    };
  });
}

/** The customer's answer from /b/confirm/[token]. No login: the token is the permission. */
export async function respondToBooking(input: { token: string; answer: "yes" | "no" }): Promise<ActionResult<{ status: string }>> {
  return run(async () => {
    const token = String(input.token ?? "");
    if (!/^[0-9a-f]{48}$/.test(token) || (input.answer !== "yes" && input.answer !== "no")) throw new ActionError("This link is not valid.");
    const svc = createServiceClient();
    const { data: status, error } = await svc.rpc("booking_customer_respond", { p_token: token, p_answer: input.answer });
    if (error) {
      const msg = dbMessage(error);
      if (msg) throw new ActionError(msg);
      throw error;
    }
    if (status === "verified") {
      const { data: t } = await svc.from("booking_tokens").select("booking_request_id").eq("token", token).single();
      if (t) after(() => sendVerified(t.booking_request_id).catch((e) => console.error("verified email", e)));
    }
    return { ok: true, data: { status } };
  });
}

/** Admin › Bookings to review: Verify or Not verified, with an optional note. */
export async function adminReviewBooking(input: { id: string; verified: boolean; note?: string }): Promise<ActionResult> {
  return run(async () => {
    if (!uuid.safeParse(input.id).success) throw new ActionError("Invalid booking.");
    const { sb } = await requireAdmin();
    const { data, error } = await sb.rpc("admin_review_booking", { p_id: input.id, p_verified: !!input.verified, p_note: String(input.note ?? "").slice(0, 500) });
    if (error) throw error;
    if (data?.status === "verified") after(() => sendVerified(input.id).catch((e) => console.error("verified email", e)));
    return { ok: true, message: input.verified ? "Verified." : "Marked as not verified." };
  });
}
