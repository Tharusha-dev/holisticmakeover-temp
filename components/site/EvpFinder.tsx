"use client";

import { FormSlot } from "./forms";
import { useSite } from "./SiteProvider";

/** Vendors / Venues tabs over the availability search in the Event Vendor space. */
export default function EvpFinder() {
  const { evpTab, setEvpTab } = useSite();
  return (
    <>
      <div className="find-tabs" role="tablist" aria-label="What are you looking for">
        <button type="button" role="tab" id="evp-tab-vendors" aria-selected={evpTab === "vendors"} aria-controls="evp-find" onClick={() => setEvpTab("vendors")}>
          Vendors
        </button>
        <button type="button" role="tab" id="evp-tab-venues" aria-selected={evpTab === "venues"} aria-controls="evp-find-venues" onClick={() => setEvpTab("venues")}>
          Venues
        </button>
      </div>
      <FormSlot id="evp-find" />
      <FormSlot id="evp-find-venues" />
    </>
  );
}
