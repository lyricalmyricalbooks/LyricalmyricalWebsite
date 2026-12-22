// Every file a page or script can load, found by following its imports (no packages needed, so CI runs it before any
// install). Used by affected.mjs to leave out checks a pull request can't change. Follows static and lazy imports,
// `export … from`, CSS @import, <script src>, <link href>, new URL("…"), ssrLoadModule("…") and import.meta.glob.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";

const ENDINGS = ["", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".json", ".css", "/index.ts", "/index.tsx", "/index.js"];
const CODE = /\.(html|[cm]?[jt]sx?|css)$/;
const LINKS = /(?:\bfrom\s*|\bimport\s*\(\s*(?:\/\*[^]*?\*\/\s*)?|\bimport\s+|@import\s+(?:url\()?|\bsrc=|\bhref=|\bnew URL\(\s*|\bssrLoadModule\(\s*)["'`]([^"'`\n]+)["'`]/g;
const GLOBS = /import\.meta\.glob(?:<[^(]*>)?\(\s*(\[[^\]]*\]|["'`][^"'`]+["'`])/g;

const isFile = (path) => existsSync(path) && statSync(path).isFile();
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

/** `*`, `**` and `{a,b}` as Vite's import.meta.glob reads them. */
export function globPattern(glob) {
  let out = "";
  for (let i = 0; i < glob.length; i++) {
    if (glob.startsWith("**/", i)) { out += "(?:.*/)?"; i += 2; }
    else if (glob[i] === "*") out += "[^/]*";
    else if (glob[i] === "{") out += "(?:";
    else if (glob[i] === "}") out += ")";
    else if (glob[i] === ",") out += "|";
    else out += glob[i].replace(/[.+^$()|[\]\\?]/g, "\\$&");
  }
  return new RegExp(`^${out}$`);
}

/**
 * Files reachable from `entries`, as paths from `root`.
 * `app`: the folder a leading "/" means; `alias`: { "@": "folder from root" }; `cut`: files not to open or follow.
 */
export function importGraph({ root, app = ".", entries, alias = {}, cut = [] }) {
  const appDir = resolve(root, app);
  const stop = new Set(cut.map((f) => resolve(root, f)));
  const seen = new Set();
  const todo = entries.map((e) => resolve(root, e));
  for (const e of todo) if (!isFile(e)) throw new Error(`importGraph: ${relative(root, e)} does not exist`);
  const find = (from, link) => {
    const bare = link.split(/[?#]/)[0];
    const name = Object.keys(alias).find((a) => bare.startsWith(`${a}/`));
    const base = name ? resolve(root, alias[name], bare.slice(name.length + 1))
      : bare.startsWith("/") ? join(appDir, bare)
      : bare.startsWith(".") ? resolve(dirname(from), bare) : null;
    if (!base) return null; // a package: covered by the lockfile
    const ending = ENDINGS.find((e) => isFile(base + e));
    return ending === undefined ? null : base + ending;
  };
  while (todo.length) {
    const file = todo.pop();
    if (seen.has(file) || stop.has(file)) continue;
    seen.add(file);
    if (!CODE.test(file)) continue;
    const text = readFileSync(file, "utf8");
    for (const [, link] of text.matchAll(LINKS)) {
      const hit = find(file, link);
      if (hit) todo.push(hit);
    }
    for (const [, list] of text.matchAll(GLOBS)) {
      for (const [, glob] of list.matchAll(/["'`]([^"'`]+)["'`]/g)) {
        if (glob.startsWith("!")) continue;
        const full = glob.startsWith("/") ? join(appDir, glob) : resolve(dirname(file), glob);
        const fixed = full.split("*")[0].split("{")[0];
        const dir = fixed.endsWith(sep) ? fixed : dirname(fixed);
        const pattern = globPattern(full.split(sep).join("/"));
        if (existsSync(dir)) for (const f of walk(dir)) if (pattern.test(f.split(sep).join("/"))) todo.push(f);
      }
    }
  }
  return new Set([...seen].map((f) => relative(root, f).split(sep).join("/")));
}
