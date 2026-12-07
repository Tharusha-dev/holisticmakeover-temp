import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { PARTNER_API_SECRET } from "@/lib/server-env";

/**
 * eventvendors.lk calls this (with the shared PARTNER_API_SECRET) whenever a vendor changes, so the
 * profile cached here refreshes at once: POST { vendorId, usernames: [...] }.
 */
export async function POST(req: Request) {
  const got = Buffer.from(req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "");
  const want = Buffer.from(PARTNER_API_SECRET);
  if (!PARTNER_API_SECRET || got.length !== want.length || !timingSafeEqual(got, want)) return Response.json({ ok: false }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { vendorId?: unknown; usernames?: unknown };
  const tags: string[] = [];
  if (typeof body.vendorId === "string" && /^[0-9a-f-]{36}$/.test(body.vendorId)) tags.push("vendor:" + body.vendorId);
  if (Array.isArray(body.usernames)) for (const u of body.usernames.slice(0, 5)) if (typeof u === "string" && /^[a-z0-9._-]{3,30}$/.test(u)) tags.push("vendor-username:" + u);
  for (const t of tags) revalidateTag(t, { expire: 0 });
  return Response.json({ ok: true, tags: tags.length });
}
