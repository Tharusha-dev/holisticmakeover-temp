"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { type Catalog, type CategoryKey, categoryByKey, languagesFor, locationGroups, optionsUnder, type Question, typeByKey, typesIn, type VendorType, visible } from "@/lib/catalog-types";
import { buildSearch, type SearchState } from "@/lib/search-params";
import { colomboToday, HALF_HOURS } from "@/lib/time";

type Props = {
  catalog: Catalog;
  category: CategoryKey;
  initial: SearchState;
  /** popup: compact selects for a home tile with a fixed type; sidebar: every filter */
  variant: "popup" | "sidebar";
  onDone?: () => void;
};

function Cell({ popup, id, label, children }: { popup: boolean; id: string; label: string; children: React.ReactNode }) {
  return popup ? (
    <div className="fp-cell">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  ) : (
    <div className="f-group">
      <div className="fl">
        <label className="f-title" htmlFor={id}>
          {label}
        </label>
        {children}
      </div>
    </div>
  );
}

/**
 * The customer filters for one category (section 6). Options come from the same lookup tables as the
 * vendor profile. Submitting opens /search/[category] with the filters in the URL.
 */
export default function SearchForm({ catalog, category, initial, variant, onDone }: Props) {
  const router = useRouter();
  const [s, setS] = useState<SearchState>(initial);
  const [note, setNote] = useState("");
  const set = (patch: Partial<SearchState>) => setS((x) => ({ ...x, ...patch }));

  const cat = categoryByKey(catalog, category)!;
  const types = typesIn(catalog, category);
  const type = typeByKey(catalog, s.type);
  const popup = variant === "popup";
  const today = useMemo(() => colomboToday(), []);

  const isAcademy = type?.key === "academy";
  const isVenue = type?.key === "venue";
  const showDate = !isAcademy;
  const showGender = type ? type.hasGender : category === "event_prep";
  const showLanguage = !isVenue && (!popup || isAcademy);
  const questions = (type?.questions ?? []).filter((q) => q.filterable);
  const groups = locationGroups(catalog, { online: cat.allowsOnline });
  const languages = languagesFor(catalog, type);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((s.start || s.end) && !s.date) return setNote("Choose a date for the times you picked.");
    if (!!s.start !== !!s.end) return setNote("Choose both a start and an end time, or neither.");
    if (s.start && s.end && s.end <= s.start) return setNote("The end time must be after the start time.");
    setNote("");
    const next = { ...s, page: 1, ...(showDate ? {} : { date: "", start: "", end: "" }) };
    router.push(`/search/${category}?${buildSearch(next)}`);
    onDone?.();
  };

  const attrSet = (key: string, values: string[]) => setS((x) => ({ ...x, attrs: type ? narrowChildren(type, { ...x.attrs, [key]: values }) : { ...x.attrs, [key]: values } }));

  return (
    <form className={popup ? "filter-panel" : undefined} role="search" aria-label={"Search " + cat.name} noValidate onSubmit={submit}>
      {!popup && (
        <Cell popup={popup} id="sf-q" label={category === "vendor_support" ? "Name or topic" : category === "event_services" ? "Name" : "Name or keyword"}>
          <input id="sf-q" type="search" value={s.q} placeholder="Search" onChange={(e) => set({ q: e.target.value })} />
        </Cell>
      )}

      {!popup && (
        <Cell popup={popup} id="sf-type" label={category === "event_prep" ? "Prep type" : category === "vendor_support" ? "Academy or coach" : "Vendor type"}>
          <select id="sf-type" value={s.type} onChange={(e) => set({ type: e.target.value, attrs: {}, gender: "" })}>
            <option value="">{category === "vendor_support" ? "Academies and coaches" : "All types"}</option>
            {types.map((t) => (
              <option key={t.key} value={t.key}>
                {t.name}
              </option>
            ))}
          </select>
        </Cell>
      )}

      {showDate && (
        <>
          <Cell popup={popup} id="sf-date" label={category === "event_services" ? "Event date" : "Preferred date"}>
            <input id="sf-date" type="date" min={today} value={s.date} onChange={(e) => set({ date: e.target.value })} />
          </Cell>
          <Cell popup={popup} id="sf-start" label="Start time">
            <select id="sf-start" value={s.start} onChange={(e) => set({ start: e.target.value })}>
              <option value="">Any time</option>
              {HALF_HOURS.slice(0, -1).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Cell>
          <Cell popup={popup} id="sf-end" label="End time">
            <select id="sf-end" value={s.end} onChange={(e) => set({ end: e.target.value })}>
              <option value="">Any time</option>
              {HALF_HOURS.slice(1).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </Cell>
        </>
      )}

      <Cell popup={popup} id="sf-loc" label="Your location">
        <select id="sf-loc" value={s.loc} onChange={(e) => set({ loc: e.target.value })}>
          <option value="">Any location</option>
          {groups.map((g) =>
            g.options[0]?.isOnline ? (
              <option key="online" value="online">
                {g.options[0].name}
              </option>
            ) : (
              <optgroup key={g.label} label={g.label}>
                {g.options.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </optgroup>
            ),
          )}
        </select>
      </Cell>

      {questions.map((q) => {
        const opts = visible(filterOptions(type!, q, s.attrs));
        const val = s.attrs[q.key] ?? [];
        if (popup || q.kind === "single" || opts.length > 12) {
          const heads = [...new Set(opts.map((o) => o.group))];
          const optionTags = (list: typeof opts) =>
            list.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ));
          return (
            <Cell popup={popup} key={q.key} id={"sf-" + q.key} label={q.label}>
              <select id={"sf-" + q.key} value={val[0] ?? ""} onChange={(e) => attrSet(q.key, e.target.value ? [e.target.value] : [])}>
                <option value="">Any</option>
                {heads[0] === undefined
                  ? optionTags(opts)
                  : heads.map((h) => (
                      <optgroup key={h} label={h}>
                        {optionTags(opts.filter((o) => o.group === h))}
                      </optgroup>
                    ))}
              </select>
            </Cell>
          );
        }
        return (
          <div className="f-group" key={q.key} role="group" aria-labelledby={"sf-l-" + q.key}>
            <div className="f-title" id={"sf-l-" + q.key}>
              {q.label}
            </div>
            {opts.map((o, i) => (
              <span key={o.value} style={{ display: "contents" }}>
                {o.group && o.group !== opts[i - 1]?.group && <span className="chk-group-title">{o.group}</span>}
                <label className="f-opt">
                  <input
                    type="checkbox"
                    checked={val.includes(o.value)}
                    onChange={(e) => attrSet(q.key, e.target.checked ? [...val, o.value] : val.filter((x) => x !== o.value))}
                  />
                  {o.label}
                </label>
              </span>
            ))}
          </div>
        );
      })}

      {showLanguage && (
        <Cell popup={popup} id="sf-lang" label="Language">
          <select id="sf-lang" value={s.lang} onChange={(e) => set({ lang: e.target.value })}>
            <option value="">Any language</option>
            {languages.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Cell>
      )}

      {showGender && !popup && (
        <Cell popup={popup} id="sf-gender" label={type?.key === "coach" ? "Coach preference" : "Provider preference"}>
          <select id="sf-gender" value={s.gender} onChange={(e) => set({ gender: e.target.value })}>
            <option value="">Any</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </Cell>
      )}

      {!popup && (category === "event_services" || category === "event_prep") && (
        <div className="f-group">
          <label className="f-opt">
            <input type="checkbox" checked={s.discount} onChange={(e) => set({ discount: e.target.checked })} />
            Member discount vendors only
          </label>
        </div>
      )}

      {isAcademy && !popup && (
        <div className="f-group">
          <label className="f-opt">
            <input type="checkbox" checked={s.verified} onChange={(e) => set({ verified: e.target.checked })} />
            Verified only
          </label>
        </div>
      )}

      {note && (
        <div className={popup ? "fnote" : "alert err"} role="alert" style={popup ? undefined : { margin: "10px 0" }}>
          {note}
        </div>
      )}

      {popup ? (
        <button className="fp-go" type="submit">
          {showDate ? "Check availability" : "Search"}
        </button>
      ) : (
        <div className="f-apply">
          <button className="btn-p btn-block" type="submit">
            Show results
          </button>
        </div>
      )}
    </form>
  );
}

/**
 * A dependent filter (Specialties) lists the options under the chosen parent values (Category), or
 * under every parent value while none is chosen, grouped by parent.
 */
function filterOptions(type: VendorType, q: Question, attrs: Record<string, string[]>) {
  if (!q.parentKey || attrs[q.parentKey]?.length) return optionsUnder(type, q, attrs);
  const parent = type.questions.find((x) => x.key === q.parentKey);
  return optionsUnder(type, q, { ...attrs, [q.parentKey]: (parent?.options ?? []).map((o) => o.value) });
}

/** Drops dependent filter values that no longer sit under the chosen parent values. */
function narrowChildren(type: VendorType, attrs: Record<string, string[]>) {
  const out = { ...attrs };
  for (const q of type.questions) {
    if (!q.parentKey || !out[q.key]?.length) continue;
    const ok = new Set(filterOptions(type, q, out).map((o) => o.value));
    out[q.key] = out[q.key].filter((v) => ok.has(v));
  }
  return out;
}
