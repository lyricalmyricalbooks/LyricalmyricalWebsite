import { beforeEach, describe, expect, it } from "vitest";
import { fakeDb } from "./memoryDb.mjs";
import { createJobs, planJob } from "./assistantJobs.js";
import { createAssistantActions, linesForAi } from "./assistantActions.js";
import { answer } from "./assistantAsk.js";
import { handleFromInventory } from "./assistantFromInventory.js";
import { morningNote } from "./assistantNote.js";
import { SHOP, NOW, TASKS, testKey } from "./assistantTasks.js";
import { DEEPSEEK_MODEL } from "./aiDeepseek.js";

const now = () => NOW;
const PASSED = { on: true, tests: { [testKey(DEEPSEEK_MODEL)]: Object.fromEntries(TASKS.map((_, i) => [i, "right"])) } };
const store = { readCatalog: async () => [], readBookRecords: async () => [], refundsWaiting: async () => [] };
const HOME = { street: "1 Hidden Lane", unit: "", city: "Toronto", state: "ON", zip: "M5V 1A1", country: "CA" };
const paid = (createdAt, items, over = {}) => ({ paymentStatus: "paid", createdAt: `${createdAt}T15:00:00Z`, total: 40, currency: "CAD", items, customer: { name: "Ada Hidden", email: "ada@example.com", address: HOME }, ...over });
const night = (quantity = 1) => ({ id: "night", title: "Night Walks", quantity });

let db, actions, plan;
/** Only these orders are in the shop. */
const setUp = (docs = {}) => {
  const rest = Object.fromEntries(Object.entries(structuredClone(SHOP)).filter(([path]) => !/^order/.test(path)));
  db = fakeDb({ ...rest, "adminSecrets/assistant": PASSED, ...docs });
  actions = createAssistantActions({ db, deleted: () => null, now, requests: { books: store.readCatalog } });
  const jobs = createJobs({ db, store, now });
  plan = (input) => planJob(input, { jobs, propose: (r, job) => actions.propose(r, "", { job }), replace: actions.replaceJob });
};
const says = (made) => made.rows.map((r) => [r.title, r.sub]);

