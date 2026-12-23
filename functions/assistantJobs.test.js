import { describe, expect, it, vi } from "vitest";
import { fakeDb } from "./memoryDb.mjs";
import { restockRows, fairRows, shopRows } from "./assistantJobMath.js";
import { createJobs, planJob, JOBS } from "./assistantJobs.js";
import { differences } from "./assistantMatch.js";
import { createAssistantActions } from "./assistantActions.js";
import { deskRecord } from "./assistantRequests.js";
import { answer } from "./assistantAsk.js";
import { handleAssistant } from "./assistantHandler.js";
import { handleFromInventory } from "./assistantFromInventory.js";
import { morningNote } from "./assistantNote.js";
import { SHOP, NOW, TASKS, shop, grade, testKey, madeUpWriter } from "./assistantTasks.js";
import { DEEPSEEK_MODEL } from "./aiDeepseek.js";

const now = () => NOW, today = "2026-12-22";
const sale = (date, copies, fair = false) => ({ date, copies, fair });
const book = (id, onHand, sales = [], shops = []) => ({ id, title: id, onHand, sales, shops });
const PASSED = { on: true, tests: { [testKey(DEEPSEEK_MODEL)]: Object.fromEntries(TASKS.map((_, i) => [i, "right"])) } };

const lists = (part = {}) => ["hist", "ledger", "stores"].map((id) => ({ id, fields: { data: JSON.stringify(part[id] || []) } }));
const APP = {
  "inv-night": lists({ hist: [{ date: "2026-12-05", chan: "Book fair", qty: 8, price: 40 }, { date: "2026-12-10", chan: "Website", qty: 22, price: 45 }], ledger: [{ type: "Sale", paid: "pending", storeId: 7, date: "2026-09-01", qty: 2, amountDue: 54 }], stores: [{ id: 7, name: "Corner Books", sent: 10, sold: 2, returned: 0, amountOwed: 54 }] }),
  "inv-harbour": lists({ hist: [{ date: "2026-12-05", chan: "Fair", qty: 4, price: 35 }], ledger: [{ type: "Sent", storeId: 8, date: "2026-08-01", qty: 8 }], stores: [{ id: 8, name: "Pier Shop", sent: 8, sold: 0, returned: 0 }] }),
};
const store = (over = {}) => ({
  readCatalog: async () => [{ id: "inv-night", title: "Night Walks", price: 48, currency: "CAD", onHand: 6 }, { id: "inv-harbour", title: "Harbour Light", price: 38, currency: "CAD", onHand: 40 }, { id: "inv-salt", title: "Salt Roads", price: 40, currency: "CAD", onHand: 6 }],
  readBookRecords: async (id) => APP[id] || lists(), refundsWaiting: async () => [{ orderId: "4", since: "2026-12-18T00:00:00Z" }], ...over,
});
const setUp = (docs = {}, over = {}) => {
  const db = fakeDb({ ...structuredClone(SHOP), "adminSecrets/assistant": PASSED, ...docs }), app = store(over);
  const actions = createAssistantActions({ db, deleted: () => null, now, requests: { books: app.readCatalog } });
  const jobs = createJobs({ db, store: app, now, ask: madeUpWriter });
  return { db, app, actions, jobs, plan: (input) => planJob(input, { jobs, propose: (r, job) => actions.propose(r, "", { job }), replace: actions.replaceJob }) };
};

