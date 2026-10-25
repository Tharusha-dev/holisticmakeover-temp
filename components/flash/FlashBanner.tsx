import Link from "next/link";
import { pct } from "@/lib/discount-labels";
import { getLiveFlash } from "@/lib/flash";
import { formatStamp } from "@/lib/time";
import Countdown from "./Countdown";

/** "11.11 Wedding Flash Day: up to 30% off selected vendors", with a countdown. Shows nothing when no offer is live. */
export default async function FlashBanner({ category }: { category?: string }) {
  const live = (await getLiveFlash()).filter((o) => !category || o.groups.includes(category));
  if (!live.length) return null;
  const o = live[0];
  const href = `/search/${category ?? o.groups[0]}?flash=1`;
  return (
    <section className="flash-banner" aria-label="Flash offer">
      <div>
        <h2>
          {o.name}: up to {pct(o.max_pct)} off selected vendors
        </h2>
        <p>
          Send your booking request before {formatStamp(o.ends_at)}. Your event can be on any later date.{" "}
          {!category && (
            <Link href={href} className="flash-link">
              See flash offer vendors
            </Link>
          )}
        </p>
      </div>
      <Countdown until={o.ends_at} />
    </section>
  );
}
