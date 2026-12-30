// The link page's counts (linkPageStats.js): what is counted, what is refused, and what the owner is told.
import { expect, test, vi } from "vitest";
import { createRequire } from "module";
const { linkPageStats } = createRequire(import.meta.url)("./linkPageStats");

const PHONE = "Mozilla/5.0 (iPhone) Instagram 300";
function desk({ page = { on: true, cards: [{ id: "link-1", kind: "link" }] }, data = [], allowed = true, admin = true, broken = false } = {}) {
  const writes = [];
  const db = { collection: (name) => ({
    doc: (id) => ({ get: async () => { if (broken) throw new Error("down"); return { exists: id !== "gone", data: () => (page ? { linkPage: page } : {}) }; }, set: async (value, how) => { writes.push([`${name}/${id}`, value, how]); } }),
    where: (field, _op, from) => ({ limit: () => ({ get: async () => ({ docs: data.filter((d) => d[field] >= from).map((d) => ({ data: () => d })) }) }) }),
  }) };
  // 03:30 UTC on the 26th is still the evening of the 25th in Toronto.
  const it = linkPageStats({ db, requireAdmin: async () => admin, hitLimit: async () => allowed, LIMITS: {}, increment: (n) => `+${n}`, now: () => Date.parse("2026-12-26T03:30:00Z"), log: { error: vi.fn() } });
  const ask = async (how, body = {}, agent = PHONE) => {
    let out; await it[how]({ body, headers: { "user-agent": agent } }, { set() {}, status: (code) => ({ json: (v) => { out = { code, ...v }; } }) });
    return out;
  };
  return { writes, ask };
}

test("counts a visit and a tap on the shop's own day", async () => {
  const d = desk();
  expect(await d.ask("hit", { kind: "visit" })).toEqual({ code: 200, ok: true, counted: true });
  expect((await d.ask("hit", { kind: "tap", card: "link-1" })).counted).toBe(true);
  expect(d.writes).toEqual([
    ["linkPageStats/2026-12-25", { day: "2026-12-25", visits: "+1" }, { merge: true }],
    ["linkPageStats/2026-12-25", { day: "2026-12-25", taps: "+1", cards: { "link-1": "+1" } }, { merge: true }],
  ]);
});

test("a tap on a book says which book, only when the shop has it and it is a books card", async () => {
  const d = desk({ page: { on: true, cards: [{ id: "products-1", kind: "products" }, { id: "link-1", kind: "link" }] } });
  for (const [card, book] of [["products-1", "hound"], ["products-1", "gone"], ["products-1", "../x"], ["link-1", "hound"]]) await d.ask("hit", { kind: "tap", card, book });
  expect(d.writes.map(([, value]) => value.books)).toEqual([{ hound: "+1" }, undefined, undefined, undefined]);
});

test("never a robot, a made-up card, a busy visitor, nonsense, or a page that is off", async () => {
  const d = desk();
  for (const [body, agent] of [[{ kind: "visit" }, "facebookexternalhit/1.1"], [{ kind: "tap", card: "made-up" }], [{ kind: "tap", card: "a.b" }], [{ kind: "tap", card: "__proto__" }], [{ kind: "sale" }], [{}]]) expect((await d.ask("hit", body, agent)).counted).toBe(false);
  expect((await desk({ allowed: false }).ask("hit", { kind: "visit" })).counted).toBe(false);
  for (const page of [null, { on: false, cards: [] }]) expect((await desk({ page }).ask("hit", { kind: "visit" })).counted).toBe(false);
  expect(await desk({ broken: true }).ask("hit", { kind: "visit" })).toMatchObject({ code: 200, counted: false });
  expect(d.writes).toEqual([]);
});

test("gives the owner, and nobody else, the last four weeks", async () => {
  const data = [{ day: "2026-11-27", visits: 5 }, { day: "2026-11-28", visits: 2 }];
  expect(await desk({ data }).ask("results")).toEqual({ code: 200, ok: true, days: [{ day: "2026-11-28", visits: 2, taps: 0, cards: {}, books: {} }] });
  expect(await desk({ data, admin: false }).ask("results")).toBeUndefined();
});
