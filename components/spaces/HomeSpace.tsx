import { Suspense } from "react";
import FlashBanner from "@/components/flash/FlashBanner";
import HeroVideo from "@/components/site/HeroVideo";
import HomeGroups from "@/components/site/HomeGroups";
import { HERO_VIDEO } from "@/lib/site-config";
import { Ambassadors } from "@/components/site/sections";
import { Space } from "@/components/site/Visibility";

const FAQ: [q: string, a: string][] = [
  ["How do I find event vendors in Sri Lanka?", "Choose a vendor type, add your event date and district, and search. You only see vendors who are free at that time. Open a profile to see their work, then send a tentative booking request and the vendor contacts you directly."],
  ["Does it cost anything to contact a vendor?", "No. Couples and planners search and send tentative booking requests for free. There is no booking fee from eventvendors.lk; you agree the details and pay the vendor directly."],
  ["Can I find a fitness trainer for my wedding?", "Yes. Open Event Prep, choose what you want to be fit for, and search by district or online."],
  ["Who can list on eventvendors.lk?", "Every kind of event vendor, from event planners, bands, soloists and DJs to photographers, decorators, caterers and venues. Event prep providers such as physical and mental fitness, skin care and dental care, and academies and coaches for vendors, can list too."],
  ["Does eventvendors.lk take a commission?", "No. Clients agree the details and pay you directly, so what you earn is yours."],
  ["Are prices shown on listings?", "No. No price is shown on a listing and there are no price filters, so you agree the details with each client yourself."],
  ["Who is Vendor Support for?", "Academies and coaches are for event vendors and for people who wish to become event vendors. It is not for couples or event planners to learn from."],
  ["What does Verified mean?", "Every new listing starts Unverified. The eventvendors.lk team checks a vendor and then marks them Verified. Unverified vendors can still be booked; check their work before you book."],
  ["When does eventvendors.lk open?", "Search and listing open on 28 October 2026."],
];

export default function HomeSpace() {
  return (
    <Space k="home" className="sp-home">
      <div className="wrap">
        <section className={"hbanner" + (HERO_VIDEO ? " has-video" : "")}>
          <HeroVideo />
          <h1>
            <span className="h1l">Find availability of an event vendor</span>
            <span className="h1l">or become one.</span>
          </h1>
        </section>
        <Suspense fallback={null}>
          <FlashBanner />
        </Suspense>
        <HomeGroups />
      </div>
      <Ambassadors id="home-ambassadors" />
      <div className="wrap">
        <section className="faq">
          <div className="heb">Questions</div>
          <h2>Questions, answered</h2>
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </div>
    </Space>
  );
}
