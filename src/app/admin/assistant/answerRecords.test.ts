import { describe, expect, it } from "vitest";
import { addressKey, packingKey } from "../../../shared/orderQueue";
import { coverOf, coversOf, orderCard, orderSteps } from "./answerRecords";

const order = (over: any = {}) => ({ id: "FRQZ-047691-K2XP", paymentStatus: "paid", status: "paid", paidAt: "2026-12-21T17:00:00Z", customer: { address: { street: "1 Pier Rd", city: "Halifax", state: "NS", zip: "B3H 1A1", country: "Canada" } }, items: [{ id: "a", title: "Fog Zine", quantity: 2, price: 12 }, { id: "g", title: "Card", promoGift: true }], ...over });
const steps = (o: any) => orderSteps(o).map((s) => `${s.label} ${s.state}`);

describe("the records behind an answer", () => {
  it("says where a parcel stands", () => {
    const o = order(), checked = { addressReviewed: addressKey(o) }, packed = { ...checked, packed: packingKey(o) };
    expect(steps(o)).toEqual(["Paid done", "Needs a look now", "Sent next", "Arrived next"]);
    expect(steps({ ...o, operations: checked })[1]).toBe("Pack it now");
    expect(steps({ ...o, operations: packed })).toEqual(["Paid done", "Packed done", "Send it now", "Arrived next"]);
    expect(steps({ ...o, operations: packed, fulfillmentStatus: "shipped", shippedAt: "2026-12-22T17:00:00Z" })).toEqual(["Paid done", "Packed done", "Sent done", "On its way now"]);
    expect(steps({ ...o, fulfillmentStatus: "delivered" }).at(-1)).toBe("Arrived done");
    for (const over of [{ paymentStatus: "unpaid" }, { paymentStatus: "refunded" }, { status: "cancelled" }, { fulfillmentSelection: { method: "pickup" } }]) expect(steps(order(over))).toEqual([]);
  });
  it("lists what was bought, without gifts or anything about the customer", () => {
    const card = orderCard(order());
    expect(card.items).toEqual([{ title: "Fog Zine", detail: "2 copies", value: "CA$24.00", photo: "" }]);
    expect(JSON.stringify(card)).not.toContain("Halifax");
  });
  it("finds a cover by the book's name", () => {
    const covers = coversOf([{ title: "Fog Zine", coverImage: "fog.jpg" }, { title: "Bare" }]);
    expect([coverOf(covers, "fog zine "), coverOf(covers, "Bare"), coverOf(covers, "Toronto fair")]).toEqual(["fog.jpg", "", undefined]);
  });
});
