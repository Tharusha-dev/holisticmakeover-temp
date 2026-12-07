import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createAnonClient } from "@/lib/supabase/server";
import type { Catalog, CategoryKey, LocationKind, Question } from "./catalog-types";

/**
 * The eventvendors.lk option lists in one cached read (the same read as eventvendors.lk's
 * lib/catalog.ts, without the price plans and settings). The eventvendors.lk admin edits these
 * there, which cannot expire this site's cache, so it refreshes on the "hours" profile.
 */
export async function getCatalog(): Promise<Catalog> {
  "use cache";
  cacheTag("catalog");
  cacheLife("hours");

  const sb = createAnonClient();
  const [cats, types, defs, typeAttrs, opts, locs, langs] = await Promise.all([
    sb.from("categories").select("*").order("sort"),
    sb.from("vendor_types").select("*").order("sort"),
    sb.from("attribute_defs").select("*"),
    sb.from("type_attributes").select("*").order("sort"),
    sb.from("attribute_options").select("*").order("sort"),
    sb.from("locations").select("*").order("sort"),
    sb.from("languages").select("*").order("sort"),
  ]);
  for (const r of [cats, types, defs, typeAttrs, opts, locs, langs]) if (r.error) throw r.error;

  const categories = cats.data!.map((c) => ({
    id: c.id,
    key: c.key as CategoryKey,
    name: c.name,
    allowsOnline: c.allows_online,
    sort: c.sort,
  }));

  return {
    categories,
    types: types
      .data!.map((t) => ({
        id: t.id,
        key: t.key,
        name: t.name,
        plural: t.plural,
        categoryKey: categories.find((c) => c.id === t.category_id)!.key,
        hasGender: t.has_gender,
        extendedLanguages: t.extended_languages,
        sort: t.sort,
        questions: typeAttrs
          .data!.filter((ta) => ta.vendor_type_id === t.id)
          .map((ta): Question => {
            const d = defs.data!.find((x) => x.id === ta.attribute_def_id)!;
            return {
              defId: d.id,
              key: d.key,
              label: ta.label ?? d.label,
              kind: d.kind as Question["kind"],
              required: ta.required ?? d.required,
              filterable: ta.filterable,
              parentKey: d.parent_def_id ? (defs.data!.find((x) => x.id === d.parent_def_id)?.key ?? null) : null,
              options: opts
                .data!.filter((o) => o.attribute_def_id === d.id && (o.vendor_type_id === null || o.vendor_type_id === t.id))
                .map((o) => ({ id: o.id, value: o.value, label: o.label, sort: o.sort, hidden: o.hidden, parentId: o.parent_option_id })),
            };
          }),
      }))
      .sort((a, b) => categories.findIndex((c) => c.key === a.categoryKey) - categories.findIndex((c) => c.key === b.categoryKey) || a.sort - b.sort),
    locations: locs.data!.map((l) => ({
      id: l.id,
      country: l.country,
      name: l.name,
      isOnline: l.is_online,
      sort: l.sort,
      hidden: l.hidden,
      parentId: l.parent_id,
      kind: l.kind as LocationKind,
    })),
    languages: langs.data!.map((l) => ({ id: l.id, name: l.name, extended: l.extended, sort: l.sort, hidden: l.hidden })),
  };
}
