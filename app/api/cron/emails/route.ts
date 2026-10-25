import { NextResponse } from "next/server";
import { cronAuthorized } from "@/lib/cron";
import { retryDueEmails } from "@/lib/email/send";

/** Every 10 minutes: retry failed or stuck emails with back-off (3 retries). */
export async function GET(request: Request) {
  if (!cronAuthorized(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const retried = await retryDueEmails();
  return NextResponse.json({ retried });
}
