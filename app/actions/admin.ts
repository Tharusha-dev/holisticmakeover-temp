"use server";

import { updateTag } from "next/cache";
import { z } from "zod";
import { ActionError, check, requireAdmin, run, type ActionResult } from "@/lib/auth";
import { sendBookingEmails } from "@/lib/bookings";
import { CATALOG_TAG, getCatalog } from "@/lib/catalog";
import { formatLkr, typeById, typeByKey, videoAddon } from "@/lib/catalog-types";
import { deliverEmail, sendEmail, sendLinkEmail } from "@/lib/email/send";
import { LINK_TEMPLATES, type TemplateName } from "@/lib/email/templates";
import { confirmUrl } from "@/lib/links";
import { nextPeriod } from "@/lib/payments";
import { createServiceClient } from "@/lib/supabase/server";
import { formatDay, isDate, toInstant } from "@/lib/time";
import { ADMIN_EMAIL } from "@/lib/server-env";
import { emailSchema, firstIssue, phoneSchema, signupDetailsSchema } from "@/lib/validation";
import { checkUsernameFor } from "@/lib/username-server";
import { refreshVendor } from "@/lib/vendors";

/** Every admin action checks the role on the server; RLS checks it again in the database. */

const uuid = z.uuid();

async function vendorRow(vendorId: string) {
  if (!uuid.safeParse(vendorId).success) throw new ActionError("Invalid vendor.");
  const { sb, user } = await requireAdmin();
  const { data } = await sb.from("vendors").select("id, username, email, display_name, email_confirmed_at, listing_paid_until, plan_id, vendor_type_id").eq("id", vendorId).maybeSingle();
  if (!data) throw new ActionError("Vendor not found.");
  return { sb, user, v: data };
}

export async function adminSetVerified(vendorId: string, verified: boolean): Promise<ActionResult> {
  return run(async () => {
    const { sb, v } = await vendorRow(vendorId);
    check(await sb.from("vendors").update({ verified: !!verified }).eq("id", v.id));
    await refreshVendor(v.id, v.username);
    return { ok: true, message: verified ? "Marked as Verified." : "Marked as Unverified." };
  });
}

export async function adminSetSuspended(vendorId: string, suspended: boolean): Promise<ActionResult> {
  return run(async () => {
    const { sb, v } = await vendorRow(vendorId);
    check(await sb.from("vendors").update({ suspended: !!suspended }).eq("id", v.id));
    await refreshVendor(v.id, v.username);
    return { ok: true, message: suspended ? "Suspended: hidden from customers." : "Restored." };
  });
}

/** Account fields the admin edits: name, username, email (changed at once in Auth) and phone. */
export async function adminUpdateAccount(vendorId: string, input: { display_name: string; username: string; email: string; phone: string }): Promise<ActionResult> {
  return run(async () => {
    const { sb, v } = await vendorRow(vendorId);
    const name = z.string().trim().min(2).max(120).safeParse(input.display_name);
    if (!name.success) throw new ActionError("Enter a display name.");
    const handle = await checkUsernameFor(String(input.username ?? ""), v.id);
    if (handle.problem) throw new ActionError("Username: " + handle.problem);
    const username = handle.username;
    const email = emailSchema.safeParse(input.email);
    if (!email.success) throw new ActionError(firstIssue(email.error));
    const phone = phoneSchema.safeParse(input.phone);
    if (!phone.success) throw new ActionError(firstIssue(phone.error));

    if (email.data !== v.email) {
      const svc = createServiceClient();
      const { error } = await svc.auth.admin.updateUserById(v.id, { email: email.data, email_confirm: true });
      if (error) throw new ActionError(error.code === "email_exists" ? "Another account already uses that email." : error.message);
    }
    const { error } = await sb.from("vendors").update({ display_name: name.data, username, phone: phone.data }).eq("id", v.id);
    if (error) throw error.code === "23505" ? new ActionError("That username is taken.") : error;
    await refreshVendor(v.id, v.username);
    if (username !== v.username) await refreshVendor(v.id, username);
    return { ok: true, message: "Saved." };
  });
}

