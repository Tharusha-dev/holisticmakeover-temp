"use client";

import { HEADER_CTA, SPACE_HASH } from "@/lib/site-config";
import Logo from "./Logo";
import { useSite } from "./SiteProvider";

export default function Header() {
  const { space } = useSite();
  const [cta, ctaHref] = HEADER_CTA[space];
  return (
    <header className="nav" id="top">
      <div className="pill">
        <Logo href="#top" />
        <nav className="links">
          <a href="#eventvendors" aria-current={SPACE_HASH[space] === "eventvendors" ? "page" : undefined}>
            Event Vendor
          </a>
        </nav>
        <div className="pill-right">
          <a href="#signin" className="login">
            Sign in
          </a>
          <a href={ctaHref} className="cta">
            {cta}
          </a>
        </div>
      </div>
      <div className="tag-strip">Find and Grow Talent in the Sri Lankan Event Industry</div>
    </header>
  );
}
