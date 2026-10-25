import { CF_IMAGES_HASH, SUPABASE_URL } from "./env";

/** Named Cloudflare Images variants (create these in the Cloudflare dashboard). */
export type Variant = "thumbnail" | "card" | "full";

export const STORAGE_PREFIX = "sb:";

/**
 * Delivery URL for a stored image id. Ids starting with "sb:" live in the Supabase Storage fallback
 * (used when Cloudflare Images is not configured), which has no variants.
 */
export function imageUrl(id: string | null | undefined, variant: Variant) {
  if (!id) return null;
  if (id.startsWith(STORAGE_PREFIX)) return `${SUPABASE_URL}/storage/v1/object/public/vendor-images/${id.slice(STORAGE_PREFIX.length)}`;
  return `https://imagedelivery.net/${CF_IMAGES_HASH}/${id}/${variant}`;
}

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_PORTFOLIO = 5;
