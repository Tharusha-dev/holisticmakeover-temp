"use client";

import { useEffect, useRef } from "react";
import SearchForm from "@/components/search/SearchForm";
import { typeByKey } from "@/lib/catalog-types";
import { EMPTY_SEARCH } from "@/lib/search-params";
import { CloseIcon } from "./icons";
import { useSite } from "./SiteProvider";

function focusFirst(root: HTMLElement | null, selector: string) {
  try {
    root?.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  } catch {}
}

/** Pop-up opened by a home tile, holding that type's search form. Submitting opens the results page. */
export function HubModal() {
  const { hub, closeHub, catalog } = useSite();
  const body = useRef<HTMLDivElement>(null);
  const type = typeByKey(catalog, hub?.typeKey);

  useEffect(() => {
    if (hub) focusFirst(body.current, "input,select");
  }, [hub]);

  return (
    <div
      className="hmo"
      hidden={!hub}
      onClick={(e) => {
        if (e.target === e.currentTarget) closeHub();
      }}
    >
      <div className="hsheet" role="dialog" aria-modal="true" aria-labelledby="hmo-t" data-tile={hub?.k}>
        <div className="hhead">
          <h2 id="hmo-t">{hub?.title}</h2>
          <button type="button" className="hx" aria-label="Close" onClick={closeHub}>
            <CloseIcon />
          </button>
        </div>
        <p className="hsub" hidden={!hub}>
          {hub?.sub}
        </p>
        <div className="hbody" ref={body}>
          {hub && type && (
            <SearchForm key={hub.k} catalog={catalog} category={type.categoryKey} variant="popup" initial={{ ...EMPTY_SEARCH, type: type.key }} onDone={closeHub} />
          )}
        </div>
      </div>
    </div>
  );
}
