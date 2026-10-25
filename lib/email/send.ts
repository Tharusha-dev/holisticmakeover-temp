import "server-only";
import { EMAIL_FROM, RESEND_API_KEY } from "@/lib/server-env";
import { createServiceClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";
import { LINK_TEMPLATES, renderEmail, type TemplateName, type Templates } from "./templates";

/** Total tries per email: the first send plus 3 retries with back-off (section 8). */
const MAX_ATTEMPTS = 4;

type QueueInput<K extends TemplateName> = {
  to: string;
  template: K;
  data: Templates[K];
  replyTo?: string | null;
  bookingRequestId?: string | null;
  vendorId?: string | null;
};

type SendResult = { ok: true; id: string | null; skipped?: boolean } | { ok: false; error: string };

async function resend(to: string, subject: string, html: string, textBody: string, replyTo?: string | null): Promise<SendResult> {
  if (!RESEND_API_KEY) {
    // Development without Resend: the email is logged instead of sent
    console.info(`[email skipped: RESEND_API_KEY not set] to=${to} subject="${subject}"\n${textBody}\n`);
    return { ok: true, id: null, skipped: true };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, html, text: textBody, ...(replyTo ? { reply_to: replyTo } : {}) }),
      cache: "no-store",
    });
    const body = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) return { ok: false, error: body.message || `Resend responded ${res.status}` };
    return { ok: true, id: body.id ?? null };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Saves an email in email_log (status queued) and returns its id. Delivery happens in deliverEmail(). */
export async function queueEmail<K extends TemplateName>(e: QueueInput<K>) {
  const { subject } = renderEmail(e.template, e.data);
  const sb = createServiceClient();
  const { data, error } = await sb
    .from("email_log")
    .insert({
      to: e.to,
      template: e.template,
      subject,
      payload: e.data as unknown as Json,
      reply_to: e.replyTo ?? null,
      booking_request_id: e.bookingRequestId ?? null,
      vendor_id: e.vendorId ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

/** Sends one logged email and records the outcome; failures are retried later with back-off. */
export async function deliverEmail(id: string) {
  const sb = createServiceClient();
  const { data: row } = await sb.from("email_log").select("*").eq("id", id).single();
  if (!row || row.status === "sent" || row.status === "skipped" || row.attempts >= MAX_ATTEMPTS) return;

  const rendered = renderEmail(row.template as TemplateName, row.payload as never);
  const r = await resend(row.to, rendered.subject, rendered.html, rendered.text, row.reply_to);
  const attempts = row.attempts + 1;
  await sb
    .from("email_log")
    .update(
      r.ok
        ? { status: r.skipped ? "skipped" : "sent", provider_id: r.id, attempts, sent_at: new Date().toISOString(), last_error: null }
        : {
            status: "failed",
            attempts,
            last_error: r.error.slice(0, 500),
            next_attempt_at: new Date(Date.now() + 5 * 60_000 * 2 ** (attempts - 1)).toISOString(),
          },
    )
    .eq("id", id);
}

/** Queue and send right away. */
export async function sendEmail<K extends TemplateName>(e: QueueInput<K>) {
  const id = await queueEmail(e);
  await deliverEmail(id);
  return id;
}

/**
 * Emails that contain a sign-in or confirmation link. The link is never stored: the log keeps the
 * template and status only, and a failed send is not retried (the user can ask for a new link).
 */
export async function sendLinkEmail<K extends (typeof LINK_TEMPLATES)[number]>(e: QueueInput<K>) {
  const rendered = renderEmail(e.template, e.data);
  const r = await resend(e.to, rendered.subject, rendered.html, rendered.text, e.replyTo);
  const sb = createServiceClient();
  await sb.from("email_log").insert({
    to: e.to,
    template: e.template,
    subject: rendered.subject,
    payload: { link: "[not stored]" },
    vendor_id: e.vendorId ?? null,
    status: r.ok ? (r.skipped ? "skipped" : "sent") : "failed",
    provider_id: r.ok ? r.id : null,
    attempts: MAX_ATTEMPTS,
    last_error: r.ok ? null : r.error.slice(0, 500),
    sent_at: r.ok ? new Date().toISOString() : null,
  });
  if (!r.ok) throw new Error("We could not send the email. Please try again in a few minutes.");
}

/** Retries queued or failed emails whose back-off has passed. Called by the cron route. */
export async function retryDueEmails(limit = 50) {
  const sb = createServiceClient();
  const { data } = await sb
    .from("email_log")
    .select("id")
    .in("status", ["queued", "failed"])
    .lt("attempts", MAX_ATTEMPTS)
    .lte("next_attempt_at", new Date().toISOString())
    .not("template", "in", `(${LINK_TEMPLATES.join(",")})`)
    .order("next_attempt_at")
    .limit(limit);
  for (const r of data ?? []) await deliverEmail(r.id);
  return data?.length ?? 0;
}

/** The admin list, or the admin login's own email when the list is empty (section 8). */
export async function adminRecipients() {
  const sb = createServiceClient();
  const { data } = await sb.from("admin_notification_emails").select("email").eq("active", true);
  const list = (data ?? []).map((r) => r.email);
  if (list.length) return list;
  const { ADMIN_EMAIL } = await import("@/lib/server-env");
  return ADMIN_EMAIL ? [ADMIN_EMAIL] : [];
}

export async function supportEmail() {
  const sb = createServiceClient();
  const { data } = await sb.from("settings").select("value").eq("key", "support_email").maybeSingle();
  return typeof data?.value === "string" ? data.value : "ruvindya@mentspire.com";
}
