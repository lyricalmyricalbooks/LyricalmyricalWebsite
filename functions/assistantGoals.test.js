import { describe, expect, it } from "vitest";
import { fakeDb } from "./memoryDb.mjs";
import { SHOP, NOW, TASKS, shop, testKey } from "./assistantTasks.js";
import { createAssistantActions } from "./assistantActions.js";
import { createJobs, planJob } from "./assistantJobs.js";
import { createGoals } from "./assistantGoals.js";
import { lasts, reprint, moneyComing } from "./assistantAhead.js";
import { inventoryTrouble, websiteTrouble, troubleItems, together } from "./assistantTrouble.js";
import { requestOf } from "./assistantAsk.js";
import { handleAssistant } from "./assistantHandler.js";
import { handleFromInventory } from "./assistantFromInventory.js";
import { DEEPSEEK_MODEL } from "./aiDeepseek.js";

const now = () => NOW, today = "2026-12-22";
const refuse = (m) => { throw new Error(m); };
const PASSED = { on: true, tests: { [testKey(DEEPSEEK_MODEL)]: Object.fromEntries(TASKS.map((_, i) => [i, "right"])) } };
const lists = (part = {}) => ["hist", "ledger", "stores"].map((id) => ({ id, fields: { data: JSON.stringify(part[id] || []) } }));
const store = (hist = []) => ({
  readCatalog: async () => [{ id: "inv-night", title: "Night Walks", price: 45, currency: "CAD", onHand: 40, unitCost: 12 }],
  readBookRecords: async () => lists({ hist: [{ date: "2026-12-05", chan: "Fair", qty: 8, price: 40 }, ...hist] }), refundsWaiting: async () => [],
});
const setUp = (docs = {}, app = store()) => {
  const db = fakeDb({ ...structuredClone(SHOP), "adminSecrets/assistant": PASSED, ...docs });
  delete db.docs["assistantGoals/g1"]; delete db.docs["assistantGoals/g2"];
  const at = { now };
  const actions = createAssistantActions({ db, deleted: () => null, now: () => at.now(), requests: { books: app.readCatalog } });
  const jobs = createJobs({ db, store: app, now: () => at.now() });
  return { db, at, actions, goals: createGoals({ db, now, refuse }), plan: (input) => planJob(input, { jobs, propose: (r, job) => actions.propose(r, "", { job }), replace: actions.replaceJob }), deps: { db, deleted: () => null, store: app, usage: { read: async () => ({}) }, allow: async () => true, now } };
};
const LAUNCH = { action: "goal.open", title: "Launch party", steps: [{ what: "Book the room", by: "2027-01-10" }, { what: "Order the wine", ask: "Draft a note to the wine shop" }] };