/** Category and type changes are admin-only; answers that no longer apply are removed. */
export async function adminChangeType(vendorId: string, typeId: number): Promise<ActionResult> {
  return run(async () => {
    const { sb, v } = await vendorRow(vendorId);
    const catalog = await getCatalog();
    const t = typeById(catalog, Number(typeId));
    if (!t) throw new ActionError("Choose a vendor type.");
    if (t.id === v.vendor_type_id) return { ok: true };
    check(await sb.rpc("admin_change_vendor_type", { p_vendor: v.id, p_type: t.id }));
    await refreshVendor(v.id, v.username);
    return { ok: true, message: `Changed to ${t.name}. Answers that do not apply to this type were removed.` };
  });
}

/** Sets listing_paid_until to the end of a chosen date (Colombo time). */
export async function adminExtendListing(vendorId: string, until: string): Promise<ActionResult> {
  return run(async () => {
    const { sb, v } = await vendorRow(vendorId);
    if (!isDate(until)) throw new ActionError("Choose a date.");
    check(await sb.from("vendors").update({ listing_paid_until: toInstant(until, "24:00") }).eq("id", v.id));
    await refreshVendor(v.id, v.username);
    return { ok: true, message: "Listing paid until " + formatDay(toInstant(until, "23:59")) + "." };
  });
}

/**
 * Records a refund made in the PayHere merchant portal (refunds are not sent from here). The listing
 * period is left as it is; shorten it from the vendor page if the refund should end the listing.
 */
export async function adminMarkRefunded(paymentId: string, note: string): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    if (!z.uuid().safeParse(paymentId).success) throw new ActionError("Payment not found.");
    const reason = String(note ?? "").trim();
    if (reason.length < 3) throw new ActionError("Give a short note, for example the PayHere refund number.");
    const { data, error } = await sb.from("payments").update({ status: "refunded", note: reason.slice(0, 300) }).eq("id", paymentId).eq("status", "succeeded").select("id");
    if (error) throw error;
    if (!data?.length) throw new ActionError("Only a paid payment can be marked refunded.");
    return { ok: true, message: "Marked refunded." };
  });
}

/** Records a payment received outside the site and extends the listing by one period. */
export async function adminRecordPayment(vendorId: string, input: { amount: number; note: string }): Promise<ActionResult> {
  return run(async () => {
    const { sb, user, v } = await vendorRow(vendorId);
    const amount = z.coerce.number().int().min(0).max(10_000_000).safeParse(input.amount);
    if (!amount.success) throw new ActionError("Enter the amount in LKR.");
    const catalog = await getCatalog();
    const plan = catalog.plans.find((p) => p.id === (v.plan_id ?? typeById(catalog, v.vendor_type_id)?.planId))!;
    const period = nextPeriod(v.listing_paid_until, plan.periodMonths);
    const { data: pay, error } = await sb
      .from("payments")
      .insert({
        vendor_id: v.id,
        plan_id: plan.id,
        amount_lkr: amount.data,
        provider: "manual",
        status: "succeeded",
        period_start: period.start,
        period_end: period.end,
        note: String(input.note ?? "").slice(0, 300) || null,
        created_by: user.id,
      })
      .select("*")
      .single();
    if (error) throw error;
    check(await sb.from("vendors").update({ listing_paid_until: period.end }).eq("id", v.id));
    await refreshVendor(v.id, v.username);
    await sendEmail({
      to: v.email,
      template: "payment_receipt",
      vendorId: v.id,
      data: {
        name: v.display_name,
        amount: formatLkr(pay.amount_lkr),
        plan: plan.name,
        period: formatDay(period.start) + " to " + formatDay(period.end),
        reference: pay.id.slice(0, 8).toUpperCase(),
        paid_on: formatDay(pay.created_at),
        method: "Recorded by the admin",
      },
    }).catch((e) => console.error(e));
    return { ok: true, message: "Payment recorded. Listing paid until " + formatDay(period.end) + "." };
  });
}

