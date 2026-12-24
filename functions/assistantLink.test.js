// Requests between the two Assistants, both ways (docs/INVENTORY_LINK.md › Requests between the Assistants).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeDb } from "./memoryDb.mjs";
import { createDesk } from "./inventoryDesk.js";
import { createRequests } from "./assistantRequests.js";
import { createAssistantActions } from "./assistantActions.js";
import { handleFromInventory, rememberInventoryOwner } from "./assistantFromInventory.js";
import { TASKS, SHOP, NOW } from "./assistantTasks.js";
import { testKey } from "./assistantTasks.js";
import { DEEPSEEK_MODEL } from "./aiDeepseek.js";

const UID = "owner-uid";
const now = () => NOW;
class DeleteTransform {}
const deleted = () => new DeleteTransform();
const path = (id) => `agentDesks/${UID}/records/${id}`;
const stored = (row, revision = 1) => ({ id: row.id, revision, payload: JSON.stringify(row) });

let shop, inventory, actions, uid, store;
beforeEach(() => {
  shop = fakeDb(SHOP);
  inventory = fakeDb({ [path("check")]: stored({ id: "check", kind: "finding" }) });
  uid = UID;
  store = { ...createDesk(() => inventory), readCatalog: async () => [{ id: "inv-night", title: "Night Walks", price: 45, currency: "CAD", isbn: "" }, { id: "inv-us", title: "Pine", price: 20, currency: "USD" }] };
  actions = createAssistantActions({ db: shop, deleted, now, requests: createRequests({ store, uid: async () => uid }) });
});
const ask = (over) => actions.propose({ action: "inventory.request", what: "price", inventoryId: "inv-night", value: 48, ...over });
const card = (id) => { const doc = inventory.docs[path(`website-${id}`)]?.data; return doc && { revision: doc.revision, ...JSON.parse(doc.payload) }; };
const answerThere = (id, patch) => { const { revision, ...row } = card(id); inventory.docs[path(row.id)].data = stored({ ...row, ...patch }, revision + 1); };

describe("the website asking the inventory app", () => {
  it("leaves nothing there until the yes, then one card marked as from the website", async () => {
    const plan = await ask();
    expect(plan).toMatchObject({ status: "proposed", summary: "Ask the inventory app: new price for Night Walks", changes: [{ from: 45, to: 48, productId: "inv-night" }] });
    expect(card(plan.id)).toBeUndefined();
    expect((await actions.apply(plan.id)).status).toBe("done");
    await actions.apply(plan.id);
    expect(card(plan.id)).toMatchObject({ revision: 1, kind: "work", from: "website", status: "open", step: { area: "catalog", bookId: "inv-night" }, edits: [{ target: "book", id: "inv-night", field: "listPrice", value: "48", was: "45" }] });
    expect((await actions.list())[0]).toMatchObject({ status: "done", answer: "waiting" });
  });

  it("tells the owner what became of it there", async () => {
    const { id } = await ask();
    await actions.apply(id);
    const answer = async () => (await actions.list())[0].answer;
    answerThere(id, { status: "postponed" });
    expect(await answer()).toBe("later");
    answerThere(id, { status: "reviewed", batchId: "b-1" });
    expect(await answer()).toBe("waiting");
    inventory.docs[path("batch-b-1")] = { data: stored({ id: "batch-b-1", status: "dismissed" }) };
    expect(await answer()).toBe("no");
    inventory.docs[path("execution-b-1")] = { data: stored({ id: "execution-b-1", status: "Saved locally" }) };
    expect(await answer()).toBe("done");
    answerThere(id, { status: "rejected" });
    expect(await answer()).toBe("no");
  });

  it("can be taken back until it is answered, never after", async () => {
    const first = await ask();
    await actions.apply(first.id);
    expect((await actions.undo(first.id)).status).toBe("undone");
    expect(card(first.id)).toMatchObject({ status: "withdrawn", revision: 2 });
    const second = await ask({ value: 50 });
    await actions.apply(second.id);
    answerThere(second.id, { status: "reviewed", batchId: "b-2" });
    await expect(actions.undo(second.id)).rejects.toThrow("already answered in the inventory app");
    expect((await actions.list()).find((c) => c.id === second.id).status).toBe("done");
  });

  it("stays unsent, and says why, when the app isn't ready or can't be reached", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { id } = await ask();
    uid = "";
    await expect(actions.apply(id)).rejects.toThrow("isn't ready for requests yet");
    uid = "someone-with-no-desk";
    await expect(actions.apply(id)).rejects.toThrow("isn't ready for requests yet");
    uid = UID;
    store.leaveDeskRequest = async () => { throw new Error("PERMISSION_DENIED at 10.0.0.1"); };
    actions = createAssistantActions({ db: shop, deleted, now, requests: createRequests({ store, uid: async () => uid }) });
    await expect(actions.apply(id)).rejects.toThrow("couldn't be reached just now");
    expect((await actions.list())[0].status).toBe("proposed");
  });

  it("refuses what it can't stand behind", async () => {
    await expect(ask({ inventoryId: "nope" })).rejects.toThrow("no such book");
    await expect(ask({ value: 0 })).rejects.toThrow("above 0");
    await expect(ask({ value: 45 })).rejects.toThrow();
    await expect(ask({ what: "stock" })).rejects.toThrow("Say what");
    await expect(ask({ what: "constructor" })).rejects.toThrow("can't be asked");
    expect((await ask({ inventoryId: "inv-us", value: 24 })).changes[0]).toMatchObject({ from: "20 USD", to: "24 USD" });
  });
});