describe("a job kept open", () => {
  it("opens on a yes, closes with its last tick, and Undo takes each back", async () => {
    const { actions, goals } = setUp();
    const opened = await actions.propose(LAUNCH);
    expect(await goals.list()).toEqual([]);
    await actions.apply(opened.id);
    const [job] = await goals.list();
    expect(job).toMatchObject({ title: "Launch party", steps: [{ title: "Book the room", by: "2027-01-10", done: false }, { title: "Order the wine", do: { ask: "Draft a note to the wine shop" } }] });
    await expect(actions.propose(LAUNCH)).rejects.toThrow("already open");
    const ticked = await actions.propose({ action: "goal.step", jobId: job.id, done: ["s1", "s2"] });
    await actions.apply(ticked.id);
    expect(await goals.list()).toEqual([]);
    await actions.undo(ticked.id);
    expect((await goals.list())[0].steps.map((s) => s.done)).toEqual([false, false]);
    await actions.undo(opened.id);
    expect(await goals.list()).toEqual([]);
  });

  it("takes only words and days from the AI, and refuses a day that is over or isn't one", async () => {
    const { actions } = setUp();
    const wild = requestOf("keep_open", { title: "T", kind: "fair", pack: [{ id: "x", copies: 1 }], steps: [{ what: "A", do: { tab: "settings" } }] });
    expect((await actions.propose(wild)).make.data).toMatchObject({ kind: "own", pack: [], steps: [{ title: "A", do: null }] });
    await expect(actions.propose({ ...LAUNCH, steps: [{ what: "A", by: "2026-01-01" }] })).rejects.toThrow("already be late");
    await expect(actions.propose({ ...LAUNCH, steps: [{ what: "A", by: "2027-02-31" }] })).rejects.toThrow("real date");
    await expect(actions.propose({ ...LAUNCH, steps: [] })).rejects.toThrow("at least one step");
  });

  it("is ticked and stopped from the page, by the owner alone", async () => {
    const { actions, deps } = setUp();
    await actions.apply((await actions.propose(LAUNCH)).id);
    const { body } = await handleAssistant({ op: "note" }, deps);
    const id = body.goals[0].id;
    expect(body.note.items.find((i) => i.id === `goal-${id}`)).toBeUndefined(); // not due for weeks
    const ticked = await handleAssistant({ op: "goal", id, step: "s1", done: true }, deps);
    expect(ticked.body.goals[0].steps[0].done).toBe(true);
    const next = (await handleAssistant({ op: "note" }, deps)).body.note.items.find((i) => i.id === `goal-${id}`);
    expect(next).toMatchObject({ title: "Order the wine", sub: "Launch party, step 2 of 2", action: { ask: "Draft a note to the wine shop" } });
    expect((await handleAssistant({ op: "goal", id, step: "s2" }, deps)).body.goals[0].status).toBe("done");
    expect((await handleAssistant({ op: "goal", id, step: "s2", done: false }, deps)).body.goals[0].status).toBe("open");
    expect((await handleAssistant({ op: "goal", id, stop: true }, deps)).body.goals[0].status).toBe("stopped");
    expect(await handleAssistant({ op: "goal", id: "../x", step: "s1" }, deps)).toMatchObject({ status: 409 });
  });
});

describe("a fair, from packing to counting back", () => {
  const FAIR = { job: "fair", fair: "Montréal zine fair", from: "2026-12-28", to: "2026-12-29", copies: [{ id: "inv-night", copies: 20 }] };
  it("remembers what was packed, and turns a different count into a note for the inventory app", async () => {
    const { plan, actions, goals, at } = setUp({}, store([{ date: "2026-12-28", chan: "Fair", qty: 6, price: 40 }, { date: "2026-12-29", chan: "Website", qty: 3, price: 45 }]));
    await expect(plan({ job: "fair_back" })).rejects.toThrow("packing list");
    const { changes } = await plan(FAIR);
    await actions.apply(changes.find((c) => c.make?.type === "goal").id);
    expect((await goals.list())[0]).toMatchObject({ title: "Montréal zine fair", steps: [{ title: "Pack the books", by: "2026-12-27" }, { title: "Record what sold", by: "2026-12-29" }, { title: "Count what came back", by: "2026-12-31", do: { job: { job: "fair_back" } } }] });
    await expect(plan({ job: "fair_back", fair: "Montreal" })).rejects.toThrow("packing list"); // it hasn't begun
    at.now = () => new Date("2026-12-30T15:00:00Z");
    const back = await plan({ job: "fair_back", fair: "Montreal" });
    expect(back.plan).toMatchObject({ title: "Back from Montréal zine fair", rows: [{ id: "inv-night", copies: 14, sub: "20 packed, 6 sold there" }], changeIds: [] });
    const counted = await plan({ ...back.plan.input, copies: [{ id: "inv-night", copies: 12 }] });
    expect(counted.changes[0].changes[0]).toMatchObject({ label: "Stock", to: expect.stringContaining("12 of Night Walks came back from Montréal zine fair. By the packing list and the sales it should be 14, so 2 copies are missing") });
  });

  it("planned again after a yes: the newer list takes the older one's place, and Undo brings that back", async () => {
    const { plan, actions, goals } = setUp();
    const yes = async (input) => { const c = (await plan(input)).changes.find((x) => x.make?.type === "goal"); await actions.apply(c.id); return c.id; };
    await yes(FAIR);
    const second = await yes({ ...FAIR, copies: [{ id: "inv-night", copies: 9 }] });
    expect((await goals.list()).map((g) => g.id)).toEqual([`assistant-${second}`]);
    await actions.undo(second);
    expect(await goals.list()).toHaveLength(1);
  });
});

