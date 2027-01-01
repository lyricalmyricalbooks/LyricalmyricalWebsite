import { describe, expect, it } from "vitest";
import { addressKey, packingKey } from "../fulfillment";
import { addressLines, boxInches, cad, copiesIn, dayWords, extrasOf, finished, names, onTheWay, placeOf, stepOf, stepWords, storyOf, toHand, toPack, toSend } from "./orderWork";

const now = Date.now(), ago = (d: number) => new Date(now - d * 864e5).toISOString();
const order = (over: any = {}): any => ({
  id: "o1", orderId: "LMB-1", status: "processing", paymentStatus: "paid", createdAt: ago(1), total: 40, shippingMethod: "Canada Post Expedited",
  customer: { name: "Ana Reyes", email: "ana@example.com", address: { street: "12 Example St", city: "Toronto", state: "ON", zip: "M6G 3H1", country: "Canada" } },
  items: [{ id: "b1", title: "Winter Ledger", quantity: 1, price: 40 }], operations: {}, ...over,
});
const seen = (o: any, more: any = {}) => ({ ...o, operations: { ...o.operations, addressReviewed: addressKey(o), ...more } });
const packed = (o: any, more: any = {}) => seen(o, { packed: packingKey(o), ...more });

describe("an order's one next step on a phone", () => {
  it("goes address or packing, then postage, then the counter, then nothing", () => {
    const o = seen(order());
    expect(stepOf(o)).toBe("pack");
    expect(stepOf(packed(order()))).toBe("postage");
    expect(stepOf({ ...packed(order()), labelUrl: "https://x/l.pdf" })).toBe("hand");
    expect(stepOf({ ...packed(order()), labelUrl: "https://x/l.pdf", shippedAt: ago(0), fulfillmentStatus: "shipped", status: "shipped" })).toBe("wait");
  });
  it("never calls a test label ready to hand over", () => {
    expect(stepOf({ ...packed(order(), { labelTest: true }), labelUrl: "https://x/l.pdf" })).toBe("postage");
  });
  it("sends a reader's request, a hold or an empty order to its own page, never to the pack line", () => {
    const asks = seen(order({ customerRequest: { status: "open", type: "cancel" } })), held = seen(order(), { hold: "Waiting for a signature" });
    for (const o of [asks, held, seen(order({ items: [] }))]) expect(stepOf(o)).toBe("look");
    expect(toPack([asks, held])).toEqual([]);
  });
  it("says the step in a few words", () => {
    expect(stepWords(packed(order()))).toBe("Buy the postage");
    expect(stepWords({ ...packed(order()), labelUrl: "https://x/l.pdf" })).toBe("Hand it over");
  });
});

describe("the lists", () => {
  it("packs the longest wait first, and leaves out test and archived orders", () => {
    const list = [seen(order({ id: "new", createdAt: ago(0) })), seen(order({ id: "old", createdAt: ago(9) })), seen(order({ id: "test", isTest: true })), seen(order({ id: "gone", archivedAt: ago(1) }))];
    expect(toPack(list).map((o) => o.id)).toEqual(["old", "new"]);
  });
  it("keeps each order in one place", () => {
    const list = [seen(order({ id: "a" })), { ...packed(order({ id: "b" })), labelUrl: "https://x/l.pdf" }, seen(order({ id: "c", status: "shipped", fulfillmentStatus: "shipped", shippedAt: ago(1) })), seen(order({ id: "d", status: "delivered", fulfillmentStatus: "delivered", shippedAt: ago(4), deliveredAt: ago(1) }))];
    expect(toSend(list).map((o) => o.id).sort()).toEqual(["a", "b"]);
    expect(toHand(list).map((o) => o.id)).toEqual(["b"]);
    expect(onTheWay(list).map((o) => o.id)).toEqual(["c"]);
    expect(finished(list).map((o) => o.id)).toEqual(["d"]);
  });
});

describe("words", () => {
  it("names the country only when it isn't home", () => {
    expect(placeOf(order())).toBe("Toronto");
    expect(placeOf(order({ customer: { address: { city: "Berlin", country: "DE" } } }))).toBe("Berlin, Germany");
    expect(addressLines(order())).toEqual(["12 Example St", "Toronto, ON M6G 3H1", "Canada"]);
  });
  it("puts the year on a day only when it is far away", () => {
    const jan = Date.parse("2027-01-05T12:00:00Z");
    expect(dayWords("2026-12-30T12:00:00Z", jan)).toBe("Dec 30");
    expect(dayWords("2025-12-30T12:00:00Z", jan)).toBe("Dec 30, 2025");
    expect(dayWords("")).toBe("");
  });
  it("counts copies, writes money to the cent and lists names once each", () => {
    expect(copiesIn(order({ items: [{ quantity: 2 }, { quantity: "3" }, {}] }))).toBe(5);
    expect(cad(18.4)).toBe("CA$18.40");
    expect([names([]), names(["Ana"]), names(["Ana", "Ana", "Ben"]), names(["Ana", "Ben", "Cy", "Di"])]).toEqual(["", "Ana", "Ana and Ben", "Ana, Ben and 2 more"]);
  });
  it("tells what happened, newest first", () => {
    const o = packed(order({ createdAt: ago(3), paidAt: ago(3), shippedAt: ago(1) }), { packedAt: ago(2) });
    expect(storyOf(o).map((s) => s.t)).toEqual(["Sent", "Packed", "Paid CA$40.00", "Ordered"]);
  });
  it("asks for nothing extra when a book is plain", () => { expect(extrasOf(order())).toEqual([]); });
});

describe("a saved box", () => {
  it("is measured in inches when a parcel is packed, however it was saved", () => {
    expect(boxInches({ length: "26", width: "20", height: "4", distance_unit: "cm" })).toEqual({ length: "10.2", width: "7.9", height: "1.6" });
    expect(boxInches({ length: "9", width: 6, height: "1" })).toEqual({ length: "9", width: "6", height: "1" });
  });
});
