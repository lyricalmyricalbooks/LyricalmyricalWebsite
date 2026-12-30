#!/usr/bin/env node
// How long each admin page takes to open with a busy shop's records (seed.js ?big=1), on the production build.
//   NODE_ENV=production npx vite build --config scripts/admin-shots/build.config.mjs
//   node scripts/admin-shots/perf.mjs [--pages=orders,catalog] [--runs=3] [--cpu=4] [--phone] [--small] [--dist=dir] [--profile=orders] [--lag=150] [--reads]
// Prints, per page: ms from the click until the page stops changing, ms the page was frozen (long tasks), the longest
// freeze, how many elements it drew, and the cost of adding one element. --cpu=4 slows the machine down to a plain laptop.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { extname, join, resolve } from "node:path";
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, "").split("="); return [k, v.join("=") || "true"]; }));
const dist = resolve(args.dist || process.env.PERF_DIST || join(import.meta.dirname, "../../node_modules/.admin-perf"));
const pages = (args.pages || "orders,orders/o1266,customers,inventory,catalog,discounts,giftCards,linkPage,reviews,messages,design,settings/general,settings/shipping,settings/notifications,overview,overview/sales,overview/titles,overview/visitors").split(",");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".png": "image/png" };
const server = createServer((req, res) => {
  const path = join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname));
  const file = path.startsWith(dist) && existsSync(path) && statSync(path).isFile() ? path : join(dist, "index.html");
  res.setHeader("content-type", types[extname(file)] || "application/octet-stream");
  res.setHeader("content-encoding", "gzip"); res.end(gzipSync(readFileSync(file)));
}).listen(0);
await new Promise((r) => server.once("listening", r));
const base = `http://localhost:${server.address().port}`;
const exe = process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ executablePath: existsSync(exe) ? exe : undefined });
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

/** Do `start` in the page, then wait until 900 ms pass with no change and no long task. */
const settle = (page, hash) => page.evaluate((hash) => new Promise((done) => {
  const t0 = performance.now(); let last = t0, frozen = 0, longest = 0;
  const tasks = new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.startTime + e.duration < t0) return; frozen += e.duration - 50; longest = Math.max(longest, e.duration); last = Math.max(last, e.startTime + e.duration); }));
  tasks.observe({ entryTypes: ["longtask"] });
  const dom = new MutationObserver(() => { last = performance.now(); });
  dom.observe(document.body, { childList: true, subtree: true });
  if (hash) location.hash = hash;
  const tick = () => { const now = performance.now(); if (now - last > 900 || now - t0 > 30000) { tasks.disconnect(); dom.disconnect(); done({ ms: last - t0, frozen, longest, nodes: document.querySelectorAll("*").length }); } else setTimeout(tick, 50); };
  setTimeout(tick, 100);
}), hash);
const addOne = (page) => page.evaluate(() => {
  const main = document.querySelector("main") || document.body; const t = performance.now();
  for (let i = 0; i < 10; i++) { const el = document.createElement("i"); main.append(el); void el.offsetWidth; el.remove(); void main.offsetWidth; }
  return (performance.now() - t) / 20;
});

const rows = {};
for (let run = 0; run < Number(args.runs || 3); run++) {
  const ctx = await browser.newContext({ viewport: args.phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, isMobile: !!args.phone, hasTouch: !!args.phone, locale: "en-CA", timezoneId: "America/Toronto" });
  const page = await ctx.newPage(); const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.route("**/*", (r) => (r.request().url().startsWith(base) || /^(data|blob):/.test(r.request().url()) ? r.continue() : r.abort()));
  const cdp = await ctx.newCDPSession(page); 
  // Elements the browser restyles when one is added: the same on a fast or slow machine, so the best check of a stylesheet.
  const restyled = async () => {
    let count = 0; const events = []; const on = (e) => events.push(...e.value);
    cdp.on("Tracing.dataCollected", on);
    await cdp.send("Tracing.start", { categories: "devtools.timeline,blink.user_timing", transferMode: "ReportEvents" });
    await page.evaluate(() => { void document.body.offsetWidth; const m = document.querySelector("main") || document.body; const el = document.createElement("i"); performance.mark("one-in"); m.append(el); void el.offsetWidth; performance.mark("one-out"); el.remove(); });
    const done = new Promise((r) => cdp.once("Tracing.tracingComplete", r)); await cdp.send("Tracing.end"); await done; cdp.off("Tracing.dataCollected", on);
    const at = (n) => events.find((e) => e.name === n)?.ts; const a = at("one-in"), b = at("one-out");
    if (a && b) for (const e of events) if (e.name === "UpdateLayoutTree" && e.ts >= a && e.ts <= b) count += e.args?.elementCount || 0;
    return a && b ? count : -1;
  };
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: Number(args.cpu || 4) });
  const t = Date.now();
  await page.goto(`${base}/admin?debug=true${args.small ? "" : "&big=1"}&lag=${Number(args.lag || 5)}#design`, { waitUntil: "commit" });
  await page.waitForSelector("main"); const first = Date.now() - t;
  const boot = await settle(page);
  if (args.reads && run === 0) console.log("first open", JSON.stringify(await page.evaluate(() => globalThis.__reads.splice(0))));
  (rows["first open (Design)"] ||= []).push({ ...boot, ms: first + boot.ms, one: await addOne(page), restyled: await restyled() });
  for (const name of pages) {
    const profile = args.profile === name && run === 0;
    if (profile) { await cdp.send("Profiler.enable"); await cdp.send("Profiler.start"); }
    const r = await settle(page, name);
    if (profile) { const { profile: p } = await cdp.send("Profiler.stop"); writeFileSync(args.out || "/tmp/admin.cpuprofile", JSON.stringify(p)); }
    if (args.reads && run === 0) console.log(name, JSON.stringify(await page.evaluate(() => globalThis.__reads.splice(0)))); // what it asked the database for
    (rows[name] ||= []).push({ ...r, one: await addOne(page), restyled: await restyled() });
  }
  if (errs.length) console.log("ERR", [...new Set(errs)].slice(0, 3).join(" | "));
  await ctx.close();
}
const f = (rs, k, d = 0) => median(rs.map((r) => r[k])).toFixed(d);
console.table(Object.fromEntries(Object.entries(rows).map(([k, rs]) => [k, { ms: +f(rs, "ms"), frozen: +f(rs, "frozen"), longest: +f(rs, "longest"), elements: +f(rs, "nodes"), "add one": +f(rs, "one", 1), restyled: +f(rs, "restyled") }])));
await browser.close(); server.close();
