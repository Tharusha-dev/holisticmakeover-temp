"use client";

import type { SpaceKey } from "@/lib/types";
import { useSite } from "./SiteProvider";

/** One of the five sections switched by the space bar. */
export function Space({ k, className, children }: { k: SpaceKey; className?: string; children: React.ReactNode }) {
  const { space } = useSite();
  return (
    <div className={"sp" + (className ? " " + className : "")} id={"sp-" + k} data-sp={k} hidden={space !== k}>
      {children}
    </div>
  );
}

/** A pricing section stays hidden until a link to it is opened. */
export function PricingSection({ id, children }: { id: string; children: React.ReactNode }) {
  const { revealed } = useSite();
  return (
    <section className="section pricing" id={id} hidden={!revealed.has(id)}>
      {children}
    </section>
  );
}

/** The closing call to action under the Academy and Event Prep spaces. */
export function ClosingSection({ children }: { children: React.ReactNode }) {
  const { space } = useSite();
  return (
    <section className="closing" id="closing" style={{ paddingTop: "clamp(56px,8vw,104px)" }} hidden={space === "lec" || space === "evp" || space === "home"}>
      {children}
    </section>
  );
}
