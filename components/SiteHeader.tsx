import Link from "next/link";
import { Mark } from "@/components/icons";
import { evUrl } from "@/lib/env";

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="holistic makeover.lk home">
      <Mark />
      <span className="nm">
        holistic makeover<i></i>
        <b>lk</b>
      </span>
      <small>by Mentspire</small>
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
