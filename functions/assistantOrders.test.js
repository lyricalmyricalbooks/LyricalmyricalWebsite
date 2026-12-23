import { beforeEach, describe, expect, it } from "vitest";
import { createAssistantActions, linesForAi } from "./assistantActions.js";
import { createReads } from "./assistantReads.js";
import { answer } from "./assistantAsk.js";
import { noteIdOf } from "./assistantOrders.js";
import { websiteOrderNumber } from "./inventoryLink.js";
import { queueOf } from "./shared/orderQueue.js";
import { fakeDb } from "./memoryDb.mjs";
import { SHOP, NOW } from "./assistantTasks.js";

let db, actions;
const setUp = (seed = {}) => { db = fakeDb(structuredClone({ ...SHOP, ...seed })); actions = createAssistantActions({ db, deleted: () => null, now: () => NOW }); };
const at = (path) => db.docs[path]?.data;
const order = (id) => ({ ...at(`orders/${id}`), operations: at(`order-operations/${id}`) || {} });
const TOMAS = SHOP["orders/2"];
const yes = async (request) => { const plan = await actions.propose(request); return actions.apply(plan.id); };
beforeEach(() => setUp());

describe("work on orders", () => {
  it("holds an order for a reason and takes it off again", async () => {
    const plan = await actions.propose({ action: "order.work", do: "hold", orders: ["Tomas"], reason: "Gift wrap question" });
    expect(plan.summary).toBe(`Hold order ${websiteOrderNumber("2")}`);
    expect(at("order-operations/2").hold).toBeUndefined();
    await actions.apply(plan.id);
    expect(queueOf(order("2"))).toBe("Needs attention");
    expect(at("order-operations/2").activity.at(-1).message).toContain("Gift wrap question");
    await actions.undo(plan.id);
    expect(queueOf(order("2"))).toBe("Ready to pack");
    await expect(actions.propose({ action: "order.work", do: "hold", orders: ["Tomas"] })).rejects.toThrow("why the order should wait");
  });

  it("packs only what Orders would let be packed, and Undo unpacks it", async () => {
    await expect(actions.propose({ action: "order.work", do: "packed", orders: ["1"] })).rejects.toThrow("address has to be checked");
    const plan = await actions.propose({ action: "order.work", do: "packed", orders: ["2", "1"] });
    expect(plan.changes).toHaveLength(1);
    expect(plan.make.data.not[0]).toContain(websiteOrderNumber("1"));
    await actions.apply(plan.id);
    expect(queueOf(order("2"))).toBe("Ready to ship");
    expect(at("orders/2").fulfillmentStatus).toBe("processing");
    await actions.undo(plan.id);
    expect(queueOf(order("2"))).toBe("Ready to pack");
    expect(at("orders/2").fulfillmentStatus ?? null).toBeNull();
  });

  it("checks again at the yes: an order whose books changed is left alone, and one sent since can't be unpacked", async () => {
    const stale = await actions.propose({ action: "order.work", do: "packed", orders: ["2"] });
    await db.collection("orders").doc("2").update({ items: [{ id: "harbour", quantity: 3 }] });
    await expect(actions.apply(stale.id)).rejects.toThrow("changed since");
    const plan = await actions.propose({ action: "order.work", do: "packed", orders: ["2"] });
    await actions.apply(plan.id);
    await db.collection("orders").doc("2").update({ fulfillmentStatus: "shipped", status: "completed" });
    expect((await actions.undo(plan.id)).skipped).toHaveLength(1);
    expect(at("orders/2").fulfillmentStatus).toBe("shipped");
    expect(at("order-operations/2").packed).toBeTruthy();
  });

  it("confirms a complete address, never one with something missing", async () => {
    setUp({ "order-operations/2": { activity: [] } });
    await yes({ action: "order.work", do: "confirm_address", orders: ["2"] });
    expect(queueOf(order("2"))).toBe("Ready to pack");
    await expect(actions.propose({ action: "order.work", do: "confirm_address", orders: ["3"] })).rejects.toThrow("Complete the street");
  });

  it("lets a pre-order go early, and Undo makes it wait again", async () => {
    setUp({ "orders/2": { ...TOMAS, items: [{ id: "harbour", quantity: 1, preorder: true, releaseDate: "2027-03-01" }] } });
    expect(queueOf(order("2"), NOW.getTime())).toBe("Awaiting release");
    const done = await yes({ action: "order.work", do: "ready_early", orders: ["2"] });
    expect(queueOf(order("2"), NOW.getTime())).toBe("Ready to pack");
    await actions.undo(done.id);
    expect(queueOf(order("2"), NOW.getTime())).toBe("Awaiting release");
  });

  it("archives finished orders only, and brings them back", async () => {
    await expect(actions.propose({ action: "order.work", do: "archive", orders: ["2"] })).rejects.toThrow("still has to be sent");
    const plan = await actions.propose({ action: "order.work", do: "archive", before: "2026-12-22" });
    expect(plan.summary).toBe("Archive 2 orders");
    await actions.apply(plan.id);
    expect([at("orders/4").archivedAt, at("orders/5").archivedAt, at("orders/6").archivedAt]).toEqual([NOW.toISOString(), NOW.toISOString(), undefined]);
    await actions.undo(plan.id);
    expect(at("orders/5").archivedAt ?? null).toBeNull();
  });
});

