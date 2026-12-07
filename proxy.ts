import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "hm_sid";

/** Keeps an anonymous analytics session id, passed to eventvendors.lk with profile views, clicks and searches. */
export function proxy(request: NextRequest) {
  const response = NextResponse.next({ request });
  if (!request.cookies.get(SESSION_COOKIE)) {
    response.cookies.set(SESSION_COOKIE, crypto.randomUUID(), {
      httpOnly: true,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|api/|favicon.ico|icon.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
