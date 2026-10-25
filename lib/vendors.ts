import "server-only";
import { cacheLife, cacheTag, revalidateTag, updateTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CategoryKey } from "@/lib/catalog-types";
import { createAnonClient, createServiceClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

type Sb = SupabaseClient<Database>;

export type PortfolioImage = { id: string; cfImageId: string; width: number | null; height: number | null; sort: number };

/** A vendor profile as customers see it (and as the editors load it). */
export type ProfileData = {
  id: string;
  username: string;
  displayName: string;
  /** shown on Event Coordinator profiles */
  companyName: string;
  /** gives Silver and Gold member discounts (on by default) */
  loyaltyPartner: boolean;
  bio: string;
  gender: "female" | "male" | null;
  links: Record<string, string>;
  verified: boolean;
  vendorTypeId: number;
  typeKey: string;
  typeName: string;
  categoryKey: CategoryKey;
  categoryId: number;
  profileImageId: string | null;
  profileImageRowId: string | null;
  portfolio: PortfolioImage[];
  /** chosen option values by question key */
  attrs: Record<string, string[]>;
  locationIds: number[];
  languageIds: number[];
};

/** Private fields only the vendor and the admin see. */
export type VendorRecord = ProfileData & {
  email: string;
  phone: string;
  suspended: boolean;
  listingPaidUntil: string | null;
  planId: number | null;
  emailConfirmedAt: string | null;
  onboardedAt: string | null;
  verifiedAt: string | null;
  createdAt: string;
  /** registered by the admin with an invite link */
  createdByAdmin: boolean;
  invitedAt: string | null;
};

async function loadChildren(sb: Sb, vendorId: string) {
  const [attrs, locs, langs, imgs] = await Promise.all([
    sb.from("vendor_attributes").select("attribute_options(value, attribute_defs(key))").eq("vendor_id", vendorId),
    sb.from("vendor_locations").select("location_id").eq("vendor_id", vendorId),
    sb.from("vendor_languages").select("language_id").eq("vendor_id", vendorId),
    sb.from("vendor_images").select("id, kind, cf_image_id, width, height, sort").eq("vendor_id", vendorId).order("sort").order("created_at"),
  ]);
  for (const r of [attrs, locs, langs, imgs]) if (r.error) throw r.error;

  const byKey: Record<string, string[]> = {};
  for (const row of attrs.data ?? []) {
    const o = row.attribute_options as unknown as { value: string; attribute_defs: { key: string } } | null;
    if (!o) continue;
    (byKey[o.attribute_defs.key] ??= []).push(o.value);
  }
  const profile = imgs.data?.find((i) => i.kind === "profile");
  return {
    attrs: byKey,
    locationIds: (locs.data ?? []).map((r) => r.location_id),
    languageIds: (langs.data ?? []).map((r) => r.language_id),
    profileImageId: profile?.cf_image_id ?? null,
    profileImageRowId: profile?.id ?? null,
    portfolio: (imgs.data ?? [])
      .filter((i) => i.kind === "portfolio")
      .map((i) => ({ id: i.id, cfImageId: i.cf_image_id, width: i.width, height: i.height, sort: i.sort })),
  };
}

/** Public profile of a live vendor, cached and refreshed whenever the vendor changes. */
export async function getPublicProfile(username: string): Promise<ProfileData | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("vendor-username:" + username);

  const sb = createAnonClient();
  const { data: v, error } = await sb.from("vendor_public").select("*").eq("username", username).maybeSingle();
  if (error) throw error;
  if (!v?.id) return null;
  cacheTag("vendor:" + v.id);

  const children = await loadChildren(sb, v.id);
  return {
    id: v.id,
    username: v.username!,
    displayName: v.display_name!,
    companyName: v.company_name ?? "",
    loyaltyPartner: v.loyalty_partner ?? true,
    bio: v.bio ?? "",
    gender: (v.gender as ProfileData["gender"]) ?? null,
    links: (v.links as Record<string, string>) ?? {},
    verified: !!v.verified,
    vendorTypeId: v.vendor_type_id!,
    typeKey: v.type_key!,
    typeName: v.type_name!,
    categoryKey: v.category_key as CategoryKey,
    categoryId: v.category_id!,
    ...children,
  };
}

