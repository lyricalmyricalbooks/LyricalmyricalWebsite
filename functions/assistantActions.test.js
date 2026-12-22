import { beforeEach, describe, expect, it } from "vitest";
import { createAssistantActions } from "./assistantActions.js";
import catalogPrice from "./catalogPrice.js";
import { fakeDb, resetClock } from "./inventoryLink.fakes.mjs";

const { catalogUnitPrice } = catalogPrice;

// The fakes recognise a deletion by its class name, as FieldValue.delete() is.
class DeleteTransform {}
const NOW = new Date("2026-12-22T15:00:00Z");
const candle = () => ({ title: "Cedar candle", description: "Old words", retailPrice: 20, stockLevel: 8, trackInventory: true, status: "published" });
const shirt = () => ({
  title: "Press shirt", retailPrice: 30, status: "published", trackInventory: true,
  variants: [{ id: "s", name: "Small", price: 30, stockLevel: 3, stock: 3 }, { id: "m", name: "Medium", price: 32, stockLevel: 5, stock: 5 }],
});

let db, actions, clock;
const setUp = (seed = {}) => {
  db = fakeDb({ "books/candle": candle(), "books/shirt": shirt(), ...seed });
  actions = createAssistantActions({ db, deleted: () => new DeleteTransform(), now: () => clock });
};
const at = (path) => db.docs[path]?.data;
const edit = (path, patch) => db.collection(path.split("/")[0]).doc(path.split("/")[1]).update(patch);
const update = (...items) => ({ action: "product.update", items });

beforeEach(() => { resetClock(); clock = NOW; setUp(); });

describe("product words, prices and stock", () => {
  it("shows old beside new and changes nothing until the yes", async () => {
    const plan = await actions.propose(update({ productId: "candle", set: { description: "New words", price: 22, stock: 10 } }), "owner@example.com");
    expect(plan.status).toBe("proposed");
    expect(plan.changes.map((c) => [c.label, c.from, c.to])).toEqual([["Description", "Old words", "New words"], ["Price", 20, 22], ["Stock", 8, 10]]);
    expect(at("books/candle")).toMatchObject({ description: "Old words", retailPrice: 20, stockLevel: 8 });
  });

  it("makes the change, records it, and Undo puts the old values back, removing a field that wasn't there", async () => {
    const plan = await actions.propose(update({ productId: "candle", set: { price: 22, metaTitle: "Cedar" } }));
    const done = await actions.apply(plan.id, "owner@example.com");
    expect(done.status).toBe("done");
    expect(at("books/candle")).toMatchObject({ retailPrice: 22, metaTitle: "Cedar" });
    expect(Object.keys(db.docs).some((p) => p.startsWith("audit-log/"))).toBe(true);
    expect((await actions.apply(plan.id)).status).toBe("done");

    expect((await actions.undo(plan.id)).status).toBe("undone");
    expect(at("books/candle").retailPrice).toBe(20);
    expect("metaTitle" in at("books/candle")).toBe(false);
  });

  it("leaves out a line whose value moved since it was shown, and says so", async () => {
    const plan = await actions.propose(update({ productId: "candle", set: { price: 22, stock: 10 } }));
    await edit("books/candle", { stockLevel: 7 });
    const done = await actions.apply(plan.id);
    expect(done).toMatchObject({ status: "partly", skipped: [{ label: "Stock", reason: "It has changed since." }] });
    expect(at("books/candle")).toMatchObject({ retailPrice: 22, stockLevel: 7 });
    // Undo only touches what was made.
    await actions.undo(plan.id);
    expect(at("books/candle")).toMatchObject({ retailPrice: 20, stockLevel: 7 });
  });

  it("Undo never overwrites a sale made since", async () => {
    const plan = await actions.propose(update({ productId: "shirt", variantId: "m", set: { stock: 12 } }));
    await actions.apply(plan.id);
    expect(at("books/shirt").variants[1]).toMatchObject({ stockLevel: 12, stock: 12 });
    await edit("books/shirt", { variants: at("books/shirt").variants.map((v) => (v.id === "m" ? { ...v, stockLevel: 11, stock: 11 } : v)) });
    const undone = await actions.undo(plan.id);
    expect(undone.skipped).toHaveLength(1);
    expect(at("books/shirt").variants[1].stockLevel).toBe(11);
  });

  it("changes nothing at all when every line has moved", async () => {
    const plan = await actions.propose(update({ productId: "candle", set: { price: 22 } }));
    await edit("books/candle", { retailPrice: 25 });
    await expect(actions.apply(plan.id)).rejects.toThrow("Everything on this plan has changed");
    expect(at("books/candle").retailPrice).toBe(25);
  });

  it.each([
    [{ productId: "shirt", set: { stock: 4 } }, "say which one"],
    [{ productId: "candle", set: { price: -1 } }, "0 or more"],
    [{ productId: "candle", set: { title: " " } }, "can't be empty"],
    [{ productId: "gone", set: { price: 1 } }, "no such book"],
    [{ productId: "candle", set: { price: 20 } }, "Nothing would change"],
    [{ productId: "candle", set: { status: "published" } }, "Nothing would change"],
  ])("refuses %j", async (item, message) => {
    await expect(actions.propose(update(item))).rejects.toThrow(message);
  });

  it("leaves stock the stockroom looks after, and stock the shop doesn't count", async () => {
    setUp({ "systemStatus/inventoryLink": { links: { candle: { _: "sku" } } }, "books/print": { title: "Print", retailPrice: 5 } });
    await expect(actions.propose(update({ productId: "candle", set: { stock: 1 } }))).rejects.toThrow("inventory app");
    await expect(actions.propose(update({ productId: "print", set: { stock: 1 } }))).rejects.toThrow("doesn't count stock");
  });

  it("forgets a plan that was dismissed or is over a week old", async () => {
    const first = await actions.propose(update({ productId: "candle", set: { price: 22 } }));
    await actions.dismiss(first.id);
    await expect(actions.apply(first.id)).rejects.toThrow("already answered");
    const second = await actions.propose(update({ productId: "candle", set: { price: 23 } }));
    clock = new Date("2026-12-30T15:00:00Z");
    await expect(actions.apply(second.id)).rejects.toThrow("more than a week old");
    expect(await actions.list()).toEqual([]);
  });

  it("has nothing that refunds, charges, deletes, emails or changes settings", async () => {
    for (const action of ["product.delete", "order.refund", "email.send", "settings.update", "__proto__", "constructor"]) {
      await expect(actions.propose({ action })).rejects.toThrow("can't make that change");
    }
  });
});

