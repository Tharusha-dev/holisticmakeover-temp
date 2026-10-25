import { db, DOMAIN, env } from "./env";

/** Real uploads made by the tests go to Cloudflare Images (or the Storage bucket); delete them too. */
async function deleteStoredImages(ids: string[]) {
  const sb = db();
  if (!ids.length) return;
  const { data } = await sb.from("vendor_images").select("cf_image_id").in("vendor_id", ids);
  for (const { cf_image_id: id } of data ?? []) {
    if (id.startsWith("e2e/")) continue; // seeded placeholders, never uploaded
    try {
      if (id.startsWith("sb:")) await sb.storage.from("vendor-images").remove([id.slice("sb:".length)]);
      else if (env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_IMAGES_API_TOKEN)
        await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/images/v1/${id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${env.CLOUDFLARE_IMAGES_API_TOKEN}` },
        });
    } catch (e) {
      console.warn("e2e cleanup: image", id, e);
    }
  }
}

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

  await deleteStoredImages(ids);
  await step("flash offers", sb.from("flash_offers").delete().like("name", "E2E%"));
  // option lists and notification addresses the admin tests add
  await step("option labels", sb.from("attribute_options").delete().like("label", "E2E%"));
  await step("locations", sb.from("locations").delete().like("name", "E2E%"));
  await step("languages", sb.from("languages").delete().like("name", "E2E%"));
  await step("admin emails", sb.from("admin_notification_emails").delete().like("email", like));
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
