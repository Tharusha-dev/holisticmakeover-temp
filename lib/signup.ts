import "server-only";
import { cookies } from "next/headers";
import { createServiceClient } from "@/lib/supabase/server";

/** Sign-up steps are kept in a signup_drafts row keyed by a random token in this cookie. */
export const DRAFT_COOKIE = "ev_signup";

export async function draftToken() {
  const t = (await cookies()).get(DRAFT_COOKIE)?.value;
  return t && /^[0-9a-f-]{36}$/.test(t) ? t : null;
}

export async function loadDraft() {
  const token = await draftToken();
  if (!token) return null;
  const svc = createServiceClient();
  const { data } = await svc.from("signup_drafts").select("*").eq("token", token).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (!data) return null;
  const { data: pay } = data.payment_id
    ? await svc.from("payments").select("status").eq("id", data.payment_id).maybeSingle()
    : { data: null };
  return { ...data, paid: pay?.status === "succeeded" };
}