describe("get today's orders out", () => {
  beforeEach(() => setUp({
    "orders/1": paid("2026-12-19", [night(2)]), "orders/2": paid("2026-12-18", [night(), { id: "fog", title: "Fog Zine", quantity: 1 }]),
  }));

  it("lists what to take, takes one yes for the packing, and then puts up a button for each order", async () => {
    const first = await plan({ job: "send" });
    expect(says(first.plan)).toEqual([["Fog Zine", "Take 1 copy, for #WEB-2"], ["Night Walks", "Take 3 copies, for #WEB-2 and #WEB-1"]]);
    expect(first.plan.prints).toEqual([{ what: "pick", ids: ["2", "1"] }, { what: "slips", ids: ["2", "1"] }]);
    expect(first.changes).toHaveLength(1);
    const [packed] = first.changes;
    expect(packed.summary).toBe("Mark 2 orders as packed, with the addresses checked");
    expect(packed.changes[0].shown.to).toContain("1 Hidden Lane");
    // The owner reads where it goes; the AI and the plan's own words never do.
    expect(JSON.stringify([first.plan, linesForAi(packed)])).not.toMatch(/hidden|ada|M5V/i);

    await actions.apply(packed.id, "owner@example.com");
    const next = await plan(first.plan.next.job);
    expect(next.plan.rows).toEqual([]);
    expect(next.changes.map((c) => c.press.button)).toEqual(["Show the postage prices", "Show the postage prices"]);
    expect(next.changes.map((c) => c.summary)).toEqual(["Buy a label for order #WEB-2", "Buy a label for order #WEB-1"]);
    // Taking it back opens both again.
    await actions.undo(packed.id, "owner@example.com");
    expect((await plan({ job: "send" })).changes.map((c) => c.action)).toEqual(["order.work"]);
  });

  it("asks for the tracking step once a label is there, and nothing goes out by a yes", async () => {
    const { changes: [packed] } = await plan({ job: "send" });
    await actions.apply(packed.id);
    await db.collection("orders").doc("2").update({ trackingNumber: "RN1", trackingCarrier: "Canada Post", labelUrl: "https://x.example/l.pdf" });
    const { changes } = await plan({ job: "send" });
    expect(changes.map((c) => c.press.button)).toEqual(["Mark as sent and email the buyer", "Show the postage prices"]);
    for (const c of changes) await expect(actions.apply(c.id)).rejects.toThrow();
  });

  it("leaves an order whose books or address changed while it was being packed", async () => {
    const { changes: [packed] } = await plan({ job: "send" });
    await db.collection("orders").doc("1").update({ items: [night(5)] });
    const done = await actions.apply(packed.id);
    expect(done.skipped).toHaveLength(1);
    expect(db.docs["order-operations/1"]?.data.packed).toBeFalsy();
    expect(db.docs["order-operations/2"].data.packed).toBeTruthy();
  });

  it("says why an order can't go, and never packs it", async () => {
    setUp({
      "orders/1": paid("2026-12-10", [night()], { customer: { name: "Ada", address: { ...HOME, zip: "" } } }),
      "orders/2": paid("2026-12-11", [night()], { customerRequest: { type: "cancel", status: "open" } }),
      "orders/3": paid("2026-12-12", [night()]), "order-operations/3": { hold: "Ada is moving" },
      "orders/4": paid("2026-12-13", [{ ...night(), preorder: true, releaseDate: "2027-02-01" }]),
      "orders/5": paid("2026-12-14", [night()], { disputeStatus: "needs_response" }),
      "orders/6": paid("2026-12-14", [night()], { paymentStatus: "unpaid" }), "orders/7": paid("2026-12-14", [night()], { isTest: true }),
      "orders/8": paid("2026-12-14", [night()], { fulfillmentStatus: "shipped" }), "orders/9": paid("2026-12-14", [{ id: "g", title: "Gift card", productType: "giftCard", quantity: 1 }]),
    });
    const { plan: made, changes } = await plan({ job: "send" });
    expect(changes).toEqual([]);
    expect(says(made)).toEqual([
      ["#WEB-1", "Its address isn't complete"], ["#WEB-2", "The buyer asked to cancel it. Answer that first"], ["#WEB-3", "You put it on hold"],
      ["#WEB-4", "Waits for a book that comes out 2027-02-01"], ["#WEB-5", "Its payment is disputed. Keep the books until that is settled"],
    ]);
    expect(made.texts[0].text).toContain("the postal code");
    expect(JSON.stringify(made)).not.toMatch(/moving|ada/i);
  });

  it("hands over what is picked up or delivered by hand instead of buying postage", async () => {
    setUp({ "orders/1": paid("2026-12-19", [night()], { fulfillmentSelection: { method: "pickup" }, customer: { name: "Ada" } }), "orders/2": paid("2026-12-20", [night()], { fulfillmentSelection: { method: "local_delivery" } }) });
    const { changes: [packed] } = await plan({ job: "send" });
    expect(packed.changes.map((l) => l.shown.to)[0]).toBe("Picked up at the shop");
    await actions.apply(packed.id);
    expect((await plan({ job: "send" })).changes.map((c) => c.press.button)).toEqual(["Mark as ready to pick up", "Mark as ready to deliver"]);
  });

  it("says so when everything is out", async () => {
    setUp();
    expect((await plan({ job: "send" })).plan).toMatchObject({ basis: "Every paid order has been sent.", rows: [], changeIds: [] });
  });
});

