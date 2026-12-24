import { describe, expect, it } from "vitest";
import { getCopy } from "./storeCopy";
import { mapLink, trackedOrder } from "./trackedOrder";
import { carrierLabel } from "../../lib/tracking";

const c = (key: string, vars?: any) => getCopy({}, key, vars);
const paid = { orderId: "A", paymentStatus: "paid", status: "open", fulfillmentStatus: "unfulfilled", paidAt: "2026-12-16T15:00:00Z", shippingMethod: "Standard", shippingEstimate: { days: "3-7" }, items: [{ id: "b", quantity: 1, format: "Paperback" }] };
const view = (extra: any) => trackedOrder({ ...paid, ...extra }, c);
const states = (v: any) => v.steps.map((s: any) => s.state).join(" ");

describe("what the tracking page says", () => {
  it("a parcel on its way: carrier, dates and delivery time", () => {
    const v = view({ status: "completed", fulfillmentStatus: "shipped", shippedAt: "2026-12-18T15:00:00Z", trackingCarrier: "canada_post", trackingNumber: "1" });
    expect(v).toMatchObject({ headline: "On its way", lead: "Usually 3 to 7 business days from 18 December.", totalLabel: "trackPaid", sent: true });
    expect(states(v)).toBe("done done now next");
    expect(v.steps.map(s => s.name)).toEqual(["Order paid", "Packed", "On its way", "Delivered"]);
    expect(v.steps[2].note).toBe("With Canada Post");
  });
  it("never calls an order packed while it is still being packed", () => {
    expect(view({ fulfillmentStatus: "unfulfilled" }).headline).toBe("We have your order");
    const v = view({ fulfillmentStatus: "processing" });
    expect(v.headline).toBe("Being packed");
    expect(v.steps[1]).toMatchObject({ name: "Being packed", state: "now" });
    expect(v.sent).toBe(false);
  });
  it("an order that is delivered has every step ticked", () => {
    const v = view({ fulfillmentStatus: "delivered" });
    expect([v.headline, states(v)]).toEqual(["Delivered", "done done done done"]);
  });
  it("pickup has its own steps and no delivery promise", () => {
    const v = view({ shippingMethod: "Pickup", fulfillment: { method: "pickup", name: "Studio" }, fulfillmentStatus: "ready_for_pickup" });
    expect(v).toMatchObject({ headline: "Ready to pick up", lead: "Bring your order number.", sent: false });
    expect(v.steps[3].name).toBe("Picked up");
  });
  it("unpaid, cancelled and refunded orders show no steps and are never called paid", () => {
    for (const [extra, headline, total] of [
      [{ paymentStatus: "unpaid" }, "Waiting for payment", "trackUnpaid"],
      [{ paymentStatus: "unpaid", status: "cancelled" }, "Order cancelled", "summaryTotal"],
      [{ paymentStatus: "refunded" }, "Order refunded", "accountRefunded"],
    ] as const) {
      const v = view(extra);
      expect([v.headline, v.totalLabel, v.steps.length]).toEqual([headline, total, 0]);
    }
  });
  it("e-books and gift cards are never “on their way”", () => {
    const digital = { shippingMethod: "", shippingEstimate: null, status: "completed" };
    expect(view({ ...digital, items: [{ digital: true }] }).headline).toBe("Ready to download");
    expect(view({ ...digital, items: [{ giftCard: true }] }).headline).toBe("Sent by email");
    expect(view({ ...digital, items: [{ digital: true }, { format: "Paperback" }] }).steps).toHaveLength(4);
  });
  it("offers a map only for a street address, and writes carriers as people do", () => {
    expect(mapLink({ city: "Toronto" })).toBe("");
    expect(mapLink({ street: "1 Queen St", city: "Toronto" })).toContain("1%20Queen%20St");
    expect([carrierLabel("canada_post"), carrierLabel("ups"), carrierLabel("chit_chats"), carrierLabel("Other"), carrierLabel("")]).toEqual(["Canada Post", "UPS", "Chit Chats", "", ""]);
  });
});
