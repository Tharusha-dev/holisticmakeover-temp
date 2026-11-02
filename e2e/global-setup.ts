import fs from "node:fs";
import path from "node:path";
import type { Json } from "../lib/supabase/database.types";
import { cleanup } from "./support/cleanup";
import { CUSTOMERS, day, db, env, FLASH, NEWBIE, PASSWORD, RATES, SEED_FILE, USERS, VENDORS, type Seed } from "./support/env";

/** Settings the run depends on; their current values are saved and put back by global teardown. */
const RUN_SETTINGS: Record<string, Json> = {
  discount_silver_event_services: RATES.silverServices,
  discount_silver_event_prep: RATES.silverPrep,
  discount_gold_event_services: RATES.goldServices,
  discount_gold_event_prep: RATES.goldPrep,
  gold_required_type: "venue",
  gold_other_bookings: 4,
  gold_window_months: 24,
  // "" is "not set" (settings.value is NOT NULL)
  discount_start_date: "",
  flash_max_pct: 40,
  blackout_max_days_per_year: "",
  tier_checks_per_hour: 1000,
  rate_limit_email_per_hour: 50,
  // the most the platform settings form accepts
  rate_limit_ip_per_hour: 500,
  confirm_link_days: 14,
  confirm_reminder_day: 3,
};

