import Link from "next/link";
import HashLink from "./HashLink";

/**
 * Site footer. `base` is prefixed to in-page links: empty on the home page, "/" on other pages
 * so the links lead back to the right space on the home page.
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
            <div className="col-title">For academies</div>
            <ul>
              <li>
                <HashLink base={base} hash="#trainers">List Your Academy</HashLink>
              </li>
              <li>
                <HashLink base={base} hash="#signin">Sign in</HashLink>
              </li>
              <li>
                <HashLink base={base} hash="#how">How it works</HashLink>
              </li>
            </ul>
          </div>
          <div>
            <div className="col-title">For learners</div>
            <ul>
              <li>
                <HashLink base={base} hash="#courses">Academy</HashLink>
              </li>
              <li>
                <HashLink base={base} hash="#lecturers">Coach</HashLink>
              </li>
              <li>
                <HashLink base={base} hash="#fitness">Event Prep</HashLink>
              </li>
              <li>
                <HashLink base={base} hash="#eventvendors">Event Vendor</HashLink>
              </li>
              <li>
                <HashLink base={base} hash="#how">How it works</HashLink>
              </li>
              <li>
                <span style={{ display: "inline-block", padding: "6px 0", fontSize: "0.92rem", color: "var(--soft)" }}>Free for learners and students</span>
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
