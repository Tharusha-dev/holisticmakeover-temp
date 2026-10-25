"use client";

import { useEffect, useRef } from "react";
import { logProfileView } from "@/app/actions/public";

/** Logs one profile view per page load (the profile itself is served from cache). */
export default function ViewTracker({ vendorId, categoryId }: { vendorId: string; categoryId: number }) {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    logProfileView(vendorId, categoryId).catch(() => {});
  }, [vendorId, categoryId]);
  return null;
}
