/**
 * The option lists from the database lookup tables (section 2). The same catalog drives the vendor
 * profile form and the customer filters, so a filter never offers something no vendor can choose.
 */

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
  planId: number;
  hasGender: boolean;
  extendedLanguages: boolean;
  sort: number;
  questions: Question[];
};

export type Category = { id: number; key: CategoryKey; name: string; allowsOnline: boolean; sort: number };

export type Plan = {
  id: number;
  key: string;
  name: string;
  /** listing plans belong to vendor types; add-ons (the profile video) are one-time */
  kind: "listing" | "addon";
  amountLkr: number;
  periodMonths: number;
  freeUntil: string | null;
  /** promotional price, shown until promoUntil (inclusive) */
  promoAmountLkr: number | null;
  promoUntil: string | null;
  note: string | null;
};

export const VIDEO_ADDON_KEY = "profile_video";

export type Location = { id: number; country: string; name: string; isOnline: boolean; sort: number; hidden: boolean };

export type Language = { id: number; name: string; extended: boolean; sort: number; hidden: boolean };

export type Catalog = {
  categories: Category[];
  types: VendorType[];
  plans: Plan[];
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

/** Locations grouped by country, with "Online, any country" only where the category allows it. */
export function locationGroups(c: Catalog, opts: { online: boolean; includeHidden?: boolean }) {
  const groups: { label: string; options: Location[] }[] = [];
  for (const l of c.locations) {
    if (l.hidden && !opts.includeHidden) continue;
    if (l.isOnline && !opts.online) continue;
    let g = groups.find((x) => x.label === l.country);
    if (!g) groups.push((g = { label: l.country, options: [] }));
    g.options.push(l);
  }
  return groups;
}

/** Languages a vendor type may choose (academies also get Hindi, Arabic, Spanish and French). */
export function languagesFor(c: Catalog, t: VendorType | undefined, includeHidden = false) {
  return c.languages.filter((l) => (includeHidden || !l.hidden) && (!l.extended || !!t?.extendedLanguages));
}

/** The fee due now: the first period is free for plans signed up before free_until; otherwise the promotional price while it lasts. */
export function planDue(plan: Plan, firstPeriod: boolean, today: string) {
  const free = firstPeriod && !!plan.freeUntil && today < plan.freeUntil;
  const promo = !free && plan.promoAmountLkr != null && !!plan.promoUntil && today <= plan.promoUntil;
  return { free, promo, amount: free ? 0 : promo ? plan.promoAmountLkr! : plan.amountLkr };
}

/** The one-time profile video add-on, when the admin has given it a price. */
export function videoAddon(c: Catalog) {
  const p = c.plans.find((x) => x.key === VIDEO_ADDON_KEY && x.kind === "addon");
  return p && (p.amountLkr > 0 || (p.promoAmountLkr ?? 0) > 0) ? p : undefined;
}

export function formatLkr(n: number) {
  return "LKR " + n.toLocaleString("en-LK");
}
