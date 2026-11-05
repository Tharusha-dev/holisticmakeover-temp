import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../../lib/supabase/database.types";

/** .env.local, read the way Next does for plain KEY=value lines (process.env wins). */
function loadEnv() {
  const file = path.join(__dirname, "..", "..", ".env.local");
  const out: Record<string, string> = {};
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
  return { ...out, ...process.env } as Record<string, string | undefined>;
}

export const env = loadEnv();

/** Service-role client for seeding and for reading what the app wrote (tokens, saved discounts). */
export function db() {
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("E2E: NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set in .env.local");
  return createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Everything the suite creates uses this email domain or the "E2E" name prefix, so cleanup is exact. */
export const DOMAIN = "e2e.eventvendors.test";
export const PASSWORD = "E2e-test-password-1";

export const USERS = {
  admin: `admin@${DOMAIN}`,
  /** a vendor who has signed up and confirmed but not done the guided setup */
  newbie: `newbie@${DOMAIN}`,
  band: `band@${DOMAIN}`,
  venue: `venue@${DOMAIN}`,
  coordinator: `coordinator@${DOMAIN}`,
  trainer: `trainer@${DOMAIN}`,
};

export const NEWBIE = { username: "e2e-newbie", name: "E2E Newbie Photographer", type: "photographer", phone: "0710000004" };

export const VENDORS = {
  band: { username: "e2e-band", name: "E2E Band", type: "band", phone: "0710000001" },
  venue: { username: "e2e-venue", name: "E2E Venue", type: "venue", phone: "0710000002" },
  coordinator: { username: "e2e-coordinator", name: "E2E Coordinator", type: "event_coordinator", phone: "0710000003", company: "E2E Events (Pvt) Ltd" },
  /** event prep: answers Category and, under it, Specialties */
  trainer: { username: "e2e-trainer", name: "E2E Trainer", type: "physical_fitness", phone: "0710000005" },
};

/** Customers are an email + mobile pair; Gold has 1 verified venue booking + 4 others on record. */
export const CUSTOMERS = {
  gold: { name: "E2E Gold Customer", email: `gold@${DOMAIN}`, phone: "0771110001" },
};

/** A fresh customer per test, so per-email rate limits and duplicate checks never interfere. */
export function newCustomer(tag: string) {
  const n = Date.now().toString().slice(-7) + Math.floor(Math.random() * 90 + 10);
  return { name: `E2E ${tag}`, email: `${tag.toLowerCase().replace(/\W+/g, "-")}-${n}@${DOMAIN}`, phone: "077" + n.slice(-7) };
}

/** Values the suite sets for the run (and restores afterwards). */
export const RATES = { silverServices: 10, silverPrep: 5, goldServices: 15, goldPrep: 8, flashCoordinator: 25, video: 15000 };

export const FLASH = { live: "E2E Live Flash", upcoming: "E2E Upcoming Flash" };

/** Same value as CRON_SECRET in playwright.config.ts (the test server's). */
export const CRON_SECRET = "e2e-cron-secret";

/** Same values as the test server's PayHere settings in playwright.config.ts. */
export const PAYHERE_TEST = { merchantId: "1299999", secret: "e2e-payhere-secret" };

/** Colombo calendar date `days` from today, "YYYY-MM-DD". */
export function day(days: number) {
  const d = new Date(Date.now() + 330 * 60_000);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** What global setup recorded for the specs. */
export type Seed = {
  vendorIds: Record<keyof typeof VENDORS, string>;
  locationId: number;
  locationName: string;
  blackout: string;
  settingsBackup: Record<string, unknown>;
  videoPlanBackup: { amount_lkr: number; promo_amount_lkr: number | null; promo_until: string | null } | null;
};

export const SEED_FILE = path.join(__dirname, "..", ".auth", "seed.json");

export function seed(): Seed {
  return JSON.parse(fs.readFileSync(SEED_FILE, "utf8"));
}
