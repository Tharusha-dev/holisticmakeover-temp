import { cleanupLive } from "./support/cleanup";
import { resetEvidence } from "./support/doc";
import { db, env, inbox, MAILOSAUR_SERVER, mobile, PASSWORD, writeState, type RunState } from "./support/live";

/**
 * Before the live run: checks everything it needs is configured, removes what an earlier run left,
 * then prepares the real project for this run (and records what it changes so teardown restores it):
 *
 *   - a dedicated admin login for the run (deleted afterwards)
 *   - the admin notification list: the real addresses are PAUSED for the run and a test inbox is
 *     added, so booking notifications from the run never reach MentSpire's real inboxes
 *   - member discounts: started, and Gold reachable with 1 venue + 1 other verified booking
 *   - the profile video add-on: given a price if it has none, so it can be bought
 */
export default async function globalSetup() {
  const missing = ["NEXT_PUBLIC_SUPABASE_URL", "MAILOSAUR_API_KEY", "MAILOSAUR_SERVER_ID", "RESEND_API_KEY", "PAYHERE_MERCHANT_ID", "PAYHERE_MERCHANT_SECRET", "CRON_SECRET"].filter((k) => !env[k]);
  if (!env.SUPABASE_SECRET_KEY && !env.SUPABASE_SERVICE_ROLE_KEY) missing.push("SUPABASE_SECRET_KEY");
  if (missing.length) throw new Error("LIVE: set these in .env.local first: " + missing.join(", "));
  if (process.env.LIVE_ALLOW_WRITES !== "1") throw new Error("LIVE: this suite writes to the real project. Run it with scripts/e2e-live.sh (sets LIVE_ALLOW_WRITES=1).");
  const tunnel = process.env.LIVE_TUNNEL_URL;
  if (!tunnel) throw new Error("LIVE: LIVE_TUNNEL_URL is not set; run through scripts/e2e-live.sh so PayHere can reach the app.");

  // the app answers through the tunnel (an unsigned notification is refused with 400)
  const probe = await fetch(`${tunnel}/api/payhere/notify`, { method: "POST", body: new URLSearchParams({ order_id: "EV-PROBE" }) }).catch(() => null);
  if (probe?.status !== 400) throw new Error(`LIVE: the tunnel does not reach the app (HTTP ${probe?.status ?? "no answer"} from ${tunnel}/api/payhere/notify)`);
  // the Mailosaur inbox exists
  const ms = await fetch(`https://mailosaur.com/api/servers/${MAILOSAUR_SERVER}`, { headers: { Authorization: "Basic " + Buffer.from(env.MAILOSAUR_API_KEY + ":").toString("base64") } });
  if (!ms.ok) throw new Error(`LIVE: Mailosaur server ${MAILOSAUR_SERVER} not reachable with MAILOSAUR_API_KEY (HTTP ${ms.status})`);

  await cleanupLive();
  resetEvidence();

  const sb = db();
  const run = Date.now().toString(36).slice(-5).toUpperCase();
  const at = (tag: string) => inbox(tag, run);

  // ---- the run's admin
  const admin = { email: at("admin"), password: PASSWORD, id: "" };
  const { data: created, error } = await sb.auth.admin.createUser({ email: admin.email, password: admin.password, email_confirm: true, app_metadata: { role: "admin" } });
  if (error || !created.user) throw error ?? new Error("could not create the run's admin");
  admin.id = created.user.id;

  // ---- notification list: pause the real addresses, add the run's inbox
  const adminInbox = at("notify");
  const { data: active } = await sb.from("admin_notification_emails").select("id").eq("active", true);
  const pausedNotificationIds = (active ?? []).map((r) => r.id);
  if (pausedNotificationIds.length) await sb.from("admin_notification_emails").update({ active: false }).in("id", pausedNotificationIds);
  await sb.from("admin_notification_emails").insert({ email: adminInbox, active: true });

  // ---- settings this run depends on (backed up first)
  const keys = ["discount_start_date", "gold_other_bookings", "gold_required_type", "gold_window_months", "discount_silver_event_services", "discount_gold_event_services", "discount_silver_event_prep", "discount_gold_event_prep"];
  const { data: rows } = await sb.from("settings").select("key, value").in("key", keys);
  const settings = Object.fromEntries((rows ?? []).map((r) => [r.key, r.value]));
  const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  const set = async (key: string, value: unknown) => {
    const { error: e } = await sb.from("settings").upsert({ key, value: value as never });
    if (e) throw e;
  };
  if (!settings.discount_start_date || String(settings.discount_start_date) > today) await set("discount_start_date", today);
  await set("gold_other_bookings", 1);
  await set("gold_required_type", "venue");
  const num = (k: string, fallback: number) => (Number(settings[k]) > 0 ? Number(settings[k]) : fallback);
  const rates = { silverServices: num("discount_silver_event_services", 5), goldServices: num("discount_gold_event_services", 10), silverPrep: num("discount_silver_event_prep", 5), goldPrep: num("discount_gold_event_prep", 10) };
  for (const [k, v] of Object.entries({ discount_silver_event_services: rates.silverServices, discount_gold_event_services: rates.goldServices, discount_silver_event_prep: rates.silverPrep, discount_gold_event_prep: rates.goldPrep })) {
    if (Number(settings[k]) !== v) await set(k, v);
  }

  // ---- the profile video add-on needs a price to be offered
  const { data: video } = await sb.from("price_plans").select("amount_lkr, promo_amount_lkr, promo_until").eq("key", "profile_video").single();
  const videoPrice = video && video.amount_lkr > 0 ? video.amount_lkr : 5000;
  if (video && video.amount_lkr <= 0) await sb.from("price_plans").update({ amount_lkr: videoPrice, promo_amount_lkr: null, promo_until: null }).eq("key", "profile_video");

  // ---- a location and language every live vendor serves and customers search by
  const { data: loc } = await sb.from("locations").select("id, name").eq("hidden", false).eq("is_online", false).order("sort").limit(1).single();
  const { data: lang } = await sb.from("languages").select("id, name").eq("hidden", false).eq("extended", false).order("sort").limit(1).single();

  const vendor = (key: string, type: string, group: string, name: string, seed: number) => ({
    key,
    type,
    group,
    name: `LIVE ${name} ${run}`,
    username: `live-${key}-${run}`.toLowerCase(),
    email: at(key),
    phone: mobile(seed, run),
    password: PASSWORD,
  });

  const s: RunState = {
    run,
    startedAt: new Date().toISOString(),
    admin,
    adminInbox,
    location: loc!,
    language: lang!,
    rates,
    videoPrice,
    vendors: {
      band: vendor("band", "Band", "Event Services", "Band", 1),
      venue: vendor("venue", "Venue", "Event Services", "Venue", 2),
      trainer: vendor("trainer", "Physical fitness", "Event Prep", "Trainer", 3),
    },
    customers: {
      silver: { name: `LIVE Silver Customer ${run}`, email: at("silver"), phone: mobile(11, run) },
      gold: { name: `LIVE Gold Customer ${run}`, email: at("gold"), phone: mobile(12, run) },
      other: { name: `LIVE Other Customer ${run}`, email: at("other"), phone: mobile(13, run) },
    },
    refs: {},
    backups: { settings, videoPlan: video ?? null, pausedNotificationIds },
  };
  writeState(s);
  console.log(`LIVE run ${run}: admin ${admin.email}, inbox ${MAILOSAUR_SERVER}, tunnel ${tunnel}`);
}
