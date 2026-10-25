import { db, DOMAIN } from "./env";

const like = `%@${DOMAIN}`;

/** Every auth user on the e2e domain (vendors, the e2e admin, vendors signed up or registered by tests). */
export async function e2eUserIds() {
  const sb = db();
  const ids: string[] = [];
  for (let page = 1; page < 50; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    ids.push(...data.users.filter((u) => u.email?.endsWith("@" + DOMAIN)).map((u) => u.id));
    if (data.users.length < 200) break;
  }
  return ids;
}

/** Removes everything the suite created. Safe to run before and after a run. */
export async function cleanup() {
  const sb = db();
  const ids = await e2eUserIds();
  const step = async (what: string, p: PromiseLike<{ error: unknown }>) => {
    const { error } = await p;
    if (error) console.warn("e2e cleanup:", what, error);
  };

  await step("flash offers", sb.from("flash_offers").delete().like("name", "E2E%"));
  await step("blocks", sb.from("blocked_customers").delete().like("reason", "E2E%"));
  await step("blocks by email", sb.from("blocked_customers").delete().like("value", like));
  await step("tier overrides", sb.from("customer_overrides").delete().like("customer_key", `%@${DOMAIN} %`));
  await step("tier checks", sb.from("tier_checks").delete().like("customer_key", `%@${DOMAIN} %`));
  await step("booking requests", sb.from("booking_requests").delete().like("customer_email", like));
  await step("email log", sb.from("email_log").delete().like("to", like));

  const { data: drafts } = await sb.from("signup_drafts").select("token").like("email", like);
  const tokens = (drafts ?? []).map((d) => d.token);
  if (tokens.length) {
    await step("draft payments", sb.from("payments").delete().in("draft_token", tokens));
    await step("drafts", sb.from("signup_drafts").delete().in("token", tokens));
  }
  if (ids.length) {
    await step("vendor payments", sb.from("payments").delete().in("vendor_id", ids));
    await step("vendor requests", sb.from("booking_requests").delete().in("vendor_id", ids));
  }
  for (const id of ids) {
    const { error } = await sb.auth.admin.deleteUser(id);
    if (error) console.warn("e2e cleanup: user", id, error.message);
  }
}
