import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createAnonClient } from "@/lib/supabase/server";
import { CATEGORY, type Catalog, type Question } from "./catalog-types";

/**
 * The Event Prep option lists in one cached read. The eventvendors.lk admin edits these there, which
 * cannot expire this site's cache, so it refreshes on the "hours" profile.
 */
export async function getCatalog(): Promise<Catalog> {
  "use cache";
  cacheTag("catalog");
  cacheLife("hours");

  const sb = createAnonClient();
  const cat = await sb.from("categories").select("id, allows_online").eq("key", CATEGORY).single();
  if (cat.error) throw cat.error;

  const [types, defs, opts, locs, langs] = await Promise.all([
    sb.from("vendor_types").select("id, key, name, plural, has_gender, sort, type_attributes(attribute_def_id, label, filterable, sort)").eq("category_id", cat.data.id).order("sort"),
    sb.from("attribute_defs").select("id, key, label, kind, parent_def_id"),
    sb.from("attribute_options").select("id, attribute_def_id, vendor_type_id, value, label, sort, hidden, parent_option_id").order("sort"),
    sb.from("locations").select("id, country, name, is_online, hidden").order("sort"),
    sb.from("languages").select("id, name, extended, hidden").order("sort"),
  ]);
  for (const r of [types, defs, opts, locs, langs]) if (r.error) throw r.error;

  return {
    allowsOnline: cat.data.allows_online,
    types: types.data!.map((t) => ({
      id: t.id,
      key: t.key,
      name: t.name,
      plural: t.plural,
      hasGender: t.has_gender,
      sort: t.sort,
      questions: [...t.type_attributes]
        .sort((a, b) => a.sort - b.sort)
        .map((ta): Question => {
          const d = defs.data!.find((x) => x.id === ta.attribute_def_id)!;
          return {
            key: d.key,
            label: ta.label ?? d.label,
            kind: d.kind as Question["kind"],
            filterable: ta.filterable,
            parentKey: d.parent_def_id ? (defs.data!.find((x) => x.id === d.parent_def_id)?.key ?? null) : null,
            options: opts
              .data!.filter((o) => o.attribute_def_id === d.id && (o.vendor_type_id === null || o.vendor_type_id === t.id))
              .map((o) => ({ id: o.id, value: o.value, label: o.label, sort: o.sort, hidden: o.hidden, parentId: o.parent_option_id })),
          };
        }),
    })),
    locations: locs.data!.map((l) => ({ id: l.id, country: l.country, name: l.name, isOnline: l.is_online, hidden: l.hidden })),
    languages: langs.data!.map((l) => ({ id: l.id, name: l.name, extended: l.extended, hidden: l.hidden })),
  };
}
