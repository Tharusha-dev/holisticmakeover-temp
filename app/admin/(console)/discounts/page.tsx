import DiscountSettingsForm from "@/components/admin/DiscountSettingsForm";
import { requireAdminPage } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog";
import { createClient } from "@/lib/supabase/server";

const KEYS = [
  "discount_silver_event_services",
  "discount_silver_event_prep",
  "discount_gold_event_services",
  "discount_gold_event_prep",
  "gold_required_type",
  "gold_other_bookings",
  "gold_window_months",
  "discount_start_date",
  "flash_max_pct",
  "blackout_max_days_per_year",
  "tier_checks_per_hour",
  "confirm_link_days",
  "confirm_reminder_day",
];

export default async function DiscountSettingsPage() {
  await requireAdminPage("/admin/discounts");
  const [sb, catalog] = await Promise.all([createClient(), getCatalog()]);
  const { data } = await sb.from("settings").select("key, value").in("key", KEYS);
  const values = Object.fromEntries(KEYS.map((k) => [k, ""]));
  for (const s of data ?? []) values[s.key] = s.value == null ? "" : String(s.value);
  return (
    <div className="stack">
      <div className="pg-head mt0">
        <h1>Member discount settings</h1>
        <p>All values are entered here by MentSpire. Nothing is hard-coded. A change applies to requests sent after it; discounts already saved on bookings stay.</p>
      </div>
      <DiscountSettingsForm values={values} types={catalog.types.filter((t) => t.categoryKey !== "vendor_support").map((t) => ({ key: t.key, name: t.name }))} />
    </div>
  );
}
