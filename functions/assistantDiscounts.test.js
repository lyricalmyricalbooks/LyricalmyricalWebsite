import { beforeEach, describe, expect, it } from "vitest";
import { createAssistantActions } from "./assistantActions.js";
import { ALPHABET, discountsForAi, MAX_SET } from "./assistantDiscounts.js";
import { fakeDb } from "./memoryDb.mjs";
import { SHOP, NOW } from "./assistantTasks.js";
import { CODE_ALPHABET, MAX_BATCH } from "../src/app/admin/discountCodes";

let db, actions;
const setUp = (seed = {}) => { db = fakeDb({ ...SHOP, ...seed }); actions = createAssistantActions({ db, deleted: () => null, now: () => NOW }); };
const at = (path) => db.docs[path]?.data;
const make = (request) => actions.propose({ action: "discount.create", ...request });
const change = (code, set) => actions.propose({ action: "discount.update", code, ...set });
const made = async (request) => { const plan = await make(request); await actions.apply(plan.id); return { plan, doc: at(`discounts/assistant-${plan.id}`) }; };
beforeEach(() => setUp());

describe("new discounts of every kind", () => {
  it("free shipping over an amount", async () => {
    const { plan, doc } = await made({ code: "SHIPFREE", type: "freeship", minOrder: 80 });
    expect(plan.says).toEqual([{ label: "Gives", text: "Free shipping" }, { label: "Smallest order", text: "$80" }]);
    expect(doc).toMatchObject({ code: "SHIPFREE", type: "freeship", value: 0, minOrderAmount: 80, isActive: true });
  });
  it("an offer that applies by itself to a collection", async () => {
    const { plan, doc } = await made({ automatic: true, title: "Zine week", type: "percentage", value: 20, onlyCollections: ["zines"], expiryDate: "2026-12-31" });
    expect(plan.summary).toBe("Start the offer Zine week");
    expect(doc).toMatchObject({ method: "automatic", code: "", title: "Zine week", appliesTo: "categories", selectedCategories: ["Zines"] });
  });
  it("buy two get one, more off the more is spent, a free gift", async () => {
    expect((await made({ code: "THREE", type: "bogo", buy: 2 })).doc).toMatchObject({ buyQuantity: 2, getQuantity: 1, getDiscountValue: 100 });
    expect((await made({ code: "MORE", type: "tiered", steps: [{ from: 100, off: 15 }, { from: 50, off: 10 }] })).doc.tiers).toEqual([{ minSpend: 50, value: 10, type: "percentage" }, { minSpend: 100, value: 15, type: "percentage" }]);
    expect((await made({ automatic: true, title: "Free zine", type: "gift", giftBook: "fog", minOrder: 60 })).doc).toMatchObject({ giftBookId: "fog", method: "automatic" });
  });
  it("a set of codes that each work once, and Undo takes away the unused", async () => {
    const plan = await make({ howMany: 12, codeStart: "thanks", type: "percentage", value: 10 });
    expect(plan.changes.filter((l) => !l.quiet)).toHaveLength(1);
    await actions.apply(plan.id);
    const all = () => Object.entries(db.docs).filter(([, d]) => /^THANKS-/.test(d.data.code || ""));
    expect(all()).toHaveLength(12);
    expect(all()[0][1].data).toMatchObject({ usageLimit: 1, usageCount: 0, isActive: true });
    await db.collection("discounts").doc(all()[0][0].split("/")[1]).update({ usageCount: 1 });
    await actions.undo(plan.id);
    expect(all()).toHaveLength(1);
    expect([ALPHABET, MAX_SET]).toEqual([CODE_ALPHABET, MAX_BATCH]);
  });
  it.each([
    [{ code: "GIFT", type: "gift", giftBook: "fog" }, "automatic offer"], [{ automatic: true, type: "percentage", value: 10 }, "title"], [{ code: "NOPE", type: "percentage" }, "how much"], [{ code: "NOPE", type: "tiered", steps: [] }, "ascending"],
    [{ code: "NOPE", type: "percentage", value: 10, onlyCollections: ["Maps"] }, "no collection called"], [{ automatic: true, title: "One each", type: "percentage", value: 5, oncePerCustomer: true }, "tell customers apart"], [{ howMany: 900, type: "percentage", value: 5 }, "Up to 200"], [{ automatic: true, title: "G", type: "gift", giftBook: "salt" }, "has editions"],
  ])("refuses %j", async (request, words) => { await expect(make(request)).rejects.toThrow(words); });
});

describe("discounts there are", () => {
  it("adds and takes away rules, with an Undo", async () => {
    const plan = await change("SPRING", { onlyBooks: ["fog", "night"], minOrder: 40 });
    expect(plan.changes.filter((l) => !l.quiet).map((l) => [l.label, l.shown.from, l.shown.to])).toEqual([["For", "Every book", "Fog Zine, Night Walks"], ["Smallest order", "Any", "$40"]]);
    await actions.apply(plan.id);
    expect(at("discounts/spring")).toMatchObject({ appliesTo: "products", selectedProducts: ["fog", "night"], minOrderAmount: 40 });
    await actions.undo(plan.id);
    expect(at("discounts/spring").minOrderAmount ?? null).toBe(null);
  });
  it("finds an offer by its name", async () => {
    const { plan } = await made({ automatic: true, title: "Zine week", type: "bogo", buy: 1 });
    const next = await change("zine week", { getPercentOff: 50 });
    expect(next.changes.map((l) => [l.label, l.shown.from, l.shown.to])).toEqual([["Gives", "Buy 1, get 1 free", "Buy 1, get 1 at 50% off"]]);
    expect((await change("Zine week", { on: false })).summary).toBe("End the offer Zine week");
    expect(plan.id).toBeTruthy();
  });
  it("tells the AI the rules but never whose addresses", async () => {
    await made({ code: "FRIENDS", type: "percentage", value: 30, onlyEmails: ["ada@example.com"] });
    const all = await discountsForAi({ db });
    expect(all.find((d) => d.code === "FRIENDS")).toMatchObject({ onlySomeCustomers: true, gives: "30% off" });
    expect(JSON.stringify(all)).not.toContain("ada@");
  });
});
