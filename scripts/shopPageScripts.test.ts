// @vitest-environment node
// What a shopper's browser downloads before a shop page works. On 2 December 2026 a "firebase" vendor chunk put the
// whole Firebase SDK (253 KB gzip) in front of every shop page; source-level import checks (shopperBundle.test.ts)
// can't see that, so this builds the real bundle (in memory) and follows each page's static imports.
import path from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "vite";
import { COPY_SCHEMA } from "../src/app/features/site/storeCopySchema";
import { beforeAll, describe, expect, it } from "vitest";

const root = path.join(import.meta.dirname, "..");
type Chunk = { type: string; fileName: string; code: string; imports: string[]; moduleIds: string[]; isEntry: boolean };
let chunks: Map<string, Chunk>;

beforeAll(async () => {
  const mode = process.env.NODE_ENV;
  process.env.NODE_ENV = "production"; // vitest sets "test", which would bundle React's development build
  try {
    const result: any = await build({ root, configFile: path.join(root, "vite.config.ts"), logLevel: "silent", build: { write: false } });
    const output: Chunk[] = [result].flat().flatMap((r: any) => r.output);
    chunks = new Map(output.filter(c => c.type === "chunk").map(c => [c.fileName, c]));
  } finally { process.env.NODE_ENV = mode; }
}, 120_000);

/** The app's entry plus these modules' chunks, and everything they import statically. */
function loadedFor(...modules: string[]): Chunk[] {
  const seen = new Set<Chunk>();
  const walk = (chunk?: Chunk) => {
    if (!chunk || seen.has(chunk)) return;
    seen.add(chunk);
    chunk.imports.forEach(name => walk(chunks.get(name)));
  };
  [...chunks.values()].filter(c => c.isEntry).forEach(walk);
  for (const file of modules) {
    const chunk = [...chunks.values()].find(c => c.moduleIds.some(id => id.endsWith(file)));
    if (!chunk) throw new Error(`${file} is in no chunk`);
    walk(chunk);
  }
  return [...seen];
}

const SHELL = ["/components/CartDrawer.tsx", "/features/site/ShopToaster.tsx", "/lib/motionFeatures.ts"];
const PAGES: [string, string[]][] = [
  ["the entry", []],
  ["home and collections", ["/components/MainSite.tsx", ...SHELL]],
  ["a book page", ["/features/site/BookDetail.tsx", ...SHELL]],
  ["a custom page", ["/features/site/PageView.tsx", ...SHELL]],
  ["an artist page", ["/features/site/ArtistPage.tsx", ...SHELL]],
];

describe("scripts a shop page loads up front", () => {
  it.each(PAGES)("%s: no Firebase SDK, no admin", (_name, modules) => {
    const ids = loadedFor(...modules).flatMap(c => c.moduleIds);
    expect(ids.length).toBeGreaterThan(20);
    expect(ids.filter(id => /[\\/]node_modules[\\/](@firebase|firebase)[\\/]/.test(id))).toEqual([]);
    expect(ids.filter(id => /[\\/]admin[\\/](api|Dashboard)\.tsx?$/.test(id))).toEqual([]);
    // The names and hints Studio shows beside each word stay in the admin (vite.config.ts › shopDataOnly).
    expect(ids.filter(id => /[\\/]storeCopySchema\.ts$/.test(id))).toEqual([]);
    expect(ids.filter(id => /[\\/]extras[\\/][^\\/]+[\\/]feature\.ts$/.test(id))).toEqual([]);
    // Headers and footers only some shops pick come with the shop's data (features/site/frameShapes.ts).
    expect(ids.filter(id => /[\\/](Header|Footer)Shapes\.tsx$|[\\/](header|footer)ShapeParts\.ts$/.test(id))).toEqual([]);
  });
  it.each(PAGES)("%s: within the download and file-count budget", (_name, modules) => {
    const loaded = loadedFor(...modules);
    const kb = loaded.reduce((sum, c) => sum + gzipSync(c.code).length, 0) / 1024;
    expect(kb).toBeLessThan(420);          // 183–369 KB when written; it was 579–622 KB with the vendor chunk
    expect(loaded.length).toBeLessThan(26); // 3–16 when written; 77–93 without grouping (crawlers give up on some)
  });
  it("ships every editable string's default, whole", () => {
    const words = JSON.stringify(Object.fromEntries(COPY_SCHEMA.flatMap(g => g.fields.map(f => [f.key, f.default]))));
    const chunk = [...chunks.values()].find(c => c.moduleIds.some(id => id.endsWith("/storeWordDefaults.ts")))!;
    // The minifier may change quotes and keys, not the words: look for each one as JavaScript would write it.
    const shipped = chunk.code.replace(/\\(["'`$])/g, "$1");
    const missing = Object.values(JSON.parse(words) as Record<string, string>).filter(w => w && !shipped.includes(JSON.stringify(w).slice(1, -1).replace(/\\"/g, '"')) && !shipped.includes(w));
    expect(missing).toEqual([]);
  });
});
