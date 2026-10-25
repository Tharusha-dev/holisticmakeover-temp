import "server-only";
import { CF_ACCOUNT_ID, CF_IMAGES_TOKEN } from "@/lib/server-env";
import { createServiceClient } from "@/lib/supabase/server";
import { STORAGE_PREFIX } from "./image-url";

const BUCKET = "vendor-images";
const cfConfigured = () => !!(CF_ACCOUNT_ID && CF_IMAGES_TOKEN);
const cfApi = (path: string) => `https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/images${path}`;

export type UploadTicket =
  | { provider: "cloudflare"; uploadUrl: string; imageId: string }
  | { provider: "storage"; path: string; token: string; imageId: string };

/**
 * A one-time upload URL for the signed-in vendor. Cloudflare Direct Creator Upload when configured,
 * tagged with the vendor id; otherwise a signed upload into the vendor's own Storage folder.
 */
export async function createUploadTicket(vendorId: string, kind: "profile" | "portfolio"): Promise<UploadTicket> {
  if (cfConfigured()) {
    const form = new FormData();
    form.append("requireSignedURLs", "false");
    form.append("metadata", JSON.stringify({ vendorId, kind }));
    form.append("expiry", new Date(Date.now() + 30 * 60_000).toISOString());
    const res = await fetch(cfApi("/v2/direct_upload"), {
      method: "POST",
      headers: { Authorization: `Bearer ${CF_IMAGES_TOKEN}` },
      body: form,
      cache: "no-store",
    });
    const body = (await res.json()) as { success: boolean; result?: { id: string; uploadURL: string }; errors?: { message: string }[] };
    if (!body.success || !body.result) throw new Error("Cloudflare Images: " + (body.errors?.[0]?.message ?? res.status));
    return { provider: "cloudflare", uploadUrl: body.result.uploadURL, imageId: body.result.id };
  }
  const path = `${vendorId}/${crypto.randomUUID()}`;
  const { data, error } = await createServiceClient().storage.from(BUCKET).createSignedUploadUrl(path);
  if (error || !data) throw error ?? new Error("Could not create an upload URL");
  return { provider: "storage", path, token: data.token, imageId: STORAGE_PREFIX + path };
}

/** Confirms the image exists and was uploaded for this vendor. */
export async function verifyUpload(vendorId: string, imageId: string) {
  if (imageId.startsWith(STORAGE_PREFIX)) {
    const path = imageId.slice(STORAGE_PREFIX.length);
    const [folder, name] = path.split("/");
    if (folder !== vendorId || !name) return false;
    const { data } = await createServiceClient().storage.from(BUCKET).list(folder, { search: name, limit: 1 });
    return !!data?.some((f) => f.name === name);
  }
  if (!cfConfigured() || !/^[\w-]{8,64}$/.test(imageId)) return false;
  const res = await fetch(cfApi("/v1/" + imageId), { headers: { Authorization: `Bearer ${CF_IMAGES_TOKEN}` }, cache: "no-store" });
  if (!res.ok) return false;
  const body = (await res.json()) as { result?: { meta?: { vendorId?: string }; draft?: boolean } };
  return body.result?.meta?.vendorId === vendorId && !body.result?.draft;
}

/** Removes the file from Cloudflare Images (or Storage). Failures are logged, not thrown. */
export async function deleteStoredImage(imageId: string) {
  try {
    if (imageId.startsWith(STORAGE_PREFIX)) {
      await createServiceClient().storage.from(BUCKET).remove([imageId.slice(STORAGE_PREFIX.length)]);
    } else if (cfConfigured()) {
      await fetch(cfApi("/v1/" + imageId), { method: "DELETE", headers: { Authorization: `Bearer ${CF_IMAGES_TOKEN}` }, cache: "no-store" });
    }
  } catch (e) {
    console.error("image delete failed", imageId, e);
  }
}
