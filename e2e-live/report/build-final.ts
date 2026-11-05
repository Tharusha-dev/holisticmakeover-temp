// The final document across several live runs: e2e-live/report-final/index.html. A suite run that
// was continued over several runs (each archived as e2e-live/report-runN, the latest still in
// e2e-live/report) is merged per test: the run where it passed (the latest such run), otherwise its
// latest real failure, otherwise its latest result, with that run's screenshots and emails. Node built-ins only:
//   node e2e-live/report/build-final.ts
import fs from "node:fs";
import path from "node:path";

const LIVE = path.join(path.dirname(new URL(import.meta.url).pathname), "..");
const OUT = path.join(LIVE, "report-final");

type Shot = { file: string; caption: string; kind: "page" | "email"; spec: string; test: string; url?: string; to?: string };
type Result = { status: string; duration: number; error?: { message?: string }; startTime?: string };
type Suite = { title: string; file: string; specs: { title: string; file: string; tests: { results: Result[] }[] }[]; suites?: Suite[] };
type Run = { name: string; dir: string; started: string; shots: Shot[]; tests: Map<string, { status: string; duration: number; error: string }> };

const runDirs = [...fs.readdirSync(LIVE).filter((d) => /^report-run\d+$/.test(d)).sort((a, b) => Number(a.slice(10)) - Number(b.slice(10))), "report"];
const runs: Run[] = [];
for (const [i, d] of runDirs.entries()) {
  const dir = path.join(LIVE, d);
  if (!fs.existsSync(path.join(dir, "results.json"))) continue;
  const res = JSON.parse(fs.readFileSync(path.join(dir, "results.json"), "utf8")) as { suites: Suite[]; stats: { startTime: string } };
  const tests = new Map<string, { status: string; duration: number; error: string }>();
  const walk = (s: Suite, prefix: string[]) => {
    for (const sp of s.specs) {
      const r = sp.tests[0]?.results.at(-1);
      if (!r) continue; // listed but not run (filtered out)
      tests.set(`${path.basename(sp.file)}::${[...prefix, sp.title].join(" › ")}`, { status: r.status, duration: r.duration, error: (r.error?.message ?? "").replace(/\u001b\[[0-9;]*m/g, "") });
    }
    for (const c of s.suites ?? []) walk(c, [...prefix, c.title]);
  };
  for (const s of res.suites) walk(s, []);
  const manifest = path.join(dir, "manifest.jsonl");
  const shots: Shot[] = fs.existsSync(manifest) ? fs.readFileSync(manifest, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  runs.push({ name: `Run ${i + 1}`, dir, started: res.stats.startTime, shots, tests });
}

// the full list of tests, in suite order, from the spec files themselves
const specFiles = fs.readdirSync(LIVE).filter((f) => /^\d\d-.*\.spec\.ts$/.test(f)).sort();
const titlesOf = (file: string) => [...fs.readFileSync(path.join(LIVE, file), "utf8").matchAll(/^\s*test\(\s*[`"](.+?)[`"],/gm)].map((m) => m[1]);
const keyFor = (file: string, title: string) => `${file}::${title}`;

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "shots"), { recursive: true });

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const secs = (ms: number) => (ms >= 60_000 ? `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s` : `${(ms / 1000).toFixed(1)} s`);
const intro = (file: string) => (fs.readFileSync(path.join(LIVE, file), "utf8").match(/\/\*\*([\s\S]*?)\*\//)?.[1] ?? "").replace(/^\s*\* ?/gm, "").trim();

type Row = { file: string; title: string; status: string; duration: number; error: string; run?: Run; shots: Shot[] };
const rows: Row[] = [];
for (const file of specFiles) {
  for (const raw of titlesOf(file)) {
    // titles built in a loop (03) expand to one test per vendor
    const titles = raw.includes("${key}") ? ["band", "venue"].map((k) => raw.replace("${key}", k)) : [raw];
    for (const title of titles) {
      const key = keyFor(file, title);
      const tried = runs.filter((r) => r.tests.has(key));
      const withStatus = (...st: string[]) => tried.filter((r) => st.includes(r.tests.get(key)!.status));
      // a pass, else a real failure (an interrupted or skipped attempt says less), else whatever ran last
      const run = withStatus("passed").at(-1) ?? withStatus("failed", "timedOut").at(-1) ?? tried.at(-1);
      const t = run?.tests.get(key);
      const shots = run ? run.shots.filter((s) => s.spec === file && s.test === title) : [];
      for (const s of shots) fs.copyFileSync(path.join(run!.dir, "shots", s.file), path.join(OUT, "shots", `${run!.name.replace(" ", "")}-${s.file}`));
      rows.push({ file, title, status: t?.status ?? "not run", duration: t?.duration ?? 0, error: t?.error ?? "", run, shots });
    }
  }
}

const count = (st: string[]) => rows.filter((r) => st.includes(r.status)).length;
const passed = count(["passed"]);
const failed = count(["failed", "timedOut"]);
const skipped = rows.length - passed - failed;
const allShots = rows.flatMap((r) => r.shots);
const badge = (st: string) =>
  `<span class="st ${st === "passed" ? "ok" : st === "failed" || st === "timedOut" ? "bad" : "skip"}">${st === "passed" ? "Passed" : st === "failed" || st === "timedOut" ? "Failed" : st === "skipped" ? "Skipped" : "Not run"}</span>`;

// what the runs found (kept by hand: the analysis behind the failures)
const findingsFile = path.join(LIVE, "report", "findings.html");
const findings = fs.existsSync(findingsFile) ? fs.readFileSync(findingsFile, "utf8") : "";

const section = (file: string) =>
  `<section id="${esc(file)}"><h2>${esc(file.replace(/\.spec\.ts$/, ""))}</h2><p class="intro">${esc(intro(file))}</p>` +
  rows
    .filter((r) => r.file === file)
    .map(
      (r) => `<article><h3>${badge(r.status)} ${esc(r.title)} <small>${r.run ? `${esc(r.run.name)} · ${secs(r.duration)}` : ""}</small></h3>
      ${r.error && r.status !== "passed" ? `<pre class="err">${esc(r.error.slice(0, 1500))}</pre>` : ""}
      ${
        r.shots.length
          ? `<div class="grid">${r.shots
              .map((s) => {
                const f = `shots/${r.run!.name.replace(" ", "")}-${s.file}`;
                return `<figure class="${s.kind}"><a href="${f}" target="_blank"><img loading="lazy" src="${f}" alt="${esc(s.caption)}"></a><figcaption>${s.kind === "email" ? "Email · " : ""}${esc(s.caption)}${s.kind === "email" && s.to ? `<br><small>to ${esc(s.to)}</small>` : s.url ? `<br><small>${esc(s.url.replace(/^https?:\/\/[^/]+/, ""))}</small>` : ""}</figcaption></figure>`;
              })
              .join("")}</div>`
          : ""
      }</article>`,
    )
    .join("") +
  `</section>`;

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>eventvendors.lk live test report</title>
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
.findings{background:#fff;border:1px solid var(--line);border-radius:12px;padding:4px 18px 12px}
table{border-collapse:collapse;width:100%;font-size:.9rem}td,th{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}
nav ol{columns:2;color:var(--soft)}nav a{color:inherit}
</style></head><body>
<header><h1>eventvendors.lk · live end-to-end test report</h1>
<p>The whole app in a real browser against the deployed Supabase project, with real emails (Resend → Mailosaur) and PayHere sandbox payments. ${runs.length} runs between ${esc(new Date(runs[0].started).toLocaleString("en-GB", { timeZone: "Asia/Colombo" }))} and ${esc(new Date(runs.at(-1)!.started).toLocaleString("en-GB", { timeZone: "Asia/Colombo" }))} (Sri Lanka time); each test is shown from the run where it passed, or its latest result.</p>
<div class="kpis"><div class="kpi"><b>${rows.length}</b>tests</div><div class="kpi"><b style="color:var(--ok)">${passed}</b>passed</div><div class="kpi"><b style="color:var(--bad)">${failed}</b>failed</div><div class="kpi"><b>${skipped}</b>skipped / not run</div><div class="kpi"><b>${allShots.filter((s) => s.kind === "page").length}</b>screenshots</div><div class="kpi"><b>${allShots.filter((s) => s.kind === "email").length}</b>emails received</div></div>
${findings ? `<div class="findings">${findings}</div>` : ""}
<nav><ol>${specFiles.map((f) => `<li><a href="#${esc(f)}">${esc(f.replace(/\.spec\.ts$/, ""))}</a></li>`).join("")}</ol></nav></header>
<main>${specFiles.map(section).join("")}</main></body></html>`;

fs.writeFileSync(path.join(OUT, "index.html"), html);
console.log(`Final report: ${path.join(OUT, "index.html")} (${passed} passed, ${failed} failed, ${skipped} skipped or not run; ${allShots.length} screenshots and emails from ${runs.length} runs)`);
