"use client";

import { useEffect, useState } from "react";

const pad = (n: number) => String(n).padStart(2, "0");

/** HH : MM : SS until the offer ends (days are added in front when more than a day is left). */
export default function Countdown({ until }: { until: string }) {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, new Date(until).getTime() - Date.now()));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [until]);
  if (left === null) return <span className="cd" aria-hidden="true">--:--:--</span>;
  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  return (
    <span className="cd" role="timer" aria-label={`${d ? d + " days, " : ""}${h} hours, ${m} minutes left`}>
      <span className="cd-n">
        {d > 0 && <>{d}d </>}
        {pad(h)} : {pad(m)} : {pad(s % 60)}
      </span>
      <span className="cd-l">{d > 0 ? "DAYS HOURS : MINUTES : SECONDS" : "HOURS : MINUTES : SECONDS"}</span>
    </span>
  );
}
