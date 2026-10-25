import type { Metadata } from "next";
import LegalPage from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy | eventvendors.lk",
  description: "How MentSpire collects, uses, shares and protects personal information across eventvendors.lk and the Event Vendor Portal.",
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage path="/privacy-policy" eyebrow="Event Vendor Portal" title="Privacy Policy">
      <p className="intro">
        This Privacy Policy explains how MentSpire (“we,” “us,” or “the Company”) collects, uses, shares, and protects personal information across the Sri Lankan Event Portal, the Sri Lankan
        Wedding Portal, all dedicated category portals, and the parent Event Vendor Portal (collectively, the “Platform”) — covering vendors for any event type, including weddings, corporate
        parties, exhibitions, conferences, and birthdays, made discoverable through the Platform&apos;s daily-operating virtual exhibition.
      </p>

      <h2>General Provisions</h2>
      <p>These provisions apply to everyone who uses the Platform — Guests and Vendors alike. Sections specific to each group follow after this part.</p>

      <h3>1. Who We Are</h3>
      <p>
        The Platform is operated by MentSpire, the parent company behind Event Vendor Portal, the Sri Lankan Event Portal, the Sri Lankan Wedding Portal, and each dedicated category portal
        (Emcees, Makeup Artists, Musicians, Visual Artists, and other event vendor categories). For the purposes of this Policy, MentSpire is the data controller responsible for personal
        information collected through the Platform.
      </p>

      <h3>2. Scope of This Policy</h3>
      <p>
        This Policy applies to all personal information collected through the Platform, whether you are a Guest searching for vendors for any type of event (weddings, corporate parties,
        exhibitions, conferences, birthdays, and others), or a Vendor listing your services. It does not apply to third-party websites or services linked from the Platform.
      </p>

      <h3>3. Information We Collect</h3>
      <p>
        We collect information you provide directly (such as account details, event requirements, and profile information), information generated through your use of the Platform (such as
        availability checks, tentative booking requests, and searches within the daily virtual exhibition), and limited technical information (such as device type, browser, and general
        location) collected automatically to operate and secure the Platform.
      </p>

      <h3>4. How We Use Your Information</h3>
      <p>
        We use collected information to operate the Platform&apos;s core function — connecting Guests with Vendors across every event category — including displaying vendor availability,
        facilitating tentative bookings, showing applicable discounts or promotions, maintaining accounts, communicating essential service updates, and improving the Platform&apos;s
        functionality and security.
      </p>

      <h3>5. Legal Basis for Processing</h3>
      <p>
        We process personal information on the basis of: performance of the service you have requested (e.g. displaying your search results or your vendor listing); your consent, where
        required (e.g. marketing communications); and our legitimate interest in operating, securing, and improving the Platform.
      </p>

      <h3>6. Sharing of Information</h3>
      <p>
        When a Guest contacts or tentatively books a Vendor, relevant booking-related information (such as event date, event type, and contact details necessary to coordinate the booking) is
        shared with that Vendor. We do not sell personal information to third parties. We may share limited information with service providers who help us operate the Platform (such as
        hosting or analytics providers), under confidentiality obligations.
      </p>

      <h3>7. Payments</h3>
      <p>
        The Platform does not process, hold, or store payment information between Guests and Vendors, as all payments for services are made directly between the two parties. Vendor
        subscription payments to the Platform, where applicable, may be processed via a third-party payment processor, which has its own privacy practices.
      </p>

      <h3>8. Marketing Communications</h3>
      <p>
        We only send marketing communications to individuals who have opted in via the Platform&apos;s consent process at sign-up. You may unsubscribe from marketing communications at any time
        by clicking the ‘unsubscribe’ link in any email we send, or by adjusting your communication preferences in your account settings. Opting out of marketing communications does not affect
        essential service-related messages (e.g. booking confirmations).
      </p>

      <h3>9. Cookies &amp; Similar Technologies</h3>
      <p>
        The Platform may use cookies and similar technologies to keep you logged in, remember your preferences, and understand how the Platform is used, so we can improve it. You can control
        cookie preferences through your browser settings; disabling certain cookies may affect Platform functionality.
      </p>

      <h3>10. International Data Transfers</h3>
      <p>
        Because the Platform serves Sri Lankans in Sri Lanka, the Sri Lankan diaspora worldwide, and (via the global Event Vendor Portal) vendors and guests in other countries, personal
        information may be transferred to and processed in countries other than your own. Where this occurs, we take reasonable steps to ensure your information continues to receive an
        appropriate level of protection.
      </p>

      <h3>11. Data Retention</h3>
      <p>
        We retain personal information for as long as necessary to provide the Platform&apos;s services, comply with legal obligations, resolve disputes, and enforce our agreements. Vendor
        listings and associated data may be retained for the duration of an active subscription and a reasonable period thereafter for record-keeping purposes.
      </p>

      <h3>12. Data Security</h3>
      <p>
        We take reasonable technical and organizational measures to protect personal information against unauthorized access, loss, misuse, or alteration. However, no method of transmission or
        storage over the internet is completely secure, and we cannot guarantee absolute security.
      </p>

      <h3>13. Your Rights</h3>
      <p>
        Subject to applicable law, you have the right to access, correct, or request deletion of your personal information, to object to or restrict certain processing, and to withdraw consent
        where processing is based on consent (such as marketing communications). To exercise these rights, contact us using the details in Section 16.
      </p>

      <h3>14. Children&apos;s Privacy</h3>
      <p>
        The Platform is not intended for individuals under the age of 18. We do not knowingly collect personal information from children. If we become aware that we have inadvertently collected
        such information, we will take steps to delete it.
      </p>

      <h3>15. Changes to This Policy</h3>
      <p>
        We may update this Privacy Policy from time to time to reflect changes to the Platform or applicable law. Continued use of the Platform after changes are posted constitutes acceptance of
        the revised Policy.
      </p>

      <h3>16. Contact Us</h3>
      <p>
        For questions about this Privacy Policy or to exercise your data rights, contact us at: <a href="mailto:ruvindya@mentspire.com">ruvindya@mentspire.com</a>.
      </p>

      <h3>17. Governing Law</h3>
      <p>
        This Privacy Policy is governed by the laws of Sri Lanka, including the Personal Data Protection Act, No. 9 of 2022, where applicable. Any dispute arising from this Policy shall be
        subject to the exclusive jurisdiction of the courts of Sri Lanka.
      </p>

      <h2>Guest-Specific Privacy Notice</h2>
      <p>This section provides additional detail relevant to Guests searching for and booking Vendors for any type of event through the Platform&apos;s daily virtual exhibition.</p>

      <h3>G1. Information Collected from Guests</h3>
      <p>
        When you use the Platform as a Guest, we may collect: your name and contact details; event details you provide to help match you with relevant Vendors (such as event type, date, and
        location); your search and browsing activity within the virtual exhibition; and any messages or booking requests you send to Vendors through the Platform.
      </p>

      <h3>G2. How This Information Is Used</h3>
      <p>
        This information is used to show you relevant Vendor availability, facilitate tentative bookings, display applicable discounts or promotions, and, where you have opted in, keep you
        informed of promotional periods and offers relevant to Vendors you have booked or shown interest in.
      </p>

      <h3>G3. Sharing with Vendors</h3>
      <p>
        When you contact or submit a tentative booking request to a Vendor, we share the information necessary for that Vendor to respond to and fulfil your request (such as your name, contact
        details, and event details). Vendors are independent third parties and are responsible for how they handle your information once received; we encourage you to review any privacy
        practices a Vendor shares with you directly.
      </p>

      <h3>G3a. Tentative Booking Requests</h3>
      <p>
        When you send a tentative booking request, we store the details you enter in the request form: your name, email address and phone number, the occasion and type of event, the event
        location and venue or address, the date and time, any special requirements, and whether you have booked the Vendor before, together with the date and filters of the search you came
        from. These details are visible only to the Vendor you wrote to and to the Platform administrator, and are sent by email to that Vendor, to the administrator&apos;s notification
        addresses, and to you as a copy. Vendors&apos; email addresses and phone numbers are not shown publicly; contact happens through the booking request.
      </p>
      <p>
        To protect the Platform from abuse, we record a one-way hash of your IP address (never the address itself) with each request, apply rate limits, and use a security check (Cloudflare
        Turnstile). We also record anonymous usage events, such as profile views, searches and clicks on &quot;Request tentative booking&quot;, to produce aggregate statistics; these are not
        linked to your name. No payment is taken through the Platform for a booking.
      </p>

      <h3>G4. Reviews You Submit</h3>
      <p>
        If you submit a review or rating after an engagement with a Vendor, this may be displayed publicly on the Vendor&apos;s profile, associated with your name or a display name of your
        choosing, depending on the Platform&apos;s review settings at the time.
      </p>

      <h2>Vendor-Specific Privacy Notice</h2>
      <p>
        This section provides additional detail relevant to Vendors listing their services across any dedicated category portal, the Sri Lankan Event Portal, the Sri Lankan Wedding Portal, or
        the parent Event Vendor Portal.
      </p>

      <h3>V1. Information Collected from Vendors</h3>
      <p>
        When you register as a Vendor, we may collect: your name or business name and contact details; portfolio content (photos, videos, descriptions); pricing and service information; your
        availability calendar; subscription and billing details (processed via a third-party payment processor); and any verification documents provided to confirm your identity or
        credentials.
      </p>

      <h3>V2. How This Information Is Used</h3>
      <p>
        This information is used to display your public profile and availability across the Platform&apos;s portals, facilitate tentative bookings from Guests, process your subscription
        payments, and communicate with you regarding your listing, bookings, or account status.
      </p>

      <h3>V3. Public Visibility of Vendor Information</h3>
      <p>
        Certain information you provide as a Vendor — such as your business name, portfolio, pricing, and availability — is intended to be publicly visible across the Platform&apos;s portals as
        part of the service. Please do not include personal information in public-facing fields that you do not wish to be visible to Guests.
      </p>

      <h3>V4. Cross-Portal Visibility</h3>
      <p>
        A Vendor&apos;s listing on a dedicated category portal is automatically made visible across the Sri Lankan Event Portal, the Sri Lankan Wedding Portal, and, where applicable, the global
        Event Vendor Portal. This cross-portal visibility is a core feature of the Vendor subscription and is disclosed to Vendors at sign-up.
      </p>

      <h3>V5. Reviews &amp; Ratings</h3>
      <p>
        Guests may leave reviews and ratings on your profile based on genuine engagements. We do not remove genuine, non-defamatory reviews at a Vendor&apos;s request, though Vendors may report
        reviews they believe violate the Platform&apos;s content standards.
      </p>

      <h3>V6. Data Related to Blacklisting</h3>
      <p>
        Where a Vendor is blacklisted and removed from the Platform in accordance with the Vendor Terms &amp; Conditions (e.g. following verified non-attendance after full payment), we may
        retain relevant records of the incident for legal, compliance, and safety purposes, even after the Vendor&apos;s public listing is removed.
      </p>
    </LegalPage>
  );
}
