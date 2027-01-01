import { describe, expect, it } from "vitest";
import { at, bookAt, bookPartAt, followAdmin, full, orderAt, placeFromHash, rises, tabOf } from "./phoneRoute";

const place = (hash: string) => { const p = placeFromHash(hash); return p && `${p.screen}:${p.arg}`; };
describe("where the phone app is", () => {
  it("opens the phone's own screen for the admin's addresses, so old links keep working", () => {
    expect(["", "#overview", "#orders", "#orders/o1266", "#catalog", "#catalog/book/winter-ledger", "#messages", "#reviews", "#customers", "#bookshops", "#launches", "#launches/low-tide", "#inventory", "#seo", "#link-page", "#overview/sales", "#overview/visitors/move", "#design"].map(place))
      .toEqual(["today:", "today:", "orders:", "order:o1266", "books:", "book:winter-ledger", "people:messages", "people:reviews", "people:buyers", "shops:", "launches:", "launch:low-tide", "stock:", "google:", "links:", "numbers:sales", "numbers:visitors/move", "look:"]);
  });
  it("shows a page with no phone screen whole, in its frame", () => {
    for (const page of ["inventory/link", "settings/seo", "overview/all"]) expect(placeFromHash(`#${page}`), page).toMatchObject({ screen: "page", arg: page });
    expect(placeFromHash(full("orders"))).toMatchObject({ screen: "page", route: { tab: "orders" } });
    expect(placeFromHash(full("orders/o1"))).toMatchObject({ screen: "page", route: { tab: "orders", orderId: "o1" } });
  });
  it("opens each part of Settings on its phone screen, and the whole page when it is asked for", () => {
    expect(["#settings/general", "#settings/general/details", "#settings/general/visitors", "#settings/payments", "#settings/payments/methods", "#settings/shipping", "#settings/shipping/profiles", "#settings/shipping/carrier", "#settings/shipping/local", "#settings/taxes", "#settings/notifications", "#settings/notifications/setup", "#settings/notifications/deliveries"].map(place))
      .toEqual(["set:", "set-shop:", "set-visits:", "pay:", "pay:", "post:", "post:", "labels:", "pickup:", "taxes:", "emails:", "sender:", "sent:"]);
    expect(placeFromHash(full("settings/payments/methods"))).toMatchObject({ screen: "page", arg: "settings/payments/methods", route: { tab: "settings", settingsTab: "payments" } });
    expect(place(at("post-rate", "general-profile/z1/new"))).toBe("post-rate:general-profile/z1/new");
  });
  it("leaves Studio to Studio, and sends nonsense home", () => {
    expect(placeFromHash("#designer")).toBeNull();
    expect(placeFromHash("#designer/home")).toBeNull();
    expect(place("#no-such-page")).toBe("today:");
    expect(place("#m/")).toBe("today:");
    expect(place("#m/full/no-such-page")).toBe("today:");
  });
  it("keeps an id or email whole through the address", () => {
    expect(place(at("reader", "ana+books@example.com"))).toBe("reader:ana+books@example.com");
    expect(place(orderAt("a b/c"))).toBe("order:a b/c");
    expect(place(bookAt("café"))).toBe("book:café");
    expect(place("#m/reader/%E0%A4%A")).toBe("reader:%E0%A4%A");
  });
  it("opens the assistant's pages, and each part of an order and a book", () => {
    expect(["#assistant", "#assistant/record", "#assistant/settings", "#m/assistant-entry/e1", at("order-all", "o1"), at("order-return", "o1"), bookPartAt("winter-ledger"), bookPartAt("café", "photos"), at("activity")].map(place))
      .toEqual(["assistant:", "assistant-record:", "assistant-settings:", "assistant-entry:e1", "order-all:o1", "order-return:o1", "book-edit:winter-ledger", "book-edit:café/photos", "activity:"]);
    expect(rises(placeFromHash("#assistant"))).toBe(true);
  });
  it("knows which screens have the dock, and which rise from the bottom", () => {
    expect(["#overview", "#orders", "#catalog", "#messages", "#m/pack", "#orders/1"].map((h) => tabOf(placeFromHash(h)!))).toEqual(["today", "orders", "books", "people", undefined, undefined]);
    expect(rises(placeFromHash("#m/pack"))).toBe(true);
    expect(rises(placeFromHash("#orders"))).toBe(false);
    expect([at("tax", "new"), at("tax", "3"), at("pay-hand", "new"), at("pay-hand", "manual_1"), at("post-zone", "p/new"), at("post-zone", "p/z1")].map((h) => rises(placeFromHash(h)))).toEqual([true, false, true, false, true, false]);
  });
  it("follows a link pressed inside a whole page, and stays on the whole order page when it moves to the next order", () => {
    expect(followAdmin("#m/full/overview", "#orders/o1")).toEqual({ hash: "#orders/o1", replace: false });
    expect(followAdmin("#m/full/settings/payments", "#settings/payments/methods")).toEqual({ hash: "#m/full/settings/payments/methods", replace: true });
    expect(followAdmin("#m/full/settings/general/tools", "#inventory")).toEqual({ hash: "#inventory", replace: false });
    expect(followAdmin("#m/full/orders/o1", "#orders/o2")).toEqual({ hash: "#m/full/orders/o2", replace: true });
  });
});