/** auth.admin.generateLink({ type: 'recovery' }) and email it to the vendor. */
export async function adminSendPasswordReset(vendorId: string): Promise<ActionResult> {
  return run(async () => {
    const { v } = await vendorRow(vendorId);
    const { data, error } = await createServiceClient().auth.admin.generateLink({ type: "recovery", email: v.email });
    if (error || !data.properties?.hashed_token) throw new ActionError(error?.message ?? "Could not create the link.");
    await sendLinkEmail({
      to: v.email,
      template: "password_reset",
      vendorId: v.id,
      data: { url: confirmUrl(data.properties.hashed_token, "recovery", "/reset-password"), by_admin: true },
    });
    return { ok: true, message: "Password reset link sent to " + v.email + "." };
  });
}

export async function adminResendConfirmation(vendorId: string): Promise<ActionResult> {
  return run(async () => {
    const { v } = await vendorRow(vendorId);
    if (v.email_confirmed_at) throw new ActionError("This email is already confirmed.");
    const { data, error } = await createServiceClient().auth.admin.generateLink({ type: "magiclink", email: v.email });
    if (error || !data.properties?.hashed_token) throw new ActionError(error?.message ?? "Could not create the link.");
    await sendLinkEmail({
      to: v.email,
      template: "confirm_email",
      vendorId: v.id,
      data: { name: v.display_name, url: confirmUrl(data.properties.hashed_token, "email", "/dashboard") },
    });
    return { ok: true, message: "Confirmation email sent to " + v.email + "." };
  });
}

// ---------------------------------------------------------------------------
// Booking request emails
// ---------------------------------------------------------------------------

export async function adminResendBookingEmails(requestId: string): Promise<ActionResult> {
  return run(async () => {
    await requireAdmin();
    if (!uuid.safeParse(requestId).success) throw new ActionError("Invalid request.");
    const n = await sendBookingEmails(requestId);
    return { ok: true, message: `Sent ${n} emails again.` };
  });
}

/** Retries one logged email now (link emails cannot be resent; ask the user to request a new link). */
export async function adminRetryEmail(emailId: string): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const { data } = await sb.from("email_log").select("id, template, status").eq("id", emailId).maybeSingle();
    if (!data) throw new ActionError("Email not found.");
    if (LINK_TEMPLATES.includes(data.template as TemplateName)) throw new ActionError("Sign-in link emails cannot be resent. Send a new link instead.");
    check(await sb.from("email_log").update({ status: "queued", attempts: 0, next_attempt_at: new Date().toISOString() }).eq("id", data.id));
    await deliverEmail(data.id);
    const { data: after } = await sb.from("email_log").select("status, last_error").eq("id", data.id).single();
    return after?.status === "failed" ? { ok: false, error: "Sending failed again: " + after.last_error } : { ok: true, message: "Sent." };
  });
}

// ---------------------------------------------------------------------------
// Settings: admin email list and support address
// ---------------------------------------------------------------------------

export async function adminAddEmail(email: string): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) throw new ActionError(firstIssue(parsed.error));
    const { error } = await sb.from("admin_notification_emails").insert({ email: parsed.data });
    if (error) throw error.code === "23505" ? new ActionError("That address is already on the list.") : error;
    return { ok: true, message: "Added." };
  });
}

export async function adminRemoveEmail(id: string): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    check(await sb.from("admin_notification_emails").delete().eq("id", id));
  });
}

export async function adminToggleEmail(id: string, active: boolean): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    check(await sb.from("admin_notification_emails").update({ active: !!active }).eq("id", id));
  });
}

export async function adminTestEmail(id: string): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const { data } = await sb.from("admin_notification_emails").select("email").eq("id", id).maybeSingle();
    if (!data) throw new ActionError("Address not found.");
    const logId = await sendEmail({ to: data.email, template: "admin_test", data: { sent_at: new Date().toISOString() } });
    const { data: row } = await sb.from("email_log").select("status, last_error").eq("id", logId).single();
    if (row?.status === "failed") return { ok: false, error: "Sending failed: " + row.last_error };
    return { ok: true, message: row?.status === "skipped" ? "Logged only: RESEND_API_KEY is not set." : "Test email sent to " + data.email + "." };
  });
}

