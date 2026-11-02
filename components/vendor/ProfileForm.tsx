"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { updateProfile } from "@/app/actions/vendor";
import { Alert, ChipGroup, Field, useAction } from "@/components/ui/form";
import { type Catalog, categoryByKey, childQuestions, languagesFor, locationGroups, optionsUnder, pruneChildren, type Question, typeById } from "@/lib/catalog-types";
import { COORDINATOR, LINK_FIELDS } from "@/lib/content";
import type { ProfileInput } from "@/lib/validation";

export type ProfileValues = {
  vendorTypeId: number;
  displayName: string;
  companyName: string;
  phone: string;
  bio: string;
  gender: "female" | "male" | null;
  links: Record<string, string>;
  attrs: Record<string, string[]>;
  locationIds: number[];
  languageIds: number[];
};

/** "basics", "q:<question key>", "locations", "languages", "links"; a dependent question shows with its parent */
export type Section = string;

export function allSections(catalog: Catalog, typeId: number): Section[] {
  const t = typeById(catalog, typeId)!;
  return ["basics", ...t.questions.filter((q) => !q.parentKey).map((q) => "q:" + q.key), "locations", "languages", "links"];
}

/**
 * Every field from section 2 for the vendor's type. Only the sections shown are saved, so the guided
 * setup can save one step at a time and the profile page saves (and validates) everything.
 */
