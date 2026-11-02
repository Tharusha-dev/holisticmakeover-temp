"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ActionError, check, resolveVendorTarget, run, type ActionResult } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { categoryByKey, formatLkr, languagesFor, optionsUnder, planDue, typeById, videoAddon } from "@/lib/catalog-types";
import { sendEmail, sendLinkEmail } from "@/lib/email/send";
import { MAX_PORTFOLIO } from "@/lib/image-url";
import { createUploadTicket, deleteStoredImage, verifyUpload, type UploadTicket } from "@/lib/images";
import { confirmUrl } from "@/lib/links";
import { nextPeriod, paymentProvider } from "@/lib/payments";
import { createServiceClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { addDays, addMonths, colomboDate, colomboTime, colomboToday, formatDate, formatDay, isDate, toInstant } from "@/lib/time";
import { emailSchema, firstIssue, profileSchema, slotSchema, type ProfileInput } from "@/lib/validation";
import { checkUsernameFor } from "@/lib/username-server";
import { getVendorRecord, refreshVendor } from "@/lib/vendors";

/**
 * Every action takes an optional vendorId: the admin console passes one (and must be the admin);
 * the dashboard leaves it out and acts on the signed-in vendor. RLS checks both again.
 */

const uuid = z.uuid();
const optId = (id?: string | null) => (id && uuid.safeParse(id).success ? id : null);

// ---------------------------------------------------------------------------
// Profile (section 4)
// ---------------------------------------------------------------------------

/**
 * Saves the fields present in the input. The fields sent are validated for their required answers,
 * so the profile page (which sends everything) enforces every required item and a setup step only its own.
 */
export async function updateProfile(input: ProfileInput, vendorId?: string | null): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    const parsed = profileSchema.safeParse(input);
    if (!parsed.success) throw new ActionError(firstIssue(parsed.error));
    const p = parsed.data;

    const catalog = await getCatalog();
    const rec = await getVendorRecord(ctx.sb, { id: ctx.vendorId });
    if (!rec) throw new ActionError("Vendor not found.");
    const type = typeById(catalog, rec.vendorTypeId)!;
    const cat = categoryByKey(catalog, type.categoryKey)!;

    const errors: Record<string, string> = {};
    if (p.bio !== undefined && !p.bio.trim()) errors.bio = "Write a short bio so customers know what you offer.";
    if (p.location_ids !== undefined) {
      const allowed = catalog.locations.filter((l) => (!l.hidden || rec.locationIds.includes(l.id)) && (!l.isOnline || cat.allowsOnline));
      if (p.location_ids.some((id) => !allowed.some((l) => l.id === id))) errors.locations = "One of the locations is not available.";
      else if (!p.location_ids.length) errors.locations = "Choose at least one location you serve.";
    }
    if (p.language_ids !== undefined) {
      const allowed = languagesFor(catalog, type, true);
      if (p.language_ids.some((id) => !allowed.some((l) => l.id === id))) errors.languages = "One of the languages is not available.";
      else if (!p.language_ids.length) errors.languages = "Choose at least one language.";
    }
    if (p.gender !== undefined && !type.hasGender && p.gender) errors.gender = "Gender does not apply to this vendor type.";
    if (p.attrs) {
      // a dependent question (Specialties) is checked against its parent's answer (Category): the new one when sent, else the saved one
      const all = { ...rec.attrs, ...p.attrs };
      for (const [key, values] of Object.entries(p.attrs)) {
        const q = type.questions.find((x) => x.key === key);
        if (!q) {
          errors[key] = "This question does not apply.";
          continue;
        }
        const chosen = rec.attrs[key] ?? [];
        const offered = optionsUnder(type, q, all);
        if (values.some((v) => !offered.some((o) => o.value === v && (!o.hidden || chosen.includes(v))))) errors[key] = q.parentKey ? "Choose from the list under each of your answers above." : "Choose from the list.";
        else if (q.kind === "single" && values.length > 1) errors[key] = "Choose one answer.";
        else if (q.required && !q.parentKey && !values.length) errors[key] = q.kind === "single" ? "Choose an answer." : "Choose at least one.";
        else if (q.required && q.parentKey) {
          const parent = type.questions.find((x) => x.key === q.parentKey)!;
          const bare = parent.options.filter((po) => (all[parent.key] ?? []).includes(po.value) && offered.some((o) => o.parentId === po.id && !o.hidden) && !offered.some((o) => o.parentId === po.id && values.includes(o.value)));
          if (bare.length) errors[key] = `Choose at least one for ${bare.map((b) => b.label).join(", ")}.`;
        }
      }
    }
    if (p.links) {
      for (const k of Object.keys(p.links)) if (!["website", "facebook", "instagram", "youtube", "tiktok"].includes(k)) delete p.links[k];
      for (const k of Object.keys(p.links)) if (!p.links[k]) delete p.links[k];
    }
    if (Object.keys(errors).length) return { ok: false, error: "Please check the highlighted fields.", fields: errors };

    const { error } = await ctx.sb.rpc("vendor_save_profile", { p_vendor: ctx.vendorId, p: p as unknown as Json });
    if (error) throw error;
    await refreshVendor(ctx.vendorId, rec.username);
    return { ok: true, message: "Saved." };
  });
}

