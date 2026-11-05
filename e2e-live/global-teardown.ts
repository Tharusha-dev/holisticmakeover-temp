import { cleanupLive } from "./support/cleanup";
import { db, state } from "./support/live";

/**
 * After the live run: puts back every setting global setup changed, resumes the real admin
 * notification addresses, and (unless LIVE_KEEP_DATA=1) removes everything the run created.
 * The Mailosaur messages stay, as evidence for the report.
 *
 * This writes to the real project, so every step is retried (a network blip must not leave it in
 * the run's configuration) and anything still not restored fails the run loudly with what to fix.
 */

async function retry<T>(what: string, op: () => PromiseLike<{ error: unknown; data?: T }>, problems: string[]) {
  for (let attempt = 1; attempt <= 6; attempt++) {
    try {
      const { error } = await op();
      if (!error) return;
      if (attempt === 6) problems.push(`${what}: ${JSON.stringify(error)}`);
    } catch (e) {
      if (attempt === 6) problems.push(`${what}: ${e instanceof Error ? e.message : String(e)}`);
    }
    await new Promise((r) => setTimeout(r, attempt * 5000));
  }
}

export default async function globalTeardown() {
  let s;
  try {
    s = state();
  } catch {
    return; // setup never got as far as writing the state
  }
  const sb = db();
  const { settings, videoPlan, pausedNotificationIds } = s.backups;
  const problems: string[] = [];

  for (const key of ["discount_start_date", "gold_other_bookings", "gold_required_type", "gold_window_months", "discount_silver_event_services", "discount_gold_event_services", "discount_silver_event_prep", "discount_gold_event_prep"]) {
    if (key in settings) await retry(`restore setting ${key}`, () => sb.from("settings").upsert({ key, value: settings[key] as never }), problems);
    else await retry(`remove setting ${key}`, () => sb.from("settings").delete().eq("key", key), problems);
  }
  if (videoPlan) await retry("restore the profile video price", () => sb.from("price_plans").update(videoPlan).eq("key", "profile_video"), problems);
  if (pausedNotificationIds.length) await retry("resume the admin notification addresses", () => sb.from("admin_notification_emails").update({ active: true }).in("id", pausedNotificationIds), problems);
  // the run's inbox must never stay on the real notification list
  await retry("remove the run's notification inbox", () => sb.from("admin_notification_emails").delete().eq("email", s.adminInbox), problems);

  if (process.env.LIVE_KEEP_DATA === "1") {
    console.log(`LIVE run ${s.run}: data kept (LIVE_KEEP_DATA=1). Remove it later with scripts/e2e-live-cleanup.sh`);
  } else {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await cleanupLive();
        break;
      } catch (e) {
        if (attempt === 3) problems.push(`remove test data: ${e instanceof Error ? e.message : String(e)} (run scripts/e2e-live-cleanup.sh)`);
        else await new Promise((r) => setTimeout(r, 10_000));
      }
    }
  }

  if (problems.length) {
    const backup = JSON.stringify(s.backups, null, 2);
    throw new Error(`LIVE run ${s.run}: THE REAL PROJECT WAS NOT FULLY RESTORED.\n- ${problems.join("\n- ")}\nOriginal values (e2e-live/.state/run.json):\n${backup}`);
  }
  console.log(`LIVE run ${s.run}: settings restored${process.env.LIVE_KEEP_DATA === "1" ? "" : " and test data removed"}`);
}
