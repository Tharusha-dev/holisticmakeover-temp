/**
 * The option lists from the eventvendors.lk lookup tables, in the same shape as there (this file
 * follows eventvendors.lk's lib/catalog-types.ts, without the price plans). The same lists drive the
 * provider profile form there, so a filter here never offers something no provider can choose.
 */

/** The only eventvendors.lk category this site lists: its profiles live here. */
export const CATEGORY = "event_prep";

export type CategoryKey = "event_services" | "event_prep" | "vendor_support";

/** parentId: the parent question's option this one belongs to (dependent questions only) */
export type Option = { id: number; value: string; label: string; sort: number; hidden: boolean; parentId: number | null };

export type Question = {
  defId: number;
  key: string;
  label: string;
  kind: "single" | "multi";
  required: boolean;
  filterable: boolean;
  /** a dependent question (Specialties) is answered per chosen option of its parent (Category) */
  parentKey: string | null;
  options: Option[];
};

export type VendorType = {
  id: number;
  key: string;
  name: string;
  plural: string;
  categoryKey: CategoryKey;
  hasGender: boolean;
  extendedLanguages: boolean;
  sort: number;
  questions: Question[];
};

export type Category = { id: number; key: CategoryKey; name: string; allowsOnline: boolean; sort: number };

/** Provinces > districts > cities (Sri Lanka); countries > cities (abroad); Online on its own. */
export type LocationKind = "province" | "country" | "district" | "city" | "online";

export type Location = { id: number; country: string; name: string; isOnline: boolean; sort: number; hidden: boolean; parentId: number | null; kind: LocationKind };

export type Language = { id: number; name: string; extended: boolean; sort: number; hidden: boolean };

export type Catalog = {
  categories: Category[];
  types: VendorType[];
  locations: Location[];
  languages: Language[];
};

export const CATEGORY_KEYS: CategoryKey[] = ["event_services", "event_prep", "vendor_support"];

export function isCategoryKey(k: string): k is CategoryKey {
  return (CATEGORY_KEYS as string[]).includes(k);
}

export function typeByKey(c: Catalog, key: string | null | undefined) {
  return c.types.find((t) => t.key === key);
}

export function typeById(c: Catalog, id: number | null | undefined) {
  return c.types.find((t) => t.id === id);
}

export function categoryByKey(c: Catalog, key: string | null | undefined) {
  return c.categories.find((x) => x.key === key);
}

export function typesIn(c: Catalog, category: CategoryKey) {
  return c.types.filter((t) => t.categoryKey === category);
}

export function visible<T extends { hidden: boolean }>(xs: T[]) {
  return xs.filter((x) => !x.hidden);
}

/** The questions that depend on `q` (for example Specialties under Category). */
export function childQuestions(t: VendorType, q: Question) {
  return t.questions.filter((x) => x.parentKey === q.key);
}

/**
 * A dependent question's options under the chosen parent values, each with its parent's label as
 * the group (in the parent's order). Questions without a parent return their options as they are.
 */
export function optionsUnder(t: VendorType, q: Question, attrs: Record<string, string[]>) {
  if (!q.parentKey) return q.options.map((o) => ({ ...o, group: undefined as string | undefined }));
  const parent = t.questions.find((x) => x.key === q.parentKey);
  const chosen = attrs[q.parentKey] ?? [];
  return (parent?.options ?? [])
    .filter((p) => chosen.includes(p.value))
    .flatMap((p) => q.options.filter((o) => o.parentId === p.id).map((o) => ({ ...o, group: p.label as string | undefined })));
}

/** Drops answers to dependent questions whose parent answer is no longer chosen. */
export function pruneChildren(t: VendorType, attrs: Record<string, string[]>) {
  const out = { ...attrs };
  for (const q of t.questions) {
    if (!q.parentKey || !out[q.key]) continue;
    const ok = new Set(optionsUnder(t, q, out).map((o) => o.value));
    out[q.key] = out[q.key].filter((v) => ok.has(v));
  }
  return out;
}

/** Languages a vendor type may choose (academies also get Hindi, Arabic, Spanish and French). */
export function languagesFor(c: Catalog, t: VendorType | undefined, includeHidden = false) {
  return c.languages.filter((l) => (includeHidden || !l.hidden) && (!l.extended || !!t?.extendedLanguages));
}

/** The focus areas: the Event Prep vendor types. */
export function focusAreas(c: Catalog) {
  return typesIn(c, CATEGORY);
}
