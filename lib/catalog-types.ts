/**
 * The Event Prep option lists from the eventvendors.lk lookup tables. The same lists drive the vendor
 * profile form there, so a filter here never offers something no provider can choose.
 */

/** The only eventvendors.lk category this site lists. */
export const CATEGORY = "event_prep";

/** parentId: the parent question's option this one belongs to (dependent questions only) */
export type Option = { id: number; value: string; label: string; sort: number; hidden: boolean; parentId: number | null };

export type Question = {
  key: string;
  label: string;
  kind: "single" | "multi";
  filterable: boolean;
  /** a dependent question (Specialties) is answered per chosen option of its parent (Category) */
  parentKey: string | null;
  options: Option[];
};

/** A focus area (an Event Prep vendor type on eventvendors.lk, for example Physical fitness). */
export type VendorType = {
  id: number;
  key: string;
  name: string;
  plural: string;
  hasGender: boolean;
  sort: number;
  questions: Question[];
};

export type Location = { id: number; country: string; name: string; isOnline: boolean; hidden: boolean };

export type Language = { id: number; name: string; extended: boolean; hidden: boolean };

export type Catalog = {
  /** Event Prep allows "Online, any country" */
  allowsOnline: boolean;
  types: VendorType[];
  locations: Location[];
  languages: Language[];
};

export function typeByKey(c: Catalog, key: string | null | undefined) {
  return c.types.find((t) => t.key === key);
}

export function visible<T extends { hidden: boolean }>(xs: T[]) {
  return xs.filter((x) => !x.hidden);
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

/** Locations grouped by country, with "Online, any country" only where the category allows it. */
export function locationGroups(c: Catalog) {
  const groups: { label: string; options: Location[] }[] = [];
  for (const l of c.locations) {
    if (l.hidden || (l.isOnline && !c.allowsOnline)) continue;
    let g = groups.find((x) => x.label === l.country);
    if (!g) groups.push((g = { label: l.country, options: [] }));
    g.options.push(l);
  }
  return groups;
}

/** Event Prep providers choose from the standard languages (the extended ones are for academies). */
export function languages(c: Catalog) {
  return c.languages.filter((l) => !l.hidden && !l.extended);
}