describe("addresses and tracking", () => {
  it("corrects only the part that is wrong, marks it checked, and Undo puts both back", async () => {
    const plan = await actions.propose({ action: "order.address", order: "Tomas", street: "14 Elm Street" });
    expect(plan.changes[0].shown).toEqual({ from: "41 Elm Street", to: "14 Elm Street" });
    await actions.apply(plan.id);
    expect(at("orders/2").customer).toMatchObject({ name: "Tomas Berg", email: "tomas@example.com", address: { street: "14 Elm Street", city: "Toronto", zip: "M6G 1K8" } });
    expect(queueOf(order("2"))).toBe("Ready to pack");
    await actions.undo(plan.id);
    expect(at("orders/2").customer.address).toEqual(TOMAS.customer.address);
    expect(queueOf(order("2"))).toBe("Ready to pack");
  });

  it("refuses what was charged for, what is sent, and a wrong postal code", async () => {
    const fix = (over) => actions.propose({ action: "order.address", order: "2", ...over });
    await expect(fix({ province: "QC" })).rejects.toThrow("tax were charged");
    await expect(fix({ postalCode: "12345" })).rejects.toThrow("postal code");
    await expect(actions.propose({ action: "order.address", order: "4", city: "Ottawa" })).rejects.toThrow("can't change any more");
    const plan = await fix({ city: "Ottawa" });
    await db.collection("orders").doc("2").update({ labelUrl: "https://example.com/label" });
    await expect(actions.apply(plan.id)).rejects.toThrow("label");
  });

  it("corrects the tracking of a parcel on its way, with an https link only", async () => {
    setUp({ "orders/4": { ...SHOP["orders/4"], trackingCarrier: "Canada Post", trackingNumber: "123" } });
    await expect(actions.propose({ action: "order.tracking", order: "4", link: "javascript:alert(1)" })).rejects.toThrow("https");
    await expect(actions.propose({ action: "order.tracking", order: "2", number: "9" })).rejects.toThrow("on its way");
    const done = await yes({ action: "order.tracking", order: "4", number: "124" });
    expect(at("orders/4").trackingNumber).toBe("124");
    await actions.undo(done.id);
    expect(at("orders/4").trackingNumber).toBe("123");
  });
});

describe("a customer's note and tags", () => {
  it("adds under what is there, by name or by order, and Undo takes it off", async () => {
    const id = noteIdOf("ada@example.com");
    setUp({ [`customerNotes/${id}`]: { email: "ada@example.com", note: "Met at the fair", tags: ["vip"] } });
    const done = await yes({ action: "customer.note", customer: "Ada Lovelace", note: "Collects first editions", addTags: ["collector", "VIP"] });
    expect(at(`customerNotes/${id}`)).toMatchObject({ note: "Met at the fair\nCollects first editions", tags: ["vip", "collector"] });
    await actions.undo(done.id);
    expect(at(`customerNotes/${id}`)).toMatchObject({ email: "ada@example.com", note: "Met at the fair", tags: ["vip"] });
  });
});

describe("what the AI is told", () => {
  const PRIVATE = /elm|tomas|ada\b|lovelace|example\.com|m6g|met at/i;
  it("never an address, a name, an email or an old note", async () => {
    setUp({ [`customerNotes/${noteIdOf("ada@example.com")}`]: { note: "Met at the fair", tags: [] }, "order-operations/2": { ...SHOP["order-operations/2"], hold: "Waiting for Tomas, 41 Elm Street" } });
    for (const request of [{ action: "order.address", order: "2", city: "Ottawa" }, { action: "customer.note", customer: "1", note: "Kind" }, { action: "order.work", do: "release", orders: ["2"] }]) {
      const change = await actions.propose(request);
      expect(JSON.stringify([change.summary, linesForAi(change)])).not.toMatch(PRIVATE);
      expect(JSON.stringify(change.make)).not.toMatch(PRIVATE);
    }
    const { orders } = await createReads({ db, store: {}, now: () => NOW }).orders({ waiting: true });
    expect(JSON.stringify(orders)).not.toMatch(PRIVATE);
    expect(orders.map((o) => o.next)).toEqual(["its address has something missing or wrong", "on hold: Waiting for [name], [address]", "its address has something missing or wrong"]);
  });

  it("puts a print button under the answer without telling the AI which orders", async () => {
    const said = [{ stop_reason: "tool_use", content: [{ type: "tool_use", id: "a", name: "print_orders", input: { what: "slips", which: "to pack" } }] }, { stop_reason: "end_turn", content: [{ type: "text", text: "The packing slip is ready to print." }] }];
    const asked = [];
    const result = await answer({ words: "Print the slips" }, { reads: createReads({ db, store: {}, now: () => NOW }), propose: null, callModel: async (r) => { asked.push(structuredClone(r.messages)); return said.shift(); }, model: "m", now: () => NOW });
    expect(result.prints).toEqual([{ what: "slips", ids: ["2"] }]);
    expect(asked[1].at(-1).content[0].content).toBe(JSON.stringify({ onScreen: "a button to print 1 packing slip" }));
  });
});
