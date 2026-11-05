"use server";

import { cookies } from "next/headers";
import { ActionError, run, type ActionResult } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { formatLkr, planDue, typeByKey, videoAddon } from "@/lib/catalog-types";
import { sendEmail, sendLinkEmail } from "@/lib/email/send";
import { confirmUrl } from "@/lib/links";
import { startCheckout, type CheckoutStart } from "@/lib/payments";
import { ADMIN_EMAIL } from "@/lib/server-env";
import { createServiceClient } from "@/lib/supabase/server";
import { colomboToday, formatDay } from "@/lib/time";
import { firstIssue, parseBilling, passwordSchema, signupDetailsSchema } from "@/lib/validation";
import { checkUsernameFor, freeUsernameLike } from "@/lib/username-server";
import { DRAFT_COOKIE, draftToken, loadDraft } from "@/lib/signup";

async function emailTaken(email: string) {
  if (ADMIN_EMAIL && email === ADMIN_EMAIL) return true;
  const { data } = await createServiceClient().from("vendors").select("id").eq("email", email).maybeSingle();
  return !!data;
}

/** Live check for the username field: format, reserved words and clashes, with a free suggestion when taken. */
export async function checkUsername(input: { username: string }): Promise<{ username: string; problem: string | null; suggestion: string | null }> {
  const { username, problem } = await checkUsernameFor(String(input.username ?? "").slice(0, 60));
  const suggestion = problem === "That username is taken." ? await freeUsernameLike(username) : null;
  return { username, problem, suggestion };
}

/** A free username made from the business name, to pre-fill the field. */
export async function suggestFreeUsername(input: { name: string }): Promise<ActionResult<string>> {
  return run(async () => ({ ok: true, data: await freeUsernameLike(String(input.name ?? "").slice(0, 120)) }));
}

/** Steps 2 to 4: category, type and basic details (with the username), saved in a draft so a refresh loses nothing. */
export async function startSignup(input: { typeKey: string; name: string; username: string; email: string; phone: string }): Promise<ActionResult> {
  return run(async () => {
    const catalog = await getCatalog();
    const type = typeByKey(catalog, input.typeKey);
    if (!type) throw new ActionError("Choose what you offer.");
    const parsed = signupDetailsSchema.safeParse(input);
    if (!parsed.success) throw new ActionError(firstIssue(parsed.error));
    const { name, email, phone } = parsed.data;
    const handle = await checkUsernameFor(String(input.username ?? ""));
    if (handle.problem) return { ok: false, error: handle.problem, fields: { username: handle.problem } };
    if (await emailTaken(email)) return { ok: false, error: "EMAIL_EXISTS" };

    const svc = createServiceClient();
    const existing = await loadDraft();
    const row = {
      vendor_type_id: type.id,
      name,
      username: handle.username,
      email,
      phone,
      plan_id: type.planId,
      expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    };
    let token = existing?.token;
    if (existing) {
      // a different type or plan after paying would mismatch the payment, so start the payment again
      const keepPayment = existing.plan_id === type.planId;
      const { error } = await svc.from("signup_drafts").update({ ...row, ...(keepPayment ? {} : { payment_id: null }) }).eq("token", existing.token);
      if (error) throw error;
    } else {
      const { data, error } = await svc.from("signup_drafts").insert(row).select("token").single();
      if (error) throw error;
      token = data.token;
    }
    (await cookies()).set(DRAFT_COOKIE, token!, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 7 * 86_400 });
    return { ok: true };
  });
}

/**
 * Step 6: the listing fee (or a free first period) plus the one-time profile video when ticked, as one
 * order. With PayHere the vendor is sent to its checkout and comes back to /pay/return; the free
 * and test cases complete at once. Any earlier unfinished order for this draft is cancelled.
 */
export async function paySignup(input: { video?: boolean; address: string; city: string }): Promise<ActionResult<CheckoutStart>> {
  return run(async () => {
    const draft = await loadDraft();
    if (!draft?.email || !draft.name || !draft.phone || !draft.plan_id) throw new ActionError("Your sign-up has expired. Please start again.");
    if (draft.paid) return { ok: true };
    const catalog = await getCatalog();
    const plan = catalog.plans.find((p) => p.id === draft.plan_id)!;
    const today = colomboToday();
    const due = planDue(plan, true, today);
    const addon = input?.video ? videoAddon(catalog) : undefined;
    const videoDue = addon ? planDue(addon, false, today).amount : 0;
    const total = due.amount + videoDue;

    const { billing, fields } = parseBilling({ address: input.address, city: input.city });
    if (total > 0 && !billing) return { ok: false, error: "Please check the highlighted fields.", fields };

    const svc = createServiceClient();
    await svc.from("payments").update({ status: "cancelled", note: "Replaced by a new checkout" }).eq("draft_token", draft.token).eq("status", "pending");
    const start = await startCheckout({
      owner: { draftToken: draft.token },
      lines: [
        { planId: plan.id, purpose: "listing", amountLkr: due.amount },
        ...(addon ? [{ planId: addon.id, purpose: "profile_video" as const, amountLkr: videoDue }] : []),
      ],
      payer: { name: draft.name, email: draft.email, phone: draft.phone, address: billing?.address ?? "", city: billing?.city ?? "" },
      items: plan.name + (addon ? " + " + addon.name : ""),
    });
    const { data: rows } = await svc.from("payments").select("id, purpose").eq("order_id", start.orderId);
    await svc
      .from("signup_drafts")
      .update({
        payment_id: rows?.find((r) => r.purpose === "listing")?.id ?? null,
        video_addon: !!addon,
        video_payment_id: rows?.find((r) => r.purpose === "profile_video")?.id ?? null,
        billing_address: billing?.address ?? null,
        billing_city: billing?.city ?? null,
      })
      .eq("token", draft.token);
    return { ok: true, data: start };
  });
}

