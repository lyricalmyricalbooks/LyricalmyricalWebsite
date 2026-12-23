import { describe, expect, it } from "vitest";
import { fakeDb } from "./memoryDb.mjs";
import { SHOP, NOW, TASKS, testKey } from "./assistantTasks.js";
import { weekBack, soldIn, mondayOf } from "./assistantWeek.js";
import { morningNote } from "./assistantNote.js";
import { handleAssistant } from "./assistantHandler.js";
import { handleFromInventory } from "./assistantFromInventory.js";
import { DEEPSEEK_MODEL } from "./aiDeepseek.js";

const now = () => NOW; // Tuesday 22 December 2026
const PASSED = { on: true, tests: { [testKey(DEEPSEEK_MODEL)]: Object.fromEntries(TASKS.map((_, i) => [i, "right"])) } };
const hist = (rows) => [{ id: "hist", fields: { data: JSON.stringify(rows) } }, { id: "ledger", fields: { data: JSON.stringify([{ type: "Sale", date: "2026-12-16", qty: 2, amountDue: 20 }]) } }];
const app = (over = {}) => ({
  readCatalog: async () => [{ id: "h", title: "Harbour Light", onHand: 3, currency: "CAD" }],
  readBookRecords: async () => hist([{ date: "2026-12-14", chan: "Fair", qty: 5, price: 40 }, { date: "2026-12-20", chan: "Website", qty: 1, price: 40 }, { date: "2026-12-13", chan: "Fair", qty: 4, price: 40 }, { date: "2026-12-21", chan: "Fair", qty: 9, price: 40 }]), ...over,
});
const change = (id, status, createdAt = "2026-12-15T15:00:00.000Z") => ({ [`assistantChanges/${id}`]: { action: "product.update", summary: id, status, createdAt, expiresAt: "2026-12-29T15:00:00.000Z", lines: [] } });

describe("the weekly look back", () => {
  it("counts Monday to Sunday beside the week before, and says where", async () => {
    const week = await weekBack({ db: fakeDb(SHOP), store: app(), now });
    expect(week).toMatchObject({ from: "2026-12-14", to: "2026-12-20", earlier: "2026-12-07", later: "" });
    expect(week.sold).toEqual({ copies: 8, before: 4, unread: 0, books: [{ title: "Harbour Light", copies: 8, before: 4 }], places: [{ place: "Fairs and in person", copies: 5 }, { place: "Other shops", copies: 2 }, { place: "Website", copies: 1 }] });
    expect(week.next.map((n) => n.id)).toEqual(["low", "tidy"]);
    expect(mondayOf("2026-12-20")).toBe("2026-12-14");
    expect(soldIn([], "2026-12-14", "2026-12-20")).toMatchObject({ copies: 0, books: [] });
  });

  it("steps back to an earlier week, by the shop's own days, and never past last week", async () => {
    const db = fakeDb({ ...SHOP, "orders/late": { paymentStatus: "paid", createdAt: "2026-12-14T03:30:00.000Z", total: 45, items: [] } }); // still Sunday in Toronto
    const week = await weekBack({ db, store: app(), now }, "2026-12-09");
    expect(week).toMatchObject({ from: "2026-12-07", later: "2026-12-14", next: [] });
    expect((await weekBack({ db, store: app(), now }, "2027-03-01")).from).toBe("2026-12-14");
    expect((await weekBack({ db, store: app(), now }, "nonsense")).from).toBe("2026-12-14");
    const without = await weekBack({ db: fakeDb(SHOP), store: app(), now }, "2026-12-09");
    expect([week.website.orders - without.website.orders, week.website.money - without.website.money]).toEqual([1, 45]);
  });

  it("says what became of each change, and leaves out other weeks'", async () => {
    const db = fakeDb({ ...SHOP, ...change("a", "done"), ...change("b", "dismissed"), ...change("c", "undone"), ...change("d", "proposed"), ...change("old", "done", "2026-12-02T15:00:00.000Z"),
      "assistantRecord/e": { at: "2026-12-16T15:00:00.000Z", kind: "question", words: "x", costMicros: 1500, did: [{ summary: "In the inventory app", status: "done" }] } });
    const { did } = await weekBack({ db, store: app(), now });
    expect(did).toMatchObject({ asked: 1, done: 2, no: 1, undone: 1, waiting: 1, costMicros: 1500 });
    expect(did.changes.map((c) => c.summary)).not.toContain("old");
  });

  it("says the inventory app is missing instead of showing nothing sold", async () => {
    const week = await weekBack({ db: fakeDb(SHOP), store: app({ readCatalog: async () => { throw new Error("down"); } }), now });
    expect(week.sold).toBeNull();
    expect((await weekBack({ db: fakeDb(SHOP), store: app({ readBookRecords: async () => { throw new Error("down"); } }), now })).sold).toBeNull();
  });

  it("is in Monday's note only, and never in an older inventory app's", async () => {
    const monday = () => new Date("2026-12-21T14:00:00.000Z"), db = () => fakeDb({ ...SHOP, "adminSecrets/assistant": PASSED });
    expect((await morningNote({ db: db(), store: app(), now: monday }, {})).items[0]).toMatchObject({ id: "week", sub: "8 copies sold, 4 more than the week before", action: { tab: "assistant/week" } });
    expect((await morningNote({ db: db(), store: app(), now }, {})).items.some((i) => i.id === "week")).toBe(false);
    const old = await handleFromInventory({ note: true }, { db: db(), store: app(), now: monday, deleted: () => null });
    expect(old.body.note.items.some((i) => i.id === "week")).toBe(false);
  });

  it("opens only while the Assistant is on", async () => {
    const ask = (docs) => handleAssistant({ op: "week" }, { db: fakeDb({ ...SHOP, ...docs }), store: app(), now, deleted: () => null, usage: { read: async () => ({}), record: async () => {} }, allow: async () => true });
    expect((await ask({})).status).toBe(409);
    expect((await ask({ "adminSecrets/assistant": PASSED })).body.week.sold.copies).toBe(8);
  });
});
