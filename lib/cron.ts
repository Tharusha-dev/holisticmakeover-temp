import "server-only";
import { CRON_SECRET } from "@/lib/server-env";

/** Vercel Cron sends "Authorization: Bearer $CRON_SECRET". */
export function cronAuthorized(request: Request) {
  if (!CRON_SECRET) return process.env.NODE_ENV !== "production";
  return request.headers.get("authorization") === `Bearer ${CRON_SECRET}`;
}
