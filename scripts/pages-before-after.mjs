// Every page of the shop, before and after a change (30 December 2026, for the designer upgrade: the public website must
// look the same until the owner presses Publish). Builds the shop twice, from the commit this branch started at and from
// the code as it is now, opens each page on a computer and a phone with the live published catalog and compares pictures.
//
//   pnpm run test:pages                       against origin/main
//   PAGES_BASE=<commit> | PAGES_ONLY=home,book | PAGES_OUT=dir (default: a temporary folder) | PAGES_WORKERS=4
//   CHROMIUM_PATH=/path/to/chrome
//
// Fails when any page looks different, throws or doesn't open; each difference is saved side by side in PAGES_OUT (before
// on the left). A change that means to alter the shop is looked at there, and ALLOW_DIFFERENT=1 then only lists it.
// It reads public data only: anything that could write (a commit, analytics, a function call) is cut off.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { preview } from "vite";
import { readStorefrontData, STOREFRONT_DATA_FILE } from "./storefrontDataFile.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
const SIZES = [["computer", 1440, 900], ["phone", 390, 844]];
const out = path.resolve(process.env.PAGES_OUT || fs.mkdtempSync(path.join(os.tmpdir(), "pages-shots-")));
const work = fs.mkdtempSync(path.join(os.tmpdir(), "pages-"));
fs.mkdirSync(out, { recursive: true });

/** Reads only: the shop's own files, pictures, and Firestore's two read calls. */
const readOnly = (request, base) => {
  const url = new URL(request.url());
  if (!/^https?:$/.test(url.protocol) || url.origin === base) return true;
  if (url.hostname === "firestore.googleapis.com") return request.method() === "GET" || /:(batchGet|runQuery)$/.test(url.pathname);
  return request.method() === "GET" && ["image", "font", "stylesheet"].includes(request.resourceType());
};

