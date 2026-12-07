"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Location } from "@/lib/catalog-types";
import { ancestry, childrenOf, locationById, shortLabel, topLevel, type Places } from "@/lib/locations";

type Option = { value: string; label: string; detail?: string; l?: Location; towns?: number };
type Block = { head?: Option; rows: Option[] };

/**
 * "Where": a field that opens a place picker (a panel on wide screens, a full-screen sheet on
 * phones). The picker lists every province with its districts (one click for either); a district's
 * "Towns" opens its cities and towns; typing finds a province, district or town by name. The value
 * is the place's id, "" for anywhere, or `onlineValue` for Online.
 */
export default function PlaceSearch({
  catalog,
  value,
  onChange,
  id,
  online = false,
  onlineValue = "online",
  placeholder = "Anywhere in Sri Lanka",
}: {
  catalog: Places;
  value: string;
  onChange: (v: string) => void;
  id: string;
  online?: boolean;
  onlineValue?: string;
  placeholder?: string;
}) {
  const listId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const onlineLoc = catalog.locations.find((l) => l.isOnline);
  const current = value === onlineValue ? onlineLoc : locationById(catalog, value);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  /** the district (or country) whose towns are listed */
  const [drill, setDrill] = useState<Location | null>(null);

  const usable = (l: Location) => !l.hidden && (!l.isOnline || online);
  const kids = (l: Location) => childrenOf(catalog, l.id).filter(usable);
  const detailOf = (l: Location) => {
    const up = ancestry(catalog, l.id).slice(0, -1).reverse().map(shortLabel);
    const kind = { province: "Province", country: "Country", district: "District", city: "Town", online: "Online sessions" }[l.kind];
    return [kind, ...up].join(" · ");
  };
  const valueOf = (l: Location) => (l.isOnline ? onlineValue : String(l.id));
  const townsOf = (l: Location) => (l.kind === "district" || l.kind === "country" ? kids(l).length : 0);
  const opt = (l: Location, label = shortLabel(l), detail?: string): Option => ({ value: valueOf(l), label, detail, l, towns: townsOf(l) });

  // the picker as blocks (a province with its districts); `flat` is the same options in order, for the keyboard
  const blocks: Block[] = useMemo(() => {
    const q = text.trim().toLowerCase();
    if (q) {
      const pool = drill ? kids(drill) : catalog.locations.filter(usable);
      const found = pool.filter((l) => l.name.toLowerCase().includes(q) || shortLabel(l).toLowerCase().includes(q));
      const rank = (l: Location) => (l.name.toLowerCase().startsWith(q) ? 0 : 1) * 10 + ["province", "district", "city", "country", "online"].indexOf(l.kind);
      return [{ rows: found.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, 20).map((l) => opt(l, shortLabel(l), detailOf(l))) }];
    }
    if (drill) return [{ head: { ...opt(drill, `All of ${shortLabel(drill)}`, detailOf(drill)), towns: 0 }, rows: kids(drill).map((l) => ({ value: valueOf(l), label: l.name, l })) }];
    const out: Block[] = [{ rows: [{ value: "", label: "Anywhere", detail: "No location filter" }] }];
    for (const t of topLevel(catalog, { online }).filter(usable)) {
      if (t.kind === "province") out.push({ head: { ...opt(t, `All of ${t.name}`), towns: 0 }, rows: kids(t).map((d) => opt(d)) });
      else out.push({ rows: [opt(t)] });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, drill, catalog, online]);
  const flat = blocks.flatMap((b) => [...(b.head ? [b.head] : []), ...b.rows]);

  const close = () => {
    setOpen(false);
    setText("");
    setDrill(null);
    trigger.current?.focus();
  };
  const choose = (o: Option) => {
    onChange(o.value);
    close();
  };
  const openTowns = (l: Location) => {
    setDrill(l);
    setText("");
    setActive(0);
    list.current?.scrollTo({ top: 0 });
    input.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    list.current?.querySelector<HTMLElement>(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const key = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, flat.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "ArrowRight" && flat[active]?.towns && flat[active].l) {
      e.preventDefault();
      openTowns(flat[active].l!);
    } else if ((e.key === "ArrowLeft" || e.key === "Backspace") && drill && !text) {
      e.preventDefault();
      setDrill(null);
      setActive(0);
    } else if (e.key === "Enter" && flat[active]) {
      e.preventDefault();
      choose(flat[active]);
    } else if (e.key === "Escape") {
      // close only the picker, not a pop-up it sits in
      e.preventDefault();
      e.stopPropagation();
      e.nativeEvent.stopImmediatePropagation();
      close();
    }
  };

  const index = new Map(flat.map((o, i) => [o, i]));
  const row = (o: Option, head = false) => {
    const i = index.get(o)!;
    return (
      <li
        key={o.value + o.label}
        id={`${listId}-${i}`}
        data-i={i}
        role="option"
        aria-selected={i === active}
        className={["ps-row", head ? "head" : "", i === active ? "on" : "", o.value === value && (o.value !== "" || !current) ? "picked" : ""].join(" ")}
        onMouseEnter={() => setActive(i)}
      >
        <button type="button" className="ps-opt" tabIndex={-1} onClick={() => choose(o)}>
          <span className="ps-l">{o.label}</span>
          {o.detail && <span className="ps-d">{o.detail}</span>}
        </button>
        {!!o.towns && (
          <button type="button" className="ps-towns" tabIndex={-1} aria-label={`Towns in ${o.l ? shortLabel(o.l) : o.label}`} onClick={() => openTowns(o.l!)}>
            Towns <span aria-hidden="true">›</span>
          </button>
        )}
      </li>
    );
  };

  const browsing = !text.trim() && !drill;
  const sheet = open && (
    <div className="ps-modal" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="ps-sheet" role="dialog" aria-modal="true" aria-label="Choose where">
        <div className="ps-top">
          <div className="ps-field">
            <svg className="ps-pin" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0113 0c0 4.8-6.5 11-6.5 11z" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <circle cx="12" cy="10" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
            <input
              ref={input}
              type="text"
              role="combobox"
              aria-label="Search places"
              aria-expanded="true"
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={flat[active] ? `${listId}-${active}` : undefined}
              autoComplete="off"
              placeholder={drill ? `Search towns in ${shortLabel(drill)}` : "Type a province, district or town"}
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setActive(0);
              }}
              onKeyDown={key}
            />
          </div>
          <button type="button" className="ps-x" aria-label="Close" onClick={close}>
            ×
          </button>
        </div>
        {drill ? (
          <button
            type="button"
            className="ps-back"
            onClick={() => {
              setDrill(null);
              setText("");
              setActive(0);
              input.current?.focus();
            }}
          >
            ‹ All provinces and districts
          </button>
        ) : (
          browsing && <p className="ps-tip">Choose a whole province or one district, or open a district&apos;s towns. You can also type any town.</p>
        )}
        <div className="ps-body" ref={list}>
          <ul className={"ps-list" + (browsing ? " grid" : "") + (drill && !text.trim() ? " towns" : "")} id={listId} role="listbox" aria-label="Places">
            {flat.length === 0 && <li className="ps-none">No place called “{text}”.</li>}
            {blocks.map((b, bi) =>
              b.head ? (
                <li key={bi} className="ps-block" role="presentation">
                  <ul role="presentation">
                    {row(b.head, true)}
                    {b.rows.map((o) => row(o))}
                  </ul>
                </li>
              ) : (
                b.rows.map((o) => row(o))
              ),
            )}
          </ul>
        </div>
      </div>
    </div>
  );

  return (
    <div className="ps">
      <button
        ref={trigger}
        id={id}
        type="button"
        className={"ps-trigger" + (current ? " set" : "")}
        aria-haspopup="dialog"
        onClick={() => {
          setActive(0);
          setOpen(true);
        }}
      >
        <svg className="ps-pin" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0113 0c0 4.8-6.5 11-6.5 11z" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="10" r="2.4" fill="none" stroke="currentColor" strokeWidth="1.8" />
        </svg>
        <span className="ps-val">{current ? shortLabel(current) : placeholder}</span>
        {current && <span className="ps-sub">{detailOf(current)}</span>}
      </button>
      {current && (
        <button type="button" className="ps-clear" aria-label="Clear location" onClick={() => onChange("")}>
          ×
        </button>
      )}
      {sheet && typeof document !== "undefined" ? createPortal(sheet, document.body) : null}
    </div>
  );
}
