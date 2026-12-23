import { beforeEach, describe, expect, it } from "vitest";
import { createAssistantActions } from "./assistantActions.js";
import { createReads } from "./assistantReads.js";
import { pressOf } from "./assistantAsk.js";
import { fakeDb } from "./memoryDb.mjs";
import { NOW, SHOP } from "./assistantTasks.js";

const OWL = "tradeAccounts/hello@owlandpage.example", DOCK = "tradeAccounts/orders@dockside.example", INVOICE = "TRADE-7F3A9C21B0";
let db, actions, reads;
beforeEach(() => {
  db = fakeDb(structuredClone(SHOP));
  actions = createAssistantActions({ db, deleted: () => null, now: () => NOW });
  reads = createReads({ db, store: {}, now: () => NOW });
});
const trade = (what, over = {}) => actions.propose({ action: "trade.step", do: what, ...over });
const told = (c) => Object.fromEntries(c.says.map((s) => [s.label, s.text]));
const edit = (path, patch) => { const [col, id] = path.split("/"); return db.collection(col).doc(id).update(patch); };

describe("bookshops through the Assistant", () => {
  it("never tells the AI who works at a shop, where it is, or how to write to it", async () => {
    const seen = JSON.stringify([await reads.bookshops(), await reads.waiting(), await reads.orders()]);
    expect(seen).toMatch(/Owl & Page/);
    expect(seen).not.toMatch(/Remy|Noor|@|Elm Street/);
    const card = await trade("approve", { shop: "owl" });
    expect(card.summary).toBe("Approve the bookshop Owl & Page, 40% off");
    expect(told(card).Contact).toBe("Remy Clarke, hello@owlandpage.example");
  });

  it("approves on the usual terms unless the owner said others, and hands the page's own step over", async () => {
    const usual = await trade("approve", { shop: "Owl & Page" });
    expect((await actions.press(usual.id)).args).toEqual({ step: "approve", body: { email: "hello@owlandpage.example", terms: { percent: 40, pay: "card", days: 30 } } });
    const own = await trade("approve", { percent: 45, days: 60 }); // only one waits, and days to pay means an invoice
    expect((await actions.press(own.id)).args.body.terms).toEqual({ percent: 45, pay: "invoice", days: 60 });
    expect(db.docs[OWL].data.status).toBe("asked"); // nothing changes on the server: the press does it in the browser
  });

  it("takes terms for a shop that still asks as a yes with those terms", async () => {
    const card = await trade("terms", { shop: "Owl", percent: 45, pay: "invoice", days: 30 });
    expect(card.press.button).toBe("Approve Owl & Page and email them");
    expect((await actions.press(card.id)).args).toEqual({ step: "approve", body: { email: "hello@owlandpage.example", terms: { percent: 45, pay: "invoice", days: 30 } } });
  });
  it("changes only the terms that were said", async () => {
    const card = await trade("terms", { shop: "Dockside", percent: 45 });
    expect(told(card)).toMatchObject({ Discount: "40% now, then 45%", Pays: "On invoice, 30 days to pay" });
    expect((await actions.press(card.id)).args.body.terms).toEqual({ percent: 45, pay: "invoice", days: 30 });
    await expect(trade("terms", { shop: "Dockside", percent: 40 })).rejects.toThrow("already");
    await expect(trade("terms", { shop: "Dockside", percent: 90 })).rejects.toThrow("1% to 70%");
  });

  it("refuses what doesn't fit where a shop stands, in the page's own words", async () => {
    await expect(trade("decline", { shop: "Dockside" })).rejects.toThrow("Pause it instead");
    await expect(trade("pause", { shop: "Owl" })).rejects.toThrow("still waiting for your answer");
    await expect(trade("approve", { shop: "Nowhere" })).rejects.toThrow("There is: ");
    await expect(trade("constructor", { shop: "Owl" })).rejects.toThrow("Say what to do");
  });

  it("does nothing when the shop's account moved since the card was put up", async () => {
    const card = await trade("approve", { shop: "Owl" });
    await edit(OWL, { status: "declined" });
    const { act, stopped } = await actions.press(card.id);
    expect([act, !!stopped]).toEqual([undefined, true]);
    const pause = await trade("pause", { shop: "Dockside" });
    expect(told(pause)["Open invoices"]).toBe("1, CA$120.00");
    await edit(DOCK, { percent: 50 });
    expect((await actions.press(pause.id)).act).toBeUndefined();
  });

  it("adds a shop from the owner's words, and asks for what is missing", async () => {
    await expect(trade("add", { shop: "Pine Books" })).rejects.toThrow("email address");
    await expect(trade("add", { shop: "Pine Books", email: "hi@pine.example" })).rejects.toThrow("full address");
    await expect(trade("add", { shop: "Again", email: "orders@dockside.example", street: "1 Pine", city: "Halifax", province: "NS", postalCode: "B3H 1A1" })).rejects.toThrow("already on your list");
    const card = await trade("add", { shop: "Pine Books", email: "Hi@Pine.example", street: "1 Pine", city: "Halifax", province: "NS", postalCode: "B3H 1A1" });
    expect((await actions.press(card.id)).args.body).toMatchObject({ email: "hi@pine.example", details: { shop: "Pine Books", address: { country: "Canada" } }, terms: { percent: 40, pay: "card" } });
  });

  it("only passes on what its tool offers", () => {
    expect(pressOf("bookshop_step", { do: "approve", shop: "Owl", account: "someone@else.example" })).toEqual({ action: "trade.step", do: "approve", shop: "Owl" });
  });
});

describe("a bookshop's order on invoice", () => {
  it("waits to be sent like a paid one, and is no money until it is paid", async () => {
    const before = await reads.websiteSales();
    await edit(`orders/${INVOICE}`, { fulfillmentStatus: "" });
    const fresh = createReads({ db, store: {}, now: () => NOW });
    const after = await fresh.websiteSales();
    expect([after.waitingToSend - before.waitingToSend, after.moneyCAD, after.orders]).toEqual([1, before.moneyCAD, before.orders]);
    const [row] = (await fresh.orders({ order: "Dockside" })).orders;
    expect(row).toMatchObject({ bookshop: "Dockside Books", notPaidYet: "on invoice, due 2026-12-12", state: "waiting to be sent" });
    expect((await actions.propose({ action: "order.work", orders: ["Dockside"], do: "hold", reason: "Wait" })).status).toBe("proposed");
  });

  it("is closed by marking it paid, says so, and is never archived before", async () => {
    await expect(actions.propose({ action: "order.work", orders: ["Dockside"], do: "archive" })).rejects.toThrow("invoice isn't paid yet");
    const card = await actions.propose({ action: "order.step", order: "Dockside Books", do: "paid" });
    expect(card.press.button).toBe("Yes, I got the CA$120.00");
    expect(card.warn).toContain("closes the shop's invoice");
  });

  it("shows late invoices and shops that ask among what waits", async () => {
    expect((await reads.waiting()).website).toMatchObject({ bookshopsAsking: ["Owl & Page"], bookshopInvoicesLate: [{ shop: "Dockside Books", totalCAD: 120, due: "2026-12-12" }] });
  });
});
