import "server-only";
import { connection } from "next/server";
import { createAnonClient } from "@/lib/supabase/server";

export type LiveFlash = { id: string; name: string; starts_at: string; ends_at: string; max_pct: number; groups: string[]; vendors: number };

/** Flash offers live right now (never cached: the banner and badges follow the clock). */
export async function getLiveFlash(): Promise<LiveFlash[]> {
  await connection();
  const { data, error } = await createAnonClient().rpc("flash_live");
  if (error) {
    console.error("flash_live", error);
    return [];
  }
  return (data as unknown as LiveFlash[]) ?? [];
}
