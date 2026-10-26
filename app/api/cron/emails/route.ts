import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron";
import { retryDueEmails } from "@/lib/email/send";

/** Every 10 minutes (pg_cron): retry failed or stuck emails with back-off (3 retries). */
export async function POST(request: Request) {
  if (!cronAuthorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const retried = await retryDueEmails();
  return NextResponse.json({ retried });
}

/** Also callable with GET (by hand, or from another scheduler). */
export const GET = POST;
