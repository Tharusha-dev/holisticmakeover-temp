import Link from "next/link";
import HashLink from "./HashLink";

/**
 * Site footer. `base` is prefixed to in-page links: empty on the home page, "/" on other pages
 * so the links lead back to the home page.
 */
export default function Footer({ base = "" }: { base?: "" | "/" }) {
  return (
    <footer>
      <div className="wrap">
        <div className="fgrid">
          <div>
            <h4>eventvendors.lk</h4>
            <p>Courses, fitness training, coaching and event vendors, all in one place.</p>
          </div>
          <div>
            <div className="col-title">For vendors</div>
            <ul>
              <li>
                <Link href="/join">List your service</Link>
              </li>
              <li>
                <Link href="/join?type=academy">List Your Academy</Link>
              </li>
              <li>
                <a href="#signin">Vendor sign in</a>
              </li>
            </ul>
          </div>
          <div>
            <div className="col-title">For customers</div>
            <ul>
              <li>
                <HashLink base={base} hash="#hm-groups">Find a vendor</HashLink>
              </li>
              <li>
                <Link href="/search/event_services">Event Services</Link>
              </li>
              <li>
                <Link href="/search/event_prep">Event Prep</Link>
              </li>
              <li>
                <Link href="/search/vendor_support">Academies and coaches</Link>
              </li>
            </ul>
          </div>
          <div>
            <div className="col-title">Company</div>
            <ul>
              <li>
                <HashLink base={base} hash="#story">About us</HashLink>
              </li>
              <li>
                <Link href="/terms">Terms and Conditions</Link>
              </li>
              <li>
                <Link href="/privacy-policy">Privacy Policy</Link>
              </li>
              <li>
                <Link href="/refund-policy">Refund Policy</Link>
              </li>
              <li>
                <a href="mailto:ruvindya@mentspire.com">Contact</a>
              </li>
            </ul>
          </div>
        </div>
        <div className="fbot">
          <span>&copy; eventvendors.lk</span>
          <span>Find and Grow Talent in the Sri Lankan Event Industry</span>
          <span>Powered by Mentspire</span>
        </div>
      </div>
    </footer>
  );
}
