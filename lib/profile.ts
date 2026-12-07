import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { CategoryKey } from "@/lib/catalog-types";
import { createAnonClient } from "@/lib/supabase/server";

export type PortfolioImage = { id: string; cfImageId: string };

/** A live provider's public profile, as eventvendors.lk's lib/vendors.ts reads it (without the venue parts). */
export type ProfileData = {
  id: string;
  username: string;
  displayName: string;
  /** gives Silver and Gold member discounts */
  loyaltyPartner: boolean;
  bio: string;
  gender: "female" | "male" | null;
  links: Record<string, string>;
  youtubeVideoId: string | null;
  verified: boolean;
  vendorTypeId: number;
  typeKey: string;
  typeName: string;
  categoryKey: CategoryKey;
  categoryId: number;
  profileImageId: string | null;
  portfolio: PortfolioImage[];
  /** chosen option values by question key */
  attrs: Record<string, string[]>;
  locationIds: number[];
  languageIds: number[];
};

/**
 * Public profile of a live vendor (any category: the page sends the others to eventvendors.lk).
 * Cached for minutes; eventvendors.lk also expires it at once when the vendor changes
 * (app/api/revalidate), through the "vendor:<id>" and "vendor-username:<username>" tags.
 */
export async function getPublicProfile(username: string): Promise<ProfileData | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("vendor-username:" + username);

  const sb = createAnonClient();
  const { data: v, error } = await sb.from("vendor_public").select("*").eq("username", username).maybeSingle();
  if (error) throw error;
  if (!v?.id) return null;
  cacheTag("vendor:" + v.id);

  const [attrs, locs, langs, imgs] = await Promise.all([
    sb.from("vendor_attributes").select("attribute_options(value, attribute_defs(key))").eq("vendor_id", v.id),
    sb.from("vendor_locations").select("location_id").eq("vendor_id", v.id),
    sb.from("vendor_languages").select("language_id").eq("vendor_id", v.id),
    sb.from("vendor_images").select("id, kind, cf_image_id, sort").eq("vendor_id", v.id).order("sort").order("created_at"),
  ]);
  for (const r of [attrs, locs, langs, imgs]) if (r.error) throw r.error;

  const byKey: Record<string, string[]> = {};
  for (const row of attrs.data ?? []) {
    const o = row.attribute_options as unknown as { value: string; attribute_defs: { key: string } } | null;
    if (!o) continue;
    (byKey[o.attribute_defs.key] ??= []).push(o.value);
  }

  return {
    id: v.id,
    username: v.username!,
    displayName: v.display_name!,
    loyaltyPartner: v.loyalty_partner ?? true,
    bio: v.bio ?? "",
    gender: (v.gender as ProfileData["gender"]) ?? null,
    links: (v.links as Record<string, string>) ?? {},
    youtubeVideoId: v.youtube_video_id ?? null,
    verified: !!v.verified,
    vendorTypeId: v.vendor_type_id!,
    typeKey: v.type_key!,
    typeName: v.type_name!,
    categoryKey: v.category_key as CategoryKey,
    categoryId: v.category_id!,
    profileImageId: imgs.data?.find((i) => i.kind === "profile")?.cf_image_id ?? null,
    portfolio: (imgs.data ?? []).filter((i) => i.kind === "portfolio").map((i) => ({ id: i.id, cfImageId: i.cf_image_id })),
    attrs: byKey,
    locationIds: (locs.data ?? []).map((r) => r.location_id),
    languageIds: (langs.data ?? []).map((r) => r.language_id),
  };
}
