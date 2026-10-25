import "server-only";
import { redirect, unstable_rethrow } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type SessionUser = { id: string; email: string; isAdmin: boolean };

/** The signed-in user from the verified JWT, or null. */
export async function getSessionUser(): Promise<SessionUser | null> {
  // verifying the JWT reads the clock, so stop prerendering (and runtime prefetches) here
  await connection();
  const sb = await createClient();
  const { data } = await sb.auth.getClaims();
  const c = data?.claims;
  if (!c?.sub) return null;
  const role = (c.app_metadata as { role?: string } | undefined)?.role;
  return { id: c.sub, email: String(c.email ?? ""), isAdmin: role === "admin" };
}

/** For vendor pages: the signed-in vendor, or a redirect to sign in. */
export async function requireVendorPage(next = "/dashboard") {
  const user = await getSessionUser();
  if (!user) redirect("/signin?next=" + encodeURIComponent(next));
  if (user.isAdmin) redirect("/admin");
  return user;
}

/** For admin pages: the admin, or a redirect to the admin sign-in. */
export async function requireAdminPage(next = "/admin") {
  const user = await getSessionUser();
  if (!user?.isAdmin) redirect("/admin/login?next=" + encodeURIComponent(next));
  return user;
}

export class ActionError extends Error {}

/** For server actions: throws unless an admin is signed in. */
export async function requireAdmin() {
  const user = await getSessionUser();
  if (!user?.isAdmin) throw new ActionError("Only the admin can do this.");
  return { user, sb: await createClient() };
}

/**
 * For actions shared by the vendor dashboard and the admin console. With a vendorId the caller must
 * be the admin; without one, the signed-in vendor acts on their own account. RLS checks again.
 */
export async function resolveVendorTarget(vendorId?: string | null) {
  const user = await getSessionUser();
  if (!user) throw new ActionError("Please sign in again.");
  if (vendorId) {
    if (!user.isAdmin) throw new ActionError("Only the admin can do this.");
    return { user, vendorId, isAdmin: true, sb: await createClient() };
  }
  if (user.isAdmin) throw new ActionError("Choose a vendor first.");
  return { user, vendorId: user.id, isAdmin: false, sb: await createClient() };
}

export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fields?: Record<string, string> };

/** Runs an action body and turns thrown errors into a result the client can show. */
export async function run<T = undefined>(fn: () => Promise<ActionResult<T> | void>): Promise<ActionResult<T>> {
  try {
    return (await fn()) ?? { ok: true };
  } catch (e) {
    // let redirect() and notFound() propagate
    unstable_rethrow(e);
    if (e instanceof ActionError) return { ok: false, error: e.message };
    const msg = dbMessage(e);
    if (msg) return { ok: false, error: msg };
    console.error(e);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

/** Database errors raised on purpose by our functions carry a readable message. */
export function dbMessage(e: unknown): string | null {
  if (e && typeof e === "object" && "code" in e && "message" in e) {
    const code = String((e as { code: unknown }).code);
    const message = String((e as { message: unknown }).message);
    if (["42501", "22023", "23514", "23503", "P0002"].includes(code)) return message.charAt(0).toUpperCase() + message.slice(1) + ".";
    if (code === "23505") return "That already exists.";
  }
  return null;
}

/** Throws the PostgREST error so run() can report it. */
export function check<T>(res: { data: T; error: unknown }): T {
  if (res.error) throw res.error;
  return res.data;
}
