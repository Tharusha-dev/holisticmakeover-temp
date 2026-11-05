// Builds the live run's document: e2e-live/report/index.html, from Playwright's JSON results and the
// captioned screenshots (pages and real emails) the tests recorded. Node built-ins only, so it runs
// with plain `node e2e-live/report/build.ts` (Node 22.18+ strips the types).
import fs from "node:fs";
import path from "node:path";

const DIR = path.dirname(new URL(import.meta.url).pathname);
type Shot = { file: string; caption: string; kind: "page" | "email"; spec: string; test: string; at: string; url?: string; subject?: string; to?: string };
type Result = { status: string; duration: number; error?: { message?: string }; startTime?: string };
type Spec = { title: string; file: string; tests: { results: Result[]; status?: string }[] };
type Suite = { title: string; file: string; specs: Spec[]; suites?: Suite[] };

const results = JSON.parse(fs.readFileSync(path.join(DIR, "results.json"), "utf8")) as { suites: Suite[]; stats: { startTime: string; duration: number; expected: number; unexpected: number; skipped: number; flaky: number } };
const shots: Shot[] = fs.existsSync(path.join(DIR, "manifest.jsonl"))
  ? fs.readFileSync(path.join(DIR, "manifest.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))
  : [];

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const strip = (s: string) => s.replace(/\u001b\[[0-9;]*m/g, "");
const secs = (ms: number) => (ms >= 60_000 ? `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s` : `${(ms / 1000).toFixed(1)} s`);

// every test with its spec file, in run order
type Row = { file: string; title: string; status: string; duration: number; error: string };
const rows: Row[] = [];
const walk = (s: Suite, prefix: string[]) => {
  for (const sp of s.specs) {
    const r = sp.tests[0]?.results.at(-1);
    const status = r?.status ?? "skipped";
    rows.push({ file: path.basename(sp.file), title: [...prefix, sp.title].join(" › "), status, duration: r?.duration ?? 0, error: strip(r?.error?.message ?? "") });
  }
  for (const c of s.suites ?? []) walk(c, [...prefix, c.title]);
};
for (const s of results.suites) walk(s, []);

const files = [...new Set(rows.map((r) => r.file))];
const passed = rows.filter((r) => r.status === "passed").length;
const failed = rows.filter((r) => r.status === "failed" || r.status === "timedOut").length;
const skipped = rows.filter((r) => r.status === "skipped").length;
const badge = (st: string) => `<span class="st ${st === "passed" ? "ok" : st === "skipped" ? "skip" : "bad"}">${st === "passed" ? "Passed" : st === "skipped" ? "Skipped" : "Failed"}</span>`;

// the spec's description is its first doc comment ("/** 05 · ... */")
const intro = (file: string) => {
  const src = fs.readFileSync(path.join(DIR, "..", file), "utf8");
  const m = src.match(/\/\*\*([\s\S]*?)\*\//);
  return m ? m[1].replace(/^\s*\* ?/gm, "").trim() : "";
};

const section = (file: string) => {
  const tests = rows.filter((r) => r.file === file);
  const body = tests
    .map((t) => {
      const own = shots.filter((s) => s.spec === file && s.test === t.title);
      const figs = own
        .map(
          (s) => `<figure class="${s.kind}"><a href="shots/${s.file}" target="_blank"><img loading="lazy" src="shots/${s.file}" alt="${esc(s.caption)}"></a>
          <figcaption>${s.kind === "email" ? "Email · " : ""}${esc(s.caption)}${s.kind === "email" && s.to ? `<br><small>to ${esc(s.to)}</small>` : s.url ? `<br><small>${esc(s.url.replace(/^https?:\/\/[^/]+/, ""))}</small>` : ""}</figcaption></figure>`,
        )
        .join("");
      return `<article><h3>${badge(t.status)} ${esc(t.title)} <small>${secs(t.duration)}</small></h3>
        ${t.error ? `<pre class="err">${esc(t.error.slice(0, 2000))}</pre>` : ""}
        ${figs ? `<div class="grid">${figs}</div>` : ""}</article>`;
    })
    .join("");
  return `<section id="${esc(file)}"><h2>${esc(file.replace(/\.spec\.ts$/, ""))}</h2><p class="intro">${esc(intro(file))}</p>${body}</section>`;
};

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>eventvendors.lk live end-to-end test report</title>
<style>
:root{--ink:#1e1b3a;--soft:#5b5876;--line:#e3e1ee;--ok:#0e7a4f;--bad:#c0362c;--bg:#fbfaff}
body{font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;color:var(--ink);background:var(--bg);margin:0}
header,main{max-width:1180px;margin:0 auto;padding:24px 16px}
h1{margin:0 0 6px}h2{margin:36px 0 4px;border-bottom:2px solid var(--line);padding-bottom:6px}h3{font-size:1rem;margin:22px 0 8px}h3 small{color:var(--soft);font-weight:400}
.intro{color:var(--soft);white-space:pre-line}
.kpis{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0}.kpi{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 16px}.kpi b{display:block;font-size:1.4rem}
.st{display:inline-block;font-size:.75rem;font-weight:700;border-radius:999px;padding:2px 8px;margin-right:6px;vertical-align:1px}.ok{background:#e3f6ed;color:var(--ok)}.bad{background:#fde7e5;color:var(--bad)}.skip{background:#eee;color:#555}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
figure{margin:0;background:#fff;border:1px solid var(--line);border-radius:10px;overflow:hidden}figure img{display:block;width:100%;height:220px;object-fit:cover;object-position:top}
figure.email{border-color:#c9c3f2}figcaption{padding:8px 10px;font-size:.85rem}figcaption small{color:var(--soft);word-break:break-all}
pre.err{background:#fff4f3;border:1px solid #f2c6c1;border-radius:8px;padding:10px;white-space:pre-wrap;font-size:.8rem}
nav ol{columns:2;color:var(--soft)}nav a{color:inherit}
</style></head><body>
<header><h1>eventvendors.lk · live end-to-end test report</h1>
<p>Real browser, real Supabase project, real emails (Resend → Mailosaur) and PayHere sandbox payments. Run started ${esc(new Date(results.stats.startTime).toLocaleString("en-GB", { timeZone: "Asia/Colombo" }))} (Sri Lanka time), took ${secs(results.stats.duration)}.</p>
<div class="kpis"><div class="kpi"><b>${rows.length}</b>tests</div><div class="kpi"><b style="color:var(--ok)">${passed}</b>passed</div><div class="kpi"><b style="color:var(--bad)">${failed}</b>failed</div><div class="kpi"><b>${skipped}</b>skipped</div><div class="kpi"><b>${shots.filter((s) => s.kind === "page").length}</b>screenshots</div><div class="kpi"><b>${shots.filter((s) => s.kind === "email").length}</b>emails received</div></div>
<nav><ol>${files.map((f) => `<li><a href="#${esc(f)}">${esc(f.replace(/\.spec\.ts$/, ""))}</a></li>`).join("")}</ol></nav></header>
<main>${files.map(section).join("")}</main></body></html>`;

fs.writeFileSync(path.join(DIR, "index.html"), html);
console.log(`Report: ${path.join(DIR, "index.html")} (${passed} passed, ${failed} failed, ${skipped} skipped; ${shots.length} screenshots)`);
