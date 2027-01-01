import { describe, expect, it } from "vitest";
import { pageLeftKey } from "../../lib/pageSpeed";
import { slowPages } from "./slowPages";

describe("slow pages that lose people", () => {
  it("names a first page, its speed and how the visit ended, and never a private one", () => {
    expect([pageLeftKey("/books/low-tide/", "/", 5000, true), pageLeftKey("/shop/", "/shop/", 900, false), pageLeftKey("/books/a", "/", null, true)]).toEqual(["books low-tide:p:left", "home:g:on", null]);
    expect(["/account", "/orders/LMB-1", "/wp-admin", "/books/a/b"].map(p => pageLeftKey(p, "/", 900, true))).toEqual([null, null, null, null]);
  });
  it("lists a page only when being slow loses people", () => {
    const daily = [{ date: "2027-01-05", pageSpeed: { "books low-tide:p:left": 6, "books low-tide:o:on": 2, "books low-tide:g:left": 2, "books low-tide:g:on": 6, "home:p:left": 5, "home:g:left": 6, "cart:p:left": 2 } }] as any;
    expect(slowPages(daily, [{ id: "a", slug: "low-tide", title: "Low Tide" }] as any)).toEqual([{ key: "books low-tide", label: "Low Tide", visits: 16, slow: 50, slowLeft: 75, quickLeft: 25 }]);
  });
  it("is null, not a clean bill, before anything was counted", () => expect(slowPages([{ date: "2027-01-05" }] as any, [])).toBeNull());
});
