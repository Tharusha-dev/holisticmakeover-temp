import "server-only";
import { CRON_SECRET } from "@/lib/server-env";

/**
 * The schedules run in Supabase (pg_cron, see the app_cron migration), which calls /api/cron/* with
 * "Authorization: Bearer $CRON_SECRET". Outside production the routes also open without it.
 */
export function cronAuthorized(request: Request) {
  if (!CRON_SECRET) return process.env.NODE_ENV !== "production";
  return request.headers.get("authorization") === `Bearer ${CRON_SECRET}`;
}
