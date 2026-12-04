// Round 2 of the reliability plan (4 Dec 2026): a list read with a fixed cap quietly stops once the shop grows
// past it (the marketing opt-outs stopped at 10,000, back-in-stock sign-ups at 2,000). Big reads go through
// readAllPages instead. This fails when shop or admin code adds a Firestore read capped at 1,000 or more.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(__dirname, "..", "..");
// Reads that may keep a big fixed cap on purpose ("file:line" → reason). Keep this short.
const ALLOWED: Record<string, string> = {};

function files(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : files(path);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("no fixed-cap Firestore reads", () => {
  it("reads big lists in pages instead of limit(1000+)", () => {
    const found: string[] = [];
    for (const file of files(ROOT)) {
      readFileSync(file, "utf8").split("\n").forEach((line, i) => {
        const where = `${file.slice(ROOT.length + 1)}:${i + 1}`;
        if (/\blimit\(\s*\d{4,}\s*\)/.test(line) && !ALLOWED[where]) found.push(`${where}: ${line.trim()}`);
      });
    }
    expect(found, "Use readAllPages (admin/readAllPages.ts) so the list never stops at a fixed number").toEqual([]);
  });
});
