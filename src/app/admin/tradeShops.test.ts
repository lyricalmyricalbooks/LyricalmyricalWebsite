import { describe, expect, it } from "vitest";
import { addressLine, askingShops, payWords, placeOf, shopsIn, siteHref, termsForm, termsFrom, tradeShops } from "./tradeShops";

const today = "2026-12-23";
const order = (account: string, extra: any) => ({ id: "o", trade: { account }, createdAt: "2026-12-01", total: 100, paymentStatus: "paid", ...extra });
const invoice = (dueAt: string, extra: any = {}) => ({ paymentStatus: "pending", tradeInvoice: { days: 30, dueAt }, ...extra });
const shops = tradeShops([
  { id: "a@x.example", shop: "Harbour", status: "approved", percent: 45, pay: "invoice", days: 60, address: { city: "Halifax", state: "NS", country: "Canada" } },
  { id: "b@x.example", shop: "Atlas", status: "asked", askedAt: "2026-12-20" },
  { id: "c@x.example", shop: "Corner", status: "asked", askedAt: "2026-12-22" },
  { id: "d@x.example", shop: "Dock", status: "declined" },
], [
  order("A@x.example", {}), order("a@x.example", { total: 60, refundedAmountMinor: 1000 }), order("a@x.example", invoice("2026-12-01", { total: 40 })), order("a@x.example", invoice("2027-01-10", { total: 20.5 })),
  order("a@x.example", { paymentStatus: "unpaid" }), order("a@x.example", { isTest: true }), order("a@x.example", invoice("2026-12-01", { status: "cancelled" })), { id: "retail", total: 900, paymentStatus: "paid" },
], today);

describe("the Bookshops page", () => {
  it("counts only a shop's own real orders, and keeps money owed apart from money paid", () => {
    const harbour = shops.find((s) => s.shop === "Harbour")!;
    expect(harbour).toMatchObject({ spent: 150, owed: 60.5, late: 40, openInvoices: 2 });
    expect(harbour.orders).toHaveLength(4);
  });
  it("lists requests newest first and the rest by filter", () => {
    expect(askingShops(shops).map((s) => s.shop)).toEqual(["Corner", "Atlas"]);
    expect(shopsIn(shops, null).map((s) => s.shop)).toEqual(["Dock", "Harbour"]);
    expect(shopsIn(shops, "paused").map((s) => s.shop)).toEqual(["Dock"]);
    expect(shopsIn(shops, "owing").map((s) => s.shop)).toEqual(["Harbour"]);
  });
  it("writes places, addresses and terms in words", () => {
    const at = { street: "1 Rue A", unit: "", city: "Paris", state: "", zip: "75001", country: "France" };
    expect(placeOf(at)).toBe("Paris, France");
    expect(addressLine(at)).toBe("1 Rue A, Paris, 75001, France");
    expect(placeOf(shops.find((s) => s.shop === "Harbour")!.address)).toBe("Halifax, NS");
    expect(payWords({ pay: "invoice", days: 60 })).toBe("Invoice, 60 days");
  });
  it("only links what looks like a web address", () => {
    expect(siteHref("shop.example/books")).toBe("https://shop.example/books");
    expect(siteHref("@ourshop")).toBe("");
    expect(siteHref("javascript:alert(1)")).toBe("");
  });
  it("turns the terms boxes into terms and back, and says which box is wrong", () => {
    for (const terms of [{ percent: 40, pay: "card", days: 30 }, { percent: 42.5, pay: "invoice", days: 60 }, { percent: 50, pay: "invoice", days: 30 }] as const) expect(termsFrom(termsForm(terms))).toEqual({ terms });
    const other = { percent: "other", percentText: "", pay: "other", daysText: "" } as const;
    expect(termsFrom(other)).toEqual({ problem: "percent" });
    expect(termsFrom({ ...other, percentText: "80" })).toEqual({ problem: "percent" });
    expect(termsFrom({ ...other, percentText: "35%" })).toEqual({ problem: "days" });
    expect(termsFrom({ ...other, percentText: "35%", daysText: "45 days" })).toEqual({ terms: { percent: 35, pay: "invoice", days: 45 } });
  });
});
