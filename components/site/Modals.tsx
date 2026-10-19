"use client";

import { useEffect, useRef } from "react";
import { LAUNCH_DATE } from "@/lib/site-config";
import { FORMS } from "./forms";
import { CloseIcon } from "./icons";
import { useSite } from "./SiteProvider";

function focusFirst(root: HTMLElement | null, selector: string) {
  try {
    root?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  } catch {}
}

/** Pop-up opened by a home tile, holding that space's search form in booking mode. */
export function HubModal() {
  const { hub, closeHub, notes } = useSite();
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (hub) focusFirst(body.current, "input,select");
  }, [hub]);

  return (
    <div
      className="hmo"
      hidden={!hub}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeHub();
      }}
    >
      <div className="hsheet tilemode" role="dialog" aria-modal="true" aria-labelledby="hmo-t" data-tile={hub?.k}>
        <div className="hhead">
          <h2 id="hmo-t">{hub?.title}</h2>
          <button type="button" className="hx" aria-label="Close" onClick={closeHub}>
            <CloseIcon />
          </button>
        </div>
        <p className="hsub" hidden={!hub}>
          {hub?.sub}
        </p>
        <div className="hbody" ref={body}>
          {hub?.forms.map((id) => {
            const F = FORMS[id];
            return <F key={id} />;
          })}
        </div>
        <div className="hnote" role="status">
          {notes.hub || ""}
        </div>
      </div>
    </div>
  );
}

/** Sign in for vendors, event prep providers, academies and coaches. */
export function SignInModal() {
  const { signinOpen, closeSignin, notes, setNote } = useSite();
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (signinOpen) focusFirst(sheet.current, "#sio-id");
  }, [signinOpen]);

  return (
    <div
      className="hmo"
      id="signin"
      hidden={!signinOpen}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeSignin();
      }}
    >
      <div className="hsheet sgn" role="dialog" aria-modal="true" aria-labelledby="sio-t" ref={sheet}>
        <div className="hhead">
          <h2 id="sio-t">Sign in</h2>
          <button type="button" className="hx" aria-label="Close" onClick={closeSignin}>
            <CloseIcon />
          </button>
        </div>
        <p className="sgn-sub">For vendors, event prep providers, academies and coaches.</p>
        <form
          id="sio-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setNote("signin", "Sign in opens on " + LAUNCH_DATE + ".");
          }}
        >
          <label htmlFor="sio-id">Email or mobile number</label>
          <input id="sio-id" type="text" autoComplete="username" inputMode="email" />
          <label htmlFor="sio-pw">Password</label>
          <input id="sio-pw" type="password" autoComplete="current-password" />
          <button type="submit" className="go">
            Sign in
          </button>
        </form>
        <div className="links2">
          <a
            href="#sio-forgot"
            id="sio-forgot"
            onClick={(e) => {
              e.preventDefault();
              setNote("signin", "Password reset opens on " + LAUNCH_DATE + ".");
            }}
          >
            Forgot your password?
          </a>
          <span>
            <span>New here?</span>{" "}
            <a href="#home-list" id="sio-new" onClick={closeSignin}>
              List your service
            </a>
          </span>
        </div>
        <div className="hnote" role="status">
          {notes.signin || ""}
        </div>
        <p className="cn">Customers do not need an account. Search and contact vendors for free.</p>
      </div>
    </div>
  );
}
