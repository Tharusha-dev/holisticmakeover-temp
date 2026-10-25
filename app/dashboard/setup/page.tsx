import { redirect } from "next/navigation";
import SetupWizard from "@/components/vendor/SetupWizard";
import { requireVendorPage } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";
import { getVendorRecord } from "@/lib/vendors";
import { toProfileValues } from "@/components/vendor/profile-values";

/** The guided setup on first visit: the type's fields in order, then photos, then availability. */
export default async function SetupPage() {
  const user = await requireVendorPage("/dashboard/setup");
  const sb = await createClient();
  const [rec, catalog] = await Promise.all([getVendorRecord(sb, { id: user.id }), getCatalog()]);
  if (!rec) redirect("/signin");
  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Set up your profile</h1>
        <p>A few steps and you are ready to be found. You can change everything later from the Profile page.</p>
      </div>
      <SetupWizard catalog={catalog} values={toProfileValues(rec)} profileImageId={rec.profileImageId} portfolio={rec.portfolio} />
    </div>
  );
}