const base = git("merge-base", process.env.PAGES_BASE || "origin/main", "HEAD");
const old = path.join(work, "old");
git("worktree", "add", "--detach", old, base);
let browser;
const servers = [], broken = [], different = [];
let compared = 0;
try {
  // The libraries of each side are its own: with one copy for both, a library update always looked the same (31 December 2026).
  const lock = (dir) => fs.readFileSync(path.join(dir, "pnpm-lock.yaml"), "utf8");
  if (lock(old) === lock(root)) fs.symlinkSync(fs.realpathSync(path.join(root, "node_modules")), path.join(old, "node_modules"));
  else execFileSync("pnpm", ["install", "--frozen-lockfile", "--ignore-scripts"], { cwd: old, stdio: ["ignore", "ignore", "inherit"], shell: process.platform === "win32" });
  const project = fs.readFileSync(path.join(root, "src/lib/firebaseApp.ts"), "utf8").match(/projectId:\s*"([^"]+)"/)[1];
  const data = await readStorefrontData(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents`, project);
  for (const [name, cwd] of [["before", old], ["after", root]]) {
    const dist = path.join(work, name);
    execFileSync(process.execPath, [path.join(cwd, "node_modules/vite/bin/vite.js"), "build", "--outDir", dist, "--emptyOutDir", "--logLevel", "error"], { cwd, stdio: ["ignore", "ignore", "inherit"] });
    fs.writeFileSync(path.join(dist, STOREFRONT_DATA_FILE), JSON.stringify(data));
    const server = await preview({ root: cwd, build: { outDir: dist }, preview: { port: 0, strictPort: false }, logLevel: "error" });
    servers.push({ server, base: server.resolvedUrls.local[0].replace(/\/$/, "") });
  }
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

  const wanted = (process.env.PAGES_ONLY || "").split(",").filter(Boolean);
  const books = data.books.filter((b) => b.slug);
  const pages = [["home", "/"], ["shop", "/?catalog=true"], ["collection", "/collections/publications"], ...books.slice(0, 2).map((b, i) => [`book${i + 1}`, `/books/${b.slug}`]),
    ["artists", "/artists"], ["artist", null], ...data.pages.map((p) => [`page-${p.slug}`, `/page/${p.slug}`]), ["bookshops", "/trade"], ["bag-empty", "/cart"], ["checkout-empty", "/checkout"], ["bag", "/cart", true], ["checkout", "/checkout", true],
    ["wishlist", "/wishlist"], ["account", "/account"], ["tracking", "/track"], ["missing", "/no-such-page"]].filter(([name]) => !wanted.length || wanted.includes(name));
  const now = new Date();

  // A book that can go in the bag as it is: published, in stock, no editions to choose from.
  const buyable = books.find((b) => !b.variants?.length && !b.preorder && Number(b.stockLevel) > 0);
  const look = async (site, to, width, height, withBook = false) => {
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", locale: "en-CA", timezoneId: "America/Toronto" });
    try {
      const page = await context.newPage(), errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.clock.setFixedTime(now);
      await page.route("**/*", (r) => (readOnly(r.request(), site.base) ? r.continue() : r.abort()));
      if (withBook) {
        await page.goto(`${site.base}/books/${buyable.slug}`);
        await page.locator(".fm-pdp-card button", { hasText: /ADD TO BAG/i }).first().click({ force: true });
        // The bag itself, not the drawer: the owner may have chosen a small notice instead (`cartAddAction`).
        await page.waitForFunction(() => (localStorage.getItem("fm_cart") || "[]").length > 2, null, { timeout: 10000 });
      }
      await page.goto(site.base + to);
      await page.waitForSelector("header, main", { timeout: 30000 });
      // The cookie question is in the picture of the home page; everywhere else it would only cover things.
      if (to !== "/") await page.locator("[role=dialog][aria-label='Cookie consent'] button").filter({ hasText: /reject/i }).first().click({ timeout: 5000, force: true }).catch(() => {});
      await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
      // Down and back, so photos that wait for the screen arrive; then until nothing has moved for a moment.
      await page.evaluate(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        for (let y = 0; y < document.body.scrollHeight; y += innerHeight * 0.8) { scrollTo({ top: y, behavior: "instant" }); await wait(50); }
        scrollTo({ top: 0, behavior: "instant" });
        const photos = [...document.images].filter((i) => i.currentSrc || i.getAttribute("src"));
        for (const i of photos) i.loading = "eager";
        await Promise.race([Promise.all(photos.map((i) => i.decode().catch(() => {}))), wait(8000)]);
        // The phone menu slides to the open page's link by a distance that depends on when its font arrived.
        await document.fonts.ready;
        for (const row of document.querySelectorAll("header *, nav")) if (row.scrollLeft) row.scrollLeft = 0;
        let last = "", same = 0;
        for (let i = 0; i < 40 && same < 4; i++) { await wait(120); const at = `${document.body.scrollHeight}|${document.body.innerText.length}`; same = at === last ? same + 1 : 0; last = at; }
      });
      const artist = await page.evaluate(() => [...document.querySelectorAll('main a[href*="/artists/"]')].map((a) => new URL(a.href).pathname)[0] || null);
      return { errors, artist, shot: await page.screenshot({ fullPage: true, animations: "disabled" }) };
    } finally { await context.close(); }
  };
  if (pages.some(([, to]) => to === null)) {
    const seen = await look(servers[1], "/artists", 1440, 900);
    for (const p of pages) if (p[1] === null) p[1] = seen.artist;
  }

  const jobs = pages.filter(([, to]) => to).filter(([,, withBook]) => !withBook || buyable).flatMap(([name, to, withBook]) => SIZES.map((size) => ({ name, to, withBook, size })));
  await Promise.all(Array.from({ length: Number(process.env.PAGES_WORKERS || 4) }, async () => {
    const compare = await browser.newPage();
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const { name, to, withBook, size: [tag, width, height] } = job, where = `${name} on a ${tag}`;
      try {
        let was, is, part = 1, both;
        // Looked at again before anything is said: a photo can be late once.
        for (let go = 0; go < 3 && part >= 0.0002; go++) {
          [was, is] = await Promise.all(servers.map((s) => look(s, to, width, height, withBook)));
          if (!Buffer.compare(was.shot, is.shot)) { part = 0; break; }
          ({ part, both } = await compare.evaluate(async ([x, y]) => {
            const load = async (d) => createImageBitmap(await (await fetch(`data:image/png;base64,${d}`)).blob());
            const [p, q] = [await load(x), await load(y)], w = Math.max(p.width, q.width), h = Math.max(p.height, q.height);
            const pixels = (img) => { const g = new OffscreenCanvas(w, h).getContext("2d"); g.drawImage(img, 0, 0); return g.getImageData(0, 0, w, h).data; };
            const [m, n] = [pixels(p), pixels(q)]; let off = 0;
            for (let i = 0; i < m.length; i += 4) if (Math.abs(m[i] - n[i]) + Math.abs(m[i + 1] - n[i + 1]) + Math.abs(m[i + 2] - n[i + 2]) > 24) off++;
            const c = new OffscreenCanvas(w + 20, Math.round(h / 2)), g = c.getContext("2d");
            g.drawImage(p, 0, 0, p.width / 2, p.height / 2); g.drawImage(q, w / 2 + 20, 0, q.width / 2, q.height / 2);
            const bytes = new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality: 0.8 })).arrayBuffer());
            let s = ""; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
            return { part: off / (w * h), both: btoa(s) };
          }, [was.shot.toString("base64"), is.shot.toString("base64")]));
        }
        compared++;
        for (const e of is.errors) if (!was.errors.includes(e)) broken.push(`${where}: page error: ${e}`);
        if (part < 0.0002) { if (process.env.PAGES_KEEP) fs.writeFileSync(path.join(out, `${name}-${tag}.png`), is.shot); continue; }
        fs.writeFileSync(path.join(out, `${name}-${tag}.jpg`), Buffer.from(both, "base64"));
        different.push(`${where}: ${part < 0.01 ? "under 1" : Math.round(part * 100)}% looks different`);
      } catch (e) { broken.push(`${where}: ${String(e.message).split("\n")[0]}`); }
    }
    await compare.close();
  }));
  if (!compared) broken.push("nothing was compared");
  console.log([`${compared} pages compared with ${base.slice(0, 8)}.`, different.length ? `Look different (${out}):\n- ${different.sort().join("\n- ")}` : "Every page looks the same.",
    broken.length ? `Broken:\n- ${broken.sort().join("\n- ")}` : ""].filter(Boolean).join("\n"));
} finally {
  await browser?.close();
  for (const { server } of servers) await server.close();
  git("worktree", "remove", "--force", old);
  fs.rmSync(work, { recursive: true, force: true });
}
process.exit(broken.length || (different.length && !process.env.ALLOW_DIFFERENT) ? 1 : 0);
