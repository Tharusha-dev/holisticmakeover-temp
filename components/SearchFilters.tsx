"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { type Catalog, languages, locationGroups, optionsUnder, type Question, typeByKey, type VendorType, visible } from "@/lib/catalog-types";
import { buildSearch, type SearchState } from "@/lib/search-params";
import { colomboToday, HALF_HOURS } from "@/lib/time";

/**
 * Every Event Prep filter. Options come from the same lookup tables as the provider profiles on
 * eventvendors.lk. Submitting opens /search with the filters in the URL.
 */
export default function SearchFilters({ catalog, initial }: { catalog: Catalog; initial: SearchState }) {
  const router = useRouter();
  const [s, setS] = useState<SearchState>(initial);
  const [note, setNote] = useState("");
  const set = (patch: Partial<SearchState>) => setS((x) => ({ ...x, ...patch }));
  const today = useMemo(() => colomboToday(), []);

  const type = typeByKey(catalog, s.type);
  const showGender = type ? type.hasGender : catalog.types.some((t) => t.hasGender);
  const questions = (type?.questions ?? []).filter((q) => q.filterable);
  const groups = locationGroups(catalog);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((s.start || s.end) && !s.date) return setNote("Choose a date for the times you picked.");
    if (!!s.start !== !!s.end) return setNote("Choose both a start and an end time, or neither.");
    if (s.start && s.end && s.end <= s.start) return setNote("The end time must be after the start time.");
    setNote("");
    router.push(`/search?${buildSearch({ ...s, page: 1 })}`);
  };

  const attrSet = (key: string, values: string[]) => setS((x) => ({ ...x, attrs: type ? narrowChildren(type, { ...x.attrs, [key]: values }) : x.attrs }));

  return (
    <aside className="filters" aria-labelledby="f-title">
      <div className="f-head">
        <h2 id="f-title">Filters</h2>
        <Link href={type ? `/search?type=${type.key}` : "/search"}>Clear all</Link>
      </div>
      <form role="search" aria-label="Find a provider" noValidate onSubmit={submit}>
        <label className="field" htmlFor="sf-q">
          Name or keyword
          <input id="sf-q" type="search" value={s.q} placeholder="For example, yoga" onChange={(e) => set({ q: e.target.value })} />
        </label>

        <label className="field" htmlFor="sf-type">
          Focus area
          <select id="sf-type" value={s.type} onChange={(e) => set({ type: e.target.value, attrs: {}, gender: "" })}>
            <option value="">All focus areas</option>
            {catalog.types.map((t) => (
              <option key={t.key} value={t.key}>
                {t.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field" htmlFor="sf-date">
          Preferred date
          <input id="sf-date" type="date" min={today} value={s.date} onChange={(e) => set({ date: e.target.value })} />
        </label>
        <div className="f-row">
          <label className="field" htmlFor="sf-start">
            From
            <select id="sf-start" value={s.start} onChange={(e) => set({ start: e.target.value })}>
              <option value="">Any time</option>
              {HALF_HOURS.slice(0, -1).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label className="field" htmlFor="sf-end">
            To
            <select id="sf-end" value={s.end} onChange={(e) => set({ end: e.target.value })}>
              <option value="">Any time</option>
              {HALF_HOURS.slice(1).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="field" htmlFor="sf-loc">
          Where?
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
        </label>

        {questions.map((q) => {
          const opts = visible(filterOptions(type!, q, s.attrs));
          const val = s.attrs[q.key] ?? [];
          if (q.kind === "single" || opts.length > 14) {
            const heads = [...new Set(opts.map((o) => o.group))];
            const tags = (list: typeof opts) =>
              list.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ));
            return (
              <label className="field" key={q.key} htmlFor={"sf-" + q.key}>
                {q.label}
                <select id={"sf-" + q.key} value={val[0] ?? ""} onChange={(e) => attrSet(q.key, e.target.value ? [e.target.value] : [])}>
                  <option value="">Any</option>
                  {heads[0] === undefined
                    ? tags(opts)
                    : heads.map((h) => (
                        <optgroup key={h} label={h}>
                          {tags(opts.filter((o) => o.group === h))}
                        </optgroup>
                      ))}
                </select>
              </label>
            );
          }
          return (
            <fieldset className="f-set" key={q.key}>
              <legend>{q.label}</legend>
              {opts.map((o, i) => (
                <span key={o.value} style={{ display: "contents" }}>
                  {o.group && o.group !== opts[i - 1]?.group && <span className="f-group">{o.group}</span>}
                  <label className="f-opt">
                    <input type="checkbox" checked={val.includes(o.value)} onChange={(e) => attrSet(q.key, e.target.checked ? [...val, o.value] : val.filter((x) => x !== o.value))} />
                    {o.label}
                  </label>
                </span>
              ))}
            </fieldset>
          );
        })}

        <label className="field" htmlFor="sf-lang">
          Language
          <select id="sf-lang" value={s.lang} onChange={(e) => set({ lang: e.target.value })}>
            <option value="">Any language</option>
            {languages(catalog).map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>

        {showGender && (
          <label className="field" htmlFor="sf-gender">
            Provider preference
            <select id="sf-gender" value={s.gender} onChange={(e) => set({ gender: e.target.value })}>
              <option value="">Any</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </label>
        )}

        {note && (
          <p className="f-note" role="alert">
            {note}
          </p>
        )}

        <button className="btn primary block" type="submit">
          Show results
        </button>
      </form>
    </aside>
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
