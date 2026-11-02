"use server";

import { after } from "next/server";
import { z } from "zod";
import { ActionError, check, requireAdmin, run, type ActionResult } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { sendFlashInvites } from "@/lib/flash-emails";
import type { Json } from "@/lib/supabase/database.types";
import { emailSchema, firstIssue, normalizeMobile, phoneSchema } from "@/lib/validation";

/**
 * Admin: member discount settings, manual tier changes, blocked customers, removing a discount and
 * flash offers. Every change is written to the audit log by database triggers (who and when).
 */

const pctField = z.coerce.number("Enter a number.").min(0, "Use 0 or more.").max(100, "Use 100 or less.");
const optionalInt = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().int("Use a whole number.").min(min).max(max).nullable());

const DISCOUNT_SETTINGS = z.object({
  discount_silver_event_services: pctField,
  discount_silver_event_prep: pctField,
  discount_gold_event_services: pctField,
  discount_gold_event_prep: pctField,
  gold_other_bookings: z.coerce.number().int().min(0).max(50),
  gold_window_months: z.coerce.number().int().min(1).max(120),
  gold_required_type: z.string().min(1),
  discount_start_date: z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.").nullable()),
  flash_max_pct: z.coerce.number().min(1).max(40, "Flash offers are capped at 40%."),
  blackout_max_days_per_year: optionalInt(1, 366),
  tier_checks_per_hour: z.coerce.number().int().min(1).max(1000),
  confirm_link_days: z.coerce.number().int().min(1).max(60),
  confirm_reminder_day: z.coerce.number().int().min(1).max(30),
});
const SETTING_LABELS: Record<string, string> = {
  discount_silver_event_services: "Silver, event service vendors",
  discount_silver_event_prep: "Silver, event prep vendors",
  discount_gold_event_services: "Gold, event service vendors",
  discount_gold_event_prep: "Gold, event prep vendors",
  gold_other_bookings: "Other verified bookings needed",
  gold_window_months: "Window (months)",
  discount_start_date: "Discounts apply from",
  flash_max_pct: "Maximum flash offer",
  blackout_max_days_per_year: "Maximum blackout days",
  tier_checks_per_hour: "Checks allowed per hour",
  confirm_link_days: "Confirmation link days",
  confirm_reminder_day: "Reminder day",
};

export async function adminSaveDiscountSettings(input: Record<string, string>): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const parsed = DISCOUNT_SETTINGS.safeParse(input);
    if (!parsed.success) throw new ActionError((SETTING_LABELS[String(parsed.error.issues[0]?.path[0])] ?? "Settings") + ": " + firstIssue(parsed.error));
    const s = parsed.data;
    const catalog = await getCatalog();
    if (!catalog.types.some((t) => t.key === s.gold_required_type)) throw new ActionError("Choose the category Gold must include.");
    if (s.confirm_reminder_day >= s.confirm_link_days) throw new ActionError("The reminder must go before the link expires.");
    // settings.value is NOT NULL: a blank setting is stored as "" (the database helpers read "" as "not set")
    check(await sb.from("settings").upsert(Object.entries(s).map(([key, value]) => ({ key, value: (value ?? "") as Json }))));
    return { ok: true, message: "Settings saved. Every change is logged with the admin's name and time." };
  });
}

const keyOf = (email: string, phone: string) => {
  const e = emailSchema.safeParse(email);
  const p = phoneSchema.safeParse(phone);
  if (!e.success || !p.success) throw new ActionError("Invalid customer.");
  return { email: e.data, phone: p.data };
};

/** Change a customer's tier by hand (Silver or Gold), or go back to the automatic tier. */
export async function adminSetTier(input: { email: string; mobile: string; tier: "silver" | "gold" | "auto"; reason: string }): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const { email, phone } = keyOf(input.email, input.mobile);
    // same as private.customer_key() in the database
    const key = email + " " + normalizeMobile(phone);
    if (input.tier === "auto") {
      check(await sb.from("customer_overrides").delete().eq("customer_key", key));
      return { ok: true, message: "The tier is worked out automatically again." };
    }
    const reason = String(input.reason ?? "").trim();
    if (reason.length < 3) return { ok: false, error: "Give a reason (it is logged).", fields: { reason: "Give a reason." } };
    check(await sb.from("customer_overrides").upsert({ customer_key: key, tier: input.tier, reason: reason.slice(0, 500), set_at: new Date().toISOString() }));
    return { ok: true, message: `Tier set to ${input.tier === "gold" ? "Gold" : "Silver"}.` };
  });
}

