#!/usr/bin/env node
// Agent driver for the Lyricalmyrical shop: screenshot any page, walk a shopper's path, or run JS in a page.
// Reuses a dev server on BASE_URL (default http://localhost:5173) or starts its own Vite dev server for the run.
// It never writes to the live shop: the cookie banner is answered "Reject" (no analytics, nothing saved),
// automated browsers are never counted, and checkout is never paid.
//
//   node .claude/skills/run-lyricalmyrical/driver.mjs shot /                       desktop screenshot of the home page
//   node .claude/skills/run-lyricalmyrical/driver.mjs shot /books/<slug> --phone   phone screenshot
//   node .claude/skills/run-lyricalmyrical/driver.mjs shot /studio-fixture.html    Studio with in-memory data
//   node .claude/skills/run-lyricalmyrical/driver.mjs shot '/admin?debug=true#orders'      admin shell signed in (dev only; data reads fail)
//   node .claude/skills/run-lyricalmyrical/driver.mjs flow                         home → book → bag → checkout, a shot per step
//   node .claude/skills/run-lyricalmyrical/driver.mjs eval / 'document.title'      print a JS expression's value
//
// Flags: --phone (390×844 touch), --dark (prefers-color-scheme: dark), --full (full-page shot), --out <file>,
//        --wait <css selector>, --night (alias of --dark). Shots land in $SHOTS_DIR (default /tmp/shots).
import { chromium } from "playwright";
import { mkdirSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const unitDir = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const argv = process.argv.slice(2);
const flag = (name) => { const i = argv.indexOf(`--${name}`); if (i < 0) return false; argv.splice(i, 1); return true; };
const opt = (name) => { const i = argv.indexOf(`--${name}`); if (i < 0) return null; const v = argv[i + 1]; argv.splice(i, 2); return v; };
const phone = flag("phone");
const dark = flag("dark") || flag("night");
const full = flag("full");
const out = opt("out");
const waitFor = opt("wait");
const [cmd, ...rest] = argv;
const shotsDir = process.env.SHOTS_DIR || "/tmp/shots";
mkdirSync(shotsDir, { recursive: true });

if (!cmd || !["shot", "flow", "eval"].includes(cmd)) {
  console.log("usage: driver.mjs shot <path> | flow | eval <path> <js>  [--phone] [--dark] [--full] [--out file] [--wait css]");
  process.exit(2);
}

// --- server: reuse a running one, else start Vite in-process from the repo root --------------------------------
let base = (process.env.BASE_URL || "http://localhost:5173").replace(/\/$/, "");
let server = null;
const up = await fetch(base + "/").then((r) => r.ok).catch(() => false);
if (!up) {
  process.chdir(unitDir);
  const { createServer } = await import("vite");
  server = await createServer({ root: unitDir, server: { port: 0, strictPort: false }, logLevel: "error" });
  await server.listen();
  base = server.resolvedUrls.local[0].replace(/\/$/, "");
  console.log(`started vite dev server at ${base}`);
}

// The repo pins its own Playwright (1.64), whose browser build may not be downloaded; cloud containers ship one at
// /opt/pw-browsers/chromium that works with it. CHROMIUM_PATH wins; otherwise that one if present; else Playwright's own.
const preinstalled = "/opt/pw-browsers/chromium";
const executablePath = process.env.CHROMIUM_PATH || (existsSync(preinstalled) ? preinstalled : undefined);
const browser = await chromium.launch({ executablePath });
const context = await browser.newContext({
  ...(phone ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
            : { viewport: { width: 1440, height: 900 } }),
  colorScheme: dark ? "dark" : "light",
  locale: "en-CA",
});
// The admin's night mode is its own saved choice (localStorage adminThemeReso), not the browser's colour scheme.
if (dark) await context.addInitScript(() => { try { localStorage.setItem("adminThemeReso", "dark"); } catch {} });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error" && /failed to render|render error|Uncaught/i.test(m.text())) errors.push(m.text().slice(0, 300)); });

const slug = (p) => (p.replace(/^\/+|\/+$/g, "").replace(/[^a-z0-9]+/gi, "-") || "home") + (phone ? "-phone" : "") + (dark ? "-dark" : "");
// The first visit to a cold dev server can reload once while Vite bundles dependencies: wait for real content.
const ready = async (path) => {
  if (waitFor) return page.waitForSelector(waitFor, { timeout: 60000 });
  if (path.startsWith("/studio-fixture")) return page.waitForSelector("[data-studio-editor]", { timeout: 60000 });
  // ?debug=true (dev server only) mounts the admin as a fake signed-in owner; without it /admin is the sign-in card.
  if (path.startsWith("/admin")) return page.waitForSelector(/debug=true/.test(path) ? "main" : "button", { timeout: 60000 });
  if (path.startsWith("/books/")) return page.waitForSelector(".fm-pdp-title", { timeout: 60000 });
  return page.waitForSelector("header", { timeout: 60000 });
};
const rejectCookies = async () => {
  const dialog = page.locator("[role=dialog][aria-label='Cookie consent']");
  if (await dialog.waitFor({ timeout: 4000 }).then(() => true).catch(() => false)) {
    await dialog.locator("button").filter({ hasText: /reject/i }).first().click().catch(() => {});
    await dialog.waitFor({ state: "hidden", timeout: 5000 }).catch(() => {});
  }
};
const open = async (path) => {
  await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await ready(path);
  if (!/fixture|^\/admin/.test(path)) await rejectCookies();
  await page.waitForTimeout(1500); // images, fonts and lazy sections settle
};
const snap = async (name) => {
  const file = out && cmd === "shot" ? resolve(out) : join(shotsDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: full });
  console.log(`shot: ${file}`);
};

