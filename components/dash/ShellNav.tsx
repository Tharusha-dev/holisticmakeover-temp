"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "@/app/actions/auth";
import { CloseIcon, MenuIcon } from "@/components/site/icons";

export type NavItem = { href: string; label: string; exact?: boolean; external?: boolean };

/** Side navigation for the vendor dashboard and the admin console; a hamburger menu on small screens. */
export default function ShellNav({ items, who }: { items: NavItem[]; who: string }) {
  const path = usePathname();
  // the path the menu was opened on, so navigating closes it
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  const isCurrent = (it: NavItem) => !it.external && (it.exact ? path === it.href : path === it.href || path.startsWith(it.href + "/"));
  const current = items.find(isCurrent);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <nav className="snav" aria-label="Sections" data-open={open || undefined}>
      <button type="button" className="snav-toggle" aria-expanded={open} aria-controls="snav-items" onClick={() => setOpenAt(open ? null : path)}>
        <span>{current?.label ?? "Menu"}</span>
        {open ? <CloseIcon /> : <MenuIcon />}
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
      </button>
      <div className="snav-items" id="snav-items">
        <div className="who">{who}</div>
        {items.map((it) =>
          it.external ? (
            <a key={it.href} href={it.href} target="_blank" rel="noopener">
              {it.label} ↗
            </a>
          ) : (
            <Link key={it.href} href={it.href} aria-current={isCurrent(it) ? "page" : undefined}>
              {it.label}
            </Link>
          ),
        )}
        <div className="sep" />
        <form action={signOut}>
          <button type="submit" style={{ width: "100%" }}>
            Sign out
          </button>
        </form>
      </div>
    </nav>
  );
}
