import type { Location } from "./catalog-types";

/** Anything holding the location list (the catalog, or just its locations for client components). */
export type Places = { locations: Location[] };

/**
 * The location tree: Sri Lanka's provinces > districts > cities and towns, other countries >
 * cities, and Online. A place matches everything above and below it (search_vendors uses the same
 * rule in private.location_family): a vendor serving Negombo shows for "Western Province", and one
 * serving the whole province shows for "Negombo".
 */

type Opts = { online?: boolean; includeHidden?: boolean };

const keep = (l: Location, o: Opts) => (o.includeHidden || !l.hidden) && (!l.isOnline || !!o.online);
const bySort = (a: Location, b: Location) => a.sort - b.sort || a.name.localeCompare(b.name);

export const locationById = (c: Places, id: number | string | null | undefined) => c.locations.find((l) => String(l.id) === String(id));

export function childrenOf(c: Places, id: number | null, o: Opts = {}) {
  return c.locations.filter((l) => l.parentId === id && keep(l, o)).sort(bySort);
}

/** Top level: the provinces, then other countries, then Online (when allowed). */
export function topLevel(c: Places, o: Opts = {}) {
  const order = { province: 0, country: 1, district: 2, city: 3, online: 4 };
  return c.locations.filter((l) => l.parentId === null && keep(l, o) && l.kind !== "city" && l.kind !== "district").sort((a, b) => order[a.kind] - order[b.kind] || bySort(a, b));
}

/** The place and everything above it, the top first. */
export function ancestry(c: Places, id: number | null | undefined): Location[] {
  const out: Location[] = [];
  let l = id == null ? undefined : locationById(c, id);
  while (l) {
    out.unshift(l);
    l = l.parentId == null ? undefined : locationById(c, l.parentId);
  }
  return out;
}

export function descendants(c: Places, id: number): Location[] {
  const kids = c.locations.filter((l) => l.parentId === id);
  return kids.flatMap((k) => [k, ...descendants(c, k.id)]);
}

/** Every place a location matches: itself, above it and below it. */
export function family(c: Places, id: number) {
  return [...new Set([...ancestry(c, id), ...descendants(c, id)].map((l) => l.id))];
}

/** "Negombo, Gampaha District, Western Province" */
export function placeLabel(c: Places, id: number | null | undefined) {
  return ancestry(c, id)
    .reverse()
    .map((l) => (l.kind === "district" ? `${l.name} District` : l.name))
    .join(", ");
}

/** A short name for lists: districts read "Colombo District". */
export const shortLabel = (l: Location) => (l.kind === "district" ? `${l.name} District` : l.name);

/** The selected ids without any that a selected place above them already covers. */
export function withoutCovered(c: Places, ids: number[]) {
  const set = new Set(ids);
  return ids.filter((id) => !ancestry(c, id).slice(0, -1).some((a) => set.has(a.id)));
}
