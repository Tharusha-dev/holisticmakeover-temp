"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import PlaceSearch from "@/components/ui/PlaceSearch";
import { type Catalog, categoryByKey, CATEGORY, focusAreas, languagesFor, optionsUnder, type Question, typeByKey, type VendorType, visible } from "@/lib/catalog-types";
import { buildSearch, type SearchState } from "@/lib/search-params";
import { colomboToday, HALF_HOURS } from "@/lib/time";

/**
 * Every Event Prep filter, the same as eventvendors.lk's /search/event_prep sidebar
 * (components/search/SearchForm.tsx there): name or keyword, focus area, when, where (the province,
 * district or town picker), the focus area's questions, then language, provider preference and customer
 * discounts. Options come from the same lookup tables as the provider profiles. Submitting opens
 * /search with the filters in the URL.
 */
export default function SearchFilters({ catalog, initial }: { catalog: Catalog; initial: SearchState }) {
  const router = useRouter();
  const [s, setS] = useState<SearchState>(initial);
  const [note, setNote] = useState("");
  const set = (patch: Partial<SearchState>) => setS((x) => ({ ...x, ...patch }));
  const today = useMemo(() => colomboToday(), []);

  const cat = categoryByKey(catalog, CATEGORY);
  const types = focusAreas(catalog);
  const type = typeByKey(catalog, s.type);
  const showGender = type ? type.hasGender : true;
  const questions = (type?.questions ?? []).filter((q) => q.filterable);
  const parents = questions.filter((q) => !q.parentKey);
  const languages = languagesFor(catalog, type);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if ((s.start || s.end) && !s.date) return setNote("Choose a date for the times you picked.");
    if (!!s.start !== !!s.end) return setNote("Choose both a start and an end time, or neither.");
    if (s.start && s.end && s.end <= s.start) return setNote("The end time must be after the start time.");
    setNote("");
    router.push(`/search?${buildSearch({ ...s, page: 1 })}`);
  };

  const attrSet = (key: string, values: string[]) => setS((x) => ({ ...x, attrs: type ? narrowChildren(type, { ...x.attrs, [key]: values }) : { ...x.attrs, [key]: values } }));

  return (
    <aside className="filters" aria-labelledby="f-title">
      <div className="f-head">
        <h2 id="f-title">Filters</h2>
        <Link href={type ? `/search?type=${type.key}` : "/search"}>Clear all</Link>
      </div>
      <form role="search" aria-label="Find a provider" noValidate onSubmit={submit} className="sf-side">
        <div className="sf-top">
          <Field id="sf-q" label="Name or keyword">
            <input id="sf-q" type="search" value={s.q} placeholder="Search" onChange={(e) => set({ q: e.target.value })} />
          </Field>
          <Field id="sf-type" label="Focus area">
            <select id="sf-type" value={s.type} onChange={(e) => set({ type: e.target.value, attrs: {}, gender: "" })}>
              <option value="">All focus areas</option>
              {types.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Section title="When" active={[s.date, s.start].filter(Boolean).length} open>
          <div className="sf-pair">
            <Field id="sf-date" label="When would you like to start?">
              <input id="sf-date" type="date" min={today} value={s.date} onChange={(e) => set({ date: e.target.value })} />
            </Field>
          </div>
          <div className="sf-pair">
            <Field id="sf-start" label="From">
              <select id="sf-start" value={s.start} onChange={(e) => set({ start: e.target.value })}>
                <option value="">Any time</option>
                {HALF_HOURS.slice(0, -1).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
            <Field id="sf-end" label="To">
              <select id="sf-end" value={s.end} onChange={(e) => set({ end: e.target.value })}>
                <option value="">Any time</option>
                {HALF_HOURS.slice(1).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Field>
          </div>
        </Section>

        <Section title="Where" active={s.loc ? 1 : 0} open>
          <Field id="sf-loc" label="Where" srLabel>
            <PlaceSearch catalog={catalog} id="sf-loc" value={s.loc} onChange={(loc) => set({ loc })} online={!!cat?.allowsOnline} />
          </Field>
        </Section>

        {parents.map((q, i) => {
          const kids = questions.filter((x) => x.parentKey === q.key);
          const active = [q, ...kids].reduce((n, x) => n + (s.attrs[x.key]?.length ?? 0), 0);
          return (
            <Section key={q.key} title={q.label} active={active} open={active > 0 || i < 3}>
              <QuestionInput q={q} type={type!} attrs={s.attrs} onChange={attrSet} srLabel />
              {kids.map((k) => (
                <QuestionInput key={k.key} q={k} type={type!} attrs={s.attrs} onChange={attrSet} />
              ))}
            </Section>
          );
        })}

        <Section title="More" active={[s.lang, s.gender, s.discount].filter(Boolean).length} open={!!(s.lang || s.gender || s.discount)}>
          <Field id="sf-lang" label="Language">
            <select id="sf-lang" value={s.lang} onChange={(e) => set({ lang: e.target.value })}>
              <option value="">Any language</option>
              {languages.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </Field>
          {showGender && (
            <div className="sf-q" role="group" aria-labelledby="sf-gender-t">
              <div className="sf-label" id="sf-gender-t">
                Provider preference
              </div>
              <div className="f-chips">
                {[
                  ["", "Any"],
                  ["female", "Female"],
                  ["male", "Male"],
                ].map(([v, l]) => (
                  <label className="f-opt" key={v}>
                    <input type="radio" name="sf-gender" checked={s.gender === v} onChange={() => set({ gender: v })} />
                    <span>{l}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
          <div className="f-chips">
            <label className="f-opt">
              <input type="checkbox" checked={s.discount} onChange={(e) => set({ discount: e.target.checked })} />
              <span>Providers with discounts only</span>
            </label>
          </div>
        </Section>

        {note && (
          <div className="alert err" role="alert" style={{ margin: "10px 0" }}>
            {note}
          </div>
        )}
        <div className="f-apply">
          <button className="btn-p btn-block" type="submit">
            Show results
          </button>
        </div>
      </form>
    </aside>
  );
}

function Field({ id, label, children, srLabel }: { id: string; label: string; children: React.ReactNode; srLabel?: boolean }) {
  return (
    <div className="sf-field">
      <label htmlFor={id} className={srLabel ? "sr-only" : undefined}>
        {label}
      </label>
      {children}
    </div>
  );
}

/** A filter section that folds; its title shows how many of its filters are set. */
function Section({ title, active, open: initial, children }: { title: string; active: number; open?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(!!initial);
  const id = useId();
  return (
    <div className="sf-sec">
      <button type="button" className="sf-sec-h" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span>{title}</span>
        {active > 0 && (
          <span className="sf-count" aria-label={`${active} set`}>
            {active}
          </span>
        )}
        <span className="sf-chev" aria-hidden="true">
          {open ? "–" : "+"}
        </span>
      </button>
      <div id={id} className="sf-sec-b" hidden={!open}>
        {children}
      </div>
    </div>
  );
}

const CHIP_LIMIT = 8;

/**
 * One question as a filter: short lists as tap-to-pick chips (one for a single-answer question,
 * several for a multi-answer one); long lists show the first few with "Show all"; a dependent list
 * (Specialties) with no parent chosen is a grouped select.
 */
function QuestionInput({
  q,
  type,
  attrs,
  onChange,
  srLabel,
}: {
  q: Question;
  type: VendorType;
  attrs: Record<string, string[]>;
  onChange: (key: string, values: string[]) => void;
  /** the section title already shows the question */
  srLabel?: boolean;
}) {
  const [all, setAll] = useState(false);
  const opts = visible(filterOptions(type, q, attrs));
  const val = attrs[q.key] ?? [];
  const groupedSelect = q.parentKey && !attrs[q.parentKey]?.length;
  const titleId = "sf-l-" + q.key;

  if (groupedSelect || (q.kind === "single" && opts.length > 8)) {
    const heads = [...new Set(opts.map((o) => o.group))];
    const optionTags = (list: typeof opts) =>
      list.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ));
    return (
      <Field id={"sf-" + q.key} label={q.label} srLabel={srLabel}>
        <select id={"sf-" + q.key} value={val[0] ?? ""} onChange={(e) => onChange(q.key, e.target.value ? [e.target.value] : [])}>
          <option value="">Any</option>
          {heads[0] === undefined
            ? optionTags(opts)
            : heads.map((h) => (
                <optgroup key={h} label={h}>
                  {optionTags(opts.filter((o) => o.group === h))}
                </optgroup>
              ))}
        </select>
      </Field>
    );
  }

  const shown = all || opts.length <= CHIP_LIMIT + 2 ? opts : opts.filter((o, i) => i < CHIP_LIMIT || val.includes(o.value));
  const single = q.kind === "single";
  return (
    <div className="sf-q" role="group" aria-labelledby={titleId}>
      <div className={srLabel ? "sr-only" : "sf-label"} id={titleId}>
        {q.label}
      </div>
      <div className="f-chips">
        {single && (
          <label className="f-opt">
            <input type="radio" name={"sf-" + q.key} checked={!val.length} onChange={() => onChange(q.key, [])} />
            <span>Any</span>
          </label>
        )}
        {shown.map((o, i) => (
          <span key={o.value} style={{ display: "contents" }}>
            {o.group && o.group !== shown[i - 1]?.group && <span className="chk-group-title">{o.group}</span>}
            <label className="f-opt">
              <input
                type={single ? "radio" : "checkbox"}
                name={"sf-" + q.key}
                checked={val.includes(o.value)}
                onChange={(e) => onChange(q.key, single ? [o.value] : e.target.checked ? [...val, o.value] : val.filter((x) => x !== o.value))}
              />
              <span>{o.label}</span>
            </label>
          </span>
        ))}
      </div>
      {shown.length < opts.length && (
        <button type="button" className="link-btn sf-all" onClick={() => setAll(true)}>
          Show all {opts.length}
        </button>
      )}
    </div>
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
