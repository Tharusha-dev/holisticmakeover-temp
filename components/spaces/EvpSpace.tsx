import EvpFinder from "@/components/site/EvpFinder";
import HowItWorks from "@/components/site/HowItWorks";
import { CheckIcon } from "@/components/site/icons";
import { Ambassadors, HeroButtons, Notice, paidStandard, Pricing } from "@/components/site/sections";
import { Space } from "@/components/site/Visibility";

export default function EvpSpace() {
  return (
    <Space k="evp" className="sp-evp">
      <section className="hero band" id="evp-hero">
        <div className="wrap">
          <h1>
            Find availability of an event vendor <span className="mark">or become one.</span>
          </h1>
          <HeroButtons find={["#evp-hero", "I want to book a vendor"]} list={["#evp-pricing", "I want to be a vendor"]} />
          <EvpFinder />
        </div>
      </section>

      <section className="trust-strip">
        <div className="wrap">
          {["Verified vendors only", "No commission on bookings", "Free to search, always"].map((t) => (
            <div className="trust-pill" key={t}>
              <CheckIcon />
              {t}
            </div>
          ))}
        </div>
      </section>

      <HowItWorks
        id="evp-why"
        title="How eventvendors.lk works for event planners and vendors"
        lead="Three steps to find and book an event vendor, or three steps to list your own vendor profile."
        sides={[
          {
            id: "evp-s-learn",
            label: "For event planners",
            steps: [
              ["Search by vendor type, date and location", "Choose the vendor type, event date and location to see which event vendors are available for your event."],
              ["Compare real work", "Browse verified vendor profiles and past work before you decide, rather than relying on a single photograph or a referral."],
              ["Book your vendor directly", "Contact the vendor and confirm details yourself, with no markup added to your price."],
            ],
          },
          {
            id: "evp-s-train",
            label: "For vendors",
            steps: [
              ["Showcase your profile", "List what you do and your real work, with a free bio link to share on your own social media."],
              ["Share your availability", "Keep your calendar current so event planners can check at a glance whether you are free for their date."],
              ["Get booked and manage it all", "Event planners contact you directly, with no commission on what you earn, and you manage every booking in one place."],
            ],
          },
        ]}
      />

      <section className="manifesto">
        <div className="wrap">
          <div className="q">
            &quot;Talent is not the loudest voice in the room. It is the one who knows exactly when to use it, and whether it is ever given the chance to.&quot;
          </div>
          <div className="a">On what talent means, from the Event Vendors mentor series</div>
        </div>
      </section>

      <Pricing
        id="evp-pricing"
        eyebrow="For vendors"
        title="Simple pricing to list your vendor profile"
        lead="Start small, or choose the plan with a video. No commission is taken from your bookings."
        founding="Special founding rate for the first 25 vendors."
        standard={paidStandard(["Your own dedicated vendor profile page", "No commission on what you earn", "Free link for your social media bio", "Booking management in one place"])}
        button={["#evp-pricing", "Become a Vendor"]}
        note={["Free for couples and planners.", "eventvendors.lk does not charge anyone to search, compare or contact vendors."]}
      />

      <Ambassadors id="evp-ambassadors" />

      <Notice
        id="evp-notice"
        title="Please read before you book"
        lead="eventvendors.lk only connects event planners with vendors."
        items={[
          ["We only connect you with a vendor", "eventvendors.lk does not employ, supervise or direct any vendor. We do not provide any event service ourselves."],
          ["Check your vendor before you book", "Look at the vendor's past work, ask for references and confirm every detail in writing, including the date, price, services and cancellation terms."],
          ["No guarantee of service", "eventvendors.lk does not guarantee that any vendor will be available, or that any service will meet your expectations, and accepts no responsibility for any loss or damage that arises from an event."],
          ["Pay your vendor directly", "Agree the price with your vendor and pay your vendor directly, including any deposit. eventvendors.lk does not take, hold or guarantee any booking payment."],
          ["The vendor is responsible", "Each vendor is responsible for their own services, contracts, cancellations, refunds, insurance and conduct, and for any claim that arises from their work."],
        ]}
      />

      <section className="closing" style={{ paddingTop: "clamp(56px,8vw,104px)" }}>
        <div className="wrap">
          <div className="close-box">
            <h2>Looking for an academy, or ready to list yours?</h2>
            <div className="btns">
              <a href="#courses">Visit Academies</a>
            </div>
          </div>
        </div>
      </section>
    </Space>
  );
}
