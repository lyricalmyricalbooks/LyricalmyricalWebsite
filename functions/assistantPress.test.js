import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { createAssistantActions, linesForAi, PRESS_NAMES } from "./assistantActions.js";
import { fakeDb } from "./memoryDb.mjs";
import { SHOP, NOW } from "./assistantTasks.js";
import { addressKey, packingKey } from "./shared/orderQueue.js";

let db, actions, clock, drafted;
const setUp = (seed = {}) => {
  db = fakeDb(structuredClone({ ...SHOP, ...seed })); clock = NOW; drafted = [];
  actions = createAssistantActions({ db, deleted: () => null, now: () => clock, draft: async (ask) => { drafted.push(ask); return ask.note ? `Hello Priya,\n\n${ask.note}` : "Hello Priya,\n\n[Whether it is still in print.]"; } });
};
const edit = (path, patch) => { const [col, id] = path.split("/"); return db.collection(col).doc(id).update(patch); };
const shop = () => JSON.stringify(Object.fromEntries(Object.entries(db.docs).filter(([p]) => !/^(assistantChanges|audit-log)\//.test(p))));
const refund = (over = {}) => actions.propose({ action: "order.refund", order: "Tomas", ...over });
const step = (order, what, over = {}) => actions.propose({ action: "order.step", order, do: what, ...over });
const publish = (what, act, id) => actions.propose({ action: "shop.publish", what, do: act, id });
const told = (change) => Object.fromEntries(change.says.map((s) => [s.label, s.text]));
beforeEach(() => setUp());

describe("a named button", () => {
  it("says exactly what it does, and changes nothing when it is put up or pressed: the browser does it", async () => {
    const before = shop(), card = await refund();
    expect(card).toMatchObject({ status: "proposed", make: null, changes: [], press: { button: "Refund CA$38.00" } });
    expect(told(card)).toMatchObject({ Buyer: "Tomas Berg", "Goes back to": "The card they paid with", Books: "1 copy back in stock" });
    const { act, args, change } = await actions.press(card.id, {}, "owner@example.com");
    expect([act, args]).toEqual(["refund", { orderId: "2", reason: "Refunded by the owner", restock: true, amountMinor: null, restockLines: [] }]);
    expect(change.status).toBe("pressing");
    expect(shop()).toBe(before);
    expect((await actions.pressed(card.id, { ok: true }, "owner@example.com")).status).toBe("done");
    expect(Object.entries(db.docs).filter(([p, d]) => p.startsWith("audit-log/") && d.data.message.startsWith("Assistant, button pressed: Refund CA$38.00"))).toHaveLength(1);
  });

  it("can't be answered with a yes, an undo, or a second press", async () => {
    const card = await refund();
    await expect(actions.apply(card.id)).rejects.toThrow("its own button");
    await actions.press(card.id);
    await expect(actions.press(card.id)).rejects.toThrow("being done right now");
    await actions.pressed(card.id, { ok: true });
    await expect(actions.press(card.id)).rejects.toThrow("already done");
    await expect(actions.undo(card.id)).rejects.toThrow("can't be undone");
    // A late or repeated report never opens it again.
    expect((await actions.pressed(card.id, { ok: false, sure: true })).status).toBe("done");
  });

  it("stops and shows the card again when anything about it moved since", async () => {
    const card = await refund();
    await edit("orders/2", { refundedAmountMinor: 1000 });
    const { stopped, act, change } = await actions.press(card.id);
    expect(act).toBeUndefined();
    expect(stopped).toContain("nothing was done");
    expect(change).toMatchObject({ status: "proposed", press: { button: "Refund CA$28.00" } });
    expect((await actions.press(card.id)).act).toBe("refund");
  });

  it("stops when it can't be done any more, and a week later", async () => {
    const card = await refund();
    await edit("orders/2", { paymentStatus: "refunded" });
    await expect(actions.press(card.id)).rejects.toThrow("already been refunded");
    const old = await publish("book", "publish", "winter");
    clock = new Date("2026-12-31T15:00:00Z");
    await expect(actions.press(old.id)).rejects.toThrow("more than a week old");
  });

  it("goes back to waiting with what went wrong, and says so when nobody knows how it ended", async () => {
    const card = await refund();
    await actions.press(card.id);
    expect(await actions.pressed(card.id, { ok: false, sure: true, problem: "Stripe said no." })).toMatchObject({ status: "proposed", press: { problem: "Stripe said no." } });
    await actions.press(card.id);
    expect((await actions.pressed(card.id, { ok: false, sure: false })).status).toBe("unsure");
    await actions.press(card.id);
    // The tab was closed: nobody reported back.
    clock = new Date(NOW.getTime() + 5 * 60000);
    expect((await actions.list()).find((c) => c.id === card.id).status).toBe("unsure");
    expect((await actions.dismiss(card.id)).status).toBe("dismissed");
  });

  it("tells the AI nothing about the person: only the summary, which never names them", async () => {
    for (const card of [await refund(), await actions.propose({ action: "message.answer", from: "Priya", say: "Yes, it is." }), await actions.propose({ action: "person.data", do: "erase", email: "tomas@example.com" }).catch(() => null)]) {
      if (!card) continue;
      expect(linesForAi(card)).toEqual([]);
      expect(card.summary).not.toMatch(/tomas|priya|@/i);
    }
  });
});

describe("refunds", () => {
  it("refunds an amount, with only the copies asked for back in stock, and never more than is left", async () => {
    const card = await refund({ amount: 10, reason: "Bent corner", booksBack: [{ bookId: "harbour", copies: 1 }] });
    expect(card.press.button).toBe("Refund CA$10.00");
    expect((await actions.press(card.id)).args).toEqual({ orderId: "2", reason: "Bent corner", restock: false, amountMinor: 1000, restockLines: [{ index: 0, quantity: 1 }] });
    await expect(refund({ amount: 39 })).rejects.toThrow();
    await expect(refund({ amount: -1 })).rejects.toThrow("above 0");
    await expect(refund({ order: "WEB-6" })).rejects.toThrow("Only a paid order");
  });
  it("asks which order when a name fits several", async () => {
    await expect(refund({ order: "Ada" })).rejects.toThrow("More than one order fits");
    await expect(refund({ order: "9999" })).rejects.toThrow("can't find");
  });
  it("waits for books that are on their way back, and for a gift card that was spent", async () => {
    await edit("orders/2", { customerRequest: { type: "return", status: "open" }, returnProgress: { state: "approved" } });
    await expect(refund()).rejects.toThrow("on their way back");
    setUp({ "giftCards/g": { initialMinor: 3800, balanceMinor: 1000 } });
    await edit("orders/2", { giftCardsIssued: [{ id: "g" }] });
    await expect(refund()).rejects.toThrow("already been spent");
  });
});

describe("steps of an order", () => {
  it("marks only an order paid by hand as paid; card and PayPal wait for the payment itself", async () => {
    const card = await step("WEB-6", "paid");
    expect(card.press.button).toBe("Yes, I got the CA$900.00");
    expect((await actions.press(card.id)).act).toBe("markPaid");
    await edit("orders/6", { paymentMethod: "stripe" });
    await expect(step("WEB-6", "paid")).rejects.toThrow("only marked paid by the payment itself");
  });
  it("cancels only what was never paid", async () => {
    expect((await step("WEB-6", "cancel")).press.button).toBe("Cancel this order");
    await expect(step("Tomas", "cancel")).rejects.toThrow("refunded, not cancelled");
  });
  it("marks as sent only what is packed, with its tracking", async () => {
    await expect(step("Tomas", "sent", { carrier: "Canada Post", number: "1" })).rejects.toThrow();
    const o = SHOP["orders/2"];
    setUp({ "order-operations/2": { addressReviewed: addressKey(o), packed: packingKey(o), activity: [] } });
    await expect(step("Tomas", "sent")).rejects.toThrow("carrier and the tracking number");
    await expect(step("Tomas", "sent", { carrier: "Canada Post", number: "1", link: "javascript:alert(1)" })).rejects.toThrow("https://");
    const card = await step("Tomas", "sent", { carrier: "Canada Post", number: "70123" });
    expect((await actions.press(card.id)).args).toMatchObject({ orderId: "2", step: "dispatch", details: { trackingCarrier: "Canada Post", trackingNumber: "70123" } });
  });
  it("buys postage only at a price the owner picked", async () => {
    const o = SHOP["orders/2"];
    setUp({ "order-operations/2": { addressReviewed: addressKey(o), packed: packingKey(o), activity: [] } });
    const card = await step("Tomas", "buy_postage");
    expect(card.press).toMatchObject({ choose: "postage", orderId: "2" });
    await expect(actions.press(card.id)).rejects.toThrow("Pick one of the prices");
    expect((await actions.press(card.id, { choice: { shipmentId: "s", rateId: "r" } })).args).toEqual({ orderId: "2", shipmentId: "s", rateId: "r" });
  });
  it("answers a return in order, with words the owner can still change", async () => {
    await edit("orders/4", { customerRequest: { type: "return", status: "open" } });
    await expect(step("WEB-4", "return_arrived")).rejects.toThrow();
    const card = await step("WEB-4", "approve_return", { say: "Send it back to the shop." });
    expect(card.press.edit.value).toBe("Send it back to the shop.");
    expect((await actions.press(card.id, { words: "Bring it by." })).args).toMatchObject({ step: "approved", words: "Bring it by." });
  });
  it.each(["delete", "cancel_postage", "postage_checked", "books_back", "payment_settled", "delivered", "collected", "email_shipping"])("refuses %s when the order isn't there yet", async (what) => {
    await expect(step("Tomas", what)).rejects.toThrow();
  });
});

describe("a customer's message", () => {
  it("shows what they wrote and a draft to change, and never sends a gap", async () => {
    const card = await actions.propose({ action: "message.answer", from: "Priya" });
    expect(card.press).toMatchObject({ button: "Send to Priya Shah" });
    expect(db.docs["assistantChanges/" + card.id].data.people).toEqual([createHash("sha256").update("priya@example.com").digest("hex")]);
    expect(card).not.toHaveProperty("people");
    expect(told(card)["They wrote"]).toContain("still in print");
    await expect(actions.press(card.id)).rejects.toThrow("Fill in [Whether it is still in print.] first.");
    const { act, args } = await actions.press(card.id, { words: "Yes, it is." });
    expect([act, args]).toEqual(["answerMessage", { messageId: "m1", words: "Yes, it is." }]);
    // Pressing works it out again without asking the AI for new words.
    expect(drafted).toHaveLength(1);
  });
  it("stops when it was answered elsewhere since", async () => {
    const card = await actions.propose({ action: "message.answer", from: "Priya", say: "Yes." });
    await edit("contactMessages/m1", { replies: [{ body: "Yes" }] });
    expect((await actions.press(card.id)).stopped).toBeTruthy();
  });
});

describe("gift cards", () => {
  const issue = { action: "giftcard", do: "issue", amount: 50, name: "Sam Reed", email: "sam@example.com" };
  it("makes one, marked, so a press whose answer was lost never makes a second", async () => {
    const card = await actions.propose(issue);
    expect(card.press.button).toBe("Make and email a CA$50.00 gift card");
    const { args } = await actions.press(card.id);
    expect(args).toMatchObject({ op: "issue", payload: { amountMinor: 5000, sendEmail: true }, mark: `From the Assistant (${card.id})` });
    await actions.pressed(card.id, { ok: false, sure: false });
    await db.collection("giftCards").doc("new").set({ note: args.mark, balanceMinor: 5000 });
    expect(await actions.press(card.id)).toMatchObject({ stopped: expect.stringContaining("nothing was done twice"), change: { status: "done" } });
  });
  it("changes a balance within what is on it", async () => {
    setUp({ "giftCards/g": { last4: "7KQ2", initialMinor: 5000, balanceMinor: 2000 } });
    const card = await actions.propose({ action: "giftcard", do: "take_off", card: "7kq2", amount: 5 });
    expect((await actions.press(card.id)).args.payload).toMatchObject({ id: "g", deltaMinor: -500 });
    await expect(actions.propose({ action: "giftcard", do: "take_off", card: "7kq2", amount: 30 })).rejects.toThrow("only CA$20.00 left");
    await expect(actions.propose({ ...issue, amount: 20000 })).rejects.toThrow("between $1 and $10,000");
  });
});

describe("what shoppers see", () => {
  it("publishes, hides, releases and deletes a book, saying what is still missing", async () => {
    const card = await publish("book", "publish", "winter");
    expect(card.press.button).toBe("Publish Winter Rooms");
    expect(card.warn).toContain("Still missing: a description, its weight for the postage.");
    await expect(publish("book", "publish", "fog")).rejects.toThrow("already on the website");
    expect((await publish("book", "delete", "moons")).press.button).toBe("Delete Paper Moons");
    await edit("books/fog", { comingSoon: true });
    expect((await publish("book", "release", "fog")).press.button).toBe("Put it on sale");
  });
  it("won't publish a book without a price", async () => {
    await edit("books/winter", { retailPrice: "" });
    await expect(publish("book", "publish", "winter")).rejects.toThrow("no price yet");
  });
  it("publishes the design only while it is the one that was shown", async () => {
    await expect(publish("design", "publish")).rejects.toThrow("no changes waiting");
    setUp({ "themes/workspace": { rev: 4, draft: { heroPage: { a: 1 } } } });
    const card = await publish("design", "publish");
    expect(told(card)["Parts that change"]).toContain("Home page");
    await edit("themes/workspace", { rev: 5, draft: { heroPage: { a: 2 } } });
    expect((await actions.press(card.id)).stopped).toBeTruthy();
    expect((await actions.press(card.id)).args).toEqual({ rev: 5 });
  });
  it("deletes a code, a page, unused photos and shipping rates no other way than named", async () => {
    expect((await actions.press((await publish("code", "delete", "spring")).id)).args).toEqual({ codeId: "spring" });
    expect((await publish("page", "delete", "about")).press.button).toBe("Delete About");
    expect((await publish("photo", "delete", "m-studio")).press.button).toBe("Delete this photo");
    await edit("pages/about", { body: "<img src=\"https://example.com/studio-800.webp\">" });
    await expect(publish("photo", "delete", "m-studio")).rejects.toThrow("still used in a page");
    expect((await publish("shipping_profile", "delete", "Zines by letter post")).press.button).toBe("Delete Zines by letter post");
    await expect(publish("shipping_profile", "delete", "general-profile")).rejects.toThrow("can't be deleted");
    await expect(publish("code", "hide", "spring")).rejects.toThrow();
  });
});

describe("a person's data, and emails that didn't go", () => {
  it("won't erase someone whose order still has to go", async () => {
    await expect(actions.propose({ action: "person.data", do: "erase", email: "tomas@example.com" })).rejects.toThrow("still has to be sent");
    const card = await actions.propose({ action: "person.data", do: "export", email: "Tomas@example.com" });
    expect((await actions.press(card.id)).args).toMatchObject({ email: "tomas@example.com", erase: false });
  });
  it("sends again only the emails that were on the card", async () => {
    await expect(actions.propose({ action: "email.waiting", do: "retry" })).rejects.toThrow("No emails are waiting");
    setUp({ "emailOutbox/a": { to: "a@example.com", subject: "Your order", status: "failed", createdAt: "1" }, "emailOutbox/b": { to: "b@example.com", subject: "Sent", status: "sent", createdAt: "2" } });
    const card = await actions.propose({ action: "email.waiting", do: "retry" });
    expect(card.press.button).toBe("Send 1 email again");
    expect((await actions.press(card.id)).args).toEqual({ stop: false, ids: ["a"] });
  });
});

it("every kind of button is on the list", () => {
  expect(PRESS_NAMES).toEqual(["order.refund", "order.step", "message.answer", "message.delete", "message.mark", "giftcard", "shop.publish", "person.data", "email.waiting", "trade.step", "design.step", "link.step", "shop.step", "shop.file"]);
});
