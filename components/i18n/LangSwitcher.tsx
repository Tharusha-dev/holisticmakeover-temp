"use client";

import { useEffect, useRef, useState } from "react";
import type { Lang } from "@/lib/types";

type Dict = Record<string, [string, string]>;

const IDX = { si: 0, ta: 1 } as const;
type Tr = Exclude<Lang, "en">;

const COUNT: Record<Tr, (n: string) => string> = {
  si: (n) => "පුහුණු විකල්ප " + n + "ක් හමු විය",
  ta: (n) => n + " பயிற்சி விருப்பங்கள் கிடைத்தன",
};
const PROFILE_COUNT: Record<Tr, (n: string) => string> = {
  si: (n) => "පුහුණුකරු පැතිකඩ " + n + "ක් හමු විය",
  ta: (n) => n + " பயிற்சியாளர் சுயவிவரங்கள் கிடைத்தன",
};
const FILTER_TOGGLE: Record<Tr, (hide: boolean, n?: string) => string> = {
  si: (h, n) => (h ? "පෙරහන් සඟවන්න" : "පෙරහන් පෙන්වන්න") + (n ? " (තෝරාගත් " + n + ")" : ""),
  ta: (h, n) => (h ? "வடிகட்டிகளை மறை" : "வடிகட்டிகளைக் காட்டு") + (n ? " (" + n + " தேர்வு)" : ""),
};

const norm = (s: string) => s.replace(/\s+/g, " ").trim();

function lookup(dict: Dict, key: string, l: Tr): string | null {
  const e = dict[key];
  if (e) return e[IDX[l]];
  let m = key.match(/^(\d+) training options? found$/);
  if (m) return COUNT[l](m[1]);
  m = key.match(/^(\d+) (trainer|coach) profiles? found$/);
  if (m) return PROFILE_COUNT[l](m[1]);
  m = key.match(/^(Show|Hide) filters(?: \((\d+) selected\))?$/);
  if (m) return FILTER_TOGGLE[l](m[1] === "Hide", m[2]);
  if (key.indexOf(", ") > 0) {
    let hit = false;
    const out = key.split(", ").map((p) => {
      const q = dict[p];
      if (!q) return p;
      hit = true;
      return q[IDX[l]];
    });
    if (hit) return out.join(", ");
  }
  return null;
}

/**
 * Sinhala and Tamil are applied by translating the rendered English text in place, as the
 * reference site does, so every component can stay written in plain English. Elements marked
 * with data-notranslate (the legal documents) are left in English.
 */
export default function LangSwitcher() {
  const [lang, setLangState] = useState<Lang>("en");
  const langRef = useRef<Lang>("en");
  const dictRef = useRef<Dict | null>(null);
  const setLangRef = useRef<(l: Lang, save: boolean) => void>(() => {});

  useEffect(() => {
    // English source text, and the text last written, for each translated node or attribute
    const en = new WeakMap<Node, string>();
    const written = new WeakMap<Node, string>();
    const enAttr = new WeakMap<Element, string>();

    const textNodes = (root: Node) => {
      const out: Text[] = [];
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(n) {
          const p = n.parentElement;
          if (!p) return NodeFilter.FILTER_REJECT;
          if (p.tagName === "SCRIPT" || p.tagName === "STYLE" || p.closest(".lang-strip,[data-notranslate]")) return NodeFilter.FILTER_REJECT;
          return norm(n.nodeValue || "") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        },
      });
      let n: Node | null;
      while ((n = w.nextNode())) out.push(n as Text);
      return out;
    };

    const applyNode = (n: Text, l: Lang, dict: Dict | null) => {
      let src = en.get(n);
      const cur = n.nodeValue || "";
      // React rewrote the text since we last touched it, so it is the new English source
      if (src === undefined || (cur !== src && cur !== written.get(n))) {
        src = cur;
        en.set(n, src);
      }
      const t = l === "en" || !dict ? null : lookup(dict, norm(src), l);
      const v = t == null ? src : (/^\s/.test(src) ? " " : "") + t + (/\s$/.test(src) ? " " : "");
      written.set(n, v);
      if (cur !== v) n.nodeValue = v;
    };

    const applyAttr = (el: Element, attr: string, keyPrefix: string, l: Lang, dict: Dict | null) => {
      let src = enAttr.get(el);
      if (src === undefined) {
        src = el.getAttribute(attr) || "";
        enAttr.set(el, src);
      }
      const t = l === "en" || !dict ? null : lookup(dict, keyPrefix + norm(src), l);
      el.setAttribute(attr, t || src);
    };

    let observer: MutationObserver | null = null;

    const applyAll = () => {
      const l = langRef.current;
      const dict = dictRef.current;
      document.querySelectorAll("optgroup").forEach((o) => applyAttr(o, "label", "", l, dict));
      textNodes(document.body).forEach((n) => applyNode(n, l, dict));
      document.querySelectorAll("[placeholder]").forEach((e) => {
        if (!e.closest("[data-notranslate]")) applyAttr(e, "placeholder", "PH:", l, dict);
      });
      // drop the mutations caused by our own writes
      observer?.takeRecords();
    };

    let pending = false;
    observer = new MutationObserver(() => {
      if (langRef.current === "en" || pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        applyAll();
      });
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });

    const setLang = async (l: Lang, save: boolean) => {
      if (l !== "si" && l !== "ta") l = "en";
      if (l !== "en" && !dictRef.current) {
        dictRef.current = (await import("@/lib/i18n-dict.json")).default as unknown as Dict;
      }
      langRef.current = l;
      setLangState(l);
      document.documentElement.lang = l;
      document.documentElement.setAttribute("data-lang", l);
      applyAll();
      if (save) {
        try {
          localStorage.setItem("lang", l);
        } catch {}
      }
    };

    setLangRef.current = setLang;

    let start: string = "en";
    try {
      start = location.search.match(/[?&]lang=(en|si|ta)/)?.[1] || localStorage.getItem("lang") || "en";
    } catch {}
    if (start !== "en") setLang(start as Lang, false);

    return () => {
      observer?.disconnect();
    };
  }, []);

  const pick = (l: Lang) => setLangRef.current(l, true);

  return (
    <div className="lang-strip" role="group" aria-label="Language">
      <button type="button" data-lang="en" aria-pressed={lang === "en"} lang="en" title="English" onClick={() => pick("en")}>
        EN
      </button>
      <button type="button" data-lang="si" aria-pressed={lang === "si"} lang="si" title="සිංහල" onClick={() => pick("si")}>
        සිං
      </button>
      <button type="button" data-lang="ta" aria-pressed={lang === "ta"} lang="ta" title="தமிழ்" onClick={() => pick("ta")}>
        த
      </button>
    </div>
  );
}