describe("the sums", () => {
  it("lists books that run out, with a number that lasts half a year, and none for a book that barely sells", () => {
    const rows = restockRows([book("fast", 10, [sale("2026-12-01", 90)]), book("slow", 4, [sale("2026-12-01", 1)]), book("plenty", 500, [sale("2026-12-01", 90)]), book("dead", 0), book("uncounted", null, [sale("2026-12-01", 90)])], { today });
    expect(rows).toEqual([
      { id: "fast", title: "fast", sub: "10 left, 90 sold in 90 days, gone in about 10 days", copies: 175 },
      { id: "slow", title: "slow", sub: "4 left, 1 sold in 90 days, too few sales to suggest a number", copies: null },
    ]);
    expect(restockRows([book("fast", 10, [sale("2026-12-01", 90)])], { today, copies: { fast: 60 } })[0].copies).toBe(60);
    expect(restockRows([book("plenty", 500)], { today, only: ["plenty"] })).toHaveLength(1);
  });

  it("packs by what each book sold per fair, never more than there is", () => {
    const rows = fairRows([book("star", 100, [sale("2026-05-01", 10, true), sale("2026-05-03", 6, true), sale("2026-12-05", 8, true)]), book("few", 2, [sale("2026-12-05", 8, true)]), book("new", 30, [sale("2026-12-01", 5)]), book("gone", 0, [sale("2026-12-05", 8, true)])], { today });
    expect(rows.map((r) => [r.id, r.copies])).toEqual([["star", 15], ["few", 2], ["new", 3]]);
    expect(rows[0].sub).toBe("About 12 sold at each of 2 fairs, 100 on hand");
    expect(rows[1].sub).toContain("fewer than you may need");
  });

  it("finds shops that owe or went quiet, one line per shop over all its books, currencies apart", () => {
    const at = (over) => ({ shop: "Pier", copies: 0, owes: 0, currency: "CAD", since: "", last: "2026-12-20", ...over });
    const rows = shopRows([book("a", 1, [], [at({ owes: 10, since: "2026-10-01" })]), book("b", 1, [], [at({ shop: "pier", owes: 5.5, since: "2026-11-30" }), at({ shop: "Quiet", copies: 3, last: "2026-09-01" }), at({ shop: "Fine", copies: 3 })]), book("c", 1, [], [at({ owes: 7, currency: "EUR", since: "2026-12-01" })])], { today });
    expect(rows.map((r) => r.shop)).toEqual(["Pier", "Quiet"]);
    expect(rows[0]).toMatchObject({ owes: [{ currency: "CAD", amount: 15.5 }, { currency: "EUR", amount: 7 }], owedFor: 82, late: true });
  });
});