/**
 * Marks the guided setup as done and opens the overview. The browser's router still holds the
 * /dashboard prefetched while setup was unfinished (a redirect back to setup), so purge it first.
 */
export async function finishSetup(): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(null);
    check(await ctx.sb.from("vendors").update({ onboarded_at: new Date().toISOString() }).eq("id", ctx.vendorId));
    revalidatePath("/dashboard", "layout");
    redirect("/dashboard");
  });
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------

export async function getUploadTicket(kind: "profile" | "portfolio", vendorId?: string | null): Promise<ActionResult<UploadTicket>> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    if (kind !== "profile" && kind !== "portfolio") throw new ActionError("Invalid image kind.");
    if (kind === "portfolio") {
      const { count } = await ctx.sb.from("vendor_images").select("id", { count: "exact", head: true }).eq("vendor_id", ctx.vendorId).eq("kind", "portfolio");
      if ((count ?? 0) >= MAX_PORTFOLIO) throw new ActionError(`You can have up to ${MAX_PORTFOLIO} portfolio images. Delete one first.`);
    }
    return { ok: true, data: await createUploadTicket(ctx.vendorId, kind) };
  });
}

/** Records an uploaded image after checking it belongs to this vendor. A new profile picture replaces the old. */
export async function saveImage(
  input: { kind: "profile" | "portfolio"; imageId: string; width: number; height: number },
  vendorId?: string | null,
): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    if (!(await verifyUpload(ctx.vendorId, String(input.imageId)))) throw new ActionError("We could not find the uploaded image. Please try again.");
    const width = Math.max(1, Math.round(Number(input.width) || 1));
    const height = Math.max(1, Math.round(Number(input.height) || 1));

    let old: string | null = null;
    if (input.kind === "profile") {
      const { data } = await ctx.sb.from("vendor_images").select("id, cf_image_id").eq("vendor_id", ctx.vendorId).eq("kind", "profile").maybeSingle();
      if (data) {
        check(await ctx.sb.from("vendor_images").delete().eq("id", data.id));
        old = data.cf_image_id;
      }
    }
    const { data: last } = await ctx.sb.from("vendor_images").select("sort").eq("vendor_id", ctx.vendorId).eq("kind", input.kind).order("sort", { ascending: false }).limit(1).maybeSingle();
    const { error } = await ctx.sb.from("vendor_images").insert({
      vendor_id: ctx.vendorId,
      kind: input.kind === "profile" ? "profile" : "portfolio",
      cf_image_id: String(input.imageId),
      width,
      height,
      sort: (last?.sort ?? 0) + 1,
    });
    if (error) {
      await deleteStoredImage(String(input.imageId));
      throw error;
    }
    if (old) await deleteStoredImage(old);
    const { data: v } = await ctx.sb.from("vendors").select("username").eq("id", ctx.vendorId).single();
    await refreshVendor(ctx.vendorId, v?.username);
  });
}

export async function reorderImages(ids: string[], vendorId?: string | null): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    const list = z.array(z.uuid()).max(10).parse(ids);
    check(await ctx.sb.rpc("vendor_reorder_images", { p_vendor: ctx.vendorId, p_ids: list }));
    await refreshVendor(ctx.vendorId);
  });
}

export async function deleteImage(id: string, vendorId?: string | null): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    const { data } = await ctx.sb.from("vendor_images").select("cf_image_id").eq("id", id).eq("vendor_id", ctx.vendorId).maybeSingle();
    if (!data) throw new ActionError("Image not found.");
    check(await ctx.sb.from("vendor_images").delete().eq("id", id).eq("vendor_id", ctx.vendorId));
    await deleteStoredImage(data.cf_image_id);
    await refreshVendor(ctx.vendorId);
  });
}