describe("sales", () => {
  it("puts a book on sale, and Undo takes it all back", async () => {
    const plan = await actions.propose({ action: "sale.start", productIds: ["candle"], percentOff: 25, endsAt: "2026-12-31" });
    expect(plan.summary).toBe("Put Cedar candle on sale, 25% off");
    await actions.apply(plan.id);
    expect(at("books/candle")).toMatchObject({ isOnSale: true, salePrice: 15, saleEndsAt: "2026-12-31" });
    expect(catalogUnitPrice(at("books/candle"), null, NOW)).toBe(15);
    await actions.undo(plan.id);
    expect("isOnSale" in at("books/candle")).toBe(false);
  });

  it("refuses a sale checkout would ignore: editions sell at their own price", async () => {
    await expect(actions.propose({ action: "sale.start", productIds: ["shirt"], percentOff: 25 })).rejects.toThrow("no sale price");
    await expect(actions.propose(update({ productId: "shirt", set: { price: 25 } }))).rejects.toThrow("say which one");
  });

  it("leaves out a book when its price moved after the plan", async () => {
    setUp({ "books/zine": { ...candle(), title: "Zine" } });
    const plan = await actions.propose({ action: "sale.start", productIds: ["zine", "candle"], percentOff: 10 });
    await edit("books/zine", { retailPrice: 40 });
    const done = await actions.apply(plan.id);
    expect(done.status).toBe("partly");
    expect("isOnSale" in at("books/zine")).toBe(false);
    expect(at("books/candle")).toMatchObject({ isOnSale: true, salePrice: 18 });
  });

  it("won't drop a price under a running sale price, and ends a sale", async () => {
    setUp({ "books/candle": { ...candle(), isOnSale: true, salePrice: 15 } });
    await expect(actions.propose(update({ productId: "candle", set: { price: 14 } }))).rejects.toThrow("End the sale first");
    const plan = await actions.propose({ action: "sale.end", productIds: ["candle", "shirt"] });
    await actions.apply(plan.id);
    expect(at("books/candle").isOnSale).toBe(false);
  });

  it.each([[{ percentOff: 95 }, "1 to 90"], [{ percentOff: 10, endsAt: "2026-01-01" }, "has passed"], [{ percentOff: 10, startsAt: "soon" }, "year-month-day"]])("refuses %j", async (extra, message) => {
    await expect(actions.propose({ action: "sale.start", productIds: ["candle"], ...extra })).rejects.toThrow(message);
  });
});

describe("draft products and codes", () => {
  it("adds a draft, and Undo archives it rather than deleting it", async () => {
    const plan = await actions.propose({ action: "product.draft", title: "Wick trimmer", price: 12 });
    await actions.apply(plan.id);
    const path = `books/assistant-${plan.id}`;
    expect(at(path)).toMatchObject({ title: "Wick trimmer", status: "draft", retailPrice: 12 });
    await actions.undo(plan.id);
    expect(at(path).status).toBe("archived");
  });

  it("leaves a draft the owner has since published", async () => {
    const plan = await actions.propose({ action: "product.draft", title: "Wick trimmer", price: 12 });
    await actions.apply(plan.id);
    await edit(`books/assistant-${plan.id}`, { status: "published" });
    expect((await actions.undo(plan.id)).skipped).toHaveLength(1);
    expect(at(`books/assistant-${plan.id}`).status).toBe("published");
  });

  it("makes a code checkout can read, refuses a taken one, and Undo switches it off", async () => {
    const request = { action: "discount.create", code: "winter10", type: "percentage", value: 10, expiryDate: "2027-01-31" };
    const plan = await actions.propose(request);
    await actions.apply(plan.id);
    expect(at(`discounts/assistant-${plan.id}`)).toMatchObject({ code: "WINTER10", isActive: true, usageCount: 0, appliesTo: "all", method: "code" });
    await expect(actions.propose(request)).rejects.toThrow("already in use");
    await actions.undo(plan.id);
    expect(at(`discounts/assistant-${plan.id}`).isActive).toBe(false);
  });

  it.each([[{ value: 150 }, "no more than 100"], [{ type: "freeship" }, "percentage or an amount"], [{ code: "a b" }, "3 to 32"], [{ usageLimit: 0 }, "at least 1"]])("refuses %j", async (extra, message) => {
    await expect(actions.propose({ action: "discount.create", code: "OK10", type: "percentage", value: 10, ...extra })).rejects.toThrow(message);
  });
});
