"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { EMPTY_FILTERS } from "@/lib/academies";
import { HASH_SPACE, HUB_FORMS, SPACE_HASH, TILES } from "@/lib/site-config";
import type { AcademyFilters, SpaceKey } from "@/lib/types";

export type HubState = {
  k: string;
  title: string;
  sub: string;
  /** ids of the forms shown in the pop-up; they are not rendered in their space while it is open */
  forms: string[];
};

type SiteContextValue = {
  space: SpaceKey;
  homeMode: "find" | "list";
  revealed: ReadonlySet<string>;
  field: (id: string) => string;
  setField: (id: string, v: string) => void;
  notes: Record<string, string>;
  setNote: (key: string, v: string) => void;
  dateMin: string | undefined;
  evpTab: "vendors" | "venues";
  setEvpTab: (t: "vendors" | "venues") => void;
  academy: AcademyFilters;
  setAcademy: (f: AcademyFilters) => void;
  hub: HubState | null;
  closeHub: () => void;
  signinOpen: boolean;
  closeSignin: () => void;
  show: (k: SpaceKey) => void;
};

const SiteContext = createContext<SiteContextValue | null>(null);

export function useSite() {
  const v = useContext(SiteContext);
  if (!v) throw new Error("useSite must be used inside <SiteProvider>");
  return v;
}

/** Selects without an empty first option start on their first option. */
const FIELD_DEFAULTS: Record<string, string> = {
  "evp-vendor-type": "All vendor types",
  "evp-vendor-lang": "Any language",
  "evp-venue-type": "All venue types",
  "evp-venue-capacity": "Any capacity",
  "evp-venue-setting": "Any setting",
  "evp-venue-catering": "Any catering option",
};

function replaceHash(h: string) {
  try {
    history.replaceState(null, "", h);
  } catch {}
}

function today() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

