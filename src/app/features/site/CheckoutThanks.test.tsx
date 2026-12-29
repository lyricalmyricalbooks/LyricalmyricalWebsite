import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { CheckoutThanks } from "./CheckoutThanks";
import { confirmationView } from "./checkoutFlow";
import { getCopy } from "./storeCopy";

const base = {
  id: "AB-1", total: 156, subtotal: 139, shipping: 17, shippingMethod: "Standard Shipping", shippingEstimate: { days: "3-7" },
  customer: { name: "Dana Reyes", email: "dana@example.com", address: { street: "1 Test St", city: "Toronto", state: "ON", zip: "M1M 1M1" } },
  items: [{ id: "b", title: "The Hound", price: 139, quantity: 1 }],
};
const flow = { paid: false, stripe: "", manual: false, slow: false, previousPaid: false };
const page = (order: any, state: Record<string, unknown> = {}) => {
  const s = { ...flow, ...state } as any;
  return renderToStaticMarkup(
    <MemoryRouter><CheckoutThanks c={(k, v) => getCopy({}, k, v)} design={{}} view={confirmationView(s, order)} order={order} orderNumber="AB-1"
      previousPaid={s.previousPaid} email="dana@example.com" offerAccount={false} booksMap={new Map()} formatPrice={n => `CA$ ${n.toFixed(2)}`} shopEmail="shop@example.com" /></MemoryRouter>,
  ).replace(/<style>[\s\S]*?<\/style>/g, "");
};

describe("thank-you page", () => {
  it("uses one business day and keeps custom Studio wording", () => {
    const html = page({ ...base, paymentStatus: "paid", shippingEstimate: { days: "1" } }, { paid: true });
    expect(html).toContain("1 business day after");
    const design = { copy: { coEstimated: "Allow {days} business days for delivery" } };
    expect(getCopy(design, "coEstimated", { days: 1 })).toBe("Allow 1 business day for delivery");
    expect(getCopy(design, "coEstimated", { days: 2 })).toBe("Allow 2 business days for delivery");
  });
  it("thanks by first name and says what happens next once paid", () => {
    const html = page({ ...base, paymentStatus: "paid" }, { paid: true });
    for (const words of ["Thank you, Dana", "Your receipt is on its way", "Sent to dana@example.com", "We pack your books", "3 to 7 business days", "1 Test St, Toronto, ON M1M\u00a01M1", ">Paid<"]) expect(html).toContain(words);
  });
  it("never says paid, or promises a parcel, while the payment is unconfirmed", () => {
    const html = page({ ...base, paymentStatus: "unpaid" });
    expect(html).not.toContain(">Paid<");
    expect(html).not.toContain("Your receipt is on its way");
    expect(html).not.toContain("We pack your books");
  });
  it("puts how to pay first for an order paid by hand", () => {
    const html = page({ ...base, paymentStatus: "pending", paymentInstructions: "Send an e-Transfer." }, { manual: true });
    expect(html).toContain("Send an e-Transfer.");
    expect(html).not.toContain(">Paid<");
  });
  it("shows where to collect a pickup, and no parcel", () => {
    const html = page({ ...base, paymentStatus: "paid", fulfillment: { method: "pickup", name: "Pick up in Toronto", hours: "10 to 5" } }, { paid: true });
    expect(html).toContain("Pick up in Toronto");
    expect(html).not.toContain("They arrive");
  });
  it("gives the shop's address, with the order number as the subject", () => {
    expect(page({ ...base, paymentStatus: "paid" }, { paid: true })).toContain("mailto:shop@example.com?subject=Order%20AB-1");
  });
  it("still draws before the order has loaded, and says so when an earlier payment went through", () => {
    expect(page(null)).toContain("Order AB-1");
    expect(page({ ...base, paymentStatus: "paid" }, { paid: true, previousPaid: true })).toContain(getCopy({}, "coPreviousPaid"));
  });
});
