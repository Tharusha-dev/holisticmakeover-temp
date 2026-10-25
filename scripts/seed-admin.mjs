// Creates (or repairs) the single admin login from ADMIN_EMAIL and ADMIN_INITIAL_PASSWORD.
// The admin role lives in app_metadata, which only the service role can set.
//
//   node --env-file=.env.local scripts/seed-admin.mjs
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
const password = process.env.ADMIN_INITIAL_PASSWORD || "";

if (!url || !key || !email) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) and ADMIN_EMAIL.");
  process.exit(1);
}

const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function allUsers() {
  const out = [];
  for (let page = 1; ; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    out.push(...data.users);
    if (data.users.length < 1000) return out;
  }
}

const users = await allUsers();
const others = users.filter((u) => u.app_metadata?.role === "admin" && u.email?.toLowerCase() !== email);
if (others.length) {
  console.error(`Refusing: another admin already exists (${others.map((u) => u.email).join(", ")}). There is exactly one admin login.`);
  process.exit(1);
}

const { count } = await sb.from("vendors").select("id", { count: "exact", head: true }).eq("email", email);
if (count) {
  console.error(`Refusing: ${email} belongs to a vendor account. Use a separate email for the admin.`);
  process.exit(1);
}

const existing = users.find((u) => u.email?.toLowerCase() === email);
if (existing) {
  const { error } = await sb.auth.admin.updateUserById(existing.id, {
    app_metadata: { ...existing.app_metadata, role: "admin" },
    email_confirm: true,
    ...(password ? { password } : {}),
  });
  if (error) throw error;
  console.log(`Updated ${email}: marked as the admin${password ? " and set the password" : ""}.`);
} else {
  if (password.length < 12) {
    console.error("ADMIN_INITIAL_PASSWORD must be at least 12 characters for a new admin.");
    process.exit(1);
  }
  const { error } = await sb.auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { role: "admin" } });
  if (error) throw error;
  console.log(`Created the admin login ${email}. Sign in at /admin/login and change the password.`);
}
