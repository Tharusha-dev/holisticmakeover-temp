import "server-only";
import { cookies, headers } from "next/headers";
import { EVENTVENDORS_URL } from "@/lib/env";
import { PARTNER_API_SECRET } from "@/lib/server-env";

/** The anonymous analytics session id (set by the proxy), the same idea as eventvendors.lk's ev_sid. */
export const SESSION_COOKIE = "hm_sid";

/** The visitor's IP and analytics session, passed on so eventvendors.lk can rate-limit and count them. */
export async function caller() {
  const [h, c] = await Promise.all([headers(), cookies()]);
  const ip = (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "").trim() || "unknown";
  return { ip, sid: c.get(SESSION_COOKIE)?.value ?? null };
}

/**
 * Calls eventvendors.lk's partner API (app/api/partner there) from this server. Booking requests,
 * free times, member discount checks and analytics run there, so the rules, rate limits and emails
 * are the same on both sites. `who` is the visitor (read it before after(), which cannot read cookies).
 */
export async function partner<T>(op: "free-windows" | "booking" | "membership" | "event", body: Record<string, unknown>, who?: Awaited<ReturnType<typeof caller>>): Promise<T> {
  if (!PARTNER_API_SECRET) throw new Error("PARTNER_API_SECRET is not set");
  const res = await fetch(`${EVENTVENDORS_URL}/api/partner/${op}`, {
    method: "POST",
    headers: { authorization: "Bearer " + PARTNER_API_SECRET, "content-type": "application/json" },
    body: JSON.stringify({ ...body, caller: who ?? (await caller()) }),
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`eventvendors.lk partner API ${op}: ${res.status}`);
  return (await res.json()) as T;
}
