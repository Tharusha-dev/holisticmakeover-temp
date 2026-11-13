import { evUrl } from "@/lib/env";

export default function SiteFooter() {
  return (
    <footer className="site-foot">
      <div className="wrap">
        <div>
          <p>
            <b>holistic makeover.lk by Mentspire</b>
          </p>
          <p>Event Prep&apos;s own home: body, mind, skin and smile. Every provider here is listed in Event Prep on eventvendors.lk.</p>
          <p>
            Powered by Mentspire. Contact: <a href="mailto:info@mentspire.com">info@mentspire.com</a>
          </p>
        </div>
        <div>
          <p>
            <b>Sister site</b>
          </p>
          <p>
            <a href={evUrl("/")}>eventvendors.lk</a>: event vendors who are free on your date
          </p>
          <p>
            <a href={evUrl("/terms")}>Terms</a> · <a href={evUrl("/privacy-policy")}>Privacy policy</a> · <a href={evUrl("/refund-policy")}>Refund policy</a>
          </p>
        </div>
        <div>
          <p>
            <b>Good to know</b>
          </p>
          <p>We are not a party to bookings and do not hold payments between providers and customers.</p>
          <p>General guidance only, not medical advice.</p>
        </div>
      </div>
    </footer>
  );
}
