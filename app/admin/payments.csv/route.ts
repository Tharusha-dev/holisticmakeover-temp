import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // quote everything and neutralise spreadsheet formulas
  return '"' + (/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"';
};

/** Admin › Plans and payments › Export to CSV: vendor, plan, amount, date, order and gateway references, method, status. */
export async function GET() {
  const user = await getSessionUser();
  if (!user?.isAdmin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const sb = await createClient();
  const { data, error } = await sb
    .from("payments")
    .select("id, created_at, paid_at, order_id, amount_lkr, provider, provider_ref, method, status, purpose, period_start, period_end, note, vendors(display_name, email), price_plans(name)")
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const rows = [
    ["date", "paid_at", "order_id", "vendor", "vendor_email", "for", "plan", "amount_lkr", "provider", "method", "gateway_reference", "status", "period_start", "period_end", "note", "payment_id"],
    ...(data ?? []).map((p) => {
      const v = p.vendors as unknown as { display_name: string; email: string } | null;
      const plan = (p.price_plans as unknown as { name: string } | null)?.name;
      return [p.created_at, p.paid_at, p.order_id, v?.display_name, v?.email, p.purpose, plan, p.amount_lkr, p.provider, p.method, p.provider_ref, p.status, p.period_start, p.period_end, p.note, p.id];
    }),
  ];
  const body = rows.map((r) => r.map(cell).join(",")).join("\r\n");
  return new NextResponse(body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="eventvendors-payments.csv"`, "Cache-Control": "no-store" },
  });
}
