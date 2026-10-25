"use client";

import { useState } from "react";
import AvailabilityCalendar from "./AvailabilityCalendar";
import BlackoutDates from "./BlackoutDates";

/** The calendar and the blackout dates; switching back to the calendar reloads it with any new blackout days. */
export default function AvailabilityTabs({ vendorId, requestHref, initial = "calendar" }: { vendorId?: string; requestHref: string; initial?: "calendar" | "blackouts" }) {
  const [tab, setTab] = useState(initial);
  return (
    <div className="stack">
      <div className="seg2" role="tablist" aria-label="Availability">
        <button type="button" role="tab" aria-pressed={tab === "calendar"} aria-selected={tab === "calendar"} onClick={() => setTab("calendar")}>
          Calendar
        </button>
        <button type="button" role="tab" aria-pressed={tab === "blackouts"} aria-selected={tab === "blackouts"} onClick={() => setTab("blackouts")}>
          Blackout dates
        </button>
      </div>
      {tab === "calendar" ? <AvailabilityCalendar vendorId={vendorId} requestHref={requestHref} /> : <BlackoutDates vendorId={vendorId} />}
    </div>
  );
}
