import { describe, expect, it } from "vitest";
import { addressProblems, attemptKey, bagItems, bagLines, bookKey, cad, dayWords, EMPTY_ADDRESS, errorKey, fitBag, matchBooks, orderAgain, orderWords, placeLine, setCopies, type TradeBook, type TradeOrderRow } from "./tradePage";
import { sampleDeliveries } from "./tradePreview";
import { TRADE_COPY } from "./tradeCopy";

const book = (over: Partial<TradeBook>): TradeBook => ({ id: "night", variantId: null, title: "Night", edition: "", author: "Ada Ōe", isbn: "978-1-55", photo: null, fullPrice: 30, price: 18, available: 9, ...over });
const books = [book({}), book({ id: "ed", variantId: "pb", title: "Editions", edition: "Paperback", price: 0.1, available: null })];

describe("the bag", () => {
  it("keeps copies between nothing and what is available", () => {
    expect(setCopies({}, books[0], 50)).toEqual({ "night|": 9 });
    expect(setCopies({}, books[1], 500)).toEqual({ "ed|pb": 99 });
    expect(setCopies({ "night|": 2 }, books[0], 0)).toEqual({});
    expect(setCopies({}, books[0], Number.NaN)).toEqual({});
  });
  it("drops books that left and trims copies that sold", () => {
    expect(fitBag({ "night|": 12, "gone|": 3, "ed|pb": 1 }, books)).toEqual({ "night|": 9, "ed|pb": 1 });
  });
  it("sends one line per edition and adds up in cents", () => {
    const bag = { "night|": 2, "ed|pb": 3 };
    expect(bagItems(bag, books)).toEqual([{ id: "night", variantId: null, quantity: 2 }, { id: "ed", variantId: "pb", quantity: 3 }]);
    expect(bagLines(bag, books)[1].total).toBe(0.3);
    expect(bookKey(books[1])).toBe("ed|pb");
  });
});

it("finds a book by title, author without accents, or ISBN without dashes", () => {
  expect(matchBooks(books, "oe night").map(b => b.id)).toEqual(["night"]);
  expect(matchBooks(books, "978155").length).toBe(2);
  expect(matchBooks(books, " ").length).toBe(2);
  expect(matchBooks(books, "zzz")).toEqual([]);
});

it("names what an address still needs, by country", () => {
  expect(addressProblems(EMPTY_ADDRESS)).toEqual(expect.arrayContaining(["country", "street", "city"]));
  const good = { ...EMPTY_ADDRESS, country: "Canada", street: "1 Main", city: "Toronto", state: "ON", zip: "M6G 3H1" };
  expect(addressProblems(good)).toEqual([]);
  expect(addressProblems({ ...good, state: "Narnia" })).toEqual(["state"]);
  expect(addressProblems({ ...EMPTY_ADDRESS, country: "Japan", street: "1", city: "Kyoto", zip: "600" })).not.toContain("country");
});

describe("a past order's words", () => {
  const row = (over: Partial<TradeOrderRow>): TradeOrderRow => ({ id: "T", createdAt: "2026-12-23", total: 10, copies: 1, po: "", key: "", paymentStatus: "pending", status: "open", fulfillmentStatus: "", dueAt: "2027-01-22", invoice: true, ...over });
  it("says due, late, paid, or nothing once it is called off", () => {
    expect(orderWords(row({}), "2027-01-22").money).toBe("tradeInvoiceDue");
    expect(orderWords(row({}), "2027-01-23").money).toBe("tradeInvoiceLate");
    expect(orderWords(row({ paymentStatus: "paid" }), "2027-02-01").money).toBe("tradePaid");
    expect(orderWords(row({ status: "cancelled" }), "2027-02-01").money).toBeNull();
  });
});

it("a different book, address, number, way to pay or total is a different order", () => {
  const same = { items: [1], address: {}, po: "", pay: "card", total: 5 };
  expect(attemptKey(same)).toBe(attemptKey({ ...same }));
  for (const over of [{ items: [2] }, { address: { city: "x" } }, { po: "7" }, { pay: "invoice" }, { total: 6 }]) expect(attemptKey({ ...same, ...over })).not.toBe(attemptKey(same));
});

it("shows only words the owner can edit for a problem", () => {
  const keys = new Set(TRADE_COPY.fields.map(f => f.key));
  for (const code of ["sign_in", "shop", "contact", "address", "trade_closed", "stock", "total_changed", "too_many", "slow_down", "test_mode", "anything", undefined]) expect(keys.has(errorKey(code))).toBe(true);
  expect(errorKey("constructor")).toBe("tradeError_default");
});

it("writes money and days plainly", () => {
  expect(cad(1234.5)).toBe("CA$ 1,234.50");
  expect(dayWords("2027-01-22", new Date("2026-12-23T12:00:00"))).toBe("January 22");
  expect(dayWords("2025-01-22", new Date("2026-12-23T12:00:00"))).toBe("January 22, 2025");
  expect(dayWords("nope")).toBe("");
});

it("says what a pickup place costs, where it is and when, and previews every choice", () => {
  const place = { id: "shop", enabled: true, name: "Studio", price: 5, postalPrefixes: ["M"], hours: "", estimate: "Ready tomorrow", address: { street: "4 Lane", city: "Toronto", state: "ON", zip: "", country: "Canada" } };
  const all = sampleDeliveries({ enabled: true, pickupLocations: [place], deliveryZones: [] });
  expect(all.map(d => d.id)).toEqual(["pickup:shop", "dropoff"]);
  expect(placeLine(all[0], "Free")).toBe("Free · Studio · 4 Lane · Ready tomorrow");
  expect(sampleDeliveries(undefined)).toEqual([]);
  expect(sampleDeliveries({ enabled: true, pickupLocations: [{ ...place, enabled: false }], deliveryZones: [] })).toEqual([]);
});

it("orders again on top of the bag, with what is available today", () => {
  const order = { lines: [{ id: "night", variantId: null, quantity: 6 }, { id: "ed", variantId: "pb", quantity: 1 }, { id: "gone", variantId: null, quantity: 2 }] } as TradeOrderRow;
  expect(orderAgain({}, order, books)).toEqual({ bag: { "night|": 6, "ed|pb": 1 }, added: 7, missing: 2 });
  expect(orderAgain({ "night|": 5 }, order, books)).toEqual({ bag: { "night|": 9, "ed|pb": 1 }, added: 5, missing: 4 });
  expect(orderAgain({ "night|": 9 }, { lines: [order.lines![0]] } as TradeOrderRow, books)).toMatchObject({ added: 0, missing: 6 });
  expect(orderAgain({}, {} as TradeOrderRow, books)).toEqual({ bag: {}, added: 0, missing: 0 });
});
