import Link from "next/link";
import { redirect } from "next/navigation";
import LoyaltySwitch from "@/components/vendor/LoyaltySwitch";
import ProfileForm from "@/components/vendor/ProfileForm";
import { toProfileValues } from "@/components/vendor/profile-values";
import { requireVendorPage } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { categoryByKey, typeById } from "@/lib/catalog-types";
import { createClient } from "@/lib/supabase/server";
import { getVendorRecord } from "@/lib/vendors";

export default async function ProfilePage() {
  const user = await requireVendorPage("/dashboard/profile");
  const sb = await createClient();
  const [rec, catalog] = await Promise.all([getVendorRecord(sb, { id: user.id }), getCatalog()]);
  if (!rec) redirect("/signin");
  const type = typeById(catalog, rec.vendorTypeId)!;
  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Profile</h1>
        <p>
          {categoryByKey(catalog, type.categoryKey)!.name} · {type.name}. To change your category or type, contact the eventvendors.lk admin. Fields marked * are needed to go live.
          Prices are never shown on eventvendors.lk.
        </p>
      </div>
      <LoyaltySwitch on={rec.loyaltyPartner} eligible={type.categoryKey !== "vendor_support"} />
      <section className="panel">
        <ProfileForm catalog={catalog} initial={toProfileValues(rec)} secondary={<Link href={`/v/${rec.username}`} className="btn-g">Preview profile</Link>} />
      </section>
    </div>
  );
}
