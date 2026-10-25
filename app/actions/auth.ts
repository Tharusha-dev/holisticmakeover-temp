"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { ActionError, run, type ActionResult } from "@/lib/auth";
import { sendLinkEmail } from "@/lib/email/send";
import { confirmUrl, safeNext } from "@/lib/links";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { emailSchema, firstIssue, passwordSchema } from "@/lib/validation";

const signInSchema = z.object({ identifier: z.string().trim().min(3, "Enter your email or mobile number."), password: z.string().min(1, "Enter your password.") });

/** Vendor sign-in with email (or mobile number, when it belongs to exactly one vendor) and password. */
export async function signIn(input: { identifier: string; password: string; next?: string }): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  let email = parsed.data.identifier.toLowerCase();

  if (!email.includes("@")) {
    const phone = email.replace(/[\s()-]/g, "");
    const { data } = await createServiceClient().from("vendors").select("email").eq("phone", phone).limit(2);
    if (data?.length !== 1) return { ok: false, error: "We could not sign you in with those details." };
    email = data[0].email;
  }

  const sb = await createClient();
  const { data, error } = await sb.auth.signInWithPassword({ email, password: parsed.data.password });
  if (error) {
    if (error.code === "email_not_confirmed") return { ok: false, error: "Please confirm your email first. We sent you a link when you signed up." };
    return { ok: false, error: "We could not sign you in with those details." };
  }
  const isAdmin = (data.user.app_metadata as { role?: string }).role === "admin";
  redirect(isAdmin ? "/admin" : safeNext(input.next, "/dashboard"));
}

/** Admin sign-in at /admin/login; only the account marked admin may continue. */
export async function adminSignIn(input: { email: string; password: string; next?: string }): Promise<ActionResult> {
  const sb = await createClient();
  const { data, error } = await sb.auth.signInWithPassword({ email: String(input.email).trim().toLowerCase(), password: String(input.password) });
  if (error) return { ok: false, error: "We could not sign you in with those details." };
  if ((data.user.app_metadata as { role?: string }).role !== "admin") {
    await sb.auth.signOut();
    return { ok: false, error: "This sign-in is for the eventvendors.lk admin only." };
  }
  redirect(safeNext(input.next, "/admin").startsWith("/admin") ? safeNext(input.next, "/admin") : "/admin");
}

export async function signOut() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect("/");
}

/** Self-service password reset from the sign-in pop-up. Always answers the same way. */
export async function forgotPassword(input: { email: string }): Promise<ActionResult> {
  return run(async () => {
    const parsed = emailSchema.safeParse(input.email);
    if (!parsed.success) throw new ActionError(firstIssue(parsed.error));
    const svc = createServiceClient();
    const { data, error } = await svc.auth.admin.generateLink({ type: "recovery", email: parsed.data });
    if (!error && data.properties?.hashed_token) {
      await sendLinkEmail({
        to: parsed.data,
        template: "password_reset",
        data: { url: confirmUrl(data.properties.hashed_token, "recovery", "/reset-password"), by_admin: false },
        vendorId: data.user?.id ?? null,
      });
    }
    return { ok: true, message: "If an account uses that email, we sent a link to reset your password." };
  });
}

/** Sets a new password for the signed-in user (after a recovery link, or from the account page). */
export async function setNewPassword(input: { password: string; confirm: string }): Promise<ActionResult> {
  return run(async () => {
    const parsed = passwordSchema.safeParse(input.password);
    if (!parsed.success) throw new ActionError(firstIssue(parsed.error));
    if (input.password !== input.confirm) throw new ActionError("The passwords do not match.");
    const sb = await createClient();
    const { data: u } = await sb.auth.getUser();
    if (!u.user) throw new ActionError("The reset link has expired. Please ask for a new one.");
    const { error } = await sb.auth.updateUser({ password: parsed.data });
    if (error) throw new ActionError(error.code === "same_password" ? "Choose a password you have not used before." : error.message);
    return { ok: true, message: "Your password has been changed." };
  });
}

/** Change password while signed in: checks the current password first. */
export async function changePassword(input: { current: string; password: string; confirm: string }): Promise<ActionResult> {
  return run(async () => {
    const sb = await createClient();
    const { data: u } = await sb.auth.getUser();
    if (!u.user?.email) throw new ActionError("Please sign in again.");
    const { error } = await sb.auth.signInWithPassword({ email: u.user.email, password: String(input.current) });
    if (error) throw new ActionError("Your current password is not correct.");
    return setNewPassword({ password: input.password, confirm: input.confirm });
  });
}