export default function SiteProvider({ children }: { children: React.ReactNode }) {
  const [space, setSpace] = useState<SpaceKey>("home");
  const [homeMode, setHomeMode] = useState<"find" | "list">("find");
  const [revealed, setRevealed] = useState<ReadonlySet<string>>(new Set());
  const [fields, setFields] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [dateMin, setDateMin] = useState<string>();
  const [evpTab, setEvpTab] = useState<"vendors" | "venues">("vendors");
  const [academy, setAcademy] = useState<AcademyFilters>(EMPTY_FILTERS);
  const [hub, setHub] = useState<HubState | null>(null);
  const [signinOpen, setSigninOpen] = useState(false);

  // the document-level handlers below are bound once, so they read live state through refs
  const spaceRef = useRef(space);
  const homeModeRef = useRef(homeMode);
  const hubRef = useRef(hub);
  const signinRef = useRef(signinOpen);
  const returnFocus = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    spaceRef.current = space;
    homeModeRef.current = homeMode;
    hubRef.current = hub;
    signinRef.current = signinOpen;
  });

  const field = useCallback((id: string) => fields[id] ?? FIELD_DEFAULTS[id] ?? "", [fields]);

  const setField = useCallback((id: string, v: string) => {
    setFields((f) => {
      const next = { ...f, [id]: v };
      // the goal list switches to dental goals when the specialty is Dental care
      if (id === "fit-f-spec" && (v === "dental") !== (f[id] === "dental")) next["fit-f-goal"] = "";
      return next;
    });
  }, []);

  const setNote = useCallback((key: string, v: string) => setNotes((n) => ({ ...n, [key]: v })), []);

  const show = useCallback((k: SpaceKey) => setSpace(k), []);

  const restoreFocus = () => {
    const el = returnFocus.current;
    returnFocus.current = null;
    try {
      el?.focus({ preventScroll: true });
    } catch {}
  };

  const closeHub = useCallback(() => {
    if (!hubRef.current) return;
    setHub(null);
    restoreFocus();
  }, []);

  const closeSignin = useCallback(() => {
    if (!signinRef.current) return;
    setSigninOpen(false);
    restoreFocus();
  }, []);

  const openHub = useCallback((k: string, from: HTMLElement | null) => {
    const t = TILES.find((x) => x.k === k);
    if (!t) return;
    let forms = [HUB_FORMS[t.space]];
    if (t.space === "evp") {
      setEvpTab(k === "venues" ? "venues" : "vendors");
      if (k === "venues") forms = ["evp-find-venues"];
      else setField("evp-vendor-type", t.vendorType || FIELD_DEFAULTS["evp-vendor-type"]);
    }
    if (t.space === "fit") setField("fit-f-spec", t.spec || "");
    setDateMin(today());
    setNotes({});
    returnFocus.current = from;
    setHub({
      k,
      title: t.label,
      sub: t.space === "evp" ? "Check availability for your event." : "Check availability for your preferred date.",
      forms,
    });
  }, [setField]);

  const openSignin = useCallback((from: HTMLElement | null) => {
    setHub(null);
    setNote("signin", "");
    returnFocus.current = from;
    setSigninOpen(true);
  }, [setNote]);

  // the stylesheet keys some rules (such as hiding the space bar on Home) off the current space
  useEffect(() => {
    document.documentElement.setAttribute("data-space", space);
    return () => document.documentElement.removeAttribute("data-space");
  }, [space]);

  // lock page scroll while a pop-up is open, and close it with Escape
  const modalOpen = !!hub || signinOpen;
  useEffect(() => {
    if (!modalOpen) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      closeHub();
      closeSignin();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [modalOpen, closeHub, closeSignin]);

  useEffect(() => {
    const byId = (id: string) => document.getElementById(id);

    const showNow = (k: SpaceKey) => flushSync(() => setSpace(k));

    /** Opening a pricing link reveals that space's pricing section. */
    const revealPricing = (id: string) => {
      const cur = spaceRef.current;
      const t = id === "trainers" ? byId("pricing") : (cur !== "courses" && byId(cur + "-" + id)) || byId(id);
      if (t?.classList.contains("pricing")) {
        const tid = t.id;
        flushSync(() => setRevealed((r) => (r.has(tid) ? r : new Set(r).add(tid))));
      }
    };

    const onSigninClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.<HTMLElement>('header.nav .login, a[href="#signin"]');
      if (!a) return;
      e.preventDefault();
      e.stopPropagation();
      openSignin(a);
    };

    const onClick = (e: MouseEvent) => {
      const target = e.target as Element;

      if (target.closest?.("header.nav .logo")) setHomeMode("find");

      // home tiles open the search pop-up in find mode
      const tile = target.closest?.<HTMLElement>("#sp-home a.tile");
      if (tile && homeModeRef.current === "find") {
        e.preventDefault();
        openHub(tile.dataset.k || "", tile);
        return;
      }

      const a = target.closest?.("a[href^='#']");
      if (!a) return;
      const id = a.getAttribute("href")!.slice(1);
      if (!id) return;

      if (id === "home-list") {
        e.preventDefault();
        flushSync(() => {
          setSpace("home");
          setHomeMode("list");
        });
        replaceHash("#home");
        byId("hm-groups")?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      revealPricing(id);

      const named = HASH_SPACE[id];
      if (named) {
        e.preventDefault();
        showNow(named);
        replaceHash("#" + id);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      // ids such as #pricing resolve to the current space's own section first
      const cur = spaceRef.current;
      const scoped = byId(cur + "-" + id);
      const el = cur !== "courses" && scoped ? scoped : byId(id);
      if (!el) return;
      const sp = el.closest<HTMLElement>(".sp");
      if (sp && sp.hidden) showNow(sp.dataset.sp as SpaceKey);
      if (el !== byId(id) || sp) {
        e.preventDefault();
        el.scrollIntoView({ behavior: "smooth" });
      }
    };

    document.addEventListener("click", onSigninClick, true);
    document.addEventListener("click", onClick);

    // initial space from the address bar, which is only readable after hydration
    /* eslint-disable react-hooks/set-state-in-effect */
    const h = location.hash.slice(1);
    const named = HASH_SPACE[h];
    if (named) setSpace(named);
    else if (h === "signin") openSignin(null);
    else if (h === "home-list") {
      setHomeMode("list");
      replaceHash("#home");
      requestAnimationFrame(() => byId("hm-groups")?.scrollIntoView({ block: "start" }));
    } else if (h) {
      const t = byId(h);
      if (t?.classList.contains("pricing")) setRevealed(new Set([t.id]));
      const sp = t?.closest<HTMLElement>(".sp");
      if (sp) setSpace(sp.dataset.sp as SpaceKey);
      requestAnimationFrame(() => document.getElementById(h)?.scrollIntoView());
    }
    /* eslint-enable react-hooks/set-state-in-effect */

    return () => {
      document.removeEventListener("click", onSigninClick, true);
      document.removeEventListener("click", onClick);
    };
  }, [openHub, openSignin]);

  const value = useMemo<SiteContextValue>(
    () => ({
      space,
      homeMode,
      revealed,
      field,
      setField,
      notes,
      setNote,
      dateMin,
      evpTab,
      setEvpTab,
      academy,
      setAcademy,
      hub,
      closeHub,
      signinOpen,
      closeSignin,
      show,
    }),
    [space, homeMode, revealed, field, setField, notes, setNote, dateMin, evpTab, academy, hub, closeHub, signinOpen, closeSignin, show],
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export { SPACE_HASH, replaceHash };
