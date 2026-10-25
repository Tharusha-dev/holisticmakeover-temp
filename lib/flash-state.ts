/** Scheduled, Live or Ended for a flash offer at `now`. */
export function flashState(o: { starts_at: string; ends_at: string; ended_at: string | null }, now = Date.now()) {
  if (o.ended_at || new Date(o.ends_at).getTime() <= now) return "ended" as const;
  return new Date(o.starts_at).getTime() <= now ? ("live" as const) : ("scheduled" as const);
}

export const FLASH_STATE_LABELS = { scheduled: "Scheduled", live: "Live", ended: "Ended" };
