import { paidStandard, Pricing } from "@/components/site/sections";
import { type Catalog, formatLkr } from "@/lib/catalog-types";
import { formatDate } from "@/lib/time";

/** Pricing for each kind of listing, hidden until a "list yours" link on Home opens it. One plan per type, no video. */
export default function ListingPricing({ catalog }: { catalog: Catalog }) {
  const std = catalog.plans.find((p) => p.key === "vendor_standard");
  const academy = catalog.plans.find((p) => p.key === "academy_standard");
  const amount = formatLkr(std?.amountLkr ?? 6000);
  const freeUntil = academy?.freeUntil ? formatDate(academy.freeUntil, true).replace(/^\w+, /, "") : "28 November 2026";

  return (
    <>
      <Pricing
        id="evp-pricing"
        eyebrow="For vendors"
        title="Simple pricing to list your vendor profile"
        lead="One listing plan. No commission is taken from your bookings."
        standard={paidStandard(amount, ["Your own dedicated vendor profile page", "No commission on what you earn", "Free link for your social media bio", "Tentative booking requests by email"])}
        button={["/join?category=event_services", "Become a Vendor"]}
        note={["Free for couples and planners.", "eventvendors.lk does not charge anyone to search, compare or contact vendors."]}
      />

      <Pricing
        id="fit-pricing"
        eyebrow="For trainers"
        title="Simple pricing to list your trainer profile"
        lead="One listing plan. No commission is taken from your sessions."
        standard={paidStandard(amount, ["Your own dedicated trainer profile page", "No commission on what you earn", "Free link for your social media bio", "Tentative booking requests by email"])}
        button={["/join?category=event_prep", "Become a Trainer"]}
        note={["Free for members.", "eventvendors.lk does not charge anyone to search, compare or contact trainers."]}
      />

      <Pricing
        id="pricing"
        eyebrow="For academies"
        title="Simple pricing to list your training"
        lead="Start free. No commission is taken from what you earn."
        founding={`Sign up before ${freeUntil} to get your first 6 months free.`}
        standard={{
          price: (
            <>
              Free <span>for your first 6 months</span>
            </>
          ),
          per: `Then ${formatLkr(academy?.amountLkr ?? 6000)} per 6 months.`,
          items: ["Your own dedicated academy profile page", "No commission on what you earn", "Free link for your social media bio", "Enquiries by email"],
        }}
        button={["/join?type=academy", "List Your Academy"]}
        note={["Free for learners and students.", "eventvendors.lk does not charge learners anything to search, compare or contact academies."]}
      />

      <Pricing
        id="lec-pricing"
        eyebrow="For coaches"
        title="Simple pricing to list your coach profile"
        lead="One listing plan. No commission is taken from your lessons."
        standard={paidStandard(amount, ["Your own dedicated coach profile page", "No commission on what you earn", "Free link for your social media bio", "Class enquiries by email"])}
        button={["/join?type=coach", "Become a Coach"]}
        note={["Free for learners.", "eventvendors.lk does not charge anyone to search, compare or contact coaches."]}
      />
    </>
  );
}
