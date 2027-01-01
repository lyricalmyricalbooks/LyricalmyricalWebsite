#!/usr/bin/env node
// Builds the practice copy of the phone admin and uses it the way it is shown: inside a locked-down frame that may load only
// its own files. Taps through Today, a parcel, an order, a book, Settings and the assistant, and fails on any error, on
// anything asked of another address, and on a private detail of the shop's in the built files. CI's `phone-app` job runs it.
//   PHONE_SHOTS=/tmp/phone node scripts/phone-try/check.mjs
import { chromium } from "playwright";
import { build } from "vite";
import { createServer } from "node:http";
import { mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const here = import.meta.dirname, shots = resolve(process.env.PHONE_SHOTS || "phone-shots"); mkdirSync(shots, { recursive: true });
const out = resolve(process.env.PHONE_TRY || join(here, "../../node_modules/.phone-try")); process.env.PHONE_TRY = out;
await build({ configFile: join(here, "vite.config.mjs"), logLevel: "error" });
const errors = [];

// What the page may hold: made-up people, no keys, nothing too big to put on a private page.
const files = readdirSync(out, { recursive: true }).map(String).filter((f) => statSync(join(out, f)).isFile());
const size = files.reduce((t, f) => t + statSync(join(out, f)).size, 0);
for (const f of files) {
  if (f.endsWith(".map")) errors.push(`a source map was built: ${f}`);
  if (/\.(js|css|html)$/.test(f)) for (const [what, private_] of [["the shop's own email", /lyricalmyricalbooks@gmail|@lyricalmyricalbooks\.com/i], ["the shop's street", /montrose ave/i], ["a Google key", /AIza[\w-]{30}/], ["a live key", /\b[rs]k_live_\w{16,}/]]) if (private_.test(readFileSync(join(out, f), "utf8"))) errors.push(`${what} is in ${f}`);
}
if (files.length > 200 || size > 40e6) errors.push(`too big to show: ${files.length} files, ${(size / 1e6).toFixed(1)} MB`);

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const RULES = "default-src 'self' 'unsafe-inline' data: blob:; connect-src 'self'";
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (path === "/") return res.writeHead(200, { "content-type": "text/html" }).end('<!DOCTYPE html><link rel="icon" href="data:,"><style>body{margin:0}iframe{border:0;width:100vw;height:100dvh;display:block}</style><iframe sandbox="allow-scripts allow-same-origin allow-forms" src="/page/index.html"></iframe>');
  const file = path.startsWith("/page/") && files.includes(path.slice(6)) ? join(out, path.slice(6)) : "";
  if (!file) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "content-security-policy": RULES }).end(readFileSync(file));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${server.address().port}`;

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: "en-CA", timezoneId: "America/Toronto" });
const page = await ctx.newPage();
page.on("pageerror", (e) => errors.push(`error: ${e.message}`));
page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text().slice(0, 240)}`); });
page.on("request", (r) => { if (!r.url().startsWith(base) && !/^(data|blob):/.test(r.url())) errors.push(`asked for ${r.url().slice(0, 120)}`); });
await page.goto(base);
const app = page.frameLocator("iframe").frameLocator("iframe"), top = app.locator(".ph .layer:not(.rest):not([inert])"), pill = app.locator(".practice-pill.on");
const frame = () => page.frames().find((f) => f.url().includes("app.html"));
const settle = () => page.waitForTimeout(600);
const step = async (name, run) => { try { await run(); await settle(); } catch (e) { errors.push(`${name}: ${e.message.split("\n")[0]}`); } await page.screenshot({ path: join(shots, `practice-${name}.jpg`), type: "jpeg", quality: 80 }); };
const go = async (hash) => { await frame().evaluate((h) => { location.hash = h; }, hash); await settle(); await top.locator(".wait").waitFor({ state: "detached", timeout: 15000 }); };
const says = async (words) => { await top.getByText(words).first().waitFor({ timeout: 10000 }); };

await step("start", async () => { await app.getByRole("button", { name: "Start" }).tap({ timeout: 60000 }); await says("to pack"); });
await step("pack", async () => {
  await go("#m/pack");
  const who = await top.locator("h1").innerText(), right = top.getByRole("button", { name: "The address is right" });
  if (await right.count()) { await right.tap(); await settle(); }
  for (const b of await top.locator(".pick").all()) await b.tap();
  await top.getByRole("button", { name: "It's packed" }).tap();
  const slide = top.locator(".slide"); await slide.waitFor({ timeout: 10000 });
  if (!await top.locator(".pick[aria-pressed=true]").count()) await top.locator(".pick").first().tap();
  await settle();
  const s = await slide.boundingBox(), y = s.y + s.height / 2;
  await page.mouse.move(s.x + 30, y); await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(s.x + 30 + (s.width - 40) * i / 12, y);
  await page.mouse.up();
  await pill.getByText(/practice/i).waitFor({ timeout: 8000 });
  if (await top.locator("h1").innerText() === who) throw new Error(`${who} is still on the screen after paying`);
});
await step("order", async () => { await go("#orders"); await top.locator(".list .row").nth(1).tap(); await settle(); if (!/#orders\/./.test(frame().url())) throw new Error("tapping an order didn't open it"); });
await step("back", async () => { await frame().evaluate(() => history.back()); await top.locator(".seg").first().waitFor({ timeout: 8000 }); });
await step("book", async () => {
  await go("#catalog/book/the-hound"); await says("The Hound");
  if (!await top.locator("img").first().evaluate((i) => i.complete && i.naturalWidth > 0)) throw new Error("its cover didn't load");
});
await step("settings", async () => { await go("#settings/general"); await says("The shop is open"); });
await step("assistant", async () => {
  await go("#assistant");
  await top.getByLabel("Ask the assistant").last().fill("What sold best this week?"); await top.getByRole("button", { name: "Send", exact: true }).tap();
  await frame().waitForFunction(() => { const chat = document.querySelector(".ph .layer:not(.rest) .chat"); return chat && !chat.querySelector(".dots3") && chat.innerText.length > 80; }, null, { timeout: 15000 });
});
await browser.close(); server.close();
console.log(errors.length ? `✗ the practice copy\n${[...new Set(errors)].map((e) => `    ${e}`).join("\n")}` : `The practice copy works in its frame: ${files.length} files, ${(size / 1e6).toFixed(1)} MB.`);
process.exit(errors.length ? 1 : 0);