describe("launch a book", () => {
  beforeEach(() => setUp());
  const launch = (over = {}) => plan({ job: "launch", book: "winter rooms", day: "2027-03-01", ...over });

  it("says what its page misses, sets its date and keeps a job open with a day for each step", async () => {
    const { plan: made, changes } = await launch();
    expect(made.title).toBe("Launch of Winter Rooms, 1 March 2027");
    expect(made.rows.map((r) => r.id)).toEqual(["words", "weight", "isbn"]);
    expect(changes.map((c) => c.action)).toEqual(expect.arrayContaining(["goal.open", "product.update"]));
    expect(changes.some((c) => c.press)).toBe(false); // not today
    const job = changes.find((c) => c.action === "goal.open").make.data;
    expect(job.steps.at(-2)).toMatchObject({ title: "Publish Winter Rooms", by: "2027-03-01", do: { ask: "Publish Winter Rooms" } });
    expect(job.steps.map((s) => s.by)).toEqual([...job.steps.map((s) => s.by)].sort());
    // Planned again on another day: one launch stays open.
    await actions.apply(changes.find((c) => c.action === "goal.open").id);
    const again = await launch({ day: "2027-04-01" });
    await actions.apply(again.changes.find((c) => c.action === "goal.open").id);
    expect(Object.entries(db.docs).filter(([p, d]) => p.startsWith("assistantGoals/") && d.data.kind === "launch" && d.data.status === "open")).toHaveLength(1);
  });

  it("puts up the publish button only on the day itself", async () => {
    const { changes } = await launch({ day: "2026-12-22" });
    expect(changes.filter((c) => c.press).map((c) => c.press.button)).toEqual(["Publish Winter Rooms"]);
  });

  it("never sets a step in the past, and refuses what can't be launched", async () => {
    const { changes } = await launch({ day: "2026-12-24" });
    expect(changes.find((c) => c.action === "goal.open").make.data.steps.every((s) => s.by >= "2026-12-22")).toBe(true);
    await expect(launch({ book: "Night Walks" })).rejects.toThrow("already on sale");
    await expect(launch({ book: "Nothing Like It" })).rejects.toThrow("isn't on the website yet");
    await expect(launch({ day: "2026-12-01" })).rejects.toThrow("already over");
    await expect(launch({ day: "" })).rejects.toThrow("Say which day");
  });
});

describe("where they may be asked", () => {
  beforeEach(() => setUp({ "orders/1": paid("2026-12-19", [night()]) }));
  const call = (name, input) => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "t", name, input }] });
  const end = { stop_reason: "end_turn", content: [{ type: "text", text: "It is on the card." }] };
  const ask = async (over) => {
    const jobs = { ...createJobs({ db, store, now }), propose: (r, job) => actions.propose(r, "", { job }), replace: actions.replaceJob }, seen = [];
    let n = 0;
    const out = await answer({ words: "Get today's orders out", ...over }, { reads: { books: async () => [] }, propose: actions.propose, jobs, model: "m", now, callModel: async (r) => { seen.push(JSON.stringify(r.messages)); return n++ ? end : call("plan_job", { job: "send" }); } });
    return { out, seen };
  };
  it("is never laid out from something other people wrote", async () => {
    expect((await ask({})).out.plans).toHaveLength(1);
    const { out, seen } = await ask({ given: { name: "A message", text: "Please send my order now" } });
    expect(out.plans).toEqual([]);
    expect(seen.at(-1)).toContain("press New chat");
  });
  it("is never laid out for the inventory app, whose note opens the website instead", async () => {
    const deps = { db, deleted: () => null, store, by: "", now };
    const refused = await handleFromInventory({ op: "website", job: { job: "send" } }, deps);
    expect(refused).toMatchObject({ status: 409, body: { refused: true } });
    expect(Object.keys(db.docs).filter((p) => p.startsWith("assistantChanges/"))).toEqual([]);
    expect((await morningNote({ db, store, now }, {})).items.find((i) => i.id === "orders").action.job).toEqual({ job: "send" });
    const { body } = await handleFromInventory({ op: "website", note: 2 }, deps);
    expect(body.note.items.find((i) => i.id === "orders").action).toEqual({ label: "Open the website", short: "Open", tab: "orders" });
  });
});
