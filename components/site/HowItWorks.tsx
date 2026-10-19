"use client";

import { useState } from "react";

type Step = [title: string, text: string];
type Side = { id: string; label: string; steps: Step[] };

/** "How it works" section with a two-way role switch. */
export default function HowItWorks({
  id,
  title,
  lead,
  sides,
}: {
  id: string;
  title: string;
  lead: string;
  sides: [Side, Side];
}) {
  const [active, setActive] = useState(sides[0].id);
  return (
    <section className="section soft" id={id}>
      <div className="wrap hiw-grid">
        <div className="hiw-left">
          <div className="eyebrow">How it works</div>
          <h2 className="title">{title}</h2>
          <p className="lead">{lead}</p>
          <div className="seg" role="group" aria-label="Choose your role">
            {sides.map((s) => (
              <button key={s.id} type="button" data-t={s.id} aria-pressed={active === s.id} onClick={() => setActive(s.id)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          {sides.map((s) => (
            <ol key={s.id} className="steps" id={s.id} hidden={active !== s.id}>
              {s.steps.map(([h, p], i) => (
                <li key={h}>
                  <div className="num">{i + 1}</div>
                  <div>
                    <h3>{h}</h3>
                    <p>{p}</p>
                  </div>
                </li>
              ))}
            </ol>
          ))}
        </div>
      </div>
    </section>
  );
}
