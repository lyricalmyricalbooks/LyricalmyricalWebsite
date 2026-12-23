import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// `.box:has(.part) *` makes the browser restyle the whole page each time any element is added (6 to 15 ms, measured
// 23 December 2026). Name what the rule is for: `.box:has(.part) .label`.
const ADMIN = join(process.cwd(), "src/app/admin");
const sheets = readdirSync(ADMIN, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".css"));

/** Selectors with `:has()` whose last part names no element, class or id. */
export function slowSelectors(css: string): string[] {
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...plain.matchAll(/([^{};]*):has\(([^{};]*)\{/g)]
    .map((m) => m[0].slice(0, -1).trim())
    .filter((sel) => /\)[^,]*[\s>+~](\*|:(?!is\(|where\()[\w-]+(\([^()]*\))?)+$/.test(sel));
}

describe("admin style rules", () => {
  it("spots a rule that ends in anything", () => {
    expect(slowSelectors(".a:has(.b) * { color: red; } .a:has(> :nth-child(3)) > :last-child { color: red; }")).toHaveLength(2);
    expect(slowSelectors(".a:has(.b) .c { color: red; } .a:has(.b) > .c:last-child { color: red; } .a > :last-child { color: red; }")).toEqual([]);
  });
  it.each(sheets)("%s has none", (file) => {
    expect(slowSelectors(readFileSync(join(ADMIN, file), "utf8"))).toEqual([]);
  });
});
