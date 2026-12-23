import { describe, expect, it, vi } from "vitest";
import { fakeDb } from "./memoryDb.mjs";
import { SHOP, NOW, testKey } from "./assistantTasks.js";
import { morningNote, dayWords } from "./assistantNote.js";
import { numbersFrom } from "./assistantRules.js";
import { createAssistantActions } from "./assistantActions.js";
import { handleFromInventory } from "./assistantFromInventory.js";
import { owedBy } from "./assistantInventory.js";
import { TASKS } from "./assistantTasks.js";
import { DEEPSEEK_MODEL } from "./aiDeepseek.js";

const now = () => NOW;
const PASSED = { on: true, tests: { [testKey(DEEPSEEK_MODEL)]: Object.fromEntries(TASKS.map((_, i) => [i, "right"])) } };
const rowsOf = (stores, ledger = []) => [{ id: "stores", fields: { data: JSON.stringify(stores) } }, { id: "ledger", fields: { data: JSON.stringify(ledger) } }];
const sale = (date, over = {}) => ({ type: "Sale", paid: "pending", storeId: 7, storeName: "Corner Shelf", date, qty: 1, amountDue: 13.2, ...over });
const inventoryApp = () => ({
  readCatalog: vi.fn(async () => [
    { id: "h", title: "Harbour Light", onHand: 3, currency: "CAD", feedAt: "2026-12-01T00:00:00Z" }, { id: "n", title: "Night Walks", onHand: 5, currency: "CA$", feedAt: null },
    { id: "p", title: "Paper Moons", onHand: 8, currency: "CAD" }, { id: "old", title: "Long gone", onHand: 0, currency: "CAD", feedAt: "2026-06-01T00:00:00Z" },
  ]),
  readBookRecords: async (id) => (id === "h" ? rowsOf([{ id: 7, name: "Corner Shelf", amountOwed: 13.2 }], [sale("2026-11-20", { paid: "paid" }), sale("2026-10-02")]) : id === "n" ? rowsOf([{ id: 7, name: "corner shelf", amountOwed: 13.2 }, { id: 8, name: "Pier Shop", amountOwed: 20 }], [sale("2026-11-02"), sale("2026-12-15", { storeId: 8 })]) : []),
});
const rules = (...texts) => texts.map((text, i) => ({ id: `r${i}`, at: "2026-12-18T12:00:00Z", text }));

describe("the morning note", () => {
  it("lists what is worth doing in both apps, oldest first, with one button each", async () => {
    const db = fakeDb({ ...SHOP, "contactMessages/a": { status: "new", createdAt: "2026-12-20T15:00:00Z", name: "Ada" }, "contactMessages/b": { status: "handled", createdAt: "2026-12-01T15:00:00Z" } });
    const note = await morningNote({ db, store: inventoryApp(), now }, {});
    expect(note.items.map((i) => [i.id, i.title, i.sub])).toEqual([
      ["orders", "3 orders to send", "The oldest is from Thursday"],
      ["bookshops", "Owl & Page asks to order as a bookshop", "They can order once you approve them"],
      ["bookshop-invoices", "Dockside Books is late with an invoice", "$120, due 12 December"],
      ["goal-g1", "Count what came back", "Toronto zine fair, 15 days late"],
      ["goal-g2", "Choose the photos", "Spring catalogue, step 1 of 3"],
      ["low", "2 books are running low", "Harbour Light has 3 left, Night Walks has 5 left"],
      ["owed-0", "corner shelf owes $26.40".replace("corner shelf", "Corner Shelf"), "Owed for 81 days"],
      ["messages", "1 message is waiting", "It came on Sunday"],
      ["reviews", "2 reviews to read", "Shown on the book's page once you say so"],
      ["inventory", "Receipts to check", "In the inventory app"],
    ]);
    expect(note.items.every((i) => i.action.label && i.action.short && (i.action.tab || i.action.ask || i.action.app || i.action.goal))).toBe(true);
    expect(JSON.stringify(note)).not.toMatch(/ada/i);
    expect(note).toMatchObject({ missing: "", used: [] });
  });

  it("goes by the owner's rules and says which ones it used", async () => {
    const own = { rules: rules("Reorder a book when it drops under 10 copies", "Never put a book on sale in its first 3 months", "Remind shops after 5 days, not sooner") };
    const note = await morningNote({ db: fakeDb(SHOP), store: inventoryApp(), now }, own);
    expect(note.items.find((i) => i.id === "low").title).toBe("3 books are running low");
    expect(note.items.filter((i) => i.id.startsWith("owed")).map((i) => i.title)).toEqual(["Corner Shelf owes $26.40", "Pier Shop owes $20"]);
    expect(note.used).toEqual(["r0", "r2"]);
  });

  it("says the inventory app is missing instead of showing nothing low, and doesn't read it again within minutes", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const db = fakeDb(SHOP), down = { readCatalog: async () => { throw new Error("down"); } };
    expect(await morningNote({ db, store: down, now }, {})).toMatchObject({ missing: "inventory" });
    const store = inventoryApp();
    await morningNote({ db, store, now }, {});
    await morningNote({ db, store, now }, {});
    expect(store.readCatalog).toHaveBeenCalledTimes(1);
  });

  it("names days the way people do", () => {
    expect(["2026-12-22", "2026-12-21", "2026-12-19", "2026-12-15", "2025-12-15"].map((d) => dayWords(d, "2026-12-22"))).toEqual(["today", "yesterday", "Saturday", "15 December", "15 December 2025"]);
  });

  it("keeps what a shop owes in the book's own currency", () => {
    const lists = { stores: [{ id: 1, name: "Rue", amountOwed: 12 }, { id: 2, name: "In credit", amountOwed: -4 }], ledger: [] };
    expect(owedBy(lists, { currency: "€" })).toEqual([{ store: "Rue", amount: 12, currency: "EUR", since: "" }]);
    expect(owedBy(lists, {})[0].currency).toBe("EUR");
    expect(owedBy(lists, { currency: "US$" })[0].currency).toBe("USD");
  });
});

