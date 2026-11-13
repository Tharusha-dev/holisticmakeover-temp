/**
 * Search filters live in the URL (/search?type=…) so results can be shared and bookmarked.
 * Question answers use one "a_<question key>" parameter per chosen value.
 */

export type SearchState = {
  /** focus area (vendor type key) */
  type: string;
  q: string;
  /** location id, or "online" */
  loc: string;
  lang: string;
  gender: string;
  date: string;
  start: string;
  end: string;
  attrs: Record<string, string[]>;
  page: number;
};

type Params = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

export function parseSearch(sp: Params): SearchState {
  const attrs: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(sp)) {
    if (!k.startsWith("a_")) continue;
    const vals = many(v).filter((x) => /^[a-z0-9_]{1,60}$/.test(x));
    if (vals.length) attrs[k.slice(2)] = vals.slice(0, 20);
  }
  return {
    type: one(sp.type).slice(0, 40),
    q: one(sp.q).slice(0, 100),
    loc: /^(\d{1,6}|online)$/.test(one(sp.loc)) ? one(sp.loc) : "",
    lang: /^\d{1,4}$/.test(one(sp.lang)) ? one(sp.lang) : "",
    gender: ["female", "male"].includes(one(sp.gender)) ? one(sp.gender) : "",
    date: /^\d{4}-\d{2}-\d{2}$/.test(one(sp.date)) && !isNaN(Date.parse(one(sp.date))) ? one(sp.date) : "",
    start: /^\d{2}:\d{2}$/.test(one(sp.start)) ? one(sp.start) : "",
    end: /^\d{2}:\d{2}$/.test(one(sp.end)) ? one(sp.end) : "",
    attrs,
    page: Math.max(1, Math.min(500, parseInt(one(sp.page), 10) || 1)),
  };
}

export function buildSearch(s: Partial<SearchState>) {
  const p = new URLSearchParams();
  if (s.type) p.set("type", s.type);
  if (s.q?.trim()) p.set("q", s.q.trim());
  if (s.loc) p.set("loc", s.loc);
  if (s.lang) p.set("lang", s.lang);
  if (s.gender) p.set("gender", s.gender);
  if (s.date) p.set("date", s.date);
  if (s.date && s.start) p.set("start", s.start);
  if (s.date && s.end) p.set("end", s.end);
  for (const [k, vals] of Object.entries(s.attrs ?? {})) for (const v of vals) p.append("a_" + k, v);
  if (s.page && s.page > 1) p.set("page", String(s.page));
  return p;
}

/** How many filters are set besides the focus area (for the mobile "Show filters" button). */
export function filterCount(s: SearchState) {
  return [s.q, s.loc, s.lang, s.gender, s.date].filter(Boolean).length + Object.values(s.attrs).filter((v) => v.length).length;
}