export default function ProfileForm({
  catalog,
  initial,
  vendorId,
  sections,
  submitLabel = "Save profile",
  onSaved,
  secondary,
}: {
  catalog: Catalog;
  initial: ProfileValues;
  vendorId?: string;
  sections?: Section[];
  submitLabel?: string;
  onSaved?: () => void;
  secondary?: React.ReactNode;
}) {
  const router = useRouter();
  const type = typeById(catalog, initial.vendorTypeId)!;
  const cat = categoryByKey(catalog, type.categoryKey)!;
  const show = sections ?? allSections(catalog, type.id);
  const [v, setV] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { pending, result, run } = useAction();
  const set = (patch: Partial<ProfileValues>) => setV((x) => ({ ...x, ...patch }));

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const p: ProfileInput = {};
    if (show.includes("basics")) {
      p.display_name = v.displayName;
      p.phone = v.phone;
      p.bio = v.bio;
      if (type.key === COORDINATOR) p.company_name = v.companyName;
      if (type.hasGender) p.gender = v.gender ?? "";
    }
    const parents = type.questions.filter((q) => show.includes("q:" + q.key));
    const qs = [...parents, ...parents.flatMap((q) => childQuestions(type, q))];
    if (qs.length) p.attrs = Object.fromEntries(qs.map((q) => [q.key, v.attrs[q.key] ?? []]));
    if (show.includes("locations")) p.location_ids = v.locationIds;
    if (show.includes("languages")) p.language_ids = v.languageIds;
    if (show.includes("links")) p.links = v.links;
    setErrors({});
    run(
      () => updateProfile(p, vendorId),
      (r) => {
        if (r.ok) {
          router.refresh();
          onSaved?.();
        } else {
          setErrors(r.fields ?? {});
          const first = Object.keys(r.fields ?? {})[0];
          if (first) document.getElementById("f-" + first)?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      },
    );
  };

  const locOptions = locationGroups(catalog, { online: cat.allowsOnline }).flatMap((g) =>
    g.options.map((l) => ({ value: String(l.id), label: l.name, group: g.options[0].isOnline ? "Online" : g.label })),
  );
  const langOptions = languagesFor(catalog, type).map((l) => ({ value: String(l.id), label: l.name }));

  return (
    <form className="fm" noValidate onSubmit={save}>
      {show.includes("basics") && (
        <>
          <div className="fm-row">
            <Field id="display_name" label="Display name" required hint="Your business or personal name, as customers see it." error={errors.display_name}>
              <input id="display_name" type="text" value={v.displayName} maxLength={120} onChange={(e) => set({ displayName: e.target.value })} />
            </Field>
            <Field id="phone" label="Phone" required hint="Never shown publicly; only in booking emails." error={errors.phone}>
              <input id="phone" type="tel" value={v.phone} onChange={(e) => set({ phone: e.target.value })} />
            </Field>
          </div>
          {type.key === COORDINATOR && (
            <Field id="company_name" label="Company name" hint="Shown on your profile, for example Silver Bells Events (Pvt) Ltd." error={errors.company_name}>
              <input id="company_name" type="text" value={v.companyName} maxLength={160} onChange={(e) => set({ companyName: e.target.value })} />
            </Field>
          )}
          <Field id="bio" label="Bio" required hint={`Tell customers what you offer and your experience. ${v.bio.length} / 5,000`} error={errors.bio}>
            <textarea id="bio" value={v.bio} maxLength={5000} rows={7} onChange={(e) => set({ bio: e.target.value })} />
          </Field>
          {type.hasGender && (
            <ChipGroup
              id="gender"
              legend={type.key === "coach" ? "Gender" : "Provider gender"}
              multi={false}
              hint="Customers can filter by female or male provider."
              options={[
                { value: "female", label: "Female" },
                { value: "male", label: "Male" },
              ]}
              value={v.gender ? [v.gender] : []}
              onChange={(x) => set({ gender: (x[0] as "female" | "male") ?? null })}
              error={errors.gender}
            />
          )}
        </>
      )}

      {type.questions
        .filter((q) => !q.parentKey && show.includes("q:" + q.key))
        .flatMap((q) => [q, ...childQuestions(type, q)])
        .map((q) => {
          const chosen = v.attrs[q.key] ?? [];
          const opts = optionsUnder(type, q, v.attrs).filter((o) => !o.hidden || chosen.includes(o.value));
          // a dependent question waits for its parent's answer
          if (q.parentKey && !(v.attrs[q.parentKey] ?? []).length) return null;
          return (
            <ChipGroup
              key={q.key}
              id={q.key}
              legend={q.label}
              required={q.required}
              multi={q.kind === "multi"}
              hint={hintFor(type.questions, q)}
              options={opts.map((o) => ({ value: o.value, label: o.label, group: o.group }))}
              value={chosen}
              onChange={(x) => set({ attrs: pruneChildren(type, { ...v.attrs, [q.key]: x }) })}
              error={errors[q.key]}
            />
          );
        })}

      {show.includes("locations") && (
        <ChipGroup
          id="locations"
          legend="Locations served"
          required
          hint={cat.allowsOnline ? "Choose every district or city you serve, and “Online” if you offer online sessions." : "Choose every district or city you serve."}
          options={locOptions}
          value={v.locationIds.map(String)}
          onChange={(x) => set({ locationIds: x.map(Number) })}
          error={errors.locations}
        />
      )}

      {show.includes("languages") && (
        <ChipGroup
          id="languages"
          legend="Languages"
          required
          options={langOptions}
          value={v.languageIds.map(String)}
          onChange={(x) => set({ languageIds: x.map(Number) })}
          error={errors.languages}
        />
      )}

      {show.includes("links") && (
        <fieldset className="fl" id="f-links">
          <legend>Social and website links</legend>
          <p className="hint">Optional. Use full links starting with https://</p>
          <div className="fm-row">
            {LINK_FIELDS.map(([k, label, ph]) => (
              <Field key={k} id={"link-" + k} label={label}>
                <input
                  id={"link-" + k}
                  type="url"
                  inputMode="url"
                  placeholder={ph}
                  value={v.links[k] ?? ""}
                  onChange={(e) => set({ links: { ...v.links, [k]: e.target.value } })}
                />
              </Field>
            ))}
          </div>
        </fieldset>
      )}

      <Alert result={result} />
      <div className="row-between">
        {secondary ?? <span />}
        <button className="btn-p" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

function hintFor(questions: Question[], q: Question) {
  const parent = q.parentKey && questions.find((x) => x.key === q.parentKey);
  if (parent) return `For each ${parent.label.toLowerCase()} you chose, choose ${q.kind === "multi" ? "all that apply" : "one"}.`;
  return q.kind === "multi" ? "Choose all that apply." : undefined;
}