// ---------------------------------------------------------------------------
// Availability calendar (section 5)
// ---------------------------------------------------------------------------

export type CalendarData = {
  today: string;
  horizon: string;
  blocks: { id: number; date: string; start: string; end: string; allDay: boolean }[];
  rules: { id: number; weekday: number; start: string; end: string; validFrom: string; validTo: string | null; exceptions: string[] }[];
  requests: { id: string; ref: string; date: string; start: string; end: string; name: string }[];
  /** blackout days (no discount) in the range */
  blackouts: string[];
};

/** Blocks, weekly rules and booking-request markers between two dates (inclusive). */
export async function getCalendar(from: string, to: string, vendorId?: string | null): Promise<ActionResult<CalendarData>> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    if (!isDate(from) || !isDate(to) || to < from) throw new ActionError("Invalid range.");
    const startI = toInstant(from, "00:00");
    const endI = toInstant(to, "24:00");
    const [blocks, rules, reqs, horizon, bos] = await Promise.all([
      ctx.sb.from("availability_blocks").select("id, starts_at, ends_at, all_day").eq("vendor_id", ctx.vendorId).lt("starts_at", endI).gt("ends_at", startI).order("starts_at"),
      ctx.sb.from("availability_rules").select("id, weekday, start_time, end_time, valid_from, valid_to, availability_rule_exceptions(day)").eq("vendor_id", ctx.vendorId).order("weekday").order("start_time"),
      ctx.sb.from("booking_requests").select("id, ref_no, starts_at, ends_at, customer_name").eq("vendor_id", ctx.vendorId).lt("starts_at", endI).gt("ends_at", startI).order("starts_at"),
      ctx.sb.from("settings").select("value").eq("key", "booking_horizon_months").maybeSingle(),
      ctx.sb.from("vendor_blackouts").select("start_date, end_date").eq("vendor_id", ctx.vendorId).lte("start_date", to).gte("end_date", from),
    ]);
    for (const r of [blocks, rules, reqs]) if (r.error) throw r.error;
    const t = (iso: string, endOfDay: boolean) => {
      const tm = colomboTime(iso);
      return endOfDay && tm === "00:00" ? "24:00" : tm;
    };
    const today = colomboToday();
    return {
      ok: true,
      data: {
        today,
        horizon: addMonths(today, Number(horizon.data?.value) || 24),
        blocks: blocks.data!.map((b) => ({ id: b.id, date: colomboDate(b.starts_at), start: colomboTime(b.starts_at), end: t(b.ends_at, true), allDay: b.all_day })),
        rules: rules.data!.map((r) => ({
          id: r.id,
          weekday: r.weekday,
          start: r.start_time.slice(0, 5),
          end: r.end_time.slice(0, 5) === "00:00" ? "24:00" : r.end_time.slice(0, 5),
          validFrom: r.valid_from,
          validTo: r.valid_to,
          exceptions: (r.availability_rule_exceptions as { day: string }[]).map((e) => e.day),
        })),
        requests: reqs.data!.map((r) => ({
          id: r.id,
          ref: r.ref_no,
          date: colomboDate(r.starts_at),
          start: colomboTime(r.starts_at),
          end: t(r.ends_at, true),
          name: r.customer_name,
        })),
        blackouts: (bos.data ?? []).flatMap((b) => {
          const out: string[] = [];
          for (let d = b.start_date < from ? from : b.start_date; d <= b.end_date && d <= to; d = addDays(d, 1)) out.push(d);
          return out;
        }),
      },
    };
  });
}

// ---------------------------------------------------------------------------
// Blackout dates: no discount on these days; bookings are still allowed
// ---------------------------------------------------------------------------

export type Blackout = { id: number; start_date: string; end_date: string; reason: string | null };

export async function listBlackouts(vendorId?: string | null): Promise<ActionResult<{ list: Blackout[]; maxPerYear: number | null; today: string }>> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    const today = colomboToday();
    const [list, max] = await Promise.all([
      ctx.sb.from("vendor_blackouts").select("id, start_date, end_date, reason").eq("vendor_id", ctx.vendorId).gte("end_date", today).order("start_date"),
      createServiceClient().from("settings").select("value").eq("key", "blackout_max_days_per_year").maybeSingle(),
    ]);
    if (list.error) throw list.error;
    const m = Number(max.data?.value);
    return { ok: true, data: { list: list.data ?? [], maxPerYear: Number.isFinite(m) && m > 0 ? m : null, today } };
  });
}

