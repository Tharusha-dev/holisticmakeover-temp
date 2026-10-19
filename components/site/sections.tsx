import { CheckIcon, PlayIcon, PlusIcon, SearchIcon } from "./icons";
import { PricingSection } from "./Visibility";

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <div className="eyebrow">{children}</div>;
}

export function HeroButtons({ find, list }: { find: [href: string, label: string]; list: [href: string, label: string] }) {
  return (
    <div className="hero-btns">
      <a href={find[0]} className="btn white">
        <SearchIcon />
        {find[1]}
      </a>
      <a href={list[0]} className="btn line">
        <PlusIcon />
        {list[1]}
      </a>
    </div>
  );
}

type Plan = {
  tag: string;
  price: React.ReactNode;
  per: React.ReactNode;
  items: string[];
  button: [href: string, label: string];
};

const PREMIUM_PER = (
  <>
    Covers your first 6 months, then LKR 6,000 per 6 months
    <br />
    Price may vary by location
  </>
);

const PREMIUM_PRICE = (
  <>
    <span>From</span> LKR&nbsp;30,000 <span>one time</span>
  </>
);

function PlanCard({ plan, premium }: { plan: Plan; premium?: boolean }) {
  return (
    <div className={premium ? "plan prem" : "plan"}>
      <div className="tag">{plan.tag}</div>
      <div className="price">{plan.price}</div>
      <div className="per">{plan.per}</div>
      <ul>
        {plan.items.map((it) => (
          <li key={it}>
            <CheckIcon />
            {it}
          </li>
        ))}
      </ul>
      <a href={plan.button[0]} className="pbtn">
        {plan.button[1]}
      </a>
    </div>
  );
}

/** Pricing for a space: a standard plan (given) and the shared premium plan with video. */
export function Pricing({
  id,
  eyebrow,
  title,
  lead,
  founding,
  standard,
  button,
  note,
}: {
  id: string;
  eyebrow: string;
  title: string;
  lead: string;
  founding: string;
  standard: Omit<Plan, "tag" | "button">;
  button: [href: string, label: string];
  note: [strong: string, text: string];
}) {
  return (
    <PricingSection id={id}>
      <div className="wrap">
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="title">{title}</h2>
        <p className="lead">{lead}</p>
        <span className="founding">{founding}</span>
        <div className="plans">
          <PlanCard plan={{ ...standard, tag: "Standard plan", button }} />
          <PlanCard
            premium
            plan={{
              tag: "Premium plan, with video",
              price: PREMIUM_PRICE,
              per: PREMIUM_PER,
              items: ["Everything in the Standard plan", "A video to showcase your profile"],
              button,
            }}
          />
        </div>
        <p className="learner-note">
          <strong>{note[0]}</strong>
          {" " + note[1]}
        </p>
      </div>
    </PricingSection>
  );
}

/** The usual paid standard plan shared by vendors, trainers and coaches. */
export function paidStandard(items: string[]): Omit<Plan, "tag" | "button"> {
  return {
    price: (
      <>
        LKR&nbsp;6,000 <span>per 6 months</span>
      </>
    ),
    per: "That is just LKR 1,000 a month, billed every 6 months",
    items,
  };
}

export function Notice({
  id,
  title,
  lead,
  items,
}: {
  id: string;
  title: string;
  lead: string;
  items: [title: string, text: string][];
}) {
  return (
    <section className="section" id={id}>
      <div className="wrap">
        <div style={{ maxWidth: 680, margin: "0 0 36px" }}>
          <Eyebrow>Important notice</Eyebrow>
          <h2 className="title">{title}</h2>
          <p className="lead">{lead}</p>
        </div>
        <div className="notice">
          {items.map(([h, p], i) => (
            <div key={h} className={i === items.length - 1 ? "n-item n-wide" : "n-item"}>
              <h3>{h}</h3>
              <p>{p}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const MENTORS: [name: string, role: string, url: string][] = [
  ["Vijaya Corea", "Legendary Compere", "https://youtu.be/4Axj6aj-wtQ"],
  ["Harris Wijesinghe", "Legendary Makeup Artist", "https://youtu.be/ZM837udAK3w"],
  ["Sohan Weerasinghe", "Legendary Soloist, Disc Jockey and Band Leader", "https://youtu.be/s1dcnMwllSc"],
  ["Orancy Siriwardene", "Legendary Cake Artist", "https://youtu.be/oP_zj-8T0WE"],
];

export function Ambassadors({ id }: { id: string }) {
  return (
    <section className="section soft" id={id}>
      <div className="wrap">
        <div className="mhead">
          <Eyebrow>Mentor voices</Eyebrow>
          <h2 className="title">Guided by people who have done the work</h2>
          <p className="lead">Senior industry professionals mentor the next generation of event vendors on eventvendors.lk.</p>
        </div>
        <div className="amb-grid">
          {MENTORS.map(([who, role, url]) => (
            <div className="amb-card" key={who}>
              <a className="amb-video" href={url} target="_blank" rel="noopener" aria-label={"Watch " + who + " on YouTube"}>
                <span className="amb-play">
                  <PlayIcon />
                </span>
                <span className="amb-vtag">Watch on YouTube</span>
              </a>
              <div className="amb-cap">
                <div className="who">{who}</div>
                <div className="role">{role}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Benefits({
  id,
  eyebrow,
  title,
  lead,
  items,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  lead: string;
  items: [title: string, text: string][];
  children?: React.ReactNode;
}) {
  return (
    <section className="section" id={id}>
      <div className="wrap">
        <div className="mhead">
          <Eyebrow>{eyebrow}</Eyebrow>
          <h2 className="title">{title}</h2>
          <p className="lead">{lead}</p>
        </div>
        <div className="ben-grid">
          {items.map(([h, p]) => (
            <div className="ben ben-top" key={h}>
              <h3>{h}</h3>
              <p>{p}</p>
            </div>
          ))}
        </div>
        {children}
      </div>
    </section>
  );
}

export function DirectoryBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="dir-banner" role="note">
      {children}
    </div>
  );
}

export function Ticks({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={"ticks" + (className ? " " + className : "")}>
      {items.map((t) => (
        <li key={t}>
          <CheckIcon />
          {t}
        </li>
      ))}
    </ul>
  );
}
