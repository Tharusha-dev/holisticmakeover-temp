"use client";

import { useState } from "react";
import PlaceSearch from "@/components/ui/PlaceSearch";
import type { Places } from "@/lib/locations";

/** The home search card's "Where?": the place picker, sent with the form as "loc". */
export default function WherePicker({ places, online }: { places: Places; online: boolean }) {
  const [loc, setLoc] = useState("");
  return (
    <div className="field">
      <label htmlFor="q-loc">Where?</label>
      <PlaceSearch catalog={places} id="q-loc" value={loc} onChange={setLoc} online={online} />
      <input type="hidden" name="loc" value={loc} />
    </div>
  );
}
