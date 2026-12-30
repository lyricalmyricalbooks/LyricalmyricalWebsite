// @vitest-environment jsdom
// Early buying in the bag (Promote › Launches): a Coming soon book goes in only with a reader's pass, and never more than allowed.
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it } from "vitest";
import { CartProvider, repriceCart, sanitizeCart, useCart } from "./CartContext";
import { earlyCopiesLeft, earlyLimit, earlyRound } from "./features/site/earlyLine";
import { keepLinkedPass, savedPass } from "./features/site/earlyAccess";
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const PASS = `${"a".repeat(64)}.${"b".repeat(40)}`;
const book = (over: any = {}) => ({ id: "b1", title: "Glass Orchard", retailPrice: 28, trackInventory: true, stockLevel: 10, comingSoon: true, early: { round: "r1", keep: 7, max: 2 }, ...over });
const line = (over: any = {}) => ({ id: "b1", title: "Glass Orchard", price: 28, quantity: 1, photoUrl: "", earlyPass: PASS, ...over });
beforeEach(() => { localStorage.clear(); window.history.replaceState(null, "", "/"); });

async function bag(use: (cart: ReturnType<typeof useCart>) => void) {
  const box = document.createElement("div"); let cart: any;
  const Probe = () => { cart = useCart(); return null; };
  const root = createRoot(box);
  await act(async () => { root.render(<CartProvider><Probe /></CartProvider>); });
  await act(async () => use(cart));
  const lines = cart.cart; await act(async () => root.unmount());
  return lines;
}

describe("early buying in the bag", () => {
  it("keeps the kept copies back, and the most each", () => {
    expect(earlyCopiesLeft(book())).toBe(3);
    expect(earlyLimit(book(), 10)).toBe(2);
    expect(earlyLimit(book(), 10, 1)).toBe(1);
    expect(earlyLimit(book({ early: { round: "r1", keep: 9, max: 0 } }), 10)).toBe(1);
    expect(earlyLimit(book({ trackInventory: false, early: { round: "r1", keep: 9, max: 0 } }), 999)).toBe(999);
    expect(earlyRound(book({ comingSoon: false }))).toBeNull();
  });
  it("adds it only for a reader with a pass while it is open", async () => {
    const early = { pass: PASS, bought: 0 };
    expect(await bag((c) => { c.addToCart(book()); })).toEqual([]);
    expect(await bag((c) => { c.addToCart(book({ early: undefined }), undefined, 1, { early }); })).toEqual([]);
    const [mine] = await bag((c) => { c.addToCart(book(), undefined, 5, { early }); });
    expect(mine).toMatchObject({ quantity: 2, earlyPass: PASS, stockLimit: 2 });
  });
  it("drops the line when early buying closes, and only the pass once it is on sale", () => {
    expect(repriceCart([line()], [book()]).cart[0].earlyPass).toBe(PASS);
    expect(repriceCart([line({ earlyPass: undefined })], [book()]).removed).toEqual(["Glass Orchard"]);
    expect(repriceCart([line()], [book({ early: null })]).removed).toEqual(["Glass Orchard"]);
    const out = repriceCart([line()], [book({ comingSoon: false, early: null })]);
    expect(out.removed).toEqual([]); expect(out.cart[0]).not.toHaveProperty("earlyPass"); expect(out.cart[0].stockLimit).toBe(10);
  });
  it("throws away a pass that isn't one", () => {
    expect(sanitizeCart([line({ earlyPass: "x" })])[0]).not.toHaveProperty("earlyPass");
    expect(sanitizeCart([line()])[0].earlyPass).toBe(PASS);
  });
  it("takes the reader's own code out of the address", () => {
    window.history.replaceState(null, "", `/books/glass?early=${PASS}&utm_source=email#top`);
    keepLinkedPass("b1");
    expect(window.location.href).toMatch(/\/books\/glass\?utm_source=email#top$/);
    expect(savedPass("b1")).toBe(PASS);
  });
});
