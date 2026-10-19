"use client";

import { FIT_PROFILES, LEC_PROFILES } from "@/lib/profiles";
import { BadgeCheckIcon } from "./icons";
import { useSite } from "./SiteProvider";

/** Form field suffix to profile attribute, per directory. */
const CFG = {
  fit: {
    noun: "trainer",
    items: FIT_PROFILES,
    sel: { spec: "spec", goal: "goal", format: "fmt", loc: "loc", lang: "lang", gender: "g" } as Record<string, string>,
    none: "No sample profile matches those filters yet. Real trainers will appear after launch.",
  },
  lec: {
    noun: "coach",
    items: LEC_PROFILES,
    sel: { subj: "subj", level: "level", class: "cls", mode: "mode", loc: "loc", lang: "lang", gender: "g" } as Record<string, string>,
    none: "No sample profile matches those filters yet. Real coaches will appear after launch.",
  },
};

/** Sample trainer or coach profiles, filtered live by the search form above them. */
export default function ProfileDirectory({ k }: { k: "fit" | "lec" }) {
  const { field } = useSite();
  const cfg = CFG[k];
  const q = field(k + "-f-name").toLowerCase().trim();

  const res = cfg.items.filter((it) => {
    if (q && !(it.t + " " + it.loc + " " + it.meta.map((m) => m[1]).join(" ")).toLowerCase().includes(q)) return false;
    return Object.entries(cfg.sel).every(([id, attr]) => {
      const v = field(k + "-f-" + id);
      if (!v) return true;
      const a = it.at[attr] || "";
      if (id === "loc") return a === v || a === "online-any";
      if (id === "gender") return a === v;
      return a.split(" ").includes(v);
    });
  });

  return (
    <>
      <div className="res-top">
        <div className="res-count" id={k + "-count"} aria-live="polite">
          {res.length + " " + cfg.noun + (res.length === 1 ? " profile found" : " profiles found")}
        </div>
      </div>
      <div className="res-grid wide" id={k + "-grid"}>
        {!res.length && <div className="empty">{cfg.none}</div>}
        {res.map((it) => (
          <article className="card" key={it.t}>
            <div className="card-top">
              <div className="avatar" aria-hidden="true">
                {it.t.charAt(0)}
              </div>
              <div>
                <h3>{it.t}</h3>
                <div className="ptype">{it.loc}</div>
              </div>
            </div>
            <div className="tags">
              <span className="tag-s">Sample</span>
            </div>
            <ul className="meta">
              {it.meta.map(([label, value]) => (
                <li key={label}>
                  {label + " "}
                  <b>{value}</b>
                </li>
              ))}
            </ul>
            <div className="card-foot">
              <div>
                <span className="vbadge">
                  <BadgeCheckIcon />
                  {it.vb}
                </span>
              </div>
              <a href="#" className="view">
                View details
              </a>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
