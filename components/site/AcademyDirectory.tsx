"use client";

import { useState } from "react";
import { ACADEMIES, EMPTY_FILTERS, FILTER_GROUPS, FILTER_OPTIONS, matches, matchesOption } from "@/lib/academies";
import { LOCATION_GROUPS } from "@/lib/site-config";
import type { FilterGroup } from "@/lib/types";
import { BadgeCheckIcon } from "./icons";
import { useSite } from "./SiteProvider";

const GROUP_TITLES: [FilterGroup, string][] = [
  ["cat", "What you want to learn"],
  ["ptype", "Who teaches it"],
  ["fmt", "Format"],
];
const GROUP_TITLES_AFTER_LOC: [FilterGroup, string][] = [
  ["level", "Your level"],
  ["lang", "Language"],
  ["more", "Verification"],
];

function Chip({ text, onRemove }: { text: string; onRemove: () => void }) {
  return (
    <button type="button" className="chip" aria-label={"Remove filter " + text} onClick={onRemove}>
      {text + " "}
      <span aria-hidden="true">&times;</span>
    </button>
  );
}

export default function AcademyDirectory() {
  const { academy: st, setAcademy } = useSite();
  const [open, setOpen] = useState(false);
  // the search box keeps what was typed; the filter uses the trimmed text
  const [qText, setQText] = useState(st.q);
  const [prevQ, setPrevQ] = useState(st.q);
  if (st.q !== prevQ) {
    setPrevQ(st.q);
    if (qText.trim() !== st.q) setQText(st.q);
  }

  const res = ACADEMIES.filter((it) => matches(it, st));
  const selected = FILTER_GROUPS.reduce((s, g) => s + st[g].length, 0) + (st.loc ? 1 : 0) + (st.q ? 1 : 0);
  const clearAll = () => setAcademy(EMPTY_FILTERS);

  const toggle = (g: FilterGroup, o: string, on: boolean) => {
    const a = st[g].filter((x) => x !== o);
    setAcademy({ ...st, [g]: on ? [...a, o] : a });
  };

  const group = ([g, title]: [FilterGroup, string]) => (
    <div className="f-group" data-group={g} key={g}>
      <div className="f-title">{title}</div>
      <div className="opts">
        {FILTER_OPTIONS[g].map((o, i) => {
          const id = "f_" + g + "_" + i;
          const checked = st[g].includes(o);
          const n = ACADEMIES.filter((it) => matches(it, st, g) && matchesOption(it, g, o)).length;
          return (
            <label key={o} className={"f-opt" + (n === 0 && !checked ? " zero" : "")} htmlFor={id}>
              <input type="checkbox" id={id} data-g={g} value={o} checked={checked} onChange={(e) => toggle(g, o, e.target.checked)} />
              <span>{o}</span>
              <span className="cnt">{n}</span>
            </label>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="dir-layout">
      <div>
        <button className="filter-toggle" id="ftoggle" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>
          {(open ? "Hide filters" : "Show filters") + (selected ? " (" + selected + " selected)" : "")}
        </button>
        <aside className={"filters" + (open ? " open" : "")} id="filters" aria-label="Filters">
          <div className="f-head">
            <h3>Filters</h3>
            <button className="f-clear" id="clearAll" type="button" onClick={clearAll}>
              Clear all
            </button>
          </div>
          <div className="f-group">
            <label className="f-title" htmlFor="q">
              Search by name or topic
            </label>
            <input
              className="f-search"
              id="q"
              type="search"
              placeholder="For example, bridal makeup"
              value={qText}
              onChange={(e) => {
                setQText(e.target.value);
                setAcademy({ ...st, q: e.target.value.trim() });
              }}
            />
          </div>
          {GROUP_TITLES.map(group)}
          <div className="f-group">
            <label className="f-title" htmlFor="fLoc">
              Location
            </label>
            <select className="f-select" id="fLoc" value={st.loc} onChange={(e) => setAcademy({ ...st, loc: e.target.value })}>
              <option value="">Anywhere in the world</option>
              {LOCATION_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.options.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </optgroup>
              ))}
              <option value="Online">Online</option>
            </select>
          </div>
          {GROUP_TITLES_AFTER_LOC.map(group)}
        </aside>
      </div>
      <div>
        <div className="res-top">
          <div className="res-count" id="resCount" aria-live="polite">
            {res.length + (res.length === 1 ? " training option found" : " training options found")}
          </div>
        </div>
        <div className="chips" id="chips">
          {FILTER_GROUPS.flatMap((g) => st[g].map((o) => <Chip key={g + o} text={o} onRemove={() => toggle(g, o, false)} />))}
          {st.loc && <Chip text={"Location: " + st.loc} onRemove={() => setAcademy({ ...st, loc: "" })} />}
          {st.q && <Chip text={"Search: " + st.q} onRemove={() => setAcademy({ ...st, q: "" })} />}
        </div>
        <div className="res-grid" id="results">
          {!res.length && (
            <div className="empty">
              No training matches all of these filters yet.
              <br />
              <button type="button" id="emptyClear" onClick={clearAll}>
                Clear all filters
              </button>
            </div>
          )}
          {res.map((it) => (
            <article className="card" key={it.n}>
              <div className="card-top">
                <div className="avatar" aria-hidden="true">
                  {it.n.charAt(0)}
                </div>
                <div>
                  <h3>{it.n}</h3>
                  <div className="ptype">{it.p}</div>
                </div>
              </div>
              <div className="tags">
                {it.c.map((c) => (
                  <span className="tag-s" key={c}>
                    {c}
                  </span>
                ))}
              </div>
              <p style={{ margin: 0, fontSize: "0.9rem", color: "var(--ink-soft)", lineHeight: 1.45 }}>{it.s}</p>
              <ul className="meta">
                <li>
                  <b>{it.f}</b>
                </li>
                <li>
                  <b>{it.loc}</b>
                </li>
                <li>{it.lv.join(", ")}</li>
                <li>{it.lg.join(", ")}</li>
                <li>{it.co}</li>
              </ul>
              <div className="card-foot">
                <div>
                  {!!it.v && (
                    <span className="vbadge">
                      <BadgeCheckIcon />
                      Verified
                    </span>
                  )}
                </div>
                <a href="#" className="view">
                  View details
                </a>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