const SETTINGS_SCHEMA = z.object({
  support_email: emailSchema,
  booking_horizon_months: z.coerce.number().int().min(1).max(36),
  rate_limit_email_per_hour: z.coerce.number().int().min(1).max(100),
  rate_limit_ip_per_hour: z.coerce.number().int().min(1).max(500),
  duplicate_window_minutes: z.coerce.number().int().min(1).max(1440),
});

export async function adminSaveSettings(input: Record<string, string>): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const parsed = SETTINGS_SCHEMA.safeParse(input);
    if (!parsed.success) throw new ActionError(firstIssue(parsed.error));
    check(await sb.from("settings").upsert(Object.entries(parsed.data).map(([key, value]) => ({ key, value }))));
    return { ok: true, message: "Settings saved." };
  });
}

// ---------------------------------------------------------------------------
// Option lists (add, rename, hide; never delete one in use)
// ---------------------------------------------------------------------------

const optionValue = (label: string) =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40) || "option";

export async function adminSaveOption(input: {
  table: "attribute_options" | "locations" | "languages";
  id?: number | null;
  label: string;
  hidden?: boolean;
  /** new attribute option */
  defId?: number;
  typeId?: number | null;
  /** the parent option, for a dependent question (a Specialty's Category) */
  parentId?: number | null;
  /** new location */
  country?: string;
  isOnline?: boolean;
  /** new language */
  extended?: boolean;
}): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const label = String(input.label ?? "").trim();
    if (label.length < 1 || label.length > 120) throw new ActionError("Enter a label.");
    const hidden = !!input.hidden;

    if (input.table === "attribute_options") {
      if (input.id) check(await sb.from("attribute_options").update({ label, hidden }).eq("id", input.id));
      else {
        const parentId = input.parentId ? Number(input.parentId) : null;
        // a dependent option's value starts with its parent's, so the same label can sit under two parents
        const parent = parentId ? (await sb.from("attribute_options").select("value").eq("id", parentId).maybeSingle()).data : null;
        if (parentId && !parent) throw new ActionError("That parent option no longer exists.");
        let last = sb.from("attribute_options").select("sort").eq("attribute_def_id", Number(input.defId));
        if (parentId) last = last.eq("parent_option_id", parentId);
        const { data: lastRow } = await last.order("sort", { ascending: false }).limit(1).maybeSingle();
        const { error } = await sb.from("attribute_options").insert({
          attribute_def_id: Number(input.defId),
          vendor_type_id: input.typeId ? Number(input.typeId) : null,
          value: (parent ? parent.value + "_" : "") + optionValue(label),
          label,
          hidden,
          sort: (lastRow?.sort ?? 0) + 1,
          parent_option_id: parentId,
        });
        if (error) throw error.code === "23505" ? new ActionError("That option already exists.") : error;
      }
    } else if (input.table === "locations") {
      if (input.id) check(await sb.from("locations").update({ name: label, hidden }).eq("id", input.id));
      else {
        const country = String(input.country ?? "Sri Lanka").trim() || "Sri Lanka";
        const { data: last } = await sb.from("locations").select("sort").eq("country", country).order("sort", { ascending: false }).limit(1).maybeSingle();
        const { error } = await sb.from("locations").insert({ country, name: label, hidden, is_online: !!input.isOnline, sort: (last?.sort ?? 0) + 1 });
        if (error) throw error.code === "23505" ? new ActionError("That location already exists.") : error;
      }
    } else if (input.table === "languages") {
      if (input.id) check(await sb.from("languages").update({ name: label, hidden }).eq("id", input.id));
      else {
        const { data: last } = await sb.from("languages").select("sort").order("sort", { ascending: false }).limit(1).maybeSingle();
        const { error } = await sb.from("languages").insert({ name: label, hidden, extended: !!input.extended, sort: (last?.sort ?? 0) + 1 });
        if (error) throw error.code === "23505" ? new ActionError("That language already exists.") : error;
      }
    } else throw new ActionError("Unknown list.");

    updateTag(CATALOG_TAG);
    return { ok: true, message: "Saved." };
  });
}

