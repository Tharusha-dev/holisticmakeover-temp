"use client";

import type { Location } from "@/lib/catalog-types";
import { ancestry, childrenOf, locationById, topLevel, type Places } from "@/lib/locations";

type Cell = (id: string, label: string, control: React.ReactNode) => React.ReactNode;

/**
 * Province (or country, or Online) > District > City or town, as three linked selects. Any level
 * can be chosen on its own: a district without its province, a city without its district. Picking a
 * lower level fills in the levels above; changing a level above clears what no longer sits under it.
 * The value is the deepest place chosen (its id), "" for none, or `onlineValue` for Online.
 */
export default function LocationPicker({
  catalog,
  value,
  onChange,
  idPrefix,
  online = false,
  onlineValue,
  includeHidden = false,
  anyLabel = "Any",
  cell,
  error,
}: {
  catalog: Places;
  value: string;
  onChange: (v: string) => void;
  idPrefix: string;
  online?: boolean;
  /** search uses "online" for any online location */
  onlineValue?: string;
  includeHidden?: boolean;
  anyLabel?: string;
  /** wraps each select with its label (the search sidebar and pop-up lay them out differently) */
  cell?: Cell;
  error?: boolean;
}) {
  const o = { online, includeHidden };
  const onlineLoc = catalog.locations.find((l) => l.isOnline);
  const chosen = value === onlineValue && onlineLoc ? onlineLoc : locationById(catalog, value);
  const path = ancestry(catalog, chosen?.id);
  const top = path[0];
  const district = path.find((l) => l.kind === "district");
  const city = path.find((l) => l.kind === "city");
  const emit = (l: Location | undefined) => onChange(!l ? "" : l.isOnline && onlineValue ? onlineValue : String(l.id));

  const tops = topLevel(catalog, o);
  const provinces = tops.filter((l) => l.kind === "province");
  const others = tops.filter((l) => l.kind !== "province");
  const abroad = top && top.kind !== "province";

  // districts: under the chosen province, else every district grouped by province
  const districtGroups = (top?.kind === "province" ? [top] : provinces).map((p) => ({ p, list: childrenOf(catalog, p.id, o).filter((l) => l.kind === "district") }));
  // cities: under the chosen district, else under the chosen province or country (grouped by district), else all (grouped)
  const cityGroups: { label: string; list: Location[] }[] = district
    ? [{ label: "", list: childrenOf(catalog, district.id, o) }]
    : top?.kind === "country"
      ? [{ label: "", list: childrenOf(catalog, top.id, o) }]
      : top?.kind === "online"
        ? []
        : districtGroups.flatMap((g) => g.list.map((d) => ({ label: `${d.name} District`, list: childrenOf(catalog, d.id, o) })));

  const wrap: Cell =
    cell ??
    ((id, label, control) => (
      <div className="fl" key={id}>
        <label htmlFor={id}>{label}</label>
        {control}
      </div>
    ));
  const opt = (l: Location) => (
    <option key={l.id} value={l.id}>
      {l.name}
    </option>
  );
  const pick = (id: string) => emit(id ? locationById(catalog, id) : undefined);

  return (
    <>
      {wrap(
        idPrefix + "-province",
        "Province",
        <select id={idPrefix + "-province"} aria-invalid={error || undefined} value={top ? String(top.id) : ""} onChange={(e) => pick(e.target.value)}>
          <option value="">{anyLabel}</option>
          <optgroup label="Sri Lanka">{provinces.map(opt)}</optgroup>
          {others.length > 0 && (
            <optgroup label="Outside Sri Lanka">
              {others.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>,
      )}
      {wrap(
        idPrefix + "-district",
        "District",
        <select
          id={idPrefix + "-district"}
          aria-invalid={error || undefined}
          value={district ? String(district.id) : ""}
          disabled={!!abroad}
          // a district on its own: clear the city, keep the district (its province fills in)
          onChange={(e) => pick(e.target.value || (top ? String(top.id) : ""))}
        >
          <option value="">{abroad ? "–" : anyLabel}</option>
          {districtGroups.length === 1
            ? districtGroups[0].list.map(opt)
            : districtGroups.map((g) =>
                g.list.length ? (
                  <optgroup key={g.p.id} label={g.p.name}>
                    {g.list.map(opt)}
                  </optgroup>
                ) : null,
              )}
        </select>,
      )}
      {wrap(
        idPrefix + "-city",
        "City or town",
        <select
          id={idPrefix + "-city"}
          aria-invalid={error || undefined}
          value={city ? String(city.id) : ""}
          disabled={top?.kind === "online"}
          onChange={(e) => pick(e.target.value || (district ? String(district.id) : top ? String(top.id) : ""))}
        >
          <option value="">{top?.kind === "online" ? "–" : anyLabel}</option>
          {cityGroups.length === 1 && !cityGroups[0].label
            ? cityGroups[0].list.map(opt)
            : cityGroups.map((g) =>
                g.list.length ? (
                  <optgroup key={g.label} label={g.label}>
                    {g.list.map(opt)}
                  </optgroup>
                ) : null,
              )}
        </select>,
      )}
    </>
  );
}