describe("the inventory app asking the website", () => {
  const passed = { [testKey(DEEPSEEK_MODEL)]: Object.fromEntries(TASKS.map((_, i) => [i, "right"])) };
  const from = (body, { on = true } = {}) => {
    shop.docs["adminSecrets/assistant"] = { data: { on, tests: passed } };
    return handleFromInventory({ op: "website", ...body }, { db: shop, deleted, by: "owner@example.com", now });
  };

  it("does nothing while the website's Assistant is off", async () => {
    expect(await from({}, { on: false })).toEqual({ status: 200, body: { on: false, off: true, inventoryOff: false } });
    expect(await from({ look: "website_sales" }, { on: false })).toMatchObject({ status: 409, body: { off: true } });
    expect(await from({ change: "make_code", input: { code: "TEN", type: "percentage", value: 10 } }, { on: false })).toMatchObject({ status: 409 });
    expect(await actions.list()).toEqual([]);
  });

  it("looks things up without a customer in the answer", async () => {
    const sales = await from({ look: "website_sales", input: { from: "2026-12-01" } });
    expect(sales.body.answer.orders).toBe(4);
    expect(JSON.stringify([sales, await from({ look: "website_books" }), await from({ look: "discount_codes" })])).not.toMatch(/ada/i);
    for (const look of ["inventory", "waiting", "constructor", "orders"]) expect((await from({ look })).status).toBe(400);
  });

  it("prepares a website change that waits for the yes there, marked with where it came from", async () => {
    const made = await from({ change: "change_books", input: { action: "discount.create", items: [{ productId: "fog", set: { price: 18 } }] } });
    expect(made.body).toMatchObject({ ready: "New price for Fog Zine", lines: [{ book: "Fog Zine", from: 15, to: 18 }] });
    expect(shop.docs["books/fog"].data.retailPrice).toBe(15);
    const [waiting] = await actions.list();
    expect(waiting).toMatchObject({ status: "proposed", askedBy: "inventory" });
    await actions.apply(waiting.id);
    expect(shop.docs["books/fog"].data.retailPrice).toBe(18);
  });

  it("can't send a request back round, use an action that isn't on the list, or pile up", async () => {
    for (const change of ["ask_inventory", "refund", "constructor", "product.update"]) expect((await from({ change, input: {} })).status).toBe(400);
    expect(await from({ change: "change_books", input: { items: [{ productId: "night", set: { stock: 5 } }] } })).toMatchObject({ status: 409, body: { refused: true } });
    for (let i = 0; i < 20; i++) expect((await from({ change: "make_code", input: { code: `CODE${i}`, type: "percentage", value: 10 } })).status).toBe(200);
    expect((await from({ change: "make_code", input: { code: "MORE", type: "percentage", value: 10 } })).status).toBe(409);
  });

  describe("a question passed on to the website's Assistant", () => {
    const usage = { read: async () => ({}), record: async () => {} };
    const answers = (...list) => { const asked = []; return { asked, callAi: async ({ body }) => { asked.push(structuredClone(body)); return list.shift(); } }; };
    const say = (words) => ({ stop_reason: "end_turn", content: [{ type: "text", text: words }] });
    const call = (name, input) => ({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "c1", name, input }] });
    const pass = (body, callAi, allow = async () => true) => {
      shop.docs["adminSecrets/assistant"] = { data: { on: true, tests: passed } };
      return handleFromInventory({ op: "website", ...body }, { db: shop, deleted, by: "owner@example.com", now, usage, allow, callAi, store: { readCatalog: async () => [], readBookRecords: async () => [] } });
    };

    it("prepares the website's part, waiting there, and never offers what is the inventory app's", async () => {
      const { asked, callAi } = answers(call("change_books", { items: [{ productId: "fog", set: { price: 18 } }] }), say("Fog Zine's price is ready for your yes."));
      const out = await pass({ ask: "Make Fog Zine $18 on the website", mayPrepare: true }, callAi);
      expect(out.body.answer).toMatchObject({ said: "Fog Zine's price is ready for your yes.", ready: [{ change: "New price for Fog Zine", lines: [{ from: 15, to: 18 }] }] });
      expect((await actions.list())[0]).toMatchObject({ status: "proposed", askedBy: "inventory" });
      const names = asked[0].tools.map((t) => t.name);
      expect(names).toContain("work_on_orders");
      for (const name of ["ask_inventory", "plan_job", "inventory", "print_orders"]) expect(names).not.toContain(name);
    });

    it("only looks while that app may not prepare changes, whatever the AI tries", async () => {
      const { asked, callAi } = answers(call("change_books", { items: [{ productId: "fog", set: { price: 18 } }] }), say("I can only look."));
      const out = await pass({ ask: "Make Fog Zine $18 on the website" }, callAi);
      expect(out.body.answer.ready).toBeUndefined();
      expect(asked[0].tools.map((t) => t.name)).not.toContain("change_books");
      expect(await actions.list()).toEqual([]);
    });

    it("keeps to the website's own pace and switch", async () => {
      const { callAi, asked } = answers();
      expect((await pass({ ask: "Anything", mayPrepare: true }, callAi, async () => false)).status).toBe(429);
      expect(asked).toEqual([]);
      expect((await from({ ask: "Anything" }, { on: false })).status).toBe(409);
    });
  });

  it("turns either app's AI off and on from the owner's switches there", async () => {
    const db = fakeDb({ "adminSecrets/assistant": { on: true, tests: { [testKey(DEEPSEEK_MODEL)]: Object.fromEntries(TASKS.map((_, i) => [i, "right"])) } } });
    const send = (body) => handleFromInventory({ op: "website", ...body }, { db, deleted, by: "owner@example.com", now });
    expect((await send({})).body).toEqual({ on: true, off: false, inventoryOff: false });
    expect((await send({ switch: { inventory: false } })).body).toEqual({ on: true, off: false, inventoryOff: true });
    expect((await send({ switch: { site: false } })).body).toEqual({ on: false, off: true, inventoryOff: true });
    expect((await send({ look: "website_books" })).status).toBe(409);
    expect((await send({ switch: { site: true, inventory: true } })).body).toEqual({ on: true, off: false, inventoryOff: false });
    for (const wrong of [null, {}, { site: "off" }]) expect((await send({ switch: wrong })).status).toBe(400);
  });

  it("remembers whose desk to use, once", async () => {
    const db = fakeDb({ "adminSecrets/assistant": { on: true } });
    await rememberInventoryOwner(db, UID);
    expect(db.docs["adminSecrets/assistant"].data).toEqual({ on: true, inventoryUid: UID });
    const at = db.docs["adminSecrets/assistant"].updateTime;
    await rememberInventoryOwner(db, UID);
    expect(db.docs["adminSecrets/assistant"].updateTime).toBe(at);
  });
});