describe("the owner's rules", () => {
  it("reads the two numbers out of plain words, and leaves other rules alone", () => {
    expect(numbersFrom([])).toEqual({ low: 5, lowRule: "", remind: 30, remindRule: "" });
    expect(numbersFrom(rules("Tell me when we are down to 12 copies"))).toMatchObject({ low: 12, lowRule: "r0" });
    expect(numbersFrom(rules("Chase unpaid invoices after 2 weeks"))).toMatchObject({ remind: 14, remindRule: "r0", low: 5 });
    expect(numbersFrom(rules("Never discount below 20 percent", "Never put a book on sale in its first 3 months"))).toMatchObject({ lowRule: "", remindRule: "" });
  });

  it("follows one said in the chat only after a yes, and Undo takes it out again", async () => {
    const db = fakeDb(SHOP);
    const actions = createAssistantActions({ db, deleted: () => null, now });
    const change = await actions.propose({ action: "rule.add", rule: "Never put a book on sale in its first 3 months" });
    const kept = async () => (await db.collection("adminSecrets").doc("assistant").get()).data()?.rules || [];
    expect(await kept()).toEqual([]);
    await actions.apply(change.id);
    expect((await kept()).map((r) => r.text)).toEqual(["Never put a book on sale in its first 3 months"]);
    await expect(actions.propose({ action: "rule.add", rule: "never put a book on sale in its first 3 months" })).rejects.toThrow(/already follows/);
    await actions.undo(change.id);
    expect(await kept()).toEqual([]);
  });
});

describe("what both apps share", () => {
  const call = (db, body) => handleFromInventory({ op: "website", ...body }, { db, deleted: () => null, store: inventoryApp(), now });

  it("gives the inventory app the same note, rules and record", async () => {
    const db = fakeDb({ ...SHOP, "adminSecrets/assistant": PASSED });
    const { rules: [rule] } = (await call(db, { addRule: "Remind shops after 90 days" })).body;
    const { body } = await call(db, { note: true });
    expect(body.rules).toEqual([rule]);
    expect(body.note.items.some((i) => i.id.startsWith("owed"))).toBe(false);
    await call(db, { keep: { key: "k1", kind: "question", at: "2026-12-22T14:00:00Z", words: "Invoice Hollow Oak, write to ada@example.com", say: "Ready.", did: [{ summary: "Invoice for Hollow Oak", status: "waiting", rows: [{ label: "Total", from: "", to: "$40" }] }] } });
    await call(db, { keep: { key: "k1", kind: "question", at: "2026-12-22T14:00:00Z", words: "Invoice Hollow Oak, write to ada@example.com", say: "Ready.", did: [{ summary: "Invoice for Hollow Oak", status: "done", rows: [] }] } });
    const { entries } = (await call(db, { record: { words: "hollow" } })).body;
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ id: "inv-k1", from: "inventory", did: [{ status: "done" }] });
    expect(JSON.stringify(entries)).not.toContain("ada@");
    // Marked wrong over there, then taken back.
    const again = { key: "k1", kind: "question", at: "2026-12-22T14:00:00Z", words: "Invoice Hollow Oak", say: "Ready." };
    await call(db, { keep: { ...again, wrong: { at: "2026-12-22T15:00:00Z", wanted: "Use the old address" } } });
    expect((await call(db, { record: { kind: "wrong" } })).body.entries[0].wrong).toEqual({ at: "2026-12-22T15:00:00Z", wanted: "Use the old address" });
    await call(db, { keep: again });
    expect((await call(db, { record: { kind: "wrong" } })).body.entries).toEqual([]);
    expect((await call(db, { dropRule: rule.id })).body.rules).toEqual([]);
    expect((await call(db, { addRule: "  " })).status).toBe(409);
  });

  it("gives nothing while the Assistant is off", async () => {
    for (const body of [{ note: true }, { record: {} }, { addRule: "x" }]) expect((await call(fakeDb(SHOP), body)).status).toBe(409);
  });
});
