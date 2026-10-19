import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Refund Policy | eventvendors.lk",
  description: "There are no refunds. The Event Vendor Portal does not refund any fee, payment or charge.",
};

export default function RefundPolicyPage() {
  return (
    <LegalPage path="/refund-policy" eyebrow="Event Vendor Portal" title="Refund policy" sub="Event vendors exhibiting every day.">
      <p>Last updated 20 September 2026</p>

      <p className="legal-callout">
        There are no refunds. The Event Vendor Portal does not refund any fee, payment or charge, and is not responsible for scams or for losses between users.
      </p>

      <h3>1. Fees paid to the Portal</h3>
      <p>
        Every fee paid to the Portal is final and non-refundable. This includes featured profile fees, availability checking, subscriptions, upgrades, promotions, introductory and
        founding-member offers, and any other service we provide. It applies whether or not you receive enquiries or bookings, whether or not you use the service, whether you close your
        account, and whether we suspend or remove your listing.
      </p>

      <h3>2. Payments between vendors and customers</h3>
      <p>
        The Portal is not a party to bookings and does not hold or guarantee payments between vendors and customers. We do not refund deposits, advances or balances paid to a vendor, and we
        cannot recover them. Any request for a refund must be made to the vendor under the terms you agreed with them.
      </p>

      <h3>3. Scams and fraud</h3>
      <p>
        The Portal is not responsible for any scam, fraud, impersonation or dishonest dealing by any user or third party, and will not reimburse any loss arising from them. Please read the scam
        warnings in the <Link href="/terms">Terms and conditions</Link>, Vendor terms and Customer terms before you pay anyone.
      </p>

      <h3>4. Cancelling</h3>
      <p>You may stop using the Portal or close your account at any time. Doing so does not entitle you to a refund or credit for any period already paid.</p>

      <h3>5. The law</h3>
      <p>
        This policy applies to the fullest extent permitted by the laws of Sri Lanka. Nothing in it removes any right that the law does not allow to be excluded.
      </p>

      <h3>6. Questions</h3>
      <p>
        If you have a question about this policy, email <a href="mailto:ruvindya@mentspire.com">ruvindya@mentspire.com</a>.
      </p>

      <p className="legal-meta">
        Powered by MentSpire | <a href="mailto:ruvindya@mentspire.com">ruvindya@mentspire.com</a> | <a href="tel:+94704081929">+94 70 408 1929</a>
      </p>
    </LegalPage>
  );
}
