// The screen finder: node screens/run.mjs <admin|studio|storefront> <list|find|shoot> [--out folder] [--pages a,b] [--minutes 60] [--workers 4]
//   list    what the code says there is, with nothing opened (--write saves lists/<app>.txt)
//   find    opens the practice copy, presses everything, writes map.json (every screen and how to reach it) and missed.json
//   shoot   takes the pictures of every screen in a map: computer, night and phone
// screens/compare.mjs then says what a redesign changed. How to use them together: screens/README.md.
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { codeList, papers } from "./code-list.mjs";
import { explore, indexList, stamps } from "./finder.mjs";
import { keyOf, shoot } from "./shoot.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, "..");

export async function loadApp(name) {
  const app = (await import(`./apps/${name}.mjs`)).default;
  const root = ROOT, req = createRequire(path.join(ROOT, "package.json")), ts = req("@typescript/typescript6");
  const recipes = (fs.existsSync(path.join(here, "recipes", `${name}.mjs`)) ? await import(`./recipes/${name}.mjs`) : {});
  const list = indexList(codeList({ ts, root, dirs: app.dirs, look: app.look }));
  return { app, root, req, list, papers: papers({ root, ...app.papers }), recipes: recipes.default || [], reasons: recipes.CANT_OPEN || {}, keep: recipes.KEEP || [] };
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".woff": "font/woff" };
/** Serves a built folder, falling back to the app's own page so its addresses work. */
export function serveFolder(dir, file) {
  const server = http.createServer((q, r) => {
    const p = path.join(dir, decodeURIComponent(new URL(q.url, "http://x").pathname));
    const hit = p.startsWith(dir) && fs.existsSync(p) && fs.statSync(p).isFile() ? p : /\.\w+$/.test(p) ? null : path.join(dir, file);
    if (!hit) { r.writeHead(404).end(); return; }
    r.writeHead(200, { "content-type": TYPES[path.extname(hit)] || "application/octet-stream", "cache-control": hit.endsWith(".html") ? "no-store" : "max-age=3600" });
    fs.createReadStream(hit).pipe(r);
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok({ base: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() })));
}

