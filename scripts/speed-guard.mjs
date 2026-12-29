// Speed guard: serves the built `dist/` (vite preview, live published catalog, public reads only) and times how long a
// shopper on a phone waits for the main content of Home and a book page. Each page is loaded three times and only
// the fastest load counts, and the ceilings sit about twice above normal (Home ~0.5 s, book page ~1.8 s under the same
// throttling, Dec 2026), so a slow CI machine or one bad network moment never fails a good update; a page that really
// got much slower does. CI job `storefront-smoke` runs it after the click-through.
//
//   pnpm exec vite build && node scripts/speed-guard.mjs
//   CHROMIUM_PATH=/path/to/chrome …   (use an installed Chromium)
//
// It writes nothing: no cookie answer, no cart, and automated browsers are never counted (trackingGuard).
import { chromium } from "playwright";
import { preview } from "vite";

const RUNS = 3;
// Largest contentful paint ceilings in ms on a phone with a 4× slower processor.
const CEILINGS = { home: 1500, book: 4000 };

const server = await preview({ preview: { port: 0, strictPort: false }, logLevel: "error" });
const base = server.resolvedUrls.local[0].replace(/\/$/, "");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

async function lcp(path) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: "en-CA" });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript(() => {
    window.__lcp = 0;
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; })
      .observe({ type: "largest-contentful-paint", buffered: true });
  });
  try {
    await page.goto(base + path, { waitUntil: "load", timeout: 45000 });
    await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(1000);
    return Math.round(await page.evaluate(() => window.__lcp));
  } finally { await ctx.close(); }
}

async function firstBook() {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  try {
    await page.goto(`${base}/`);
    await page.waitForSelector("a[href*='/books/']", { timeout: 30000 });
    return new URL(await page.locator("a[href*='/books/']").first().getAttribute("href"), base).pathname;
  } finally { await ctx.close(); }
}

const failures = [];
const pages = [["home", "/"], ["book", await firstBook()]];
for (const [name, path] of pages) {
  const times = [];
  for (let i = 0; i < RUNS; i++) times.push(await lcp(path));
  const best = Math.min(...times.filter((t) => t > 0));
  const ok = Number.isFinite(best) && best <= CEILINGS[name];
  console.log(`${ok ? "✓" : "✗"} ${name} ${path}: fastest ${best} ms of ${times.join(", ")} (ceiling ${CEILINGS[name]} ms)`);
  if (!ok) failures.push(`${name} page took ${best} ms on a phone, over its ${CEILINGS[name]} ms ceiling`);
}

await browser.close();
await server.close();
if (failures.length) {
  console.log(`\n${failures.join("\n")}\nThe shop got much slower on phones. Compare with main to find the change that did it.`);
  process.exit(1);
}
