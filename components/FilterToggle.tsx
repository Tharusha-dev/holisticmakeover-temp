"use client";

import { useState } from "react";

/** On narrow screens the filter panel folds behind a button (styles in globals.css). */
export default function FilterToggle({ count, children }: { count: number; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" className="btn ghost filter-toggle" aria-expanded={open} aria-controls="filters" onClick={() => setOpen((o) => !o)}>
        {open ? "Hide filters" : "Show filters"}
        {count > 0 ? ` (${count} selected)` : ""}
      </button>
      <div id="filters" className={open ? "filters-wrap open" : "filters-wrap"}>
        {children}
      </div>
    </div>
  );
}
