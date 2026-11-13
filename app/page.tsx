import Form from "next/form";
import Link from "next/link";
import { FocusIcon } from "@/components/icons";
import ProviderCard from "@/components/ProviderCard";
import { getCatalog } from "@/lib/catalog";
import { locationGroups } from "@/lib/catalog-types";
import { evUrl } from "@/lib/env";
import { focusOf } from "@/lib/focus";
import { featuredProviders } from "@/lib/search";

/** Statically rendered from cached reads: the option lists (hours) and a few providers (minutes). */
export default async function Home() {
  const [catalog, featured] = await Promise.all([getCatalog(), featuredProviders()]);
  const groups = locationGroups(catalog);

  return (
    <>
      <div className="hero">
        <div className="wrap">
          <div>
            <p className="eyebrow">Event Prep · by Mentspire</p>
            <h1>
              Body, mind, skin and smile. <em>Ready for the big day.</em>
            </h1>
            <p className="lead">
              Find trainers, yoga and meditation teachers, estheticians and cosmetic dentists who can start with you weeks or months before your event, or simply when
              you&apos;re ready for a better version of yourself.
            </p>
            <ul className="quad" aria-label="The holistic makeover">
              <li>Body</li>
              <li>Mind</li>
              <li>Skin</li>
              <li>Smile</li>
            </ul>
          </div>

          <Form action="/search" className="search-card" id="find" aria-label="Find a provider">
            <label className="field" htmlFor="q-type">
              What do you want to work on?
              <select id="q-type" name="type" defaultValue="">
                <option value="">All focus areas</option>
                {catalog.types.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field" htmlFor="q-loc">
              Where?
              <select id="q-loc" name="loc" defaultValue="">
                <option value="">Any location</option>
                {groups.map((g) =>
                  g.options[0]?.isOnline ? (
                    <option key="online" value="online">
                      {g.options[0].name}
                    </option>
                  ) : (
                    <optgroup key={g.label} label={g.label}>
                      {g.options.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </optgroup>
                  ),
                )}
              </select>
            </label>
            <label className="field" htmlFor="q-date">
              When would you like to start? (optional)
              <input id="q-date" name="date" type="date" />
            </label>
            <button className="btn primary" type="submit">
              Find providers
            </button>
          </Form>
        </div>
      </div>

      <section className="band" id="areas">
        <div className="wrap">
          <div className="head">
            <p className="eyebrow">Focus areas</p>
            <h2>Work on one, or combine them all</h2>
            <p className="lead">Each focus area stands on its own. Pick the ones that matter to you; every provider lists in the area that fits them.</p>
          </div>
          <div className="areas">
            {catalog.types.map((t) => {
              const f = focusOf(t.key);
              return (
                <Link className="area" key={t.key} href={`/search?type=${t.key}`}>
                  <FocusIcon name={f.icon} />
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
              <p className="eyebrow">Providers</p>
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

      <section className="band plan" aria-labelledby="plan-title">
        <div className="wrap">
          <div className="head">
            <p className="eyebrow">Plan ahead</p>
            <h2 id="plan-title">Start three months before the big day</h2>
            <p className="lead">A typical holistic makeover, counted back from the event. Your providers will tailor it to you.</p>
          </div>
          <ol className="line">
            <li className="step">
              <span className="wk">12 weeks</span>
              <b>Fitness and nutrition</b>
              <p>Start training and a healthy eating plan with a trainer or nutritionist.</p>
            </li>
            <li className="step">
              <span className="wk">10 weeks</span>
              <b>Calm and focus</b>
              <p>Begin weekly yoga or meditation sessions.</p>
            </li>
            <li className="step">
              <span className="wk">8 weeks</span>
              <b>Smile check</b>
              <p>See a cosmetic dentist early, so any treatment has time to settle.</p>
            </li>
            <li className="step">
              <span className="wk">6 weeks</span>
              <b>Skin plan</b>
              <p>Start an esthetician&apos;s plan, with trials well before the day.</p>
            </li>
            <li className="step">
              <span className="wk">Event week</span>
              <b>Final touches</b>
              <p>Light sessions, rest and your last appointments.</p>
            </li>
          </ol>
          <p className="fine">
            This is general guidance, not medical advice. Speak to your doctor before starting a new fitness, diet or treatment plan. Each provider is responsible for their own
            service.
          </p>
        </div>
      </section>

      <section className="band" aria-labelledby="how-title">
        <div className="wrap">
          <div className="head">
            <p className="eyebrow">How it works</p>
            <h2 id="how-title">Find here, book directly with the provider</h2>
          </div>
          <ol className="how">
            <li>
              <b>Search</b>
              <p>Choose a focus area, a location and the date you want to start.</p>
            </li>
            <li>
              <b>Open the profile</b>
              <p>Each provider&apos;s profile and calendar are on eventvendors.lk.</p>
            </li>
            <li>
              <b>Request</b>
              <p>Send a tentative booking there. You get a Booking ID by email.</p>
            </li>
            <li>
              <b>Provider confirms</b>
              <p>They reply to agree the details, and you tap “Yes, I booked”.</p>
            </li>
            <li>
              <b>Pay the provider</b>
              <p>Pay them directly. We never take payment from customers.</p>
            </li>
          </ol>
        </div>
      </section>

      <section className="band pro" id="providers" aria-labelledby="pro-title">
        <div className="wrap">
          <div>
            <p className="eyebrow">For providers</p>
            <h2 id="pro-title">One listing. Two shop windows.</h2>
            <p className="lead" style={{ marginTop: 14 }}>
              List once in Event Prep on eventvendors.lk and appear here too, in front of couples, families and anyone preparing for a better version of themselves.
            </p>
            <div className="facts">
              <div className="fact">
                <span className="k">Both sites</span>
                <p>Your profile shows here and in Event Prep on eventvendors.lk.</p>
              </div>
              <div className="fact">
                <span className="k">Direct</span>
                <p>Customers contact and pay you directly. No commission on any booking.</p>
              </div>
              <div className="fact">
                <span className="k">You choose</span>
                <p>Your services, your focus area and the dates you are available.</p>
              </div>
              <div className="fact">
                <span className="k">Verified</span>
                <p>Every new listing is checked, so customers can trust what they see.</p>
              </div>
            </div>
          </div>
          <div className="pro-card">
            <h3>List your service</h3>
            <p>Sign-up, payment and your profile are handled on eventvendors.lk. Choose Event Prep and your focus area there.</p>
            <ol>
              <li>Choose your focus area and add your details</li>
              <li>Pay the listing fee through PayHere</li>
              <li>Complete your profile and availability</li>
              <li>Go live here and on eventvendors.lk</li>
            </ol>
            <a className="btn primary" href={evUrl("/join", "?category=event_prep")}>
              List your service on eventvendors.lk ↗
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