let failed = false;
try {
  if (cmd === "shot") {
    const path = rest[0] || "/";
    await open(path);
    await snap(slug(path));
  } else if (cmd === "eval") {
    const [path, expr] = rest;
    await open(path || "/");
    console.log(JSON.stringify(await page.evaluate(expr), null, 2));
  } else if (cmd === "flow") {
    await open("/");
    await page.waitForSelector(".fm-card-title", { timeout: 30000 });
    await snap("flow-1-home" + (phone ? "-phone" : ""));
    // Some books are sold out, coming soon or editions-only: try the first few until one goes in the bag.
    const links = await page.locator("a[href*='/books/']").evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")))].slice(0, 8));
    let added = false;
    for (const href of links) {
      await page.goto(new URL(href, base).href);
      await page.waitForSelector(".fm-pdp-title", { timeout: 30000 });
      await page.waitForTimeout(1500);
      const edition = page.locator(".fm-pdp-card select").first();
      if (await edition.count()) {
        const values = await edition.locator("option").evaluateAll((os) => os.filter((o) => o.value && !o.disabled).map((o) => o.value));
        if (!values.length) continue;
        await edition.selectOption(values[0]);
      }
      const add = page.locator(".fm-pdp-card button", { hasText: /ADD TO BAG|PRE-ORDER/i }).first();
      if (!(await add.count()) || await add.isDisabled()) continue;
      await snap("flow-2-book" + (phone ? "-phone" : ""));
      await add.click({ force: true }); // the button animates forever, so Playwright never calls it "stable"
      if (await page.waitForSelector(".fm-bag", { timeout: 8000 }).then(() => true).catch(() => false)) { added = true; break; }
    }
    if (!added) throw new Error(`none of ${links.length} books could be added to the bag`);
    await page.waitForTimeout(800);
    await snap("flow-3-bag" + (phone ? "-phone" : ""));
    const go = page.locator(".fm-bag button, .fm-bag a").filter({ hasText: /checkout/i, visible: true }).last();
    await go.click({ force: true });
    await page.waitForURL(/\/checkout/, { timeout: 20000 });
    await page.waitForSelector("form input[type=email]", { timeout: 20000 });
    await page.waitForTimeout(3000);
    await snap("flow-4-checkout" + (phone ? "-phone" : ""));
    console.log(`flow ok: ${page.url()}`);
  }
} catch (e) {
  failed = true;
  console.error(`FAILED: ${String(e.message).split("\n")[0]}`);
  await page.screenshot({ path: join(shotsDir, "failure.png") }).catch(() => {});
  console.error(`failure shot: ${join(shotsDir, "failure.png")}`);
}
if (errors.length) console.log(`page errors:\n  ${errors.join("\n  ")}`);
await browser.close();
await server?.close();
process.exit(failed || errors.length ? 1 : 0);