const book = (over = {}) => ({ id: "n", title: "Night Walks", onHand: 12, price: 45, currency: "CAD", unitCost: 12, shops: [], sales: [{ date: "2026-12-01", copies: 18, fair: false, money: 709, currency: "CAD" }], ...over });

describe("looking ahead", () => {
  it("says when a book runs out, and why it can't when it can't", () => {
    expect(lasts(book(), today)).toMatchObject({ aMonth: 6, runsOut: "2027-02-20", days: 60 });
    expect(lasts(book({ onHand: null }), today)).toMatchObject({ runsOut: "", note: expect.stringContaining("aren't counted") });
    expect(lasts(book({ sales: [] }), today).note).toContain("Too few");
    expect(lasts(book({ onHand: 5000 }), today).note).toContain("more than two years");
  });

  it("works out a reprint from what a copy really brought in", () => {
    expect(reprint(book(), { copies: 200, today })).toMatchObject({ cost: 2400, bringsInACopy: 39.39, paidBackAfterCopies: 61, paidBackBy: "2027-12-22", leftOverIfAllSell: 5478 });
    expect(reprint(book(), { copies: 100, cost: 1000, today })).toMatchObject({ cost: 1000, costACopy: 10, paidBackAfterCopies: 26 });
    expect(reprint(book({ unitCost: null }), { copies: 100, today }).needs).toContain("printer");
    // Sales in another currency are never added in.
    expect(reprint(book({ sales: [{ date: "2026-12-01", copies: 5, money: 100, currency: "EUR" }] }), { copies: 10, today })).toMatchObject({ bringsInACopy: 45, notes: expect.arrayContaining([expect.stringContaining("full price")]) });
    const never = reprint(book(), { copies: 10, cost: 5000, today });
    expect(never.paidBackBy).toBe("");
    expect(never.notes.join(" ")).toContain("doesn't earn back");
  });

  it("adds up what shops owe, currencies apart, with the day to remind each", () => {
    const at = (shop, owes, since, currency = "CAD") => ({ shop, owes, since, currency });
    const { shops, totals } = moneyComing([book({ shops: [at("Pier", 10, "2026-12-10"), at("Rue", 5, "", "EUR")] }), book({ id: "b", shops: [at("pier", 4.5, "2026-11-01")] })], { today });
    expect(shops[0]).toMatchObject({ shop: "Pier", owes: 14.5, since: "2026-11-01", remindNow: true });
    expect(totals).toEqual([{ currency: "CAD", amount: 14.5 }, { currency: "EUR", amount: 5 }]);
  });
});

