import Link from "next/link";
import { getCatalog } from "@/lib/catalog";
import { focusAreas } from "@/lib/catalog-types";
import { ADDRESS, COMPANY, CONTACT_EMAIL, PHONE, PHONE_HREF, SISTER_NAME, SITE_NAME, TAGLINE } from "@/lib/company";
import { evUrl } from "@/lib/env";

/** Four columns: the site and company, the focus areas (from the catalog), providers, company links. */
export default async function SiteFooter() {
  const areas = focusAreas(await getCatalog());
  return (
    <footer className="site-foot">
      <div className="wrap cols">
        <div className="co">
          <p>
            <b>{SITE_NAME}</b>
          </p>
          <p>{TAGLINE}.</p>
          <p style={{ marginTop: 12 }}>
            {COMPANY}
            <br />
            {ADDRESS}
            <br />
            <a href={PHONE_HREF}>{PHONE}</a> (phone and WhatsApp)
            <br />
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </p>
        </div>
        <div>
          <b>Find a provider</b>
          <ul>
            {areas.map((t) => (
              <li key={t.key}>
                <Link href={`/search?type=${t.key}`}>{t.name}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <b>For providers</b>
          <ul>
            <li>
              <a href={evUrl("/join", "?category=event_prep")}>List your service</a>
            </li>
            <li>
              <Link href="/#providers">Pricing</Link>
            </li>
            <li>
              <a href={evUrl("/", "#signin")}>Provider sign in</a>
            </li>
          </ul>
        </div>
        <div>
          <b>Company</b>
          <ul>
            <li>
              <a href={evUrl("/terms")}>Terms and Conditions</a>
            </li>
            <li>
              <a href={evUrl("/privacy-policy")}>Privacy Policy</a>
            </li>
            <li>
              <a href={evUrl("/refund-policy")}>Refund Policy</a>
            </li>
            <li>
              <a href={evUrl("/")}>{SISTER_NAME}</a>
            </li>
          </ul>
        </div>
      </div>
      <div className="wrap">
        <p className="note">
          We are not a party to bookings and do not hold payments between providers and customers. General guidance only, not medical advice.
        </p>
      </div>
      <div className="wrap company">
        <span>&copy; 2026 {COMPANY}</span>
      </div>
    </footer>
  );
}
