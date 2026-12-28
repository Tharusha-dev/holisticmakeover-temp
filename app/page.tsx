import Form from "next/form";
import Link from "next/link";
import HeroVideo from "@/components/HeroVideo";
import { CheckIcon, FocusIcon } from "@/components/icons";
import ProviderCard from "@/components/ProviderCard";
import WherePicker from "@/components/WherePicker";
import { getCatalog } from "@/lib/catalog";
import { categoryByKey, CATEGORY, focusAreas } from "@/lib/catalog-types";
import { COMPANY, SISTER_NAME, SITE_DOMAIN, SITE_NAME } from "@/lib/company";
import { evUrl, LIST_URL } from "@/lib/env";
import { type Facts, getFacts, hasMemberDiscount, pct, planAbout, planEvery, planPrice } from "@/lib/facts";
import { focusOf, focusWords } from "@/lib/focus";
import { featuredProviders } from "@/lib/search";
import { SHOW_MEMBER_TIERS_ON_HOME } from "@/lib/site-config";

type Faq = [q: string, a: string];

/** The questions at the foot of the page. Prices and discounts are the admin's current ones. */
function faq(f: Facts, tiers: boolean): Faq[] {
  const list: Faq[] = [
    [
      "How do I find a provider?",
      "Choose a focus area, where you are (or Online) and when you’d like to start. Filter by specialty, language and female or male provider, then send a free request.",
    ],
    ["Does it cost anything?", "No. Searching and sending requests are free, there is no booking fee, and you pay the provider directly."],
  ];
  if (tiers)
    list.push([
      "What discount do I get?",
      `Every customer gets ${pct(f.silver)} off with providers who give discounts. Repeat customers, with ${f.goldBookings} verified bookings on ${SITE_DOMAIN} or ${SISTER_NAME} including at least one venue, get ${pct(f.gold)} off. One discount applies per booking.`,
    ]);
  list.push([
    "How do the two websites work together?",
    `Both websites are run by ${COMPANY} and share one listing per provider. You can find, view and book a provider on either one${tiers ? ", and your discount works on both" : ""}.`,
  ]);
  if (f.listing)
    list.push([
      "How much does it cost to list my business?",
      `${planPrice(f.listing)} ${planEvery(f.listing)}${planAbout(f.listing)}, nett, featured on both websites.${f.video ? ` An optional profile video costs ${planPrice(f.video)}, one time.` : ""} No commission.`,
    ]);
  list.push(["Is this medical advice?", "No. Content here is general guidance. Check with your doctor before starting a new programme or treatment."]);
  return list;
}

const PLAN: [when: string, title: string, text: string][] = [
  ["12 weeks", "Fitness and nutrition", "Start training and a healthy eating plan with a trainer or nutritionist."],
  ["10 weeks", "Calm and focus", "Begin weekly yoga or meditation sessions."],
  ["8 weeks", "Smile and hair", "An early cosmetic dental check, so treatment can settle, and start a hair or scalp plan."],
  ["6 weeks", "Skin plan", "Start an esthetician’s plan, with trials well before the day."],
  ["Event week", "Final touches", "Light sessions, rest and your last appointments."],
];

