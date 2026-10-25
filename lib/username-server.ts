import "server-only";
import { createServiceClient } from "@/lib/supabase/server";
import { normalizeUsername, suggestUsername, usernameProblem } from "./username";

/** True when no other vendor uses this username (case-insensitive: usernames are stored lowercase). */
export async function usernameFree(username: string, exceptVendorId?: string) {
  let q = createServiceClient().from("vendors").select("id").eq("username", username);
  if (exceptVendorId) q = q.neq("id", exceptVendorId);
  const { data } = await q.limit(1);
  return !data?.length;
}

/** The first free username built from a name or a taken username: base, base2, base3 ... */
export async function freeUsernameLike(seed: string) {
  const base = suggestUsername(seed).slice(0, 27);
  if (await usernameFree(base)) return base;
  for (let i = 2; i < 100; i++) if (await usernameFree(base + i)) return base + i;
  return base.slice(0, 22) + "." + crypto.randomUUID().slice(0, 6);
}

/** Validates format and availability; returns the normalised username or a problem to show. */
export async function checkUsernameFor(raw: string, exceptVendorId?: string): Promise<{ username: string; problem: string | null }> {
  const username = normalizeUsername(raw);
  const problem = usernameProblem(username);
  if (problem) return { username, problem };
  if (!(await usernameFree(username, exceptVendorId))) return { username, problem: "That username is taken." };
  return { username, problem: null };
}
