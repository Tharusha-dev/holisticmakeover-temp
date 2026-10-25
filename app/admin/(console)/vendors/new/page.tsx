import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import JoinWizard from "@/components/join/JoinWizard";
import { SkForm } from "@/components/ui/Skeleton";
import { requireAdminPage } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { colomboToday } from "@/lib/time";

/** Admin › Register new vendor: the vendor sign-up funnel without payment, ending with an invite link. */
export default function NewVendorPage() {
  return (
    <div className="stack">
      <div className="pg-head mt0">
        <div className="crumbs">
          <Link href="/admin/vendors">Vendors</Link> / Register new vendor
        </div>
        <h1>Register new vendor</h1>
        <p>Fill in the details to register a new vendor and send them an onboarding invite. They set a password from the email and complete their profile in the dashboard.</p>
      </div>
      <Suspense fallback={<SkForm fields={3} />}>
        <Wizard />
      </Suspense>
    </div>
  );
}

async function Wizard() {
  await requireAdminPage("/admin/vendors/new");
  await connection();
  const catalog = await getCatalog();
  return <JoinWizard mode="admin" catalog={catalog} today={colomboToday()} preset={{ category: null, type: null }} draft={null} />;
}
