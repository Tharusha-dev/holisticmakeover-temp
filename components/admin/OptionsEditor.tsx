"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminDeleteOption, adminSaveOption } from "@/app/actions/admin";
import { Alert, confirmAction, useAction } from "@/components/ui/form";
import type { Catalog } from "@/lib/catalog-types";

type Table = "attribute_options" | "locations" | "languages";
type Item = { id: number; label: string; hidden: boolean; extra?: string };

function OptionRow({ table, item, onDone }: { table: Table; item: Item; onDone: () => void }) {
  const [label, setLabel] = useState(item.label);
  const { pending, result, run } = useAction();
  const save = (hidden: boolean) => run(() => adminSaveOption({ table, id: item.id, label, hidden }), (r) => r.ok && onDone());
  return (
    <li>
      <span className="inline" style={{ flex: 1, minWidth: 0 }}>
        <input
          aria-label="Label"
          className="in"
          style={{ minHeight: 36, padding: "6px 10px", flex: "1 1 180px", opacity: item.hidden ? 0.6 : 1 }}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        {item.extra && <span className="small muted">{item.extra}</span>}
        {item.hidden && <span className="badge n">hidden</span>}
      </span>
      <span className="inline" style={{ gap: 2 }}>
        {label !== item.label && (
          <button type="button" className="btn-s btn-sm" disabled={pending} onClick={() => save(item.hidden)}>
            Rename
          </button>
        )}
        <button type="button" className="btn-g btn-sm" disabled={pending} onClick={() => save(!item.hidden)}>
          {item.hidden ? "Show" : "Hide"}
        </button>
        <button
          type="button"
          className="btn-g btn-sm"
          disabled={pending}
          onClick={() => confirmAction(`Delete “${item.label}”? Options in use cannot be deleted.`) && run(() => adminDeleteOption(table, item.id), (r) => r.ok && onDone())}
        >
          Delete
        </button>
      </span>
      {result && !result.ok && <span className="err-text" style={{ width: "100%" }}>{result.error}</span>}
    </li>
  );
}

function AddRow({ onAdd, placeholder }: { onAdd: (label: string) => Promise<boolean>; placeholder: string }) {
  const [label, setLabel] = useState("");
  return (
    <form
      className="inline"
      style={{ marginTop: 8 }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (label.trim() && (await onAdd(label.trim()))) setLabel("");
      }}
    >
      <input className="in" style={{ minHeight: 38, padding: "6px 10px", flex: "1 1 220px" }} placeholder={placeholder} value={label} onChange={(e) => setLabel(e.target.value)} aria-label={placeholder} />
      <button className="btn-s btn-sm" disabled={!label.trim()}>
        Add
      </button>
    </form>
  );
}

export default function OptionsEditor({ catalog }: { catalog: Catalog }) {
  const router = useRouter();
  const withQuestions = catalog.types.filter((t) => t.questions.length);
  const [typeKey, setTypeKey] = useState(withQuestions[0]?.key ?? "");
  const [country, setCountry] = useState("Sri Lanka");
  const { result, run } = useAction();
  const type = catalog.types.find((t) => t.key === typeKey);
  const refresh = () => router.refresh();
  const add = (input: Parameters<typeof adminSaveOption>[0]) =>
    new Promise<boolean>((resolve) =>
      run(
        () => adminSaveOption(input),
        (r) => {
          if (r.ok) refresh();
          resolve(r.ok);
        },
      ),
    );

  return (
    <div className="stack">
      <Alert result={result} />
      <section className="panel stack">
        <div className="row-between">
          <h2>Questions by vendor type</h2>
          <div className="fl" style={{ minWidth: 220 }}>
            <label htmlFor="oe-type" className="sr">
              Vendor type
            </label>
            <select id="oe-type" value={typeKey} onChange={(e) => setTypeKey(e.target.value)}>
              {withQuestions.map((t) => (
                <option key={t.key} value={t.key}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {type?.questions.map((q) => {
          const parent = q.parentKey ? type.questions.find((x) => x.key === q.parentKey) : undefined;
          return (
            <div key={q.key}>
              <h3 style={{ fontSize: "1rem", margin: "6px 0 8px" }}>
                {q.label}{" "}
                <span className="small muted">
                  ({q.kind === "multi" ? "choose any" : "choose one"}
                  {q.required ? (parent ? ` for each ${parent.label.toLowerCase()}, required` : ", required") : ""})
                </span>
              </h3>
              {parent ? (
                // a dependent list is kept per parent option (Specialties per Category)
                parent.options.map((po) => (
                  <div key={po.id} style={{ marginBottom: 12 }}>
                    <div className="chk-group-title">{po.label}</div>
                    <ul className="slot-list">
                      {q.options
                        .filter((o) => o.parentId === po.id)
                        .map((o) => (
                          <OptionRow key={o.id} table="attribute_options" item={{ id: o.id, label: o.label, hidden: o.hidden }} onDone={refresh} />
                        ))}
                    </ul>
                    <AddRow
                      placeholder={`New option under ${po.label}`}
                      onAdd={(label) => add({ table: "attribute_options", label, defId: q.defId, typeId: type.id, parentId: po.id })}
                    />
                  </div>
                ))
              ) : (
                <>
                  <ul className="slot-list">
                    {q.options.map((o) => (
                      <OptionRow key={o.id} table="attribute_options" item={{ id: o.id, label: o.label, hidden: o.hidden }} onDone={refresh} />
                    ))}
                  </ul>
                  <AddRow placeholder={`New option for ${q.label}`} onAdd={(label) => add({ table: "attribute_options", label, defId: q.defId, typeId: type.id })} />
                </>
              )}
            </div>
          );
        })}
      </section>

      <section className="panel stack">
        <h2>Locations</h2>
        <ul className="slot-list">
          {catalog.locations.map((l) => (
            <OptionRow key={l.id} table="locations" item={{ id: l.id, label: l.name, hidden: l.hidden, extra: l.country }} onDone={refresh} />
          ))}
        </ul>
        <div className="inline">
          <label className="small" htmlFor="oe-country">
            Country for new locations
          </label>
          <input id="oe-country" className="in" style={{ minHeight: 36, padding: "6px 10px", width: 180 }} value={country} onChange={(e) => setCountry(e.target.value)} />
        </div>
        <AddRow placeholder="New location" onAdd={(label) => add({ table: "locations", label, country })} />
      </section>

      <section className="panel stack">
        <h2>Languages</h2>
        <ul className="slot-list">
          {catalog.languages.map((l) => (
            <OptionRow key={l.id} table="languages" item={{ id: l.id, label: l.name, hidden: l.hidden, extra: l.extended ? "academies only" : undefined }} onDone={refresh} />
          ))}
        </ul>
        <AddRow placeholder="New language (offered to academies only)" onAdd={(label) => add({ table: "languages", label, extended: true })} />
      </section>
    </div>
  );
}
