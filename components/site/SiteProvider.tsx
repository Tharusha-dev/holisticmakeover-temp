"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Catalog } from "@/lib/catalog-types";
import { TILES } from "@/lib/site-config";

export type HubState = {
  k: string;
  title: string;
  sub: string;
  typeKey: string;
};

type SiteContextValue = {
  catalog: Catalog;
  revealed: ReadonlySet<string>;
  hub: HubState | null;
  closeHub: () => void;
};

const SiteContext = createContext<SiteContextValue | null>(null);

export function useSite() {
  const v = useContext(SiteContext);
  if (!v) throw new Error("useSite must be used inside <SiteProvider>");
  return v;
}

/** Home page state: the search pop-up opened by a tile, and pricing sections opened by a link. */
export default function SiteProvider({ catalog, children }: { catalog: Catalog; children: React.ReactNode }) {
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
  const [hub, setHub] = useState<HubState | null>(null);

  // the document-level handlers below are bound once, so they read live state through refs
  const hubRef = useRef(hub);
  const returnFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    hubRef.current = hub;
  });

  const closeHub = useCallback(() => {
    if (!hubRef.current) return;
    setHub(null);
    const el = returnFocus.current;
    returnFocus.current = null;
    try {
      el?.focus({ preventScroll: true });
    } catch {}
  }, []);

  const openHub = useCallback((k: string, from: HTMLElement | null) => {
    const t = TILES.find((x) => x.k === k);
    if (!t) return;
    returnFocus.current = from;
    setHub({
      k,
      title: t.label,
      sub: t.group === "events" ? "Check availability for your event." : t.typeKey === "academy" ? "Find training that suits you." : "Check availability for your preferred date.",
      typeKey: t.typeKey,
    });
  }, []);

  // lock page scroll while the pop-up is open, and close it with Escape
  useEffect(() => {
    if (!hub) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeHub();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [hub, closeHub]);

  useEffect(() => {
    const byId = (id: string) => document.getElementById(id);

    const onClick = (e: MouseEvent) => {
      const target = e.target as Element;

      // home tiles open the search pop-up
      const tile = target.closest?.<HTMLElement>("#sp-home a.tile");
      if (tile) {
        e.preventDefault();
        openHub(tile.dataset.k || "", tile);
        return;
      }

      // links to a pricing section reveal it
      const a = target.closest?.("a[href^='#'], a[href^='/#']");
      if (!a) return;
      const id = a.getAttribute("href")!.replace(/^\/?#/, "");
      const el = id ? byId(id) : null;
      if (!el) return;
      if (el.classList.contains("pricing")) flushSync(() => setRevealed((r) => (r.has(id) ? r : new Set(r).add(id))));
      e.preventDefault();
      history.replaceState(null, "", "#" + id);
      el.scrollIntoView({ behavior: "smooth" });
    };

    document.addEventListener("click", onClick);

    // the address bar hash is only readable after hydration
    const h = location.hash.slice(1);
    if (h && h !== "signin") {
      const t = byId(h);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (t?.classList.contains("pricing")) setRevealed(new Set([t.id]));
      requestAnimationFrame(() => document.getElementById(h)?.scrollIntoView());
    }

    return () => document.removeEventListener("click", onClick);
  }, [openHub]);

  const value = useMemo<SiteContextValue>(() => ({ catalog, revealed, hub, closeHub }), [catalog, revealed, hub, closeHub]);

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}