/** Full vendor record through a signed-in client (RLS: the vendor's own row, or any row for the admin). */
export async function getVendorRecord(sb: Sb, by: { id: string } | { username: string }): Promise<VendorRecord | null> {
  const q = sb.from("vendors").select("*, vendor_types(key, name, categories(id, key))");
  const { data: v, error } = await ("id" in by ? q.eq("id", by.id) : q.eq("username", by.username)).maybeSingle();
  if (error) throw error;
  if (!v) return null;
  const t = v.vendor_types as unknown as { key: string; name: string; categories: { id: number; key: CategoryKey } };
  const children = await loadChildren(sb, v.id);
  return {
    id: v.id,
    username: v.username,
    displayName: v.display_name,
    companyName: v.company_name ?? "",
    loyaltyPartner: v.loyalty_partner,
    bio: v.bio ?? "",
    gender: (v.gender as ProfileData["gender"]) ?? null,
    links: (v.links as Record<string, string>) ?? {},
    verified: v.verified,
    vendorTypeId: v.vendor_type_id,
    typeKey: t.key,
    typeName: t.name,
    categoryKey: t.categories.key,
    categoryId: t.categories.id,
    ...children,
    email: v.email,
    phone: v.phone,
    suspended: v.suspended,
    listingPaidUntil: v.listing_paid_until,
    planId: v.plan_id,
    emailConfirmedAt: v.email_confirmed_at,
    onboardedAt: v.onboarded_at,
    verifiedAt: v.verified_at,
    createdAt: v.created_at,
    createdByAdmin: v.created_by_admin,
    invitedAt: v.invited_at,
  };
}

export type Overview = { status: string; missing: string[]; profile_views: number; profile_views_30d: number };

export async function getOverview(sb: Sb, vendorId: string): Promise<Overview> {
  const { data, error } = await sb.rpc("vendor_overview", { p_vendor: vendorId });
  if (error) throw error;
  return data as unknown as Overview;
}

async function usernameOf(id: string) {
  const { data } = await createServiceClient().from("vendors").select("username").eq("id", id).maybeSingle();
  return data?.username ?? null;
}

/**
 * Refresh the cached public profile after a change (server actions). The username tag matters
 * too: a profile that was not live yet is cached as "not found" under its username.
 */
export async function refreshVendor(id: string, username?: string | null) {
  updateTag("vendor:" + id);
  const s = username ?? (await usernameOf(id));
  if (s) updateTag("vendor-username:" + s);
}

/** Same, from route handlers and cron jobs where updateTag is not available. */
export async function expireVendor(id: string, username?: string | null) {
  revalidateTag("vendor:" + id, { expire: 0 });
  const s = username ?? (await usernameOf(id));
  if (s) revalidateTag("vendor-username:" + s, { expire: 0 });
}

/** Readable names for the items vendor_missing() reports. */
export function missingLabel(item: string, questionLabels: Record<string, string>) {
  switch (item) {
    case "bio":
      return { label: "Write a short bio", href: "/dashboard/profile#f-bio" };
    case "locations":
      return { label: "Choose at least one location you serve", href: "/dashboard/profile#f-locations" };
    case "languages":
      return { label: "Choose at least one language", href: "/dashboard/profile#f-languages" };
    case "profile_picture":
      return { label: "Upload a profile picture", href: "/dashboard/photos" };
    default: {
      const key = item.replace(/^attr:/, "");
      return { label: "Answer “" + (questionLabels[key] ?? key) + "”", href: "/dashboard/profile#f-" + key };
    }
  }
}