/** Deletes an option only when no vendor or request uses it; otherwise hide it instead. */
export async function adminDeleteOption(table: "attribute_options" | "locations" | "languages", id: number): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    if (!["attribute_options", "locations", "languages"].includes(table)) throw new ActionError("Unknown list.");
    if (table === "attribute_options") {
      const { count } = await sb.from("attribute_options").select("id", { count: "exact", head: true }).eq("parent_option_id", Number(id));
      if (count) throw new ActionError("This option has options under it (for example specialties). Delete those first, or hide this one instead.");
    }
    const { error } = await sb.from(table).delete().eq("id", Number(id));
    if (error) {
      if (error.code === "23503") throw new ActionError("This option is in use, so it cannot be deleted. Hide it instead.");
      throw error;
    }
    updateTag(CATALOG_TAG);
    return { ok: true, message: "Deleted." };
  });
}

// ---------------------------------------------------------------------------
// Register a new vendor (the sign-up funnel without payment, ending with an invite link)
// ---------------------------------------------------------------------------

type NewVendorInput = { typeKey: string; name: string; username: string; email: string; phone: string };

async function checkNewVendor(input: NewVendorInput) {
  const catalog = await getCatalog();
  const type = typeByKey(catalog, input.typeKey);
  if (!type) throw new ActionError("Choose what the vendor offers.");
  const parsed = signupDetailsSchema.safeParse(input);
  if (!parsed.success) throw new ActionError(firstIssue(parsed.error));
  const handle = await checkUsernameFor(String(input.username ?? ""));
  if (handle.problem) return { problem: { ok: false as const, error: handle.problem, fields: { username: handle.problem } } };
  const svc = createServiceClient();
  const { data: taken } = await svc.from("vendors").select("id").eq("email", parsed.data.email).maybeSingle();
  if (taken || (ADMIN_EMAIL && parsed.data.email === ADMIN_EMAIL)) return { problem: { ok: false as const, error: "EMAIL_EXISTS" } };
  return { catalog, type, details: parsed.data, username: handle.username };
}

/** The details step of Admin › Register new vendor: same checks as sign-up, nothing saved yet. */
export async function adminCheckNewVendor(input: NewVendorInput): Promise<ActionResult> {
  return run(async () => {
    await requireAdmin();
    const c = await checkNewVendor(input);
    return "problem" in c ? c.problem! : { ok: true };
  });
}

/**
 * Creates the vendor (Unverified, first listing period included, optional profile video) and emails
 * an invite link; the vendor sets a password and lands in the dashboard to complete the profile.
 */
export async function adminRegisterVendor(input: NewVendorInput & { video?: boolean }): Promise<ActionResult<{ id: string; email: string }>> {
  return run(async () => {
    const { user } = await requireAdmin();
    const c = await checkNewVendor(input);
    if ("problem" in c) return c.problem!;
    const { catalog, type, details, username } = c;
    const plan = catalog.plans.find((p) => p.id === type.planId)!;
    const svc = createServiceClient();

    const { data: link, error: linkErr } = await svc.auth.admin.generateLink({ type: "invite", email: details.email, options: { data: { name: details.name } } });
    if (linkErr || !link.user) {
      if (linkErr?.code === "email_exists" || linkErr?.code === "user_already_exists") return { ok: false, error: "EMAIL_EXISTS" };
      throw linkErr ?? new Error("generateLink returned no user");
    }
    const id = link.user.id;
    const period = nextPeriod(null, plan.periodMonths);
    const { error: vErr } = await svc.from("vendors").insert({
      id,
      vendor_type_id: type.id,
      username,
      display_name: details.name,
      email: details.email,
      phone: details.phone,
      plan_id: plan.id,
      listing_paid_until: period.end,
      created_by_admin: true,
      invited_at: new Date().toISOString(),
    });
    if (vErr) {
      await svc.auth.admin.deleteUser(id);
      if (vErr.code === "23505" && vErr.message.includes("username")) return { ok: false, error: "That username is taken.", fields: { username: "That username is taken." } };
      throw vErr;
    }
    check(
      await svc.from("payments").insert({
        vendor_id: id,
        plan_id: plan.id,
        amount_lkr: 0,
        provider: "manual",
        status: "succeeded",
        period_start: period.start,
        period_end: period.end,
        note: "Registered by the admin: first period included",
        created_by: user.id,
      }),
    );
    const addon = input.video ? videoAddon(catalog) : undefined;
    if (addon) {
      const { data: vp } = await svc
        .from("payments")
        .insert({ vendor_id: id, plan_id: addon.id, purpose: "profile_video", amount_lkr: 0, provider: "manual", status: "succeeded", note: "Included by the admin", created_by: user.id })
        .select("id")
        .single();
      await svc.from("profile_videos").insert({ vendor_id: id, payment_id: vp?.id ?? null, source: "admin", amount_lkr: 0 });
    }

    await sendLinkEmail({
      to: details.email,
      template: "admin_invite",
      vendorId: id,
      data: { name: details.name, type: type.name, url: confirmUrl(link.properties.hashed_token, "invite", "/reset-password?invite=1") },
    }).catch((e) => console.error("invite", id, e));
    return { ok: true, data: { id, email: details.email }, message: "Invite sent." };
  });
}

