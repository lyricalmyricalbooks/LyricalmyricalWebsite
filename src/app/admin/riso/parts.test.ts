import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Screens are built from the finished parts (riso/components.tsx, riso/parts.tsx), which the inventory app draws too.
// Studio and the phone app have their own kits, so they are not counted.
const admin = join(import.meta.dirname, "..");
const code = (readdirSync(admin, { recursive: true }) as string[])
  .filter(f => /\.tsx$/.test(f) && !/\.test\.tsx$|^(studio|phone|riso)[\\/]/.test(f)).map(f => readFileSync(join(admin, f), "utf8")).join("\n");

/** What pages still draw by hand. Only ever lower these. */
const HANDMADE: [string, RegExp, number][] = [
  ["lists (DataTable)", /<table[\s>]/g, 6],
  ["pop-ups (Dialog, Drawer, useConfirm)", /role="(?:alert)?dialog"/g, 1],
  ["menus (ActionMenu)", /role="menu"/g, 1],
  ["empty pages (EmptyState)", /<(?:p|div|span|li)[^>]*>(?:No [a-z -]+ yet|Nothing here|Nothing yet)/g, 11],
];

describe("the finished parts", () => {
  it.each(HANDMADE)("has no new handmade %s", (_, what, most) => {
    const now = code.match(what)?.length ?? 0;
    expect(now, "use the part named in this test").toBeLessThanOrEqual(most);
    expect(now, "fewer now: lower the number in HANDMADE to match").toBe(most);
  });
});
