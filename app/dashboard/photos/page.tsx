import { redirect } from "next/navigation";
import PhotosManager from "@/components/vendor/PhotosManager";
import { requireVendorPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getVendorRecord } from "@/lib/vendors";

export default async function PhotosPage() {
  const user = await requireVendorPage("/dashboard/photos");
  const rec = await getVendorRecord(await createClient(), { id: user.id });
  if (!rec) redirect("/signin");
  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Photos</h1>
        <p>Your profile picture and up to 5 portfolio images. Videos are not part of v1.</p>
      </div>
      <PhotosManager profileImageId={rec.profileImageId} portfolio={rec.portfolio} />
    </div>
  );
}