export async function addBlackout(input: { from: string; to: string; reason: string }, vendorId?: string | null): Promise<ActionResult> {
  return run(async (): Promise<ActionResult> => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    const to = input.to || input.from;
    if (!isDate(input.from) || !isDate(to)) return { ok: false, error: "Choose the dates.", fields: { from: "Choose a date." } };
    if (to < input.from) return { ok: false, error: "The end date must be on or after the start date.", fields: { to: "Choose a later date." } };
    if (input.from < colomboToday()) return { ok: false, error: "Only today or later dates can be added.", fields: { from: "Choose a future date." } };
    const reason = String(input.reason ?? "").trim().slice(0, 120) || null;
    check(await ctx.sb.from("vendor_blackouts").insert({ vendor_id: ctx.vendorId, start_date: input.from, end_date: to, reason }));
    await refreshVendor(ctx.vendorId);
    return { ok: true, message: input.from === to ? `Added ${formatDate(input.from)}.` : `Added ${formatDate(input.from)} to ${formatDate(to)}.` };
  });
}

export async function removeBlackout(id: number, vendorId?: string | null): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    check(await ctx.sb.from("vendor_blackouts").delete().eq("id", Number(id)).eq("vendor_id", ctx.vendorId));
    await refreshVendor(ctx.vendorId);
    return { ok: true, message: "Removed." };
  });
}

/** Bulk apply: block whole days, add slots, replace a day's slots, or make days fully available. */
export async function applyAvailability(
  input: { days: string[]; action: "block_day" | "add_slots" | "set_slots" | "clear"; slots?: [string, string][] },
  vendorId?: string | null,
): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    const days = z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).min(1).max(800).parse(input.days);
    const action = z.enum(["block_day", "add_slots", "set_slots", "clear"]).parse(input.action);
    const slots = z.array(slotSchema).max(48).parse(input.slots ?? []);
    check(await ctx.sb.rpc("availability_apply", { p_vendor: ctx.vendorId, p_days: [...new Set(days)], p_action: action, p_slots: slots as unknown as Json }));
    await refreshVendor(ctx.vendorId);
  });
}

export async function removeBlock(id: number, vendorId?: string | null): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    const { data } = await ctx.sb.from("availability_blocks").select("starts_at").eq("id", id).eq("vendor_id", ctx.vendorId).maybeSingle();
    if (!data) throw new ActionError("That block no longer exists.");
    if (colomboDate(data.starts_at) < colomboToday()) throw new ActionError("Past dates are read-only.");
    check(await ctx.sb.from("availability_blocks").delete().eq("id", id).eq("vendor_id", ctx.vendorId));
    await refreshVendor(ctx.vendorId);
  });
}

/** "Every Monday 14:00 to 15:00", from a start date onwards (optionally until an end date). */
export async function addWeeklyRule(
  input: { weekdays: number[]; start: string; end: string; validFrom?: string; validTo?: string | null },
  vendorId?: string | null,
): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    const weekdays = z.array(z.number().int().min(0).max(6)).min(1).max(7).parse(input.weekdays);
    const [start, end] = slotSchema.parse([input.start, input.end]);
    const today = colomboToday();
    const validFrom = input.validFrom && isDate(input.validFrom) && input.validFrom > today ? input.validFrom : today;
    const validTo = input.validTo && isDate(input.validTo) ? input.validTo : null;
    if (validTo && validTo < validFrom) throw new ActionError("The end date must be after the start date.");
    check(
      await ctx.sb.from("availability_rules").insert(
        weekdays.map((weekday) => ({
          vendor_id: ctx.vendorId,
          weekday,
          start_time: start,
          end_time: end === "24:00" ? "24:00:00" : end,
          valid_from: validFrom,
          valid_to: validTo,
        })),
      ),
    );
    await refreshVendor(ctx.vendorId);
  });
}

/** Stops a weekly rule from today; past occurrences stay as they were. */
export async function removeWeeklyRule(id: number, vendorId?: string | null): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    const { data: r } = await ctx.sb.from("availability_rules").select("valid_from").eq("id", id).eq("vendor_id", ctx.vendorId).maybeSingle();
    if (!r) throw new ActionError("That rule no longer exists.");
    const today = colomboToday();
    if (r.valid_from >= today) check(await ctx.sb.from("availability_rules").delete().eq("id", id));
    else check(await ctx.sb.from("availability_rules").update({ valid_to: addDays(today, -1) }).eq("id", id));
    await refreshVendor(ctx.vendorId);
  });
}

