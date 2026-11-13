import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";
import type { Database } from "./database.types";

/**
 * This site only reads public data from the eventvendors.lk database (the option lists and the
 * search_vendors RPC), so the anonymous client is all it needs. No cookies: safe inside "use cache".
 */
export function createAnonClient() {
  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
