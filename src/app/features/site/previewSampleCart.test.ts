import { describe, expect, it } from "vitest";
import { AFTER_PAYING_STATES, afterPayingFrom, previewLanding, previewSampleCart, previewSampleOrder } from "./previewSampleCart";
import { afterPayingAs, previewPath, showsAfterPaying } from "../../admin/studio/previewPaths";
import { framePage, previewRoute } from "../../admin/studio/studioWorkflow";

describe("previewSampleCart (Studio checkout preview with an empty bag)", () => {
  it("borrows the first ordinary book with a price, as one display-only line", () => {
    const books = [
      { id: "g", title: "Gift card", productType: "giftCard", retailPrice: 25 },
      { id: "box", title: "Box set", retailPrice: 80, bundleItems: [{ bookId: "a", quantity: 1 }] },
      { id: "free", title: "No price", retailPrice: 0 },
      { id: "b1", title: "Night Pages", retailPrice: 32, photos: [{ url: "https://x/a.jpg" }] },
    ];
    expect(previewSampleCart(books)).toEqual([{ id: "b1", title: "Night Pages", price: 32, quantity: 1, photoUrl: "https://x/a.jpg", shippingProfileId: "" }]);
  });

  it("uses a priced edition for a book sold in editions, and nothing when no book can be shown", () => {
    const line = previewSampleCart([{ id: "e", title: "Edition book", variants: [{ id: "v0", name: "Signed", price: "" }, { id: "v1", name: "Paperback", price: 20 }] }])[0];
    expect(line).toMatchObject({ id: "e", variantId: "v1", variantName: "Paperback", price: 20 });
    expect(previewSampleCart([])).toEqual([]);
    expect(previewSampleCart(undefined as any)).toEqual([]);
  });
});

describe("the pages after paying, in Studio", () => {
  const books = [{ id: "b1", title: "Night Pages", retailPrice: 32 }];
  it("go in the preview's address and come back the same, and stay one page apart from the form", () => {
    const at = (after: any) => `https://shop.example${previewPath({ id: "cartPage" }, { pages: [], after })}&preview=true`;
    for (const after of AFTER_PAYING_STATES) {
      expect(previewRoute(at(after), "/")).toEqual({ templateId: "cartPage", after });
      expect(framePage(at(after))).toBe(framePage(at("paid")));
    }
    const form = (trouble: string | null) => `https://shop.example${previewPath({ id: "cartPage" }, { pages: [], trouble })}${trouble ? "&" : "?"}preview=true`;
    expect(framePage(form("empty"))).toBe(form(null));
    expect(framePage(form(null))).not.toBe(framePage(at("paid")));
    expect(afterPayingFrom("?state=nonsense")).toBe("paid");
  });
  it("show a made-up order that says what it is", () => {
    const order = previewSampleOrder(books);
    expect(order).toMatchObject({ sample: true, paymentStatus: "paid", total: 32, customer: { email: "alex@example.com" } });
    expect(previewSampleOrder(books, "later").paymentStatus).toBe("pending");
    expect(previewSampleOrder([{ ...books[0], digital: true }]).customer).not.toHaveProperty("address");
    for (const as of AFTER_PAYING_STATES) expect(previewLanding(as)[0]).toMatchObject({ type: "landed", orderId: order.id });
  });
  it("are named by the words only they have", () => {
    expect(showsAfterPaying("coThanks")).toBe(true);
    expect(afterPayingAs("coThanks")).toBeUndefined();
    expect(afterPayingAs("coPaymentProcessing")).toBe("processing");
    expect(showsAfterPaying("coPay")).toBe(false);
  });
});