/** Per-day exception: the weekly rule does not apply on this date (or applies again). */
export async function setRuleException(input: { ruleId: number; day: string; skip: boolean }, vendorId?: string | null): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    if (!isDate(input.day) || input.day < colomboToday()) throw new ActionError("Past dates are read-only.");
    const { data: r } = await ctx.sb.from("availability_rules").select("id").eq("id", input.ruleId).eq("vendor_id", ctx.vendorId).maybeSingle();
    if (!r) throw new ActionError("That rule no longer exists.");
    if (input.skip) check(await ctx.sb.from("availability_rule_exceptions").upsert({ rule_id: r.id, day: input.day }));
    else check(await ctx.sb.from("availability_rule_exceptions").delete().eq("rule_id", r.id).eq("day", input.day));
    await refreshVendor(ctx.vendorId);
  });
}

// ---------------------------------------------------------------------------
// Account
// ---------------------------------------------------------------------------

/** Email change with re-confirmation: links go to the new address (and the current one when required). */
export async function changeEmail(input: { email: string }): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(null);
    const parsed = emailSchema.safeParse(input.email);
    if (!parsed.success) throw new ActionError(firstIssue(parsed.error));
    const newEmail = parsed.data;
    const svc = createServiceClient();
    const { data: v } = await svc.from("vendors").select("email").eq("id", ctx.vendorId).single();
    if (!v || v.email === newEmail) throw new ActionError("That is already your email.");
    const { data: taken } = await svc.from("vendors").select("id").eq("email", newEmail).maybeSingle();
    if (taken) throw new ActionError("Another account already uses that email.");

    const fresh = await svc.auth.admin.generateLink({ type: "email_change_new", email: v.email, newEmail });
    if (fresh.error || !fresh.data.properties?.hashed_token) throw new ActionError(fresh.error?.message ?? "Could not start the email change.");
    await sendLinkEmail({
      to: newEmail,
      template: "email_change",
      vendorId: ctx.vendorId,
      data: { url: confirmUrl(fresh.data.properties.hashed_token, "email_change", "/dashboard/account?email=changed"), new_email: newEmail, current: false },
    });
    // With "secure email change" on, the current address must confirm too
    const current = await svc.auth.admin.generateLink({ type: "email_change_current", email: v.email, newEmail });
    if (!current.error && current.data.properties?.hashed_token) {
      await sendLinkEmail({
        to: v.email,
        template: "email_change",
        vendorId: ctx.vendorId,
        data: { url: confirmUrl(current.data.properties.hashed_token, "email_change", "/dashboard/account?email=changed"), new_email: newEmail, current: true },
      });
    }
    return { ok: true, message: `We sent a confirmation link to ${newEmail}. Your email changes when you open it.` };
  });
}

/** Change the vendor's own username (and so the profile link). Old links stop working. */
export async function changeUsername(input: { username: string }): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(null);
    const { data: v } = await ctx.sb.from("vendors").select("username").eq("id", ctx.vendorId).single();
    const handle = await checkUsernameFor(String(input.username ?? ""), ctx.vendorId);
    if (handle.problem) return { ok: false, error: handle.problem, fields: { username: handle.problem } };
    if (handle.username === v?.username) return { ok: true, message: "That is already your username." };
    const { error } = await ctx.sb.from("vendors").update({ username: handle.username }).eq("id", ctx.vendorId);
    if (error) throw error.code === "23505" ? new ActionError("That username is taken.") : error;
    await refreshVendor(ctx.vendorId, v?.username);
    await refreshVendor(ctx.vendorId, handle.username);
    return { ok: true, message: `Your username is now @${handle.username}. Your profile link is /v/${handle.username}.` };
  });
}

export async function updatePhone(input: { phone: string }): Promise<ActionResult> {
  return updateProfile({ phone: input.phone });
}

