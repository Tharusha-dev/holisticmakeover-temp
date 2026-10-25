import fs from "node:fs";
import type { Json } from "../lib/supabase/database.types";
import { cleanup } from "./support/cleanup";
import { db, env, SEED_FILE, type Seed } from "./support/env";

/** Puts the settings and the video price back, then deletes every e2e user and record. Set E2E_KEEP_DATA=1 to inspect them. */
export default async function globalTeardown() {
  if (env.E2E_ALLOW_WRITES !== "1" || !fs.existsSync(SEED_FILE)) return;
  const s: Seed = JSON.parse(fs.readFileSync(SEED_FILE, "utf8"));
  const sb = db();
  const rows = Object.entries(s.settingsBackup).map(([key, value]) => ({ key, value: (value ?? "") as Json }));
  if (rows.length) await sb.from("settings").upsert(rows);
  if (s.videoPlanBackup) await sb.from("price_plans").update(s.videoPlanBackup).eq("key", "profile_video");
  if (env.E2E_KEEP_DATA === "1") return;
  await cleanup();
  fs.rmSync(SEED_FILE, { force: true });
}
