import Link from "next/link";
import { SITE_NAME } from "@/lib/company";
import { evUrl } from "@/lib/env";

/** The holistic makeover.lk logo (MentSpire playbook), with "by MentSpire" in small type. */
export function Brand() {
  return (
    <Link className="brand" href="/" aria-label={`${SITE_NAME} home`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/holisticmakeover.svg" alt={SITE_NAME} width={291} height={24} />
      <small>by MentSpire</small>
    </Link>
  );
}

export default function SiteHeader() {
  return (
    <header className="site-head">
      <div className="wrap bar">
        <Brand />
        <nav className="main-nav" aria-label="Main">
          <Link href="/search">Find a provider</Link>
          <Link href="/#areas">Focus areas</Link>
          <Link href="/#plan">Plan ahead</Link>
          <Link href="/#providers">For providers</Link>
          <a href={evUrl("/")}>eventvendors.lk ↗</a>
        </nav>
        <a className="btn primary" href={evUrl("/join", "?category=event_prep")}>
          List your service
        </a>
      </div>
    </header>
  );
}
