import { describe, expect, it } from "vitest";
import type { Change, ChangeLine } from "./assistantApi";
import { boldParts, dayText, money, rowsFor, sayBlocks, tagFor, todayList, undoLabel, whenText, yesLabel } from "./assistantView";

const NOW = new Date(2026, 11, 22, 12, 0);
const line = (field: string, from: unknown, to: unknown, over: Partial<ChangeLine> = {}): ChangeLine =>
  ({ productId: "a", variantId: "", field, from, to, label: field === "retailPrice" ? "Price" : "Description", product: "Night Walks", ...over });
const change = (over: Partial<Change>): Change =>
  ({ id: "1", action: "product.update", summary: "", status: "proposed", createdAt: "", expiresAt: "", appliedAt: "", undoneAt: "", changes: [], make: null, skipped: [], ...over });

describe("what a change shows before a yes", () => {
  it("puts the old price beside the new one", () => {
    expect(rowsFor(change({ changes: [line("retailPrice", 45, 42.5)] }), NOW)).toEqual([{ label: "Night Walks", from: "$45", to: "$42.50" }]);
  });
  it("never shows a missing price as $0", () => {
    expect(money(null)).toBe("None");
    expect(money("")).toBe("None");
    expect(money(0)).toBe("$0");
  });
  it("shows a sale against the regular price, with its last day", () => {
    const sale = change({ action: "sale.start", changes: [line("salePrice", null, 36, { was: 45 }), line("saleEndsAt", null, "2027-01-02")] });
    expect(rowsFor(sale, NOW)).toEqual([{ label: "Night Walks", from: "$45", to: "$36" }, { label: "Ends", from: "", to: "2 Jan 2027" }]);
  });
  it("says a sale or a code has no end, because that is easy to miss", () => {
    expect(rowsFor(change({ action: "sale.start", changes: [line("salePrice", null, 36, { was: 45 })] }), NOW).at(-1)).toMatchObject({ label: "Ends", to: "No end date" });
    expect(rowsFor(change({ action: "discount.create", make: { type: "discount", data: { type: "percentage", value: 10 } } }), NOW)).toEqual([{ label: "Takes off", from: "New", to: "10%" }, { label: "Ends", from: "", to: "No end date" }]);
  });
  it("stacks long words so both versions can be read", () => {
    expect(rowsFor(change({ changes: [line("description", "Old words about the book", "New words about the same book")] }), NOW)[0]).toMatchObject({ label: "Night Walks, description", long: true });
  });
  it("names what the yes does", () => {
    expect(yesLabel(change({ changes: [line("retailPrice", 1, 2)] }))).toBe("Yes, change it");
    expect(yesLabel(change({ action: "sale.end" }))).toBe("Yes, end the sale");
  });
});

describe("a request to the inventory app", () => {
  const ask = (over: Partial<Change> = {}) => change({ action: "inventory.request", changes: [line("retailPrice", 45, 48)], ...over });
  it("shows the price there, in its own currency, or the words that would be sent", () => {
    expect(rowsFor(ask(), NOW)).toEqual([{ label: "Night Walks", from: "$45", to: "$48" }]);
    expect(rowsFor(ask({ changes: [line("retailPrice", "45 USD", "48 USD")] }), NOW)[0]).toMatchObject({ from: "45 USD", to: "48 USD" });
    expect(rowsFor(ask({ changes: [line("request", null, "20 more arrived.")] }), NOW)).toEqual([{ label: "Night Walks", from: "", to: "20 more arrived.", long: true }]);
    expect(yesLabel(ask())).toBe("Send to inventory");
  });
  it("never calls a sent request done, and can be taken back only until it is answered there", () => {
    expect(tagFor(ask({ status: "done" }))[0]).toBe("Waiting in the inventory app");
    expect(tagFor(ask({ status: "done", answer: "no" }))[0]).toBe("You said no there");
    expect(undoLabel(ask({ status: "done", answer: "later" }))).toBe("Take it back");
    expect(undoLabel(ask({ status: "done", answer: "done" }))).toBe("");
    expect(undoLabel(change({ status: "done" }))).toBe("Undo");
    expect(undoLabel(change({}))).toBe("");
  });
});

describe("times and days", () => {
  it("reads like a person would say it", () => {
    expect(whenText(new Date(2026, 11, 22, 11, 59, 30).toISOString(), NOW)).toBe("Just now");
    expect(whenText(new Date(2026, 11, 22, 0, 5).toISOString(), NOW)).toBe("12:05 am");
    expect(whenText(new Date(2026, 11, 21, 23, 59).toISOString(), NOW)).toBe("Yesterday, 11:59 pm");
    expect(whenText(new Date(2026, 11, 20, 11, 2).toISOString(), NOW)).toBe("Sunday, 11:02 am");
    expect(whenText(new Date(2026, 11, 3, 9, 0).toISOString(), NOW)).toBe("3 Dec");
    expect(whenText("", NOW)).toBe("");
    expect(dayText("nonsense", NOW)).toBe("None");
  });
});

describe("Today", () => {
  it("lists only what waits, from both apps, and marks which app it is in", () => {
    expect(todayList({ orders: 3, reviews: 0, messages: null, inventory: [{ title: "Receipts to check", count: 4 }, { title: "Bank lines", count: 0 }, {}] }))
      .toEqual([{ id: "orders", label: "Orders to look at", count: 3, tab: "orders" }, { id: "inventory-0", label: "Receipts to check", count: 4, tab: "" }]);
    expect(todayList({ inventory: null })).toEqual([]);
  });
});

describe("an answer's words", () => {
  it("keeps paragraphs, dash lists and bold", () => {
    expect(sayBlocks("Two books:\n- **Fog Zine**\n- Night Walks\n\nThat's all.")).toEqual([{ list: false, text: "Two books:" }, { list: true, items: ["**Fog Zine**", "Night Walks"] }, { list: false, text: "That's all." }]);
    expect(boldParts("**Fog Zine**, 3 copies")).toEqual([["Fog Zine", true], [", 3 copies", false]]);
  });
});
