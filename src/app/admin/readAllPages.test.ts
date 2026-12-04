import { describe, expect, it } from "vitest";
import { readAllPages } from "./readAllPages";

describe("readAllPages", () => {
  const rows = Array.from({ length: 2503 }, (_, i) => i);
  const reader = (calls: Array<number | null>) => async (after: number | null, size: number) => {
    calls.push(after);
    const start = after === null ? 0 : after + 1;
    return rows.slice(start, start + size);
  };

  it("reads every row past any single page", async () => {
    const calls: Array<number | null> = [];
    const all = await readAllPages(reader(calls), 1000);
    expect(all).toHaveLength(2503);
    expect(all.at(-1)).toBe(2502);
    expect(calls).toEqual([null, 999, 1999]);
  });

  it("reads one extra empty page when the total is an exact multiple", async () => {
    const calls: Array<number | null> = [];
    const all = await readAllPages(async (after, size) => { calls.push(after); const s = after === null ? 0 : after + 1; return rows.slice(0, 2000).slice(s, s + size); }, 1000);
    expect(all).toHaveLength(2000);
    expect(calls).toHaveLength(3);
  });

  it("returns an empty list for an empty collection", async () => {
    expect(await readAllPages(async () => [], 1000)).toEqual([]);
  });
});
