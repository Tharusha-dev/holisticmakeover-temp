import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import JoinWizard from "@/components/join/JoinWizard";
import { getCatalog } from "@/lib/catalog";
import { isCategoryKey, typeById, typeByKey } from "@/lib/catalog-types";
import { testPayments } from "@/lib/payments";
import { loadDraft } from "@/lib/signup";
import { colomboToday } from "@/lib/time";
import { SkForm } from "@/components/ui/Skeleton";

export const metadata: Metadata = {
  title: "List your service | eventvendors.lk",
  description: "List your event service, event prep, academy or coaching on eventvendors.lk.",
};

export default function JoinPage(props: PageProps<"/join">) {
  return (
    <div className="wrap page">
      <div className="wiz">
        <div className="pg-head">
          <h1>List your service</h1>
          <p>Choose what you offer, add your contact details and pay the listing fee. You complete your profile from your dashboard afterwards.</p>
        </div>
        <Suspense fallback={<SkForm fields={3} />}>
          <Join {...props} />
        </Suspense>
      </div>
    </div>
  );
}

async function Join({ searchParams }: PageProps<"/join">) {
  // the draft cookie and today's date are per request
  await connection();
  const sp = await searchParams;
  const [catalog, draft] = await Promise.all([getCatalog(), loadDraft()]);
  const preType = typeByKey(catalog, typeof sp.type === "string" ? sp.type : "");
  const preCategory = typeof sp.category === "string" && isCategoryKey(sp.category) ? sp.category : preType?.categoryKey;
  const draftType = typeById(catalog, draft?.vendor_type_id);

  return (
    <JoinWizard
      catalog={catalog}
      today={colomboToday()}
      preset={{ category: preCategory ?? null, type: preType?.key ?? null }}
      draft={
        draft?.email && draftType
          ? {
              typeKey: draftType.key,
              name: draft.name ?? "",
              username: draft.username ?? "",
              email: draft.email,
              phone: draft.phone ?? "",
              paid: draft.paid,
              billingAddress: draft.billing_address ?? "",
              billingCity: draft.billing_city ?? "",
            }
          : null
      }
      testPayments={testPayments()}
    />
  );
}
