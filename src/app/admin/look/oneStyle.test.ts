// The admin is drawn by one set of sheets (look/README.md). These checks stop the old habit of adding a layer on top.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { transform } from "lightningcss";
import { describe, expect, it } from "vitest";

const admin = resolve(__dirname, "..");
const all = readdirSync(admin, { recursive: true, encoding: "utf8" }).map(f => f.replaceAll("\\", "/"));
const read = (f: string) => readFileSync(resolve(admin, f), "utf8");
const bare = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\//g, "");
const SHARED = ["one-parts", "base", "parts", "shell", "pages"], AREAS = ["orders", "books", "overview", "launches", "linkpage", "seo", "assistant"];
const LOOK = ["one-style", ...SHARED, ...AREAS].map(n => `look/${n}.css`);
const STUDIO = ["studio/studio.css", "studio/studio-look.css", "studio/studio-screen.css"];
// The phone app is its own set of screens, not a layer over these: everything in it sits under .ph (phone/README.md).
const PHONE = ["phone/phone.css"];
const EVERY = [...LOOK, ...STUDIO, ...PHONE];

describe("one style", () => {
  it("has one set of sheets, Studio's own three and the phone app's one: add to these, never a new one on top", () => {
    expect(all.filter(f => f.endsWith(".css")).sort()).toEqual([...EVERY].sort());
  });
  it("shares its first two sheets with the inventory app, byte for byte (change them in both, then these numbers)", () => {
    const mark = (f: string) => createHash("sha256").update(read(f)).digest("hex").slice(0, 16);
    expect({ style: mark("look/one-style.css"), parts: mark("look/one-parts.css") }).toEqual({ style: "86d14c69a4da9988", parts: "009dead24d45cb39" });
  });
  it("has no broken rule in any sheet", () => {
    for (const f of EVERY) expect(transform({ filename: f, code: Buffer.from(read(f)), minify: true }).warnings.map(w => `${f}: ${w.message}`)).toEqual([]);
  });
  it("uses only names that exist", () => {
    const made = new Set(EVERY.flatMap(f => [...bare(f).matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1])));
    const code = all.filter(f => /\.tsx?$/.test(f)).map(read).join("\n");
    const missing = [...LOOK, ...PHONE].flatMap(f => [...bare(f).matchAll(/var\((--[\w-]+)\)/g)].filter(m => !made.has(m[1]) && !code.includes(m[1])).map(m => `${f}: ${m[1]}`));
    expect([...new Set(missing)]).toEqual([]);
  });
  it("keeps the retired layers' names out", () => {
    for (const f of [...LOOK, ...PHONE]) expect(bare(f)).not.toMatch(/\[data-te\b|var\(--(rp-(surface|text|primary|space|font|stroke|shadow|warning|danger|success|info)|corner-|c-|cb-(paper|ink|line))/);
  });
  it("hides no words: see-through text only where it is drawn as an outline", () => {
    const hidden = [...LOOK, ...PHONE].flatMap(f => [...bare(f).matchAll(/[^{}]*\{[^{}]*(?<![-\w])color:\s*transparent[^{}]*\}/g)].filter(m => !m[0].includes("text-stroke")).map(m => `${f}: ${m[0].trim().slice(0, 60)}`));
    expect(hidden).toEqual([]);
  });
  it("takes every corner from a name", () => {
    const typed = EVERY.flatMap(f => [...bare(f).matchAll(/(?<![-\w])border(?:-[a-z]+)*-radius\s*:([^;}{]+)/g)].map(m => ({ f, value: m[1].trim() })))
      .filter(({ value }) => /[1-9]/.test(value.replace(/var\(--[\w-]+\)/g, "").replace(/!important|50%|(?<=\* )[\d.]+(?=\))/g, "")));
    expect(typed).toEqual([]);
  });
  it("defines what every page uses where every page loads it, not in one page's sheet", () => {
    const everywhere = SHARED.map(n => bare(`look/${n}.css`)).join("\n");
    for (const c of ["rp-card", "rp-btn", "rp-btn-primary", "rp-btn-secondary", "rp-badge", "rp-tile", "cu-tile", "rp-metric", "rp-pill", "rp-table", "rp-input", "rp-select", "rp-tab", "needs", "cb-tile-icon", "cb-avatar", "dc-card", "rv-card"])
      expect(everywhere, c).toMatch(new RegExp(`\\.${c}(?![\\w-])[^{}]*\\{`));
  });
  it("keeps the phone app's rules inside the phone app, so none of them reaches another page", () => {
    const flat = transform({ filename: "phone.css", code: Buffer.from(read(PHONE[0])), minify: false, targets: { chrome: 80 << 16 } }).code.toString().replace(/@keyframes [\w-]+ \{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "").replace(/@(media|supports)[^{]*\{/g, "");
    const loose = [...flat.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap(m => m[1].trim().split(/,(?![^(]*\))/)).map(s => s.trim()).filter(s => s && !/^(:where\()?\.ph(app|frame)?(?![\w-])/.test(s));
    expect(loose).toEqual([]);
  });
});
