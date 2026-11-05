import { expect, type Browser } from "@playwright/test";
import { env, MAILOSAUR_SERVER } from "./live";
import { shotEmail } from "./doc";

/**
 * Real emails: the app sends through Resend to addresses on the Mailosaur test inbox, and the tests
 * read them back through Mailosaur's API (https://mailosaur.com/docs/api).
 */

const API = "https://mailosaur.com/api";
const auth = () => "Basic " + Buffer.from(`${env.MAILOSAUR_API_KEY}:`).toString("base64");

export type Email = {
  id: string;
  subject: string;
  received: string;
  from: { email: string }[];
  to: { email: string }[];
  html?: { body?: string; links?: { href: string; text?: string }[] };
  text?: { body?: string; links?: { href: string }[] };
};

/** Mailosaur's API; a dropped connection is retried (the test machine's network has blipped), an HTTP error is not. */
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(API + path, { ...init, headers: { Authorization: auth(), "Content-Type": "application/json", ...init?.headers } });
    } catch (e) {
      if (attempt >= 5) throw e;
      await new Promise((r) => setTimeout(r, attempt * 3000));
      continue;
    }
    if (!res.ok) throw new Error(`Mailosaur ${path}: HTTP ${res.status} ${await res.text()}`);
    return (await res.json()) as T;
  }
}

/**
 * Waits for an email to `to` whose subject contains `subject`, received after `since` (so an
 * earlier email with the same subject is never picked up), and returns it in full.
 */
export async function waitForEmail(to: string, subject: string | RegExp, since: Date, timeoutMs = 120_000): Promise<Email> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const found = await api<{ items: { id: string; subject: string; received: string }[] }>(
      `/messages/search?server=${MAILOSAUR_SERVER}&receivedAfter=${encodeURIComponent(new Date(since.getTime() - 5000).toISOString())}`,
      { method: "POST", body: JSON.stringify({ sentTo: to }) },
    );
    const hit = found.items.find((m) => (typeof subject === "string" ? m.subject.includes(subject) : subject.test(m.subject)));
    if (hit) return api<Email>(`/messages/${hit.id}`);
    if (Date.now() > deadline) throw new Error(`No email to ${to} with subject ${subject} within ${timeoutMs / 1000}s`);
    await new Promise((r) => setTimeout(r, 3000));
  }
}

/** Asserts that no email with that subject reached `to` (checked after `waitMs`). */
export async function expectNoEmail(to: string, subject: string, since: Date, waitMs = 20_000) {
  await new Promise((r) => setTimeout(r, waitMs));
  const found = await api<{ items: { subject: string }[] }>(`/messages/search?server=${MAILOSAUR_SERVER}&receivedAfter=${encodeURIComponent(since.toISOString())}`, {
    method: "POST",
    body: JSON.stringify({ sentTo: to }),
  });
  expect(found.items.filter((m) => m.subject.includes(subject))).toHaveLength(0);
}

/** The first link in the email whose address contains `part` (e.g. "/auth/confirm", "/b/confirm/"). */
export function linkIn(email: Email, part: string) {
  const href = [...(email.html?.links ?? []), ...(email.text?.links ?? [])].map((l) => l.href).find((h) => h?.includes(part));
  if (!href) throw new Error(`No link containing ${part} in "${email.subject}"`);
  return href;
}

export function textOf(email: Email) {
  return (email.text?.body ?? email.html?.body ?? "").replace(/\s+/g, " ");
}

/** Waits for the email, checks it, and screenshots it for the report; returns it. */
export async function receive(browser: Browser, to: string, subject: string | RegExp, since: Date, caption: string, contains: string[] = []) {
  const email = await waitForEmail(to, subject, since);
  const body = textOf(email) + " " + (email.html?.body ?? "");
  for (const c of contains) expect(body, `"${email.subject}" should mention ${c}`).toContain(c);
  await shotEmail(browser, email, caption);
  return email;
}
