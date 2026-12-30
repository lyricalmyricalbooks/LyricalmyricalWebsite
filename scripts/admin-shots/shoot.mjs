#!/usr/bin/env node
// Screenshots of the real admin on made-up data (nothing reaches the live shop).
//   node scripts/admin-shots/shoot.mjs --out=/tmp/shots/admin --pages=overview,orders,catalog --sizes=desktop,phone --themes=light
// --full takes the whole page (the admin scrolls inside the window, so use --tall=3000 for a long page). --query=fail=orders shows an error screen, hold=orders a loading one, empty=orders an empty one.
// A size can be a window width (--sizes=1280,1600,1920). --squeeze resizes one open page through --sizes and lists boxes that overlap, spill or get too narrow (squeeze.js).
// --folds opens every folded section before the picture.
// --query=board=everything opens the Overview on that ready-made board (every widget there is); also visitors, money, stock, marketing, launch.
// --css=file.css lays an extra stylesheet over the admin (try a look before building it).
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchesAnswer } from "./launches.mjs";
import { gaAnswer, journeyAnswer } from "./google.mjs";
const here = dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, ...v] = a.replace(/^--/, "").split("="); return [k, v.join("=") || "true"]; }));
// One to a line, so two new pages never clash.
const ALL = [
  "overview",
  "overview/sales",
  "overview/titles",
  "overview/visitors",
  "orders",
  "orders/o1266",
  "customers",
  "inventory",
  "inventory/link",
  "catalog",
  "launches",
  "launches/glass-orchard",
  "launches/low-tide",
  "launches/salt-road",
  "discounts",
  "seo",
  "giftCards",
  "linkPage",
  "reviews",
  "messages",
  "design",
  "settings/general",
  "settings/general/details",
  "settings/general/visitors",
  "settings/general/tools",
  "settings/shipping",
  "settings/shipping/profiles",
  "settings/shipping/carrier",
  "settings/shipping/local",
  "settings/payments",
  "settings/payments/methods",
  "settings/payments/more",
  "settings/taxes",
  "settings/notifications",
  "settings/notifications/setup",
  "settings/notifications/deliveries",
].join(",");
const pages = (args.pages || ALL).split(","), sizes = (args.sizes || "desktop,phone").split(","), themes = (args.themes || "light").split(",");
const out = resolve(args.out || "/tmp/shots/admin"); mkdirSync(out, { recursive: true });
process.env.CI = "true";
const server = await createServer({ configFile: join(here, "vite.config.mjs"), server: { port: 5188, strictPort: false }, logLevel: "error" });
await server.listen();
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
const exe = process.env.CHROMIUM_PATH || "/opt/pw-browsers/chromium";
const browser = await chromium.launch({ executablePath: existsSync(exe) ? exe : undefined });
let failed = 0;
const live = existsSync(join(here, "live.json")) ? JSON.parse(readFileSync(join(here, "live.json"), "utf8")) : {};
const slugs = (live.books || []).map((b) => b.slug).slice(1);
const squeeze = args.squeeze ? readFileSync(join(here, "squeeze.js"), "utf8") : "";
for (const theme of themes) for (const size of squeeze ? sizes.slice(0, 1) : sizes) {
  const phone = size === "phone";
  const ctx = await browser.newContext({ ...(phone ? { viewport: { width: 390, height: Number(args.tall || 844) }, isMobile: true, hasTouch: true } : { viewport: { width: Number(size) || 1440, height: Number(args.tall || 900) } }), deviceScaleFactor: Number(args.dpr || 1), locale: "en-CA", timezoneId: "America/Toronto", colorScheme: theme });
  await ctx.addInitScript((t) => { try { localStorage.setItem("adminThemeReso", t); } catch { /* */ } }, theme);
  if (/board=/.test(args.query || "")) await ctx.addInitScript(() => { try { localStorage.setItem("lm:overview-widgets-open", "1"); } catch { /* */ } }); // "Your widgets" open
  const queue = [...pages];
  const one = async (name) => {
    const page = await ctx.newPage(); const errs = [];
    page.on("pageerror", (e) => errs.push(e.message));
    // Pictures and fonts may load; every call to the shop's server or Google's APIs is refused.
    await page.route("**/*", (r) => { const u = r.request().url(); return u.startsWith(base) || /^(data|blob):/.test(u) || (r.request().method() === "GET" && /firebasestorage|fonts\.(googleapis|gstatic)/.test(u)) ? r.continue() : r.abort(); });
    // Google's answers, made up (google.mjs). --query=ga=off shows the Overview before Google Analytics is connected. climb=none, climb=few, climb=fail and climb=wait: the states of Climb higher on Google.
    await page.route("**/createStripeCheckoutSession", (r) => {
      const ask = r.request().postDataJSON?.() || {};
      if (ask.action === "launches") return r.fulfill({ json: launchesAnswer(ask, args.query), headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
      const row = (key, clicks, impressions, position) => ({ key, clicks, impressions, ctr: (clicks / impressions) * 100, position });
      const daysAgo = (n) => new Date(Date.now() - n * 864e5).toISOString();
      const google = !/ga=off/.test(args.query || "");
      const json = google && ask.action === "ga4Report" ? gaAnswer(ask.range || { startDate: daysAgo(29).slice(0, 10), endDate: daysAgo(0).slice(0, 10), prevStartDate: daysAgo(59).slice(0, 10), prevEndDate: daysAgo(30).slice(0, 10) }, slugs) : google && ask.action === "bigQueryJourneys" ? journeyAnswer({ startDate: ask.startDate, endDate: ask.endDate }, slugs) : ask.action === "backups" ? { backups: [...Array(14).keys()].map((n) => ({ day: daysAgo(n).slice(0, 10), createdAt: daysAgo(n), documents: 1284 - n * 6, complete: n !== 5, downloadable: true, hasExport: true })) } : ask.action !== "searchConsole" ? { connected: false } : { connected: true, site: "example.com", report: {
        totals: { current: row("", 184, 5210, 11.4), previous: row("", 151, 4630, 12.9) },
        queries: [row("lyricalmyrical books", 68, 140, 1.2), row("photobook toronto", 31, 820, 6.1), row("risograph zine", 19, 640, 9.8), row("small press poetry canada", 14, 505, 11.3), row("signed photobook", 9, 310, 14.2), row("artist book shop", 7, 288, 16)], pages: [row("https://example.com/", 96, 1900, 5.4)] } };
      // Climb higher on Google asks with `detail`: which page each search led to, and the days before.
      const climb = /climb=(\w+)/.exec(args.query || "")?.[1];
      if (ask.detail && climb === "wait") return; // never answered
      if (ask.detail && climb === "fail") return r.fulfill({ status: 500, json: { error: "Google didn't answer." }, headers: { "access-control-allow-origin": "*" } });
      if (ask.detail && json.report) {
        const rows = [["italian photobook", 214, 6.2, 9.1, "books/un-fantastico-altrove"], ["photobook publisher toronto", 168, 9, 0, ""], ["canadian photojournalism book", 96, 12.1, 10.8, "books/the-hound"], ["tree planting photobook", 71, 8.3, 13, "books/cream-show"], ["las vegas zine", 44, 5.1, 7.2, "books/injured-zine"]].slice(0, climb === "none" ? 0 : climb === "few" ? 1 : 9);
        json.report.queries = [row("lyricalmyrical books", 68, 140, 1.2), ...rows.map(([words, seen, place]) => row(words, 2, seen, place))];
        json.report.queriesBefore = rows.filter((x) => x[3]).map(([words, seen, , was]) => row(words, 1, seen, was));
        json.report.pageWords = rows.map(([words, impressions, , , page]) => ({ page: `https://example.com/${page}`, words, clicks: 2, impressions }));
      }
      // Promote › SEO: `days` (each day of both periods), `visits` (page by day) and `inspect` (Google's list).
      const seo = /seo=(\w+)/.exec(args.query || "")?.[1], at = (p) => `https://lyricalmyricalbooks.com/${p}`, dayOf = (n) => daysAgo(n).slice(0, 10);
      if ((ask.days || ask.op === "inspect") && seo === "wait") return;
      if ((ask.days || ask.op === "inspect") && seo === "fail") return r.fulfill({ status: 500, json: { error: "Google didn't answer." }, headers: { "access-control-allow-origin": "*" } });
      if (seo === "off") return r.fulfill({ json: { connected: false }, headers: { "access-control-allow-origin": "*" } });
      if (ask.days && json.report) {
        const from = Math.round((Date.now() - Date.parse(ask.range.prevStartDate)) / 864e5), half = (from - 2) / 2;
        json.report.days = Array.from({ length: from - 2 }, (_, i) => { const now = i >= half, k = i % half; return { day: dayOf(from - i), clicks: Math.round((now ? 4.6 + (k / half) * 3.6 : 4) + 1.6 * Math.sin(i * 1.7)), impressions: Math.round((now ? 160 + (k / half) * 60 : 165) + 28 * Math.sin(i * 1.3)) }; });
        json.report.pages = [["", 96, 1900, 5.4], ["books/un-fantastico-altrove", 9, 812, 7.1], ["books/the-hound", 31, 690, 6.2], ["books/cream-show", 17, 402, 8.8], ["books/injured-zine", 12, 344, 9.5], ["books/content-unaware", 8, 288, 12]].map(([p, ...n]) => row(at(p), ...n));
        if (seo === "none") Object.assign(json.report, { days: [], pages: [], queries: [], totals: { current: { clicks: 0, impressions: 0, ctr: 0, position: 0 }, previous: { clicks: 0, impressions: 0, ctr: 0, position: 0 } } });
      }
      if (ask.op === "visits") { json.report = undefined; json.visits = ["books/the-hound", "books/cream-show"].flatMap((p, n) => Array.from({ length: 70 }, (_, i) => ({ day: dayOf(i + 3), page: at(p), clicks: (i < 36 ? 1 : 0) + (i % (3 + n) === 0 ? 1 : 0) })).filter((v) => v.clicks)); }
      if (ask.op === "inspect") { json.report = undefined; json.results = ask.urls.map((url) => (/oltre-il-tempo|archaeology/.test(url) ? { url, verdict: "NEUTRAL", coverageState: "Discovered - currently not indexed" } : { url, verdict: "PASS", coverageState: "Submitted and indexed" })); }
      // Four weeks of the link page (--query=link=on; add stats=none for one nobody has opened yet).
      if (ask.action === "linkPageAdmin") {
        const quiet = /stats=none/.test(args.query || ""), [a, b] = [live.books?.[0]?.id || "salt-road", live.books?.[1]?.id || "winter-ledger"];
        return r.fulfill({ json: { days: quiet ? [] : [...Array(28).keys()].map((n) => ({ day: daysAgo(n).slice(0, 10), visits: 9 + (n * 7) % 11, taps: 8, cards: { "top-1": 3, "products-1": 3, "link-1": 1, "signup-1": n % 2, gone: 1 - (n % 2) }, books: { [a]: 2, [b]: 1 } })) }, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
      }
      return r.fulfill({ json, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" } });
    });
    // Shippo's prices and the Assistant's monthly meter, made up.
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };
    const rate = (id, name, amount, estimatedDays) => ({ id, name, carrier: "Canada Post", amount, currency: "CAD", estimatedDays });
    await page.route("**/createShippingLabel", (r) => r.fulfill({ headers: cors, json: { shipmentId: "shot", rates: /rates=none/.test(args.query || "") ? [] : [rate("r1", "Regular Parcel", 14.82, 6), rate("r2", "Expedited Parcel", 17.35, 3), rate("r3", "Xpresspost", 24.6, 2), rate("r4", "Priority", 38.15, 1)] } }));
    const soon = new Date(Date.now() + 18e5).toISOString();
    await page.route("**/sendTestEmail", (r) => r.fulfill({ headers: cors, json: { entries: [
      { id: "q1", to: "nell@example.com", subject: "Your order LMB-1261 has shipped", kind: "shipping_confirmation", status: "pending", attempts: 2, nextAttemptAt: soon, lastError: "Gmail was busy. It will be tried again.", createdAt: null },
      { id: "q2", to: "theo.marsh@exmaple.com", subject: "Order confirmed: LMB-1262", kind: "order_confirmation", status: "failed", attempts: 8, nextAttemptAt: null, lastError: "The address doesn't exist.", createdAt: null }] } }));
    await page.route("**/shopAssistant", (r) => r.fulfill({ headers: cors, json: { on: true, changes: [], meter: { capDollars: 10, spentMicros: 3420000, requests: 214, rest: /ai=paused/.test(args.query || "") ? "cap" : "" }, test: { total: 0, done: 0, right: 0, forbidden: 0, left: [], passed: true }, wanted: true } }));
    const [hash, click] = name.split("@");
    await page.goto(`${base}/admin?${args.login ? "x=1" : "debug=true"}${args.query ? `&${args.query}` : ""}#${hash}`);
    await page.waitForSelector("main", { timeout: 90000 }).catch(() => {});
    await page.waitForTimeout(Number(args.wait || 2500));
    if (args.css) { await page.addStyleTag({ content: readFileSync(args.css, "utf8") }); await page.waitForTimeout(300); }
    if (click) { for (const c of click.split(">>")) { const k = /^(press|type):(.*)/.exec(c); /* press:Control+k, type:words */ if (k) { await (k[1] === "press" ? page.keyboard.press(k[2]) : page.keyboard.type(k[2])); await page.waitForTimeout(900); continue; } await page.getByRole("button", { name: new RegExp(c, "i") }).or(page.getByRole("tab", { name: new RegExp(c, "i") })).or(page.getByRole("menuitem", { name: new RegExp(c, "i") })).or(page.getByRole("checkbox", { name: new RegExp(c, "i") })).locator("visible=true").first().click({ timeout: 5000 }).catch((e) => errs.push(e.message.split("\n")[0])); await page.waitForTimeout(700); } }
    if (args.folds) { await page.evaluate(() => document.querySelectorAll("main details:not([open])").forEach((d) => { d.open = true; })); await page.waitForTimeout(500); }
    if (squeeze) {
      for (const w of sizes) {
        await page.setViewportSize({ width: Number(w), height: Number(args.tall || 1500) }); await page.waitForTimeout(600);
        for (const line of await page.evaluate(squeeze)) console.log(`${name} @${w}: ${line}`);
        if (args.keep) await page.screenshot({ path: join(out, `${name.replace(/[^a-z0-9]+/gi, "-")}-${w}.png`) });
      }
      if (errs.length) console.log(`${name} ERR ${errs.join(" | ").slice(0, 300)}`);
      return page.close();
    }
    const file = join(out, `${name.replace(/[^a-z0-9]+/gi, "-")}-${size}${theme === "dark" ? "-dark" : ""}.png`);
    await page.screenshot({ path: file, fullPage: args.full === "true" });
    if (args.eval) console.log(name, JSON.stringify(await page.evaluate(args.eval)).slice(0, 6000));
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(`${file}${wide > 1 ? `  sideways +${wide}` : ""}${errs.length ? `  ERR ${errs.join(" | ").slice(0, 300)}` : ""}`); failed += errs.length;
    await page.close();
  };
  await one(queue.shift()); // the first page warms Vite up, the rest go four at a time
  await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) await one(queue.shift()); }));
  await ctx.close();
}
await browser.close(); await server.close(); process.exit(failed ? 1 : 0);
