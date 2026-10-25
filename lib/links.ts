import "server-only";
import { SITE_URL } from "@/lib/env";

/** Link to /auth/confirm, which verifies the one-time token and signs the user in. */
export function confirmUrl(hashedToken: string, type: "signup" | "recovery" | "email_change" | "email" | "invite" | "magiclink", next: string) {
  const u = new URL(SITE_URL + "/auth/confirm");
  u.searchParams.set("token_hash", hashedToken);
  u.searchParams.set("type", type);
  u.searchParams.set("next", next);
  return u.toString();
}

/** Only same-site paths are allowed as redirect targets. */
export function safeNext(next: unknown, fallback: string) {
  const s = typeof next === "string" ? next : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : fallback;
}
