// Which checks a pull request can change (.github/CLAUDE.md). CI's `changes` job runs it on the list of changed files and
// skips the rest; GitHub counts a skipped check as passed.
//   git diff --name-status --no-renames A...B | node .github/scripts/affected.mjs     prints check=true|false lines
//   node .github/scripts/affected.mjs --all                                           everything on
//
// Careful by default. A browser check is left out only when no changed file is in its page's imports (importGraph.mjs), in
// its own script's imports, or a setting the shop is built with. The Studio checks also prove that at the end of their run:
// a source file they loaded that this list misses fails them (listCovers() below).
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { importGraph } from "./importGraph.mjs";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
// The storefront's /admin route loads the whole admin; the Studio checks open Studio on its own page, never /admin.
const ADMIN = ["src/app/admin/Dashboard.tsx"];

export const BROWSER = {
  studio_browser: { entries: ["studio-fixture.html", "index.html", "scripts/studio-e2e.mjs"], cut: ADMIN },
  studio_controls: { entries: ["studio-fixture.html", "index.html", "scripts/studio-control-audit.mjs"], cut: ADMIN, extra: ["scripts/studio-control-baseline/"] },
  storefront: { entries: ["index.html", "scripts/storefront-smoke.mjs", "scripts/speed-guard.mjs"] },
  checkout: { entries: ["index.html", "scripts/checkout-rehearsal/run.mjs"], cut: ADMIN },
};
const graphs = {};
export const graphOf = (name) => (graphs[name] ??= importGraph({ root: ROOT, alias: { "@": "src" }, entries: BROWSER[name].entries, cut: BROWSER[name].cut }));
const graphFrom = (...entries) => (graphs[entries[0]] ??= importGraph({ root: ROOT, entries }));

const under = (file, ...starts) => starts.some((s) => (s.endsWith("/") ? file.startsWith(s) : file === s));
const NOT_DRAWN = /^(functions|docs|tasks|output|\.claude|\.agents?|\.playwright-cli)\/|\.md$|\.(test|bench)\.[cm]?[jt]sx?$|^(firestore\.rules|firestore\.indexes\.json|storage\.rules)$/;

const browserHit = (name) => (f, removed) => {
  if (f.startsWith("src/app/admin/updates/")) return false; // one release note per file; the unit tests read them
  if (graphOf(name).has(f)) return true;
  if (NOT_DRAWN.test(f)) return false;
  // Packages, Vite and Firebase settings, public/ and anything nobody listed: every page is built with them.
  if (!/^(src|scripts)\//.test(f) || under(f, ...(BROWSER[name].extra || []))) return true;
  // A deleted file is no longer in anyone's imports: it counts when files beside it are.
  return removed && [...graphOf(name)].some((g) => dirname(g) === dirname(f));
};

export const CHECKS = {
  studio_browser: browserHit("studio_browser"),
  studio_controls: browserHit("studio_controls"),
  storefront: browserHit("storefront"),
  // Buys books through the real Functions and Firestore rules, so those count as well as the pages.
  checkout: (f, removed) => browserHit("checkout")(f, removed) || under(f, "firestore.rules", "scripts/checkout-rehearsal/") || (f.startsWith("functions/") && !/\.test\.[jt]s$|\.md$/.test(f)),
  rules: (f) => under(f, "firestore.rules", "storage.rules", "firebase.json", "functions/") || graphFrom("scripts/firestore-rules-emulator.mjs", "scripts/backup-rehearsal.mjs", "scripts/restore-json-backup.mjs").has(f),
  // The admin's phone app, screen by screen in a real phone-sized browser (scripts/phone-app-check.mjs).
  phone_app: (f) => !NOT_DRAWN.test(f) && under(f, "src/app/admin/phone/", "src/app/admin/Dashboard.tsx", "src/app/admin/usePhone.ts", "src/app/admin/look/one-style.css", "scripts/phone-app-check.mjs", "scripts/phone-try/", "scripts/admin-shots/", "package.json", "pnpm-lock.yaml", "vite.config.ts"),
  // Package advisories are checked on main after every merge; on a pull request only when packages change, so a new
  // advisory about a package already in use doesn't stop every open pull request.
  packages: (f) => /(^|\/)(package(-lock)?\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml|\.npmrc)$/.test(f),
};

/** `changes`: lines of `git diff --name-status --no-renames`. A changed workflow, or no list at all, runs everything. */
export function affected(changes) {
  const files = changes.map((l) => l.split("\t")).filter((l) => l.length > 1).map(([how, f]) => ({ f, removed: how.startsWith("D") }));
  const all = !files.length || files.some(({ f }) => f.startsWith(".github/") && !f.endsWith(".md"));
  return Object.fromEntries(Object.entries(CHECKS).map(([name, hit]) => [name, all || files.some(({ f, removed }) => hit(f, removed))]));
}

/** A Studio check's last step: false (and names them) when its Vite server loaded a source file the list misses. */
export function listCovers(name, server) {
  if (!server) return true;
  const loaded = [...server.environments.client.moduleGraph.idToModuleMap.values()].filter((m) => m.transformResult && m.file).map((m) => m.file);
  const missed = [...new Set(loaded)].filter((f) => f.startsWith(`${ROOT}/`) && !f.includes("/node_modules/")).map((f) => f.slice(ROOT.length + 1)).filter((f) => !graphOf(name).has(f));
  if (missed.length) console.error(`\nCI's list of files for ${name} misses:\n- ${missed.slice(0, 20).join("\n- ")}\nFix importGraph.mjs or BROWSER.${name} in .github/scripts/affected.mjs.`);
  return !missed.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const lines = process.argv.includes("--all") ? [] : readFileSync(0, "utf8").split("\n").filter(Boolean);
  for (const [name, on] of Object.entries(affected(lines))) console.log(`${name}=${on}`);
}