/** A new invite link for a vendor the admin registered who has not set a password yet. */
export async function adminResendInvite(vendorId: string): Promise<ActionResult> {
  return run(async () => {
    const { v } = await vendorRow(vendorId);
    const { data, error } = await createServiceClient().auth.admin.generateLink({ type: "magiclink", email: v.email });
    if (error || !data.properties?.hashed_token) throw new ActionError(error?.message ?? "Could not create the link.");
    const catalog = await getCatalog();
    await sendLinkEmail({
      to: v.email,
      template: "admin_invite",
      vendorId: v.id,
      data: { name: v.display_name, type: typeById(catalog, v.vendor_type_id)?.name ?? "vendor", url: confirmUrl(data.properties.hashed_token, "magiclink", "/reset-password?invite=1") },
    });
    check(await createServiceClient().from("vendors").update({ invited_at: new Date().toISOString() }).eq("id", v.id));
    return { ok: true, message: "A new invite link was sent to " + v.email + "." };
  });
}

// ---------------------------------------------------------------------------
// Plans and payments, profile videos
// ---------------------------------------------------------------------------

const planInput = z
  .object({
    id: z.coerce.number().int().positive(),
    amount: z.coerce.number().int("Use whole rupees.").min(0).max(10_000_000),
    period: z.coerce.number().int().min(1).max(60),
    promoAmount: z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int("Use whole rupees.").min(0).max(10_000_000).nullable()),
    promoUntil: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()),
  })
  .refine((p) => (p.promoAmount === null) === (p.promoUntil === null), { message: "Enter both the promotional price and the date it ends, or neither." });

export async function adminSavePlan(input: z.input<typeof planInput>): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const parsed = planInput.safeParse(input);
    if (!parsed.success) throw new ActionError(firstIssue(parsed.error));
    const p = parsed.data;
    check(
      await sb
        .from("price_plans")
        .update({ amount_lkr: p.amount, period_months: p.period, promo_amount_lkr: p.promoAmount, promo_until: p.promoUntil })
        .eq("id", p.id),
    );
    updateTag(CATALOG_TAG);
    return { ok: true, message: "Plan saved." };
  });
}

export async function adminSetVideoStatus(id: string, delivered: boolean): Promise<ActionResult> {
  return run(async () => {
    const { sb, user } = await requireAdmin();
    if (!uuid.safeParse(id).success) throw new ActionError("Invalid video.");
    check(
      await sb
        .from("profile_videos")
        .update({ status: delivered ? "delivered" : "not_delivered", delivered_at: delivered ? new Date().toISOString() : null, updated_by: user.id })
        .eq("id", id),
    );
    return { ok: true, message: delivered ? "Marked as delivered." : "Marked as not delivered." };
  });
}