/** Renewal through the same (stub) payment page: extends the listing by one period. */
export async function renewListing(): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(null);
    const svc = createServiceClient();
    const { data: v } = await svc.from("vendors").select("id, username, display_name, email, plan_id, listing_paid_until, vendor_type_id").eq("id", ctx.vendorId).single();
    if (!v) throw new ActionError("Vendor not found.");
    const catalog = await getCatalog();
    const plan = catalog.plans.find((p) => p.id === (v.plan_id ?? typeById(catalog, v.vendor_type_id)?.planId))!;
    const due = planDue(plan, false, colomboToday());
    const period = nextPeriod(v.listing_paid_until, plan.periodMonths);
    const r = await paymentProvider().start({ amountLkr: due.amount, reference: v.id.slice(0, 8), description: plan.name + " renewal", returnUrl: "/dashboard/account" });
    if (r.status !== "succeeded") throw new ActionError("The payment did not go through. Please try again.");
    const { data: pay } = await svc
      .from("payments")
      .insert({ vendor_id: v.id, plan_id: plan.id, amount_lkr: due.amount, provider: "dummy", provider_ref: r.providerRef, status: "succeeded", period_start: period.start, period_end: period.end })
      .select("*")
      .single();
    check(await svc.from("vendors").update({ listing_paid_until: period.end }).eq("id", v.id));
    await refreshVendor(v.id, v.username);
    if (pay) {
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
          method: "Card (test payment)",
        },
      }).catch((e) => console.error(e));
    }
    return { ok: true, message: "Thank you. Your listing is now paid until " + formatDay(period.end) + "." };
  });
}

/** Loyalty Partner (on by default): when off, no member discounts and no discount badge. */
export async function setLoyaltyPartner(on: boolean, vendorId?: string | null): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(optId(vendorId));
    check(await ctx.sb.from("vendors").update({ loyalty_partner: !!on }).eq("id", ctx.vendorId));
    await refreshVendor(ctx.vendorId);
    return { ok: true, message: on ? "Loyalty Partner is on: Silver and Gold customers get their member discount." : "Loyalty Partner is off: no member discounts on your bookings." };
  });
}

/** Flash offers: join with your own % (up to the offer's maximum) or skip, until the offer starts. */
export async function respondToFlashOffer(input: { offerId: string; join: boolean; pct?: number }): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(null);
    if (!uuid.safeParse(input.offerId).success) throw new ActionError("Invalid offer.");
    const pctN = input.join ? Number(input.pct) : null;
    if (input.join && (!Number.isFinite(pctN) || pctN! <= 0)) return { ok: false, error: "Choose your flash discount.", fields: { pct: "Choose a %." } };
    const { error } = await ctx.sb.rpc("vendor_flash_respond", { p_offer: input.offerId, p_join: !!input.join, p_pct: pctN ?? undefined });
    if (error) throw error;
    await refreshVendor(ctx.vendorId);
    return { ok: true, message: input.join ? `You joined with ${pctN}% off.` : "Skipped. You can still join until the offer starts." };
  });
}

/** Buy the one-time profile video later from the dashboard (mock payment, like the listing fee). */
export async function buyProfileVideo(): Promise<ActionResult> {
  return run(async () => {
    const ctx = await resolveVendorTarget(null);
    const svc = createServiceClient();
    const catalog = await getCatalog();
    const addon = videoAddon(catalog);
    if (!addon) throw new ActionError("The profile video is not available right now.");
    const { data: existing } = await svc.from("profile_videos").select("id").eq("vendor_id", ctx.vendorId).maybeSingle();
    if (existing) throw new ActionError("You already have a profile video booked.");
    const { data: v } = await svc.from("vendors").select("id, display_name, email").eq("id", ctx.vendorId).single();
    if (!v) throw new ActionError("Vendor not found.");
    const due = planDue(addon, false, colomboToday());
    const r = await paymentProvider().start({ amountLkr: due.amount, reference: v.id.slice(0, 8), description: addon.name, returnUrl: "/dashboard/account" });
    if (r.status !== "succeeded") throw new ActionError("The payment did not go through. Please try again.");
    const { data: pay, error } = await svc
      .from("payments")
      .insert({ vendor_id: v.id, plan_id: addon.id, purpose: "profile_video", amount_lkr: due.amount, provider: "dummy", provider_ref: r.providerRef, status: "succeeded" })
      .select("*")
      .single();
    if (error) throw error;
    check(await svc.from("profile_videos").insert({ vendor_id: v.id, payment_id: pay.id, source: "dashboard", amount_lkr: due.amount }));
    await sendEmail({
      to: v.email,
      template: "payment_receipt",
      vendorId: v.id,
      data: {
        name: v.display_name,
        amount: "",
        plan: "",
        period: "",
        video: formatLkr(due.amount),
        reference: pay.id.slice(0, 8).toUpperCase(),
        paid_on: formatDay(pay.created_at),
        method: "Card (test payment)",
      },
    }).catch((e) => console.error(e));
    return { ok: true, message: "Thank you. Your profile video is booked; our team will contact you to arrange it." };
  });
}