describe("spotting trouble", () => {
  const sale = (date, copies) => ({ date, copies, fair: false, money: 0, currency: "CAD" });
  it("finds what can't be right in the inventory app, and nothing in a healthy book", () => {
    expect(inventoryTrouble([book()], today)).toEqual([]);
    const found = inventoryTrouble([book({ price: 10 }), book({ id: "m", onHand: -2 }), book({ id: "q", sales: [sale("2026-10-20", 7)] }), book({ id: "f", sales: [sale("2027-12-01", 1)] }), book({ id: "o", shops: [{ shop: "Pier", over: 2 }] })], today);
    expect(found.map((t) => t.title)).toEqual(["Night Walks sells for less than it cost", "Night Walks is at minus 2", "Night Walks stopped selling", "1 sale of Night Walks is dated in the future", "Pier sold more Night Walks than you sent"]);
  });

  it("checks the website's prices, sales, photos and codes, like with like", () => {
    const page = (over) => ({ title: "Fog", status: "published", retailPrice: 20, photos: ["a"], ...over });
    const run = (book_, over = {}) => websiteTrouble({ books: [["fog", page(book_)]], codes: [], appBooks: [{ id: "i", unitCost: 15, currency: "CAD" }], links: { fog: { _: "i" } }, now: NOW, ...over }).map((t) => t.title);
    expect(run({})).toEqual([]);
    expect(run({ retailPrice: 0 })).toEqual(["Fog has no price"]);
    expect(run({ isOnSale: true, salePrice: 12 })).toEqual(["Fog sells for less than it cost"]);
    expect(run({ retailPrice: 12 }, { appBooks: [{ id: "i", unitCost: 15, currency: "EUR" }] })).toEqual([]);
    expect(run({ isOnSale: true, salePrice: 25 })).toEqual(["The sale on Fog saves nothing"]);
    expect(run({ photos: [] })).toEqual(["Fog has no photo"]);
    expect(run({ status: "draft", retailPrice: 0, photos: [] })).toEqual([]);
    expect(run({}, { codes: [{ code: "ALL", type: "percentage", value: 60, isActive: true }, { code: "OK", type: "percentage", value: 60, isActive: true, usageLimit: 5 }] })).toEqual(["The code ALL takes 60% off and never ends"]);
  });

  it("names one thing once, and keeps the note short", () => {
    const web = [{ key: "webcost|a", about: "i", title: "A" }], app = [{ key: "cost|i|1|2", title: "A" }, { key: "cost|j|1|2", title: "J" }];
    expect(together(app, web).map((t) => t.key)).toEqual(["webcost|a", "cost|j|1|2"]);
    const many = Array.from({ length: 5 }, (_, i) => ({ key: `k${i}`, title: `T${i}`, sub: "", action: {} }));
    expect(troubleItems(many).map((i) => i.title)).toEqual(["T0", "T1", "3 more things look wrong"]);
    expect(troubleItems(many.slice(0, 3))).toHaveLength(3);
  });

  it("stops mentioning one everywhere, until it is put back", async () => {
    const { deps, db } = setUp({ "books/fog": { ...SHOP["books/fog"], photos: [] } });
    const items = async () => (await handleAssistant({ op: "note" }, deps)).body.note.items.filter((i) => i.hush);
    const [item] = await items();
    expect(item.title).toBe("Fog Zine has no photo");
    expect((await handleAssistant({ op: "hush", key: item.hush, title: item.title }, deps)).body.hushed).toMatchObject([{ title: "Fog Zine has no photo" }]);
    expect(await items()).toEqual([]);
    expect((await handleAssistant({ op: "plan", job: { job: "check" } }, deps)).body.plan.title).toBe("Nothing looks wrong");
    expect(db.docs["adminSecrets/assistant"].data.on).toBe(true);
    await handleAssistant({ op: "hush", key: item.hush, quiet: false }, deps);
    expect(await items()).toHaveLength(1);
  });
});

describe("the look-ups behind them", () => {
  it("answer from both apps' own records", async () => {
    const { reads } = await shop();
    expect((await reads.openJobs()).map((g) => g.title).sort()).toEqual(["Spring catalogue", "Toronto zine fair"]);
    expect((await reads.stockAhead({ inventoryIds: ["night"] })).books).toMatchObject([{ title: "Night Walks", runsOut: "2027-02-20" }]);
    expect(await reads.reprintSums({ inventoryId: "inv-night", copies: 200 })).toMatchObject({ cost: 2400, paidBackAfterCopies: 61 });
    expect((await reads.reprintSums({ inventoryId: "inv-night" })).error).toContain("How many");
    expect((await reads.moneyDue()).totals).toEqual([{ currency: "CAD", amount: 54 }]);
    expect((await reads.oddThings()).found).toMatchObject([{ what: expect.stringMatching(/^Salt Roads.* sells for less than it cost$/) }]);
  });

  it("reach the inventory app too, with the open jobs only once it can show them", async () => {
    const { deps, actions } = setUp({}, store());
    await actions.apply((await actions.propose({ ...LAUNCH, steps: [{ what: "Book the room" }] })).id);
    const from = (body) => handleFromInventory({ op: "website", ...body }, deps);
    expect((await from({ note: true })).body.note.items.some((i) => i.id.startsWith("goal-"))).toBe(false);
    const { body } = await from({ note: 2 });
    const item = body.note.items.find((i) => i.id.startsWith("goal-"));
    expect(item.action.goal).toEqual({ id: body.goals[0].id, step: "s1" });
    expect((await from({ goal: item.action.goal })).body.goals[0].status).toBe("done");
    expect((await from({ look: "stock_ahead", input: {} })).body.answer.books[0].title).toBe("Night Walks");
    expect((await from({ look: "open_jobs" })).body.answer).toEqual([]);
  });
});