/** Step 7: creates the Auth user and the vendor row, then emails the confirmation link. */
export async function completeSignup(input: { password: string; confirm: string }): Promise<ActionResult<{ email: string }>> {
  return run(async () => {
    const pw = passwordSchema.safeParse(input.password);
    if (!pw.success) throw new ActionError(firstIssue(pw.error));
    if (input.password !== input.confirm) throw new ActionError("The passwords do not match.");

    const draft = await loadDraft();
    if (!draft?.email || !draft.name || !draft.username || !draft.phone || !draft.vendor_type_id || !draft.plan_id) {
      throw new ActionError("Your sign-up has expired. Please start again.");
    }
    const svc = createServiceClient();
    const { data: payment } = draft.payment_id
      ? await svc.from("payments").select("*").eq("id", draft.payment_id).maybeSingle()
      : { data: null };
    if (payment?.status !== "succeeded") throw new ActionError("Please complete the payment first.");
    if (await emailTaken(draft.email)) return { ok: false, error: "EMAIL_EXISTS" };
    // someone may have taken the username since the details step
    if ((await checkUsernameFor(draft.username)).problem) return { ok: false, error: "USERNAME_TAKEN" };

    const { data: link, error: linkErr } = await svc.auth.admin.generateLink({
      type: "signup",
      email: draft.email,
      password: pw.data,
      options: { data: { name: draft.name } },
    });
    if (linkErr || !link.user) {
      if (linkErr?.code === "email_exists" || linkErr?.code === "user_already_exists") return { ok: false, error: "EMAIL_EXISTS" };
      throw linkErr ?? new Error("generateLink returned no user");
    }
    const userId = link.user.id;

    const { error: vErr } = await svc.from("vendors").insert({
      id: userId,
      vendor_type_id: draft.vendor_type_id,
      username: draft.username,
      display_name: draft.name,
      email: draft.email,
      phone: draft.phone,
      plan_id: draft.plan_id,
      listing_paid_until: payment.period_end,
      billing_address: draft.billing_address,
      billing_city: draft.billing_city,
    });
    if (vErr) {
      await svc.auth.admin.deleteUser(userId);
      if (vErr.code === "23505" && vErr.message.includes("username")) return { ok: false, error: "USERNAME_TAKEN" };
      throw vErr;
    }
    await svc.from("payments").update({ vendor_id: userId }).eq("id", payment.id);
    let videoAmount: number | null = null;
    if (draft.video_payment_id) {
      const { data: vp } = await svc.from("payments").update({ vendor_id: userId }).eq("id", draft.video_payment_id).select("id, amount_lkr").single();
      if (vp) {
        videoAmount = vp.amount_lkr;
        await svc.from("profile_videos").insert({ vendor_id: userId, payment_id: vp.id, source: "signup", amount_lkr: vp.amount_lkr });
      }
    }
    await svc.from("signup_drafts").delete().eq("token", draft.token);
    (await cookies()).delete(DRAFT_COOKIE);

    await sendLinkEmail({
      to: draft.email,
      template: "confirm_email",
      data: { name: draft.name, url: confirmUrl(link.properties.hashed_token, "signup", "/dashboard") },
      vendorId: userId,
    }).catch((e) => console.error(e));

    const catalog = await getCatalog();
    const plan = catalog.plans.find((p) => p.id === draft.plan_id)!;
    await sendEmail({
      to: draft.email,
      template: "payment_receipt",
      vendorId: userId,
      data: {
        name: draft.name,
        amount: payment.amount_lkr === 0 ? `Free (first ${plan.periodMonths} months)` : formatLkr(payment.amount_lkr),
        ...(videoAmount !== null ? { video: formatLkr(videoAmount), total: formatLkr(payment.amount_lkr + videoAmount) } : {}),
        plan: plan.name,
        period: formatDay(payment.period_start!) + " to " + formatDay(payment.period_end!),
        reference: payment.order_id ?? payment.id.slice(0, 8).toUpperCase(),
        paid_on: formatDay(payment.paid_at ?? payment.created_at),
        method: payment.method ?? (payment.provider === "free" ? "Free offer" : "Card"),
      },
    }).catch((e) => console.error(e));

    return { ok: true, data: { email: draft.email } };
  });
}

/** Resend the confirmation email from the "check your email" screen. */
export async function resendSignupConfirmation(input: { email: string }): Promise<ActionResult> {
  return run(async () => {
    const svc = createServiceClient();
    const email = String(input.email).trim().toLowerCase();
    const { data: v } = await svc.from("vendors").select("id, display_name, email_confirmed_at").eq("email", email).maybeSingle();
    if (v && !v.email_confirmed_at) {
      const { data, error } = await svc.auth.admin.generateLink({ type: "magiclink", email });
      if (!error && data.properties?.hashed_token) {
        await sendLinkEmail({
          to: email,
          template: "confirm_email",
          data: { name: v.display_name, url: confirmUrl(data.properties.hashed_token, "email", "/dashboard") },
          vendorId: v.id,
        });
      }
    }
    return { ok: true, message: "If that account still needs confirming, we sent a new link." };
  });
}

/** Start again with a clean draft. */
export async function resetSignup(): Promise<ActionResult> {
  const token = await draftToken();
  if (token) {
    const svc = createServiceClient();
    await svc.from("payments").delete().eq("draft_token", token).neq("status", "succeeded");
    await svc.from("signup_drafts").delete().eq("token", token);
  }
  (await cookies()).delete(DRAFT_COOKIE);
  return { ok: true };
}