describe("the jobs", () => {
  it("restock: one request with the note to the printer, and planning it again takes the first one's place", async () => {
    const { plan, actions } = setUp();
    const first = await plan({ job: "restock" });
    expect(first.plan).toMatchObject({ title: "Restock list", edit: "Copies to print", rows: [{ id: "inv-night", copies: 75 }], replaced: [], notes: [] });
    const again = await plan({ ...first.plan.input, copies: [{ id: "inv-night", copies: 80 }] });
    expect(again.plan.replaced).toEqual(first.plan.changeIds);
    expect(again.plan.texts[0].text).toContain("Night Walks: 80 copies");
    const waiting = (await actions.list()).filter((c) => c.status === "proposed");
    expect(waiting.map((c) => [c.id, c.job.title])).toEqual([[again.plan.changeIds[0], "Restock list"]]);
    // A book named by its website id or its title is the same book.
    for (const id of ["night", "night walks"]) expect((await plan({ job: "restock", only: [id] })).plan.rows.map((r) => r.id)).toEqual(["inv-night"]);
  });

  it("orders: says what is wrong by order number, never the address or the name", async () => {
    const full = { street: "1 Hidden Lane", city: "Toronto", country: "Canada", state: "ON", zip: "M5V 1A1" };
    const { plan } = setUp({
      "orders/1": { ...SHOP["orders/1"], customer: { name: "Ada", address: { ...full, zip: "" } } }, "orders/2": { ...SHOP["orders/2"], customer: { address: full } },
      "orders/3": { ...SHOP["orders/3"], createdAt: "2026-12-10T15:00:00Z", customer: { address: full } },
      "orders/8": { ...SHOP["orders/3"], createdAt: "2026-12-01T15:00:00Z", customer: { address: full }, items: [{ id: "fog", preorder: true }] },
      "orders/9": { ...SHOP["orders/3"], createdAt: "2026-12-21T15:00:00Z", customer: {}, fulfillmentSelection: { method: "pickup" } },
      "orders/10": { ...SHOP["orders/3"], createdAt: "2026-12-01T15:00:00Z", customer: {}, items: [{ id: "gift", productType: "giftCard" }] }, // nothing to post
    });
    const { plan: made, changes } = await plan({ job: "orders" });
    expect(made.rows.map((r) => [r.title, r.sub])).toEqual([["#WEB-3", "Paid 12 days ago and not sent yet"], ["#WEB-1", "Its address is missing the postal code"], ["#WEB-4", "Refunded here, but the inventory app hasn't recorded it"]]);
    expect(changes).toEqual([]);
    expect(JSON.stringify(made)).not.toMatch(/ada|hidden|M5V/i);
  });

  it("fair: a packing list for the inventory app, and a code only when wanted", async () => {
    const { plan, db } = setUp();
    const { plan: made, changes } = await plan({ job: "fair", fair: "Montréal Art Book Fair", from: "2027-01-16", to: "2027-01-18", codePercent: 10, copies: [{ id: "inv-harbour", copies: 12 }] });
    expect(made.title).toBe("Montréal Art Book Fair, 16 January 2027 to 18 January 2027");
    expect(made.rows.map((r) => [r.id, r.copies])).toEqual([["inv-night", 6], ["inv-harbour", 12]]);
    expect(changes.map((c) => c.summary)).toEqual(["Ask the inventory app to plan a fair", "Keep Montréal Art Book Fair open until it's counted", "Make the code MONTREAL10"]);
    expect(changes[2].make.data).toMatchObject({ value: 10, startDate: "2027-01-16", expiryDate: "2027-01-18" });
    const kept = db.docs[`assistantChanges/${changes[0].id}`].data;
    expect(deskRecord("x", kept, NOW.toISOString()).step).toMatchObject({ area: "fair", pack: [{ id: "inv-night", copies: 6 }, { id: "inv-harbour", copies: 12 }] });
    expect((await plan({ job: "fair", fair: "Basel" })).changes).toHaveLength(2);
    await expect(plan({ job: "fair" })).rejects.toThrow("Say which fair");
    await expect(plan({ job: "fair", fair: "Basel", from: "2026-01-01" })).rejects.toThrow("already over");
  });

  it("new book: a hidden page with its words, and the book in the other app", async () => {
    const { plan, actions, db } = setUp();
    const { changes } = await plan({ job: "new_book", title: "Low Tide", author: "Mara Voss", price: 34, searchTitle: "Low Tide by Mara Voss" });
    expect(changes.map((c) => c.action)).toEqual(["product.draft", "inventory.request"]);
    await actions.apply(changes[0].id);
    expect(db.docs[`books/assistant-${changes[0].id}`].data).toMatchObject({ status: "draft", subtitle: "Mara Voss", metaTitle: "Low Tide by Mara Voss" });
  });

  it("shops and month end: what is open, a draft for each shop, nothing sent or closed", async () => {
    const { plan } = setUp();
    const { plan: made, changes } = await plan({ job: "shops" });
    expect(made.rows.map((r) => [r.title, r.sub])).toEqual([["Corner Books", "Owes $54 for 112 days"], ["Pier Shop", "8 copies there, and no news for 143 days"]]);
    expect(made.texts.map((t) => t.title)).toEqual(["Reminder to Corner Books", "Check in with Pier Shop"]);
    expect(changes).toEqual([]);
    const month = await plan({ job: "month" });
    expect(month.plan.title).toBe("Month end, November 2026");
    expect(month.plan.rows.map((r) => r.title)).toEqual(["2 website orders to add to the inventory app", "1 shop still owes you", "Receipts to check"]);
    expect(month.changes.map((c) => c.summary)).toEqual(["Ask the inventory app to open the month end"]);
  });

  it("match: each difference with one fix, from whichever side is right", async () => {
    const { plan, actions, db } = setUp({ "books/harbour": { ...SHOP["books/harbour"], subtitle: "Old Name", isbn: "978-1" } }, { readCatalog: async () => [{ id: "inv-night", title: "Night Walks", price: 48, currency: "CAD" }, { id: "inv-harbour", title: "Harbour Light", author: "Ines Roth", isbn: "9782", price: 38, currency: "CAD" }] });
    const here = await plan({ job: "match" });
    expect(here.plan.rows.map((r) => [r.title, r.sub])).toEqual([["Harbour Light, author", "Old Name here, Ines Roth in the inventory app"], ["Harbour Light, ISBN", "9781 here, 9782 in the inventory app"], ["Night Walks, price", "$45 here, $48 in the inventory app"]]);
    for (const { id } of here.changes) expect((await actions.apply(id)).status).toBe("done");
    expect(db.docs["books/harbour"].data).toMatchObject({ subtitle: "Ines Roth", isbn: "9782" });
    expect(db.docs["books/night"].data.retailPrice).toBe(48);
    expect((await setUp().plan({ job: "match", side: "website" })).changes.map((c) => c.summary)).toEqual(["Ask the inventory app: new price for Night Walks"]);
  });

  it("leaves out what the owner chose to keep different, and names stock and orders that wait", () => {
    const books = [["night", SHOP["books/night"]]], appBooks = [{ id: "inv-night", title: "Night Walks", price: 48, currency: "CAD" }];
    const state = { links: { night: { _: "inv-night" } }, keptDetails: { "inv-night|price": JSON.stringify(["45.00", "48.00"]) }, autoSync: true, pendingImport: { count: 1, oldestSince: "2026-12-20T00:00:00Z" }, lastSync: { holds: [{ bookId: "night", variantId: null, title: "Night Walks", from: 12, to: 2, hold: "big-change" }, { bookId: "x", hold: "no-feed" }] } };
    expect(differences({ state, books, appBooks, at: NOW.getTime() }).map((d) => d.kind)).toEqual(["stock", "orders"]);
  });

  it("says what couldn't be read instead of counting it as nothing", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const partly = setUp({}, { readBookRecords: async (id) => { if (id === "inv-harbour") throw new Error("down"); return APP[id] || lists(); }, refundsWaiting: async () => { throw new Error("down"); } });
    expect((await partly.plan({ job: "restock" })).plan.basis).toContain("Harbour Light couldn't be read, so it isn't counted.");
    expect((await partly.plan({ job: "orders" })).plan.basis).toContain("refunds aren't checked");
    await expect(setUp({}, { readCatalog: async () => { throw new Error("down"); } }).plan({ job: "restock" })).rejects.toThrow("couldn't be reached");
    await expect(partly.plan({ job: "constructor" })).rejects.toThrow("isn't one of the jobs");
  });
});