const at = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`).toISOString();

export default async function globalSetup() {
  if (env.E2E_ALLOW_WRITES !== "1") {
    throw new Error(
      "The e2e suite writes test users and data to the Supabase project in .env.local (and removes them afterwards). " +
        "Use a local Supabase or a branch, then run with E2E_ALLOW_WRITES=1.",
    );
  }
  const sb = db();
  await cleanup();

  // ---- settings and the video add-on price, backed up first
  const { data: current } = await sb.from("settings").select("key, value").in("key", Object.keys(RUN_SETTINGS));
  const settingsBackup = Object.fromEntries((current ?? []).map((s) => [s.key, s.value]));
  const { error: sErr } = await sb.from("settings").upsert(Object.entries(RUN_SETTINGS).map(([key, value]) => ({ key, value })));
  if (sErr) throw sErr;
  // the video price itself is set by the admin in auth.setup.ts, through Plans and payments, which also refreshes the cached catalog
  const { data: video } = await sb.from("price_plans").select("amount_lkr, promo_amount_lkr, promo_until").eq("key", "profile_video").maybeSingle();

  // ---- lookups
  const [{ data: types }, { data: loc }, { data: lang }, { data: plans }] = await Promise.all([
    sb.from("vendor_types").select("id, key, price_plan_id"),
    sb.from("locations").select("id, name").eq("hidden", false).eq("is_online", false).order("sort").limit(1).single(),
    sb.from("languages").select("id").eq("hidden", false).eq("extended", false).order("sort").limit(1).single(),
    sb.from("price_plans").select("id, period_months"),
  ]);
  if (!types || !loc || !lang || !plans) throw new Error("E2E: lookup tables are empty; apply the migrations and seed first");
  const typeOf = (k: string) => types.find((t) => t.key === k)!;

  // ---- users: the admin and three live vendors
  const createUser = async (email: string, admin = false) => {
    const { data, error } = await sb.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, app_metadata: admin ? { role: "admin" } : {} });
    if (error || !data.user) throw error ?? new Error("createUser " + email);
    return data.user.id;
  };
  await createUser(USERS.admin, true);

  const vendorIds = {} as Seed["vendorIds"];
  const paidUntil = new Date(Date.now() + 180 * 86_400_000).toISOString();
  for (const key of Object.keys(VENDORS) as (keyof typeof VENDORS)[]) {
    const v = VENDORS[key];
    const id = await createUser(USERS[key]);
    vendorIds[key] = id;
    const t = typeOf(v.type);
    const { error } = await sb.from("vendors").insert({
      id,
      vendor_type_id: t.id,
      username: v.username,
      display_name: v.name,
      email: USERS[key],
      phone: v.phone,
      bio: `${v.name} is a test vendor created by the end-to-end suite.`,
      plan_id: t.price_plan_id,
      listing_paid_until: paidUntil,
      onboarded_at: new Date().toISOString(),
      company_name: "company" in v ? v.company : null,
      // the venue is not a Loyalty Partner, so it is left out of the discount filter
      loyalty_partner: key !== "venue",
    });
    if (error) throw error;
    await sb.from("vendor_locations").insert({ vendor_id: id, location_id: loc.id });
    await sb.from("vendor_languages").insert({ vendor_id: id, language_id: lang.id });
    await sb.from("vendor_images").insert({ vendor_id: id, kind: "profile", cf_image_id: `e2e/${v.username}.jpg` });
    // answer every required question for the type (venues have three); a dependent question
    // (Specialties) after its parent (Category), with an option under the parent's answer
    const { data: qs } = await sb.from("type_attributes").select("attribute_def_id, required, attribute_defs(required, parent_def_id)").eq("vendor_type_id", t.id);
    const picked = new Map<number, number>();
    const def = (q: NonNullable<typeof qs>[number]) => q.attribute_defs as unknown as { required: boolean; parent_def_id: number | null };
    for (const q of [...(qs ?? [])].sort((a, b) => Number(!!def(a).parent_def_id) - Number(!!def(b).parent_def_id))) {
      const required = q.required ?? def(q).required;
      if (!required) continue;
      let query = sb
        .from("attribute_options")
        .select("id")
        .eq("attribute_def_id", q.attribute_def_id)
        .eq("hidden", false)
        .or(`vendor_type_id.is.null,vendor_type_id.eq.${t.id}`);
      const parent = def(q).parent_def_id;
      if (parent) query = query.eq("parent_option_id", picked.get(parent)!);
      const { data: opt } = await query.order("sort").limit(1).single();
      if (opt) {
        picked.set(q.attribute_def_id, opt.id);
        await sb.from("vendor_attributes").insert({ vendor_id: id, attribute_option_id: opt.id });
      }
    }
    const { data: live } = await sb.from("vendor_public").select("id").eq("id", id).maybeSingle();
    if (!live) throw new Error(`E2E: ${v.username} did not go live; check private.vendor_missing()`);
  }

  // ---- a vendor who has paid and confirmed the email, but not done the guided setup
  {
    const id = await createUser(USERS.newbie);
    const t = typeOf(NEWBIE.type);
    const { error } = await sb.from("vendors").insert({
      id,
      vendor_type_id: t.id,
      username: NEWBIE.username,
      display_name: NEWBIE.name,
      email: USERS.newbie,
      phone: NEWBIE.phone,
      plan_id: t.price_plan_id,
      listing_paid_until: paidUntil,
    });
    if (error) throw error;
  }

  // ---- the Gold customer's history: a verified venue booking plus 4 verified band bookings
  const history = [
    { vendor: vendorIds.venue, type: typeOf("venue").id, offset: 40 },
    ...[41, 42, 43, 44].map((offset) => ({ vendor: vendorIds.band, type: typeOf("band").id, offset })),
  ];
  for (const h of history) {
    const { data: b, error } = await sb
      .from("booking_requests")
      .insert({
        ref_no: "pending",
        vendor_id: h.vendor,
        vendor_type_id: h.type,
        customer_name: CUSTOMERS.gold.name,
        customer_email: CUSTOMERS.gold.email,
        customer_phone: CUSTOMERS.gold.phone,
        occasion: "Wedding",
        event_type: "Reception",
        location_id: loc.id,
        starts_at: at(day(h.offset), "10:00"),
        ends_at: at(day(h.offset), "12:00"),
      })
      .select("id")
      .single();
    if (error) throw error;
    await sb.from("booking_requests").update({ status: "verified", standard_fee_lkr: 50000, booking_value_lkr: 50000, vendor_confirmed_at: new Date().toISOString() }).eq("id", b.id);
  }

  // ---- a blackout date for the band, and two flash offers
  const blackout = day(20);
  await sb.from("vendor_blackouts").insert({ vendor_id: vendorIds.band, start_date: blackout, end_date: blackout, reason: "E2E peak day" });

  const { data: liveOffer, error: fErr } = await sb
    .from("flash_offers")
    .insert({ name: FLASH.live, starts_at: new Date(Date.now() - 3_600_000).toISOString(), ends_at: new Date(Date.now() + 6 * 3_600_000).toISOString(), groups: ["event_services"], max_pct: 30 })
    .select("id")
    .single();
  if (fErr) throw fErr;
  await sb.from("flash_offer_vendors").insert({ offer_id: liveOffer.id, vendor_id: vendorIds.coordinator, status: "joined", pct: RATES.flashCoordinator, responded_at: new Date().toISOString() });
  const { data: upcoming } = await sb
    .from("flash_offers")
    .insert({ name: FLASH.upcoming, starts_at: at(day(5), "00:00"), ends_at: at(day(5), "23:59"), groups: ["event_services"], max_pct: 30 })
    .select("id")
    .single();
  await sb.from("flash_offer_vendors").insert({ offer_id: upcoming!.id, vendor_id: vendorIds.band });

  const out: Seed = { vendorIds, locationId: loc.id, locationName: loc.name, blackout, settingsBackup, videoPlanBackup: video ?? null };
  fs.mkdirSync(path.dirname(SEED_FILE), { recursive: true });
  fs.writeFileSync(SEED_FILE, JSON.stringify(out, null, 2));
}