/** Builds the practice copy with React's development build (it knows the file and line of every piece) and opens a browser. */
export async function serve({ app, root, req }) {
  const open = { executablePath: process.env.CHROMIUM_PATH || (fs.existsSync("/opt/pw-browsers/chromium") ? "/opt/pw-browsers/chromium" : undefined) };
  process.env.CI = "true";
  process.env.NODE_ENV = "development";
  process.chdir(root);
  const vite = await import(pathToFileURL(req.resolve("vite")).href.replace(/index\.cjs$/, "dist/node/index.js"));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "screens-"));
  const file = ["vite.config.ts", "vite.config.js", "vite.config.mjs"].map((f) => path.join(root, app.viteConfig || f)).find((f) => fs.existsSync(f));
  const { config } = await vite.loadConfigFromFile({ command: "build", mode: "development" }, file, root);
  // Steps that only prepare the real website's files (fallback pages, addresses) have nothing to work on here.
  const plugins = [config.plugins].flat(Infinity).filter((p) => p && !(app.leaveOut || []).includes(p.name));
  await vite.build({ ...config, root, configFile: false, mode: "development", base: "/", logLevel: "error", plugins: [...plugins, stamps(root)], define: { ...config.define, "import.meta.env.DEV": "true" }, oxc: { jsx: { runtime: "automatic", development: true } },
    build: { outDir: dir, emptyOutDir: true, minify: false, sourcemap: false, reportCompressedSize: false, chunkSizeWarningLimit: 1e6, rolldownOptions: { input: { page: path.join(root, app.file), ...(app.fallback ? { rest: path.join(root, app.fallback) } : {}) } } } });
  const loader = await vite.createServer({ root, server: { middlewareMode: true, hmr: false, watch: null }, appType: "custom", logLevel: "error" });
  const site = await serveFolder(dir, app.fallback || app.file), origin = new URL(site.base).origin;
  const { chromium } = req("playwright");
  const browser = await chromium.launch(open);
  const ready = { ...app, kit: app.parts || app.look.kit, url: (s) => `${site.base}${app.address(s)}`, allow: (u) => u.origin === origin };
  return { load: (f) => loader.ssrLoadModule(f), browser, app: ready, close: async () => { await browser.close(); site.close(); await loader.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}

export const listFile = (name) => path.join(here, "lists", `${name}.txt`);
/** The kept list: every page, pop-up, menu, fold, question, email and printed page, one per line. */
export async function listText(one) {
  const pages = one.app.pages ? await one.app.pages(one) : [];
  return [...pages.map((p) => `page:${p}`), ...[...one.list.items, ...one.papers].filter((i) => i.kind !== "view").map((i) => (/^(email|print):/.test(i.id) ? i.id : `${i.kind}:${i.id}`))].sort().join("\n") + "\n";
}

const flag = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , name, what = "list"] = process.argv;
  const invoked = process.cwd(), out = path.resolve(invoked, flag("out", path.join(ROOT, "screens-out", name)));
  const one = await loadApp(name);
  const count = (l) => l.reduce((o, i) => ({ ...o, [i.kind]: (o[i.kind] || 0) + 1 }), {});
  if (what === "list") {
    console.log(count([...one.list.items, ...one.papers]));
    if (process.argv.includes("--write")) fs.writeFileSync(listFile(name), await listText(one)); if (flag("json")) fs.writeFileSync(path.resolve(invoked, flag("json")), JSON.stringify(one.list.items, null, 1)); process.exit(0); }
  fs.mkdirSync(out, { recursive: true });
  const live = await serve(one);
  try {
    if (what === "find") {
      const only = flag("pages")?.split(",");
      let starts = await live.app.starts(live.load);
      // Recipes go first: each takes seconds, and pressing round every page can use up all the time there is.
      starts.unshift(...one.recipes);
      const pages = new Set(starts.map((s) => s.page));
      live.app.isPage = (p) => pages.has(p);
      live.app.samePage = (a, b) => a === b || a.startsWith(`${b}/`) || (b === "overview" && !a);
      if (only) starts = starts.filter((s) => only.includes(s.page));
      const recipesOnly = process.argv.includes("--recipes");
      if (recipesOnly) starts = starts.filter((s) => s.only);
      // Running some pages again (--pages) adds to what the folder already holds instead of replacing it.
      const kept = (only || recipesOnly) && fs.existsSync(path.join(out, "map.json")) ? JSON.parse(fs.readFileSync(path.join(out, "map.json"), "utf8")).screens : [];
      const screens = [], t = Date.now();
      const whole = () => { const again = new Set(screens.map(keyOf)); return [...screens, ...kept.filter((x) => !again.has(keyOf(x)))]; };
      const save = (list) => fs.writeFileSync(path.join(out, "map.json"), JSON.stringify({ app: name, screens: list }, null, 1));
      const { covered, stats } = await explore({ browser: live.browser, app: live.app, list: one.list, starts, workers: Number(flag("workers", 4)), depth: Number(flag("depth", 4)), minutes: Number(flag("minutes", 90)), perPage: Number(flag("per-page", 6)), log: (m) => console.log(m), found: async (s) => {
        screens.push(s);
        // Kept as it goes, so a run that is cut off still leaves its map.
        if (screens.length % 20 === 0) { save(whole()); console.log(`      … ${screens.length} screens so far, ${Math.round((Date.now() - t) / 60000)} min`); }
      } });
      const all = whole();
      for (const x of all) for (const id of x.ids) covered.add(id);
      // Each one with why: its part of the page was drawn but the thing itself never opened, or it was never drawn.
      const missed = one.list.items.filter((i) => !covered.has(i.id)).map((i) => ({ ...i, why: one.reasons[i.name] || (i.in && covered.has(`${i.file}#${i.in}`)
        ? "its screen was opened, but this was not: the button needs a record in another state, sits deeper than the finder goes, or time ran out"
        : "its screen was never reached: the practice records don't bring it up, or time ran out") }));
      save(all);
      fs.writeFileSync(path.join(out, "missed.json"), JSON.stringify(missed, null, 1));
      console.log({ minutes: Math.round((Date.now() - t) / 6000) / 10, ...stats, screens: count(all), list: count(one.list.items), missed: count(missed) });
    } else if (what === "shoot") {
      const map = JSON.parse(fs.readFileSync(path.resolve(invoked, flag("map", path.join(out, "map.json"))), "utf8"));
      // Recipes are functions, so a saved map gets them back by name.
      for (const s of map.screens) { const r = one.recipes.find((x) => x.name && x.name === s.start.name); if (r) s.start = r; }
      await shoot({ ...live, list: one.list, map, out, workers: Number(flag("workers", 4)), near: process.argv.includes("--after") });
    } else throw new Error(`Don't know "${what}": list, find or shoot`);
  } finally { await live.close(); }
  process.exit(0);
}
