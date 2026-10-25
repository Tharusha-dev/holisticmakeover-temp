"use client";

import type { SpaceKey } from "@/lib/types";
import { useSite } from "./SiteProvider";

/** A page section; Home is the only one left. */
export function Space({ k, className, children }: { k: SpaceKey; className?: string; children: React.ReactNode }) {
  return (
    <div className={"sp" + (className ? " " + className : "")} id={"sp-" + k} data-sp={k}>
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
