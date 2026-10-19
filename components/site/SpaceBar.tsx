"use client";

import { SPACE_HASH } from "@/lib/site-config";
import type { SpaceKey } from "@/lib/types";
import { replaceHash, useSite } from "./SiteProvider";

const BUTTONS: [SpaceKey, string][] = [
  ["evp", "Event Vendor"],
  ["home", "Home"],
  ["courses", "Academy"],
  ["lec", "Coach"],
  ["fit", "Event Prep"],
];

export default function SpaceBar() {
  const { space, show } = useSite();
  return (
    <nav className="space-bar" aria-label="Sections">
      <div className="wrap">
        {BUTTONS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            data-space={k}
            aria-pressed={space === k}
            onClick={() => {
              show(k);
              replaceHash("#" + SPACE_HASH[k]);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
}
