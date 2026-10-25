import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/links";
import { createClient } from "@/lib/supabase/server";
import { expireVendor } from "@/lib/vendors";

const TYPES: EmailOtpType[] = ["signup", "recovery", "email_change", "email", "magiclink", "invite"];

/** Verifies a one-time email link (sign-up, password reset, email change) and signs the user in. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(url.searchParams.get("next"), "/dashboard");

  if (tokenHash && type && TYPES.includes(type)) {
    const sb = await createClient();
    const { data, error } = await sb.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      // email confirmed or changed: the public profile may now be live
      if (data.user) await expireVendor(data.user.id);
      if (type === "email_change" && !data.session) {
        return NextResponse.redirect(new URL("/signin?notice=email-pending", url.origin));
      }
      return NextResponse.redirect(new URL(next, url.origin));
    }
    console.warn("verifyOtp failed", type, error.code);
  }
  return NextResponse.redirect(new URL("/signin?notice=link-expired", url.origin));
}
