import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ refundOrder: vi.fn(), manageReturn: vi.fn(), updateOrder: vi.fn() }));
vi.mock("./api", () => ({ adminApi: api }));
import { inspectionState, returnAmount, returnLines, returnRefund, takeReturnStep } from "./returnCase";

const order = (inspection?: any[]) => ({ id: "o1", total: 60, currency: "CAD", paymentStatus: "paid", items: [{ title: "A", quantity: 2, price: 20 }, { title: "B", quantity: 1, price: 20 }, { title: "C", quantity: 1, price: 0, format: "E-book (PDF)" }], customerRequest: { type: "return" }, operations: { returnCase: { status: "inspected", inspection } } });
beforeEach(() => Object.values(api).forEach((f) => f.mockReset()));

describe("a return", () => {
  it("needs every printed line counted, and something back", () => {
    const lines = returnLines(order());
    expect(lines.map((l) => l.index)).toEqual([0, 1]);
    expect(inspectionState(lines, { 0: { quantity: "2", condition: "resellable" } }).complete).toBe(false);
    expect(inspectionState(lines, { 0: { quantity: "0", condition: "" }, 1: { quantity: "0", condition: "" } }).complete).toBe(false);
    expect(inspectionState(lines, { 0: { quantity: "1", condition: "damaged" }, 1: { quantity: "0", condition: "" } })).toEqual({ complete: true, missing: 2 });
    expect(inspectionState(lines, { 0: { quantity: "2", condition: "mixed", restockQuantity: "3" }, 1: { quantity: "0", condition: "" } }).complete).toBe(false);
  });
  it("refunds the whole order when everything is back, and the amount typed when not", async () => {
    const all = order([{ index: 0, quantity: 2, ordered: 2 }, { index: 1, quantity: 1, ordered: 1 }]), some = order([{ index: 0, quantity: 1, ordered: 2 }]);
    expect(returnRefund(all).everythingBack).toBe(true);
    await takeReturnStep(all, "refund");
    expect(api.refundOrder).toHaveBeenCalledWith("o1", { reason: "Customer return", restock: true });
    await takeReturnStep(some, "refund", { amountMinor: 2000 });
    expect(api.refundOrder).toHaveBeenLastCalledWith("o1", { reason: "Customer return (partial)", restock: true, amountMinor: 2000 });
  });
  it("won't take an amount that is empty or more than is left", () => {
    expect(returnAmount(order([]), "").error).toMatch(/amount/);
    expect(returnAmount(order([]), "99").error).toMatch(/At most/);
    expect(returnAmount(order([]), "20")).toEqual({ minor: 2000, error: "" });
  });
  it("closes a request with nothing to send back without moving money", async () => {
    await takeReturnStep(order(), "close");
    expect(api.updateOrder).toHaveBeenCalledWith("o1", { customerRequest: expect.objectContaining({ status: "handled" }) });
    expect(api.refundOrder).not.toHaveBeenCalled();
  });
});