/** Block an email or mobile from discounts (they can still book), with a reason; or lift a block. */
export async function adminBlock(input: { kind: "email" | "mobile"; value: string; reason: string }): Promise<ActionResult> {
  return run(async () => {
    const { sb, user } = await requireAdmin();
    if (input.kind !== "email" && input.kind !== "mobile") throw new ActionError("Choose email or mobile.");
    const v = input.kind === "email" ? emailSchema.safeParse(input.value) : phoneSchema.safeParse(input.value);
    if (!v.success) throw new ActionError(firstIssue(v.error));
    const reason = String(input.reason ?? "").trim();
    if (reason.length < 3) return { ok: false, error: "Give a reason (it is logged).", fields: { reason: "Give a reason." } };
    const { error } = await sb.from("blocked_customers").insert({ kind: input.kind, value: v.data, reason: reason.slice(0, 500), blocked_by: user.id });
    if (error?.code === "23505") throw new ActionError("That " + input.kind + " is already blocked.");
    if (error) throw error;
    return { ok: true, message: `Blocked from discounts. They can still send booking requests.` };
  });
}

export async function adminUnblock(id: number): Promise<ActionResult> {
  return run(async () => {
    const { sb, user } = await requireAdmin();
    check(await sb.from("blocked_customers").update({ unblocked_at: new Date().toISOString(), unblocked_by: user.id }).eq("id", Number(id)).is("unblocked_at", null));
    return { ok: true, message: "Block lifted." };
  });
}

export async function adminRemoveDiscount(input: { id: string; reason: string }): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    if (!z.uuid().safeParse(input.id).success) throw new ActionError("Invalid booking.");
    const { error } = await sb.rpc("admin_remove_discount", { p_id: input.id, p_reason: String(input.reason ?? "") });
    if (error) throw error;
    return { ok: true, message: "Discount removed from this booking." };
  });
}

// ---------------------------------------------------------------------------
// Flash offers
// ---------------------------------------------------------------------------

const flashInput = z
  .object({
    name: z.string().trim().min(3, "Give the offer a name.").max(120),
    starts: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose when it starts."),
    ends: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose when it ends."),
    max_pct: z.coerce.number().min(1, "Choose the maximum discount.").max(40, "Flash offers go up to 40%."),
    audience: z.enum(["types", "vendors", "groups"]),
    groups: z.array(z.enum(["event_services", "event_prep"])).default([]),
    type_ids: z.array(z.number().int()).max(200).default([]),
    vendor_ids: z.array(z.uuid()).max(1000).default([]),
  })
  .refine((f) => f.audience !== "groups" || f.groups.length > 0, "Choose at least one vendor group.")
  .refine((f) => f.audience !== "types" || f.type_ids.length > 0, "Choose at least one vendor type.")
  .refine((f) => f.audience !== "vendors" || f.vendor_ids.length > 0, "Add at least one vendor.");

/**
 * Times are entered in Sri Lanka time ("YYYY-MM-DDTHH:MM"). The invited vendors (by vendor type, picked
 * one by one, or every vendor in the groups) are emailed.
 */
export async function adminCreateFlashOffer(input: z.input<typeof flashInput>): Promise<ActionResult<{ id: string }>> {
  return run(async () => {
    const { sb } = await requireAdmin();
    const parsed = flashInput.safeParse(input);
    if (!parsed.success) throw new ActionError(firstIssue(parsed.error));
    const f = parsed.data;
    const startsAt = new Date(f.starts + ":00+05:30").toISOString();
    const endsAt = new Date(f.ends + ":00+05:30").toISOString();
    if (endsAt <= startsAt) throw new ActionError("The offer must end after it starts.");
    const { data: id, error } = await sb.rpc("admin_create_flash_offer", {
      p_name: f.name,
      p_starts_at: startsAt,
      p_ends_at: endsAt,
      p_max_pct: f.max_pct,
      p_audience: f.audience,
      p_groups: f.groups,
      p_type_ids: f.type_ids,
      p_vendor_ids: f.vendor_ids,
    });
    if (error) throw error;
    after(() => sendFlashInvites(id).catch((e) => console.error("flash invites", id, e)));
    return { ok: true, data: { id }, message: "Flash offer created. We are emailing the invited vendors." };
  });
}

export type FlashVendorHit = { id: string; name: string; type: string };

/** Vendors that can be invited to a flash offer (event services and event prep, not suspended), by name, email or username. */
export async function adminSearchFlashVendors(q: string): Promise<FlashVendorHit[]> {
  const { sb } = await requireAdmin();
  const term = String(q ?? "").trim().slice(0, 80);
  if (term.length < 2) return [];
  const like = `%${term.replace(/[%_,()]/g, " ")}%`;
  const { data, error } = await sb
    .from("admin_vendor_list")
    .select("id, display_name, type_name")
    .in("category_key", ["event_services", "event_prep"])
    .eq("suspended", false)
    .or(`display_name.ilike.${like},email.ilike.${like},username.ilike.${like}`)
    .order("display_name")
    .limit(20);
  if (error) throw error;
  return (data ?? []).map((v) => ({ id: v.id!, name: v.display_name!, type: v.type_name ?? "" }));
}

export async function adminEndFlashOffer(id: string): Promise<ActionResult> {
  return run(async () => {
    const { sb } = await requireAdmin();
    if (!z.uuid().safeParse(id).success) throw new ActionError("Invalid offer.");
    check(await sb.from("flash_offers").update({ ended_at: new Date().toISOString() }).eq("id", id).is("ended_at", null));
    return { ok: true, message: "The offer has ended." };
  });
}
