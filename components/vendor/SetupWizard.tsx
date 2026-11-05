"use client";

import { useState } from "react";
import { finishSetup } from "@/app/actions/vendor";
import { Alert, useAction } from "@/components/ui/form";
import { type Catalog, typeById } from "@/lib/catalog-types";
import type { PortfolioImage } from "@/lib/vendors";
import AvailabilityCalendar from "./AvailabilityCalendar";
import PhotosManager from "./PhotosManager";
import ProfileForm, { type ProfileValues } from "./ProfileForm";

export default function SetupWizard({
  catalog,
  values,
  profileImageId,
  portfolio,
}: {
  catalog: Catalog;
  values: ProfileValues;
  profileImageId: string | null;
  portfolio: PortfolioImage[];
}) {
  const type = typeById(catalog, values.vendorTypeId)!;
  const steps: { key: string; title: string; help: string }[] = [
    { key: "basics", title: "About you", help: "Your name, phone and a short bio. Customers read the bio on your profile." },
    // a dependent question (Specialties) is answered in its parent's step (Category)
    ...type.questions
      .filter((q) => !q.parentKey)
      .map((q) => {
        const kids = type.questions.filter((x) => x.parentKey === q.key);
        return {
          key: "q:" + q.key,
          title: [q.label, ...kids.map((k) => k.label.toLowerCase())].join(" and "),
          help: q.required ? "Required. Customers filter by this." : "Optional, but it helps customers find you.",
        };
      }),
    { key: "locations", title: "Where you work", help: "Choose every district or city you serve." },
    { key: "languages", title: "Languages", help: "The languages you work in." },
    { key: "links", title: "Links", help: "Optional website and social links." },
    { key: "photos", title: "Photos", help: "A profile picture is required. Add up to 5 portfolio images." },
    { key: "availability", title: "Availability", help: "You are available every day unless you block time. Block the days or hours you are busy." },
  ];
  const [i, setI] = useState(0);
  const { pending, result, run } = useAction();
  const step = steps[i];
  const next = () => {
    setI((x) => Math.min(x + 1, steps.length - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const back = () => setI((x) => Math.max(0, x - 1));
  const finish = () =>
    run(
      () => finishSetup(),
      (r) => {
        // a full load on purpose: router.push could serve the /dashboard prefetched before setup was
        // finished, which redirects back here
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        if (r.ok) window.location.assign("/dashboard");
      },
    );

  const nav = (
    <span className="inline">
      {i > 0 && (
        <button type="button" className="btn-s" onClick={back}>
          Back
        </button>
      )}
      <button type="button" className="btn-g" onClick={step.key === "availability" ? finish : next}>
        Skip for now
      </button>
    </span>
  );

  return (
    <div className="stack">
      <ol className="steps-ind">
        {steps.map((s, n) => (
          <li key={s.key} aria-current={n === i ? "step" : undefined} className={n < i ? "done" : undefined}>
            {s.title}
          </li>
        ))}
      </ol>
      <section className="panel">
        <h2>
          Step {i + 1} of {steps.length}: {step.title}
        </h2>
        <p className="lead2">{step.help}</p>
        {step.key === "photos" ? (
          <>
            <PhotosManager profileImageId={profileImageId} portfolio={portfolio} />
            <div className="wiz-actions">
              {nav}
              <button type="button" className="btn-p" onClick={next}>
                Continue
              </button>
            </div>
          </>
        ) : step.key === "availability" ? (
          <>
            <AvailabilityCalendar requestHref="/dashboard/requests" />
            <Alert result={result} />
            <div className="wiz-actions">
              {nav}
              <button type="button" className="btn-p" disabled={pending} onClick={finish}>
                Finish setup
              </button>
            </div>
          </>
        ) : (
          <ProfileForm key={step.key} catalog={catalog} initial={values} sections={[step.key]} submitLabel="Save and continue" onSaved={next} secondary={nav} />
        )}
      </section>
    </div>
  );
}
