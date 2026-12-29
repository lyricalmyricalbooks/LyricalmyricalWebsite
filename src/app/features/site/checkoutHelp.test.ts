import { describe, expect, it } from "vitest";
import { emailSuggestion, tidyPostal } from "./checkoutHelp";
import { keepDetails, restoreDetails } from "./checkoutDraft";
import { checkoutDetailProblems, postalLooksRight } from "./checkoutDetails";

describe("mistyped email", () => {
  it.each([["ana@gmial.com", "ana@gmail.com"], ["ana@gmal.com", "ana@gmail.com"], ["ana@hotmial.com", "ana@hotmail.com"],
    ["ana@gmail.con", "ana@gmail.com"], ["Ana@Yahooo.ca", "Ana@yahoo.ca"], ["ana@smallpress.con", "ana@smallpress.com"]])("%s → %s", (typed, meant) => {
    expect(emailSuggestion(typed)).toBe(meant);
  });
  it.each(["ana@gmail.com", "ana@ymail.com", "ana@mail.com", "ana@live.ca", "ana@lyrical.ca", "ana@studio.co", "ana", "", "a b@gmial.com"])("leaves %s alone", typed => {
    expect(emailSuggestion(typed)).toBe("");
  });
});

describe("postal code", () => {
  it("tidies a complete Canadian code and nothing else", () => {
    expect(tidyPostal("Canada", "m5h2n2")).toBe("M5H 2N2");
    expect(tidyPostal("Canada", "m5h-2n2")).toBe("M5H 2N2");
    expect(tidyPostal("Canada", "m5h2n")).toBe("m5h2n");
    expect(tidyPostal("France", "75011")).toBe("75011");
  });
  it("notices half a code in Canada and the U.S. only", () => {
    expect(["M5H 2N2", "m5h2n2"].every(zip => postalLooksRight("Canada", zip))).toBe(true);
    expect(["10001", "10001-1234"].every(zip => postalLooksRight("United States", zip))).toBe(true);
    expect(postalLooksRight("Canada", "M5H")).toBe(false);
    expect(postalLooksRight("United States", "1000")).toBe(false);
    expect(postalLooksRight("Ireland", "D02")).toBe(true);
    const address = { street: "1 Queen", city: "Toronto", state: "ON", zip: "M5H", country: "Canada" };
    expect(checkoutDetailProblems({ name: "A", email: "a@b.ca", address, digitalOnly: false, needsDeliveryAddress: true })).toEqual([{ field: "zip", copyKey: "coErrFieldZipFormat" }]);
  });
});

describe("details kept for this tab", () => {
  const memory = () => { const m = new Map<string, string>(); return { get: (k: string) => m.get(k) ?? null, set: (k: string, v: string) => void m.set(k, v), remove: (k: string) => void m.delete(k) }; };
  const start = { name: "", email: "", phone: "", address: { street: "", zip: "", country: "Canada" }, billingAddress: { state: "", country: "Canada" } };
  const typed = { ...start, name: "Ana", email: "ana@x.ca", address: { street: "1 Queen", zip: "10001", country: "United States" } };
  it("come back after leaving the page, and go once the bag is empty", () => {
    const store = memory();
    keepDetails(typed, null, true, store);
    expect(restoreDetails(start, null, store)).toEqual(typed);
    keepDetails(typed, null, false, store);
    expect(restoreDetails(start, null, store)).toEqual(start);
  });
  it("give way to a destination picked in the bag afterwards", () => {
    const store = memory();
    keepDetails(typed, null, true, store);
    const there = { country: "Canada", postalCode: "M5H 2N2" };
    const next = { ...start, address: { ...start.address, zip: "M5H 2N2" } };
    expect(restoreDetails(next, there, store)).toEqual({ ...typed, address: next.address });
  });
  it("ignore damaged storage", () => {
    const store = memory(); store.set("fm_checkout_details", "{nope");
    expect(restoreDetails(start, null, store)).toBe(start);
  });
});