/** Statically rendered from cached reads: the option lists and prices (hours) and a few providers (minutes). */
export default async function Home() {
  const [catalog, featured, facts] = await Promise.all([getCatalog(), featuredProviders(), getFacts()]);
  const areas = focusAreas(catalog);
  const member = hasMemberDiscount(facts);
  // gives the rates; without it the page only says "a discount" (lib/site-config)
  const tiers = member && SHOW_MEMBER_TIERS_ON_HOME;
  const words = focusWords(areas.map((a) => a.key));
  const trust = ["Verified providers", "Free to search and request", "No booking fees", ...(member ? ["Customer discounts"] : [])];

  const why: [title: string, text: string][] = [
    ["Find by specialty", "Strength, Toning, Yoga, Bridal glow and more."],
    ["Verified providers", "Our team checks every business and adds a Verified badge."],
    ["Your choice of provider", "Filter for a female or male trainer or therapist, and by language."],
  ];
  if (tiers) why.push(["Save on every booking", `${pct(facts.silver)} off for every customer, and ${pct(facts.gold)} for repeat customers.`]);

  const usps: [title: string, text: string][] = [
    ["Both sites", `Featured here and in Event Prep on ${SISTER_NAME}, with one listing.`],
    ["Found by specialty", "Customers filter by what you offer, such as Strength or Toning."],
    ["Search by date", "Customers see you when you have time for them."],
    ["Booking requests", "Each request arrives by email with the details and a Booking ID."],
    ["Direct", tiers ? `No commission. Instead, give every customer ${pct(facts.silver)} off, and repeat customers ${pct(facts.gold)}.` : member ? "No commission. Instead, give our customers a discount." : "Customers contact and pay you directly. No commission."],
    ["Verified", "Our team checks each business and adds a Verified badge. New listings start as Unverified."],
  ];
  const listing = facts.listing;
  if (facts.video) usps.push(["Profile video", "Filmed by our team, for your page and your social media."]);
  if (listing) usps.push([listing.periodMonths === 12 ? "One yearly price" : "One flat price", `${planPrice(listing)} ${planEvery(listing)}. No monthly bills.`]);

  return (
    <>
      <div className="hero">
        <HeroVideo />
        <div className="wrap">
          <div>
            <p className="eyebrow">Event Prep · by MentSpire</p>
            <h1>
              <span className="cap">{words}.</span> <em>Ready for the big day.</em>
            </h1>
            <p className="lead">
              Trainers, yoga and meditation teachers, estheticians, hair clinics, cosmetic dentists, academies and coaches who can start weeks or months before your event, or
              whenever you want a change. Searching and sending requests are free.
            </p>
            <ul className="quad" aria-label="The holistic makeover">
              {areas.map((t) => {
                const w = focusOf(t.key).word;
                return w ? <li key={t.key}>{w}</li> : null;
              })}
            </ul>
          </div>

          <Form action="/search" className="search-card" id="find" aria-label="Find a provider">
            <label className="field" htmlFor="q-type">
              What do you want to work on?
              <select id="q-type" name="type" defaultValue="">
                <option value="">All focus areas</option>
                {areas.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <WherePicker places={{ locations: catalog.locations }} online={!!categoryByKey(catalog, CATEGORY)?.allowsOnline} />
            <label className="field" htmlFor="q-date">
              When would you like to start? (optional)
              <input id="q-date" name="date" type="date" />
            </label>
            <button className="btn primary" type="submit">
              Find providers
            </button>
          </Form>

          <ul className="trust">
            {trust.map((t) => (
              <li key={t}>
                <CheckIcon />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <section className="band" id="areas">
        <div className="wrap">
          <div className="head">
            <h2>Work on one, or combine them all</h2>
            <p className="lead">{"Fitness, calm, skin, hair and smile, plus academies and coaches to learn from. Then filter by specialty, such as Yoga, Bridal glow or Public speaking."}</p>
          </div>
          <div className="areas">
            {areas.map((t, i) => {
              const f = focusOf(t.key);
              return (
                <Link className={`area tone-${i % 5}`} key={t.key} href={`/search?type=${t.key}`}>
                  <span className="area-ic">
                    <FocusIcon name={f.icon} />
                  </span>
                  <b>{t.name}</b>
                  <span>{f.blurb}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="band flush" aria-labelledby="featured-title">
        <div className="wrap">
          <div className="head-row">
            <div className="head" style={{ margin: 0 }}>
              <h2 id="featured-title">Ready to start with you</h2>
            </div>
            <Link className="btn ghost" href="/search">
              See all providers
            </Link>
          </div>
          <div className="grid">
            {featured.length > 0 ? (
              featured.map((r) => <ProviderCard key={r.id} row={r} />)
            ) : (
              <div className="empty">
                <strong>Providers are joining now.</strong>
                <span>Check back soon, or list your own service.</span>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="band soft" id="how" aria-labelledby="how-title">
        <div className="wrap">
          <div className="head">
            <h2 id="how-title">How it works</h2>
            <p className="lead">Free for you. You pay the provider directly.</p>
          </div>
          <ol className="tiles how">
            <li>
              <h3>Search</h3>
              <p>Choose a focus area, where you are and when you’d like to start.</p>
            </li>
            <li>
              <h3>Open the profile</h3>
              <p>See each provider&apos;s photos, video, specialties and the times they are free.</p>
            </li>
            <li>
              <h3>Request</h3>
              <p>Send a free booking request. You get a Booking ID by email.</p>
            </li>
            <li>
              <h3>Provider confirms</h3>
              <p>They reply to agree the details, and you tap “Yes, I booked”.{member && " Your discount comes off the provider’s standard fee."}</p>
            </li>
            <li>
              <h3>Pay the provider</h3>
              <p>Pay them directly. We never take payment from customers.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="band" id="why" aria-labelledby="why-title">
        <div className="wrap">
          <div className="head">
            <h2 id="why-title">Why book through {SITE_NAME}</h2>
            <p className="lead">The right provider, ready when you are.</p>
          </div>
          <div className="tiles">
            {why.map(([title, text]) => (
              <div key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="band flush" id="plan" aria-labelledby="plan-title">
        <div className="wrap">
          <div className="head">
            <h2 id="plan-title">Plan ahead: start three months before the big day</h2>
            <p className="lead">A typical holistic makeover, counted back from the event. Your providers will tailor it to you.</p>
          </div>
          <ol className="tiles weeks">
            {PLAN.map(([when, title, text]) => (
              <li key={when}>
                <span className="tag-pill">{when}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
          <p className="fine">
            This is general guidance, not medical advice. Speak to your doctor before starting a new fitness, diet or treatment plan. Each provider is responsible for their own
            service.
          </p>
        </div>
      </section>

      {tiers && (
        <section className="band soft" id="members" aria-labelledby="mem-title">
          <div className="wrap">
            <div className="head">
              <h2 id="mem-title">Save on every booking</h2>
              <p className="lead">
                Your discounts work here and on {SISTER_NAME}. One discount per booking: this one or a flash offer, whichever is higher.
              </p>
            </div>
            <div className="tiers">
              <div className="tier silver">
                <span className="tier-k">Every customer</span>
                <strong>{pct(facts.silver)} off</strong>
                <p>From your first booking. No sign-up needed.</p>
              </div>
              <div className="tier gold">
                <span className="tier-k">Repeat customers</span>
                <strong>{pct(facts.gold)} off</strong>
                <p>
                  {facts.goldBookings} verified bookings on {SITE_DOMAIN} or {SISTER_NAME}, including at least one venue.
                </p>
              </div>
            </div>
            <p className="fine">Some providers exclude a few peak dates. You’ll see this on their profile.</p>
          </div>
        </section>
      )}

      <section className="ev-band" aria-labelledby="ev-title">
        <div className="wrap">
          <div>
            <p className="eyebrow">Planning an event?</p>
            <h2 id="ev-title">Find your band, photographer and venue on {SISTER_NAME}</h2>
            <p>Only vendors who are free on your date show up.</p>
          </div>
          <a className="btn gold" href={evUrl("/")}>
            Go to {SISTER_NAME}
          </a>
        </div>
      </section>

      <section className="band" id="providers" aria-labelledby="pro-title">
        <div className="wrap">
          <div className="head">
            <h2 id="pro-title">One listing. Two shop windows.</h2>
            <p className="lead">
              Your listing appears here and in Event Prep on {SISTER_NAME}. Booking requests by email, and no commission{member ? ": instead, a customer discount" : ""}.
            </p>
          </div>
          <div className="usps">
            {usps.map(([title, text]) => (
              <div key={title}>
                <b>{title}</b>
                <p>{text}</p>
              </div>
            ))}
          </div>
          <div className="pcards">
            {listing && (
              <div className="pcard">
                <span className="tag-pill teal">Listing</span>
                <strong>{planPrice(listing)}</strong>
                <p>{`Paid ${listing.periodMonths === 12 ? "once a year" : planEvery(listing)}${planAbout(listing)}, nett. Featured on both websites.`}</p>
              </div>
            )}
            {facts.video && (
              <div className="pcard">
                <span className="tag-pill blush">Optional</span>
                <strong>{planPrice(facts.video)}</strong>
                <p>{facts.video.note || "Profile video, filmed and edited by our team. One time."}</p>
              </div>
            )}
            <div className="pcard">
              <span className="tag-pill lilac">No commission</span>
              <strong>{tiers ? `${pct(facts.silver)} / ${pct(facts.gold)}` : "0%"}</strong>
              <p>{tiers ? "Instead, give every customer a discount, and repeat customers a higher one." : member ? "Instead, give our customers a discount." : "You keep everything the customer pays you."}</p>
            </div>
          </div>
          <div className="pro-cta">
            <a className="btn primary" href={LIST_URL}>
              List your service
            </a>
            <span>
              {`Sign-up and your dashboard are on ${SISTER_NAME}.`}
              {tiers ? ` No commission. Instead, give every customer ${pct(facts.silver)} off, and repeat customers ${pct(facts.gold)}.` : member && " No commission. Instead, give our customers a discount."}
            </span>
          </div>
        </div>
      </section>

      <section className="band soft" id="faq" aria-labelledby="faq-title">
        <div className="wrap narrow">
          <div className="head">
            <h2 id="faq-title">Questions</h2>
          </div>
          <div className="faq">
            {faq(facts, tiers).map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
