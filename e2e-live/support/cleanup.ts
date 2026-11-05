import { db, env, INBOX_DOMAIN } from "./live";

/**
 * Removes everything live runs create: accounts and customers on live-…@<server>.mailosaur.net,
 * records named "LIVE …", their bookings, payments, emails log rows and uploaded images. Safe to run
 * before and after a run; it never touches anything else.
 */

const like = `live-%@${INBOX_DOMAIN}`;

async function liveUserIds() {
  const sb = db();
  const ids: string[] = [];
  for (let page = 1; page < 50; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    ids.push(...data.users.filter((u) => u.email?.startsWith("live-") && u.email.endsWith("@" + INBOX_DOMAIN)).map((u) => u.id));
    if (data.users.length < 200) break;
  }
  return ids;
}

async function deleteStoredImages(ids: string[]) {
  const sb = db();
  if (!ids.length) return;
  const { data } = await sb.from("vendor_images").select("cf_image_id").in("vendor_id", ids);
  for (const { cf_image_id: id } of data ?? []) {
    try {
      if (id.startsWith("sb:")) await sb.storage.from("vendor-images").remove([id.slice("sb:".length)]);
      else if (env.CLOUDFLARE_ACCOUNT_ID && env.CLOUDFLARE_IMAGES_API_TOKEN)
        await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/images/v1/${id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${env.CLOUDFLARE_IMAGES_API_TOKEN}` },
        });
    } catch (e) {
      console.warn("live cleanup: image", id, e);
    }
  }
}

export async function cleanupLive() {
  const sb = db();
  const step = async (what: string, p: PromiseLike<{ error: unknown }>) => {
    const { error } = await p;
    if (error) console.warn("live cleanup:", what, error);
  };
  const ids = await liveUserIds();

  await deleteStoredImages(ids);
  await step("flash offers", sb.from("flash_offers").delete().like("name", "LIVE%"));
  await step("option labels", sb.from("attribute_options").delete().like("label", "LIVE%"));
  await step("locations", sb.from("locations").delete().like("name", "LIVE%"));
  await step("notification addresses", sb.from("admin_notification_emails").delete().like("email", like));
  await step("blocks", sb.from("blocked_customers").delete().like("value", like));
  await step("tier overrides", sb.from("customer_overrides").delete().like("customer_key", `${like} %`));
  await step("tier checks", sb.from("tier_checks").delete().like("customer_key", `${like} %`));
  await step("booking requests by customer", sb.from("booking_requests").delete().like("customer_email", like));
  await step("email log", sb.from("email_log").delete().like("to", like));

  const { data: drafts } = await sb.from("signup_drafts").select("token").like("email", like);
  const tokens = (drafts ?? []).map((d) => d.token);
  if (tokens.length) {
    await step("draft payments", sb.from("payments").delete().in("draft_token", tokens));
    await step("drafts", sb.from("signup_drafts").delete().in("token", tokens));
  }
  if (ids.length) {
    await step("profile videos", sb.from("profile_videos").delete().in("vendor_id", ids));
    await step("vendor payments", sb.from("payments").delete().in("vendor_id", ids));
    await step("vendor requests", sb.from("booking_requests").delete().in("vendor_id", ids));
  }
  for (const id of ids) {
    const { error } = await sb.auth.admin.deleteUser(id);
    if (error) console.warn("live cleanup: user", id, error.message);
  }
}
