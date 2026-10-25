import "server-only";
import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { IP_HASH_SALT, TURNSTILE_SECRET_KEY } from "@/lib/server-env";
import { createServiceClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim() || "unknown";
}

/** IPs are stored hashed (section 13, privacy). */
export function hashIp(ip: string) {
  return createHash("sha256").update(IP_HASH_SALT + ":" + ip).digest("hex").slice(0, 32);
}

/** Cloudflare Turnstile check. Skipped when no secret is configured (development). */
export async function verifyCaptcha(token: string, ip: string) {
  if (!TURNSTILE_SECRET_KEY) return true;
  if (!token) return false;
  const body = new FormData();
  body.append("secret", TURNSTILE_SECRET_KEY);
  body.append("response", token);
  if (ip !== "unknown") body.append("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, cache: "no-store" });
    const out = (await res.json()) as { success?: boolean };
    return !!out.success;
  } catch {
    return false;
  }
}

/** The anonymous analytics session id (set by the proxy). Read it before after(), which cannot read cookies. */
export async function analyticsSessionId() {
  return (await cookies()).get("ev_sid")?.value ?? null;
}

type EventInput = {
  type: "profile_view" | "book_click" | "search";
  /** pass when logging inside after(); otherwise the cookie is read here */
  sessionId?: string | null;
  vendorId?: string | null;
  categoryId?: number | null;
  filters?: Record<string, unknown> | null;
  resultCount?: number | null;
};

/** Appends an analytics event (service role; vendors and the public cannot write these). */
export async function logEvent(e: EventInput) {
  try {
    const sid = e.sessionId !== undefined ? e.sessionId : await analyticsSessionId();
    await createServiceClient()
      .from("analytics_events")
      .insert({
        type: e.type,
        vendor_id: e.vendorId ?? null,
        category_id: e.categoryId ?? null,
        filters: (e.filters ?? null) as Json,
        result_count: e.resultCount ?? null,
        session_id: sid,
      });
  } catch (err) {
    console.error("analytics", err);
  }
}

/** Numeric settings with a fallback. */
export async function numberSetting(key: string, fallback: number) {
  const { data } = await createServiceClient().from("settings").select("value").eq("key", key).maybeSingle();
  const n = Number(data?.value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
