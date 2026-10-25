"use client";

import type { Session } from "@supabase/supabase-js";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import { CloseIcon } from "./icons";
import Logo from "./Logo";
import SignInForm from "./SignInForm";

export type HeaderRole = "admin" | "vendor" | "guest";

/** Other components open the vendor sign-in dialog with: window.dispatchEvent(new Event(OPEN_SIGNIN)) */
export const OPEN_SIGNIN = "ev:open-signin";

/**
 * The one header used on every page. Admins see "Admin", vendors see "Vendor dashboard", everyone else
 * sees only "List your service", which opens the vendor sign-in dialog (with the way to sign up).
 * Pages that already know the role pass it in; static pages read the session in the browser.
 */
export default function SiteHeader({ role: known }: { role?: HeaderRole }) {
  const [role, setRole] = useState<HeaderRole | null>(known ?? null);
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (known) return;
    const sb = getBrowserClient();
    const apply = (session: Session | null) => setRole(!session ? "guest" : session.user.app_metadata.role === "admin" ? "admin" : "vendor");
    sb.auth
      .getSession()
      .then(({ data }) => apply(data.session))
      .catch(() => setRole("guest"));
    const { data } = sb.auth.onAuthStateChange((_e, session) => apply(session));
    return () => data.subscription.unsubscribe();
  }, [known]);

  const show = useCallback((from?: HTMLElement | null) => {
    opener.current = from ?? (document.activeElement as HTMLElement | null);
    setOpen(true);
  }, []);
  const close = useCallback(() => {
    setOpen(false);
    opener.current?.focus?.();
  }, []);

  // "#signin" links and other components can open the dialog too
  useEffect(() => {
    const fromHash = () => {
      if (location.hash === "#signin") {
        history.replaceState(null, "", location.pathname + location.search);
        show(null);
      }
    };
    const onEvent = () => show(null);
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.<HTMLElement>('a[href="#signin"]');
      if (!a) return;
      e.preventDefault();
      show(a);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    window.addEventListener(OPEN_SIGNIN, onEvent);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      window.removeEventListener(OPEN_SIGNIN, onEvent);
      document.removeEventListener("click", onClick);
    };
  }, [show]);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  return (
    <>
      <header className="nav" id="top">
        <div className="pill">
          <Logo href="/" />
          <nav className="links" aria-label="Find">
            <Link href="/search/event_services">Event Services</Link>
            <Link href="/search/event_prep">Event Prep</Link>
            <Link href="/search/vendor_support">Vendor Support</Link>
          </nav>
          <div className="pill-right">
            {role === null ? (
              <span className="cta skel-cta" aria-hidden="true" />
            ) : role === "admin" ? (
              <Link href="/admin" className="cta">
                Admin
              </Link>
            ) : role === "vendor" ? (
              <Link href="/dashboard" className="cta">
                Vendor dashboard
              </Link>
            ) : (
              <button type="button" className="cta" aria-haspopup="dialog" onClick={(e) => show(e.currentTarget)}>
                List your service
              </button>
            )}
          </div>
        </div>
        <div className="tag-strip">Find and Grow Talent in the Sri Lankan Event Industry</div>
      </header>

      {open && (
        <div className="hmo" onClick={(e) => e.target === e.currentTarget && close()}>
          <div className="hsheet sgn" role="dialog" aria-modal="true" aria-labelledby="vsi-t">
            <div className="hhead">
              <h2 id="vsi-t">For vendors</h2>
              <button type="button" className="hx" aria-label="Close" onClick={close}>
                <CloseIcon />
              </button>
            </div>
            <p className="sgn-sub">Sign in to your vendor, event prep, academy or coach account.</p>
            <SignInForm compact onNew={close} autoFocus />
            <div className="sgn-new">
              <strong>New to eventvendors.lk?</strong>
              <span>List your service so customers can find you and send booking requests.</span>
              <Link href="/join" className="btn-p btn-block" onClick={close}>
                List your service
              </Link>
              <Link href="/#evp-pricing" onClick={close} className="small">
                See listing prices
              </Link>
            </div>
            <p className="cn">Customers do not need an account. Search and send tentative booking requests for free.</p>
          </div>
        </div>
      )}
    </>
  );
}