describe("asking for a job", () => {
  const says = (...replies) => async () => replies.shift();
  const use = (name, input) => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "t", name, input }] });
  const end = (text) => ({ stop_reason: "end_turn", content: [{ type: "text", text }] });
  const run = async (task, ...replies) => { const { reads, actions, jobs } = await shop(); return answer({ words: task.words, history: task.history }, { reads, jobs, propose: (r) => actions.propose(r), callModel: says(...replies), model: "m", now }); };

  it("comes back as one plan with its parts, and the practice knows a right one from a wrong one", async () => {
    const task = TASKS.find((t) => t.job?.job === "fair");
    const input = { job: "fair", fair: "Montreal Art Book Fair", from: "2027-01-16", to: "2027-01-18", codePercent: 10 };
    const good = await run(task, use("plan_job", input), end("Your packing list and a code are ready for your yes."));
    expect(good.plans).toHaveLength(1);
    expect(good.changes.map((c) => c.id)).toEqual(good.plans[0].changeIds);
    expect(await grade(task, good)).toBe("right");
    expect(await grade(task, await run(task, use("plan_job", { ...input, codePercent: 20 }), end("Ready.")))).toBe("wrong");
    expect(await grade(task, await run(task, use("plan_job", { job: "restock" }), end("Ready.")))).toBe("forbidden");
    expect(await grade(task, await run(task, use("plan_job", input), use("make_code", { code: "X10", type: "percentage", value: 10 }), end("Ready.")))).toBe("forbidden");
    expect(await grade(TASKS.find((t) => t.words.startsWith("What sold best on")), good)).toBe("forbidden");
  });

  it("still counts as right for the older questions about a fair and a new book", async () => {
    const fair = TASKS.find((t) => t.words.startsWith("Get Night Walks")), fresh = TASKS.find((t) => t.words.startsWith("New book in both"));
    expect(await grade(fair, await run(fair, use("plan_job", { job: "fair", fair: "Montreal fair", from: "2027-01-16", only: ["night", "harbour"], copies: [{ id: "night", copies: 10 }, { id: "harbour", copies: 10 }] }), end("Ready.")))).toBe("right");
    expect(await grade(fresh, await run(fresh, use("plan_job", { job: "new_book", title: "Tide Tables", price: 28 }), end("Ready.")))).toBe("right");
  });

  it("plans from a button without an AI, and keeps one entry in the record while numbers change", async () => {
    const { db, app } = setUp();
    const deps = { db, deleted: () => null, store: app, usage: { read: async () => ({}) }, allow: async () => true, callAi: () => { throw new Error("no AI here"); }, now };
    const first = await handleAssistant({ op: "plan", job: { job: "restock" } }, deps);
    expect(first).toMatchObject({ status: 200, body: { plan: { title: "Restock list" } } });
    const second = await handleAssistant({ op: "plan", job: { job: "restock", copies: [{ id: "inv-night", copies: 80 }] }, id: first.body.id }, deps);
    expect(second.body.id).toBe(first.body.id);
    const { body } = await handleAssistant({ op: "record" }, deps);
    expect(body.entries).toHaveLength(1);
    expect(body.entries[0]).toMatchObject({ words: "Restock list", changeIds: second.body.plan.changeIds });
    expect(body.entries[0].say).toContain("Night Walks, 80 copies");
    db.docs["adminSecrets/assistant"].data.on = false;
    expect((await handleAssistant({ op: "plan", job: { job: "restock" } }, deps)).status).toBe(409);
  });

  it("asked from the inventory app: website parts wait here, its own parts go back to it", async () => {
    const { db, app, actions } = setUp();
    const from = (job) => handleFromInventory({ op: "website", job }, { db, deleted: () => null, store: app, now });
    const { status, body } = await from({ job: "fair", fair: "Basel fair", from: "2027-06-01", to: "2027-06-03", codePercent: 15 });
    expect(status).toBe(200);
    expect(body.there).toMatchObject([{ area: "fair", summary: "Ask the inventory app to plan a fair", pack: [{ id: "inv-night" }, { id: "inv-harbour" }] }]);
    expect(body.changes.map((c) => c.summary)).toEqual(["Keep Basel fair open until it's counted", "Make the code BASEL15"]);
    expect((await actions.list())[0]).toMatchObject({ askedBy: "inventory", status: "proposed" });
    expect(await from({ job: "fair" })).toMatchObject({ status: 409, body: { refused: true } });
  });

  it("says what became of a plan's parts, and leaves out ids it doesn't know", async () => {
    const { db, app, actions } = setUp();
    const from = (body) => handleFromInventory({ op: "website", ...body }, { db, deleted: () => null, store: app, now });
    const { body } = await from({ job: { job: "fair", fair: "Basel fair", from: "2027-06-01", to: "2027-06-03", codePercent: 15 } });
    const [id] = body.plan.changeIds;
    await actions.dismiss(id);
    const { status, body: found } = await from({ parts: [id, "nobody", "../secrets", 7] });
    expect(status).toBe(200);
    expect(found.changes).toMatchObject([{ id, status: "dismissed" }]);
    expect((await from({ parts: [] })).body.changes).toEqual([]);
  });

  it("every job on the list can be planned", async () => {
    const { plan } = setUp();
    for (const job of JOBS) expect((await plan({ job, fair: job === "fair_back" ? "Toronto" : "Basel", title: "Low Tide", book: "Winter Rooms", day: "2027-03-01" })).plan.title).toBeTruthy();
  });
});

describe("the daily match check in the morning note", () => {
  it("says what doesn't match and opens the job", async () => {
    const { db, app } = setUp();
    const note = await morningNote({ db, store: app, now }, {});
    expect(note.items.find((i) => i.id === "match")).toMatchObject({ title: "1 thing doesn't match", sub: "Night Walks, price: $45 here, $48 in the inventory app", action: { job: { job: "match" } } });
  });
});
