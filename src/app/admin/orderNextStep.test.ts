import { describe, expect, it } from "vitest";
import { addressKey } from "./fulfillment";
import { nextStep } from "./orderNextStep";
import { attentionReason } from "./ordersDesk";

const address = { street: "12 Main St", city: "Toronto", state: "ON", zip: "M6G 3H1", country: "CA" };
const order = (o: any = {}) => {
  const base: any = { id: "a", orderId: "LMB-1", paymentStatus: "paid", fulfillmentStatus: "unfulfilled", items: [{ id: "b", title: "Book", quantity: 1 }], customer: { name: "Ada", email: "a@example.com", address }, ...o };
  return { ...base, operations: { addressReviewed: addressKey(base), ...(o.operations || {}) } };
};

describe("the next step on every order", () => {
  it("asks for the address first, then to pack", () => {
    expect(nextStep(order({ operations: { addressReviewed: "" } }))).toMatchObject({ label: "Check the address", act: true });
    expect(nextStep(order())).toMatchObject({ label: "Pack it", act: true });
  });
  it("puts a customer's request, a double payment and a dispute before packing", () => {
    expect(nextStep(order({ customerRequest: { status: "open", type: "return" } }))).toEqual({ label: "Answer the request", act: true, why: "Asks to return" });
    expect(nextStep(order({ duplicatePayments: [{ provider: "stripe" }] })).label).toBe("Refund the extra");
    expect(nextStep(order({ disputeStatus: "needs_response" })).label).toBe("Answer the dispute");
  });
  it("sends a rejected refund to the refund, not the address", () => {
    const failed = { refund: { status: "failed" } };
    expect(nextStep(order(failed))).toMatchObject({ label: "Fix the refund", act: true });
    expect(nextStep(order({ ...failed, operations: { addressReviewed: "" } })).label).toBe("Fix the refund");
    expect(attentionReason(order(failed))).toBe("⚠ The refund failed");
  });
  it("never offers a step while Stripe is still confirming or money went back", () => {
    expect(nextStep(order({ paymentStatus: "unpaid", reconciliationPending: true }))).toMatchObject({ label: "Waits for Stripe", act: false });
    expect(nextStep(order({ paymentStatus: "refunded" }))).toMatchObject({ label: "Refunded", act: false });
    expect(nextStep(order({ paymentStatus: "pending" }))).toMatchObject({ label: "Waits for payment", act: false });
  });
  it("says why an order on hold needs a look", () => {
    expect(nextStep(order({ operations: { hold: "Signed copy" } }))).toEqual({ label: "Check the order", act: true, why: "On hold: Signed copy" });
  });
});
