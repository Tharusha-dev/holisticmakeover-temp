import { redirect } from "next/navigation";
import BuyVideo from "@/components/vendor/BuyVideo";
import PaymentsTable from "@/components/vendor/PaymentsTable";
import { EmailForm, PasswordForm, PhoneForm, RenewBox, UsernameForm } from "@/components/vendor/AccountForms";
import { requireVendorPage } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { formatLkr, planDue, typeById, videoAddon } from "@/lib/catalog-types";
import { createClient } from "@/lib/supabase/server";
import { colomboToday, formatDate, formatDay } from "@/lib/time";
import { getVendorRecord } from "@/lib/vendors";

export default async function AccountPage({ searchParams }: PageProps<"/dashboard/account">) {
  const user = await requireVendorPage("/dashboard/account");
  const sp = await searchParams;
  const sb = await createClient();
  const [rec, catalog, payments, video] = await Promise.all([
    getVendorRecord(sb, { id: user.id }),
    getCatalog(),
    sb.from("payments").select("id, amount_lkr, provider, status, period_start, period_end, created_at").eq("vendor_id", user.id).order("created_at", { ascending: false }),
    sb.from("profile_videos").select("status, created_at, delivered_at").eq("vendor_id", user.id).maybeSingle(),
  ]);
  if (!rec) redirect("/signin");
  const plan = catalog.plans.find((p) => p.id === (rec.planId ?? typeById(catalog, rec.vendorTypeId)?.planId))!;
  const active = !!rec.listingPaidUntil && new Date(rec.listingPaidUntil) > new Date();
  const today = colomboToday();
  const renewDue = planDue(plan, false, today);
  const addon = videoAddon(catalog);
  const addonDue = addon ? planDue(addon, false, today) : null;

  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Account</h1>
        <p>Your sign-in, contact details and listing plan.</p>
      </div>
      {sp.email === "changed" && <div className="alert ok">Your email address has been changed.</div>}

      <section className="panel" id="renew">
        <h2>Plan and renewal</h2>
        <dl className="facts" style={{ marginBottom: 16 }}>
          <dt>Plan</dt>
          <dd>
            {plan.name}: {formatLkr(plan.amountLkr)} per {plan.periodMonths} months
          </dd>
          <dt>Listing paid until</dt>
          <dd>
            {rec.listingPaidUntil ? formatDay(rec.listingPaidUntil) : "Not paid"} {!active && <span className="badge s-expired">Expired</span>}
          </dd>
        </dl>
        {renewDue.promo && (
          <div className="alert warn" style={{ marginBottom: 12 }}>
            <strong>Promotional price applied.</strong> {formatLkr(renewDue.amount)} instead of {formatLkr(plan.amountLkr)}, until {formatDate(plan.promoUntil!)}.
          </div>
        )}
        <RenewBox amount={formatLkr(renewDue.amount)} period={`${plan.periodMonths} months`} />
        <h3 style={{ margin: "22px 0 8px", fontSize: "1rem" }}>Payments</h3>
        <PaymentsTable rows={payments.data ?? []} />
      </section>

      {(video.data || (addon && addonDue)) && (
        <section className="panel" id="video">
          <h2>Profile video</h2>
          {video.data ? (
            <p className="mt0">
              Booked on {formatDay(video.data.created_at)}.{" "}
              {video.data.status === "delivered" ? `Delivered${video.data.delivered_at ? " on " + formatDay(video.data.delivered_at) : ""}.` : "Our team will contact you to arrange the filming."}
            </p>
          ) : (
            <BuyVideo amount={formatLkr(addonDue!.amount)} was={addonDue!.promo ? formatLkr(addon!.amountLkr) : undefined} note={addon!.note} />
          )}
        </section>
      )}

      <section className="panel">
        <h2>Username</h2>
        <UsernameForm current={rec.username} />
      </section>

      <section className="panel">
        <h2>Email</h2>
        <EmailForm current={rec.email} />
      </section>

      <section className="panel">
        <h2>Phone</h2>
        <PhoneForm current={rec.phone} />
      </section>

      <section className="panel">
        <h2>Password</h2>
        <PasswordForm />
      </section>
    </div>
  );
}
