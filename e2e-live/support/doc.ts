import fs from "node:fs";
import path from "node:path";
import { test, type Browser, type Page } from "@playwright/test";
import type { Email } from "./mail";

/**
 * Evidence for the final document: every screenshot is saved with a caption and the test it belongs
 * to (report/manifest.jsonl), and attached to Playwright's own report. report/build.ts turns them
 * into one document.
 */

const DIR = path.join(__dirname, "..", "report");
const SHOTS = path.join(DIR, "shots");
const MANIFEST = path.join(DIR, "manifest.jsonl");

export type ShotEntry = { file: string; caption: string; kind: "page" | "email"; spec: string; test: string; at: string; url?: string; subject?: string; to?: string };

let counter = 0;

function nextFile(caption: string) {
  fs.mkdirSync(SHOTS, { recursive: true });
  counter = Math.max(counter, fs.readdirSync(SHOTS).length) + 1;
  const slug = caption.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  return `${String(counter).padStart(3, "0")}-${slug}.png`;
}

function record(entry: Omit<ShotEntry, "spec" | "test" | "at">) {
  const info = test.info();
  const full: ShotEntry = { ...entry, spec: path.basename(info.file), test: info.titlePath.slice(1).join(" › "), at: new Date().toISOString() };
  fs.appendFileSync(MANIFEST, JSON.stringify(full) + "\n");
  return info.attach(entry.caption, { path: path.join(SHOTS, entry.file), contentType: "image/png" });
}

/** A screenshot of the page as the user sees it, with what it shows. */
export async function shot(page: Page, caption: string, opts: { fullPage?: boolean } = {}) {
  const file = nextFile(caption);
  // let fonts, images and transitions settle so the picture matches what a person would see
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  await page.screenshot({ path: path.join(SHOTS, file), fullPage: opts.fullPage ?? true, animations: "disabled" });
  await record({ file, caption, kind: "page", url: page.url() });
}

/** A received email rendered as the recipient sees it. */
export async function shotEmail(browser: Browser, email: Email, caption: string) {
  const file = nextFile("email " + caption);
  const ctx = await browser.newContext({ viewport: { width: 760, height: 900 } });
  const page = await ctx.newPage();
  const head = `<div style="font:13px system-ui;padding:12px 16px;border-bottom:1px solid #ddd;background:#f6f6f8">
    <div><b>Subject:</b> ${escape(email.subject)}</div>
    <div><b>To:</b> ${escape(email.to.map((t) => t.email).join(", "))} &nbsp; <b>From:</b> ${escape(email.from.map((f) => f.email).join(", "))}</div>
    <div><b>Received:</b> ${escape(email.received)}</div></div>`;
  await page.setContent(head + (email.html?.body ?? `<pre>${escape(email.text?.body ?? "")}</pre>`), { waitUntil: "load" });
  await page.screenshot({ path: path.join(SHOTS, file), fullPage: true });
  await ctx.close();
  await record({ file, caption, kind: "email", subject: email.subject, to: email.to.map((t) => t.email).join(", ") });
}

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Clears the evidence of an earlier run (global setup). */
export function resetEvidence() {
  fs.rmSync(DIR + "/shots", { recursive: true, force: true });
  fs.rmSync(MANIFEST, { force: true });
  fs.mkdirSync(SHOTS, { recursive: true });
}
