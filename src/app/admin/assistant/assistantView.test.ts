import { describe, expect, it } from "vitest";
import type { Change, ChangeLine, Entry } from "./assistantApi";
import { boldParts, costWords, dayGroup, dayText, didOf, entryTag, entryTitle, finishLink, greeting, money, noteLine, plainPage, rowsFor, ruleLine, sayBlocks, tagFor, undoLabel, waitingGroups, whenText, yesLabel, goalLine, stepDay } from "./assistantView";

const NOW = new Date(2026, 11, 22, 12, 0);
const line = (field: string, from: unknown, to: unknown, over: Partial<ChangeLine> = {}): ChangeLine =>
  ({ productId: "a", variantId: "", field, from, to, label: field === "retailPrice" ? "Price" : "Description", product: "Night Walks", ...over });
const change = (over: Partial<Change>): Change =>
  ({ id: "1", action: "product.update", summary: "", status: "proposed", createdAt: "", expiresAt: "", appliedAt: "", undoneAt: "", changes: [], make: null, skipped: [], ...over });

describe("what a change shows before a yes", () => {
  it("keeps the parts of one bigger job together", () => {
    const job = { key: "fair|winter", title: "Winter fair" };
    const groups = waitingGroups([change({ id: "a", job }), change({ id: "b", summary: "New price" }), change({ id: "c", job })]);
    expect(groups.map((g) => [g.title, g.changes.map((c) => c.id)])).toEqual([["Winter fair", ["c", "a"]], ["New price", ["b"]]]);
  });
  it("puts the old price beside the new one", () => {
    expect(rowsFor(change({ changes: [line("retailPrice", 45, 42.5)] }), NOW)).toEqual([{ label: "Night Walks", from: "$45", to: "$42.50" }]);
  });
  it("shows a book's details in the words the server chose, and leaves out what follows by itself", () => {
    const details = change({ changes: [line("weightGrams", 0, 450, { label: "Weight", shown: { from: "Not set", to: "450 g" } }), line("authorId", "", "a1", { quiet: true })] });
    expect(rowsFor(details, NOW)).toEqual([{ label: "Night Walks, weight", from: "Not set", to: "450 g" }]);
  });
  it("shows a step on an order, and only what the card needs of it", () => {
    const step = (field: string, label: string, from: string, to: string, over = {}) => line(field, null, true, { productId: "", product: "Order WEB-7", label, shown: { from, to }, ...over });
    const packed = change({ action: "order.work", status: "done", make: { type: "orderWork", data: { act: "packed" } }, changes: [step("order.packed", "Packed", "No", "Yes")] });
    expect(rowsFor(packed, NOW)).toEqual([{ label: "Order WEB-7, packed", from: "No", to: "Yes" }]);
    expect(yesLabel(packed)).toBe("Yes, packed");
    expect(finishLink(packed)).toEqual({ label: "Open Orders", href: "#orders" });
    const address = change({ action: "order.address", make: { type: "orderAddress", data: {} }, changes: [step("address.street", "Street", "41 Elm Street", "14 Elm Street")] });
    expect(rowsFor(address, NOW)).toEqual([{ label: "Street", from: "41 Elm Street", to: "14 Elm Street" }]);
  });
  it("gives what can't be undone its own words, no Undo, and no yes", () => {
    const refund = change({ action: "order.refund", says: [{ label: "Buyer", text: "Ada Lovelace" }], press: { button: "Refund CA$24.00" } });
    expect(tagFor(refund)).toEqual(["Waits for your press", "wait"]);
    expect(rowsFor(refund, NOW)).toEqual([{ label: "Buyer", from: "", to: "Ada Lovelace" }]);
    expect(tagFor({ ...refund, status: "unsure" })[0]).toBe("Check this one");
    expect(undoLabel({ ...refund, status: "done" })).toBe("");
    expect(finishLink({ ...refund, status: "done" })).toBeNull();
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
  it("shows a change to the website itself by its own name, with its colours, dates and new words", () => {
    const row = (product: string, label: string, from: string, to: string, value: unknown = to) => ({ productId: "", variantId: "", field: "x", product, label, from: typeof value === "object" ? null : from, to: value, shown: { from, to } });
    const rows = (...changes: ReturnType<typeof row>[]) => rowsFor(change({ action: "site.setup", changes }), NOW);
    expect(rows(row("Colours", "Page background", "The shop's usual", "#faf7f0"))).toEqual([{ label: "Colours: Page background", from: "The shop's usual", to: "#faf7f0", swatches: ["", "#faf7f0"] }]);
    expect(rows(row("Message at the top", "New message", "Nothing", "Closed · until 2026-12-31", { id: "a" }))[0]).toMatchObject({ from: "", to: "Closed · until 31 Dec" });
    expect(rows(row("Home", "Newsletter", "Shown", "Hidden"), row("Home", "FAQ", "Hidden", "Shown")).map((r) => r.label)).toEqual(["Newsletter", "FAQ"]);
  });
  it("says what an offer gives when it isn't simply an amount off, and names a set of codes", () => {
    const offer = change({ action: "discount.create", says: [{ label: "Gives", text: "Buy 2, get 1 free" }], make: { type: "discount", data: { type: "bogo", method: "automatic", value: 0 } } });
    expect(rowsFor(offer, NOW).map((r) => [r.label, r.to])).toEqual([["Gives", "Buy 2, get 1 free"], ["Ends", "No end date"]]);
    expect(yesLabel(offer)).toBe("Yes, start it");
    const several = change({ action: "discount.create", says: [{ label: "Ends", text: "2026-12-31" }], changes: [{ productId: "", variantId: "", field: "d", product: "New", label: "Codes", from: null, to: {}, shown: { from: "Nothing", to: "12 codes" } }] });
    expect(rowsFor(several, NOW)[1]).toEqual({ label: "Ends", from: "", to: "31 Dec" });
    expect(yesLabel(several)).toBe("Yes, make them");
  });
  it("says a sale or a code has no end, because that is easy to miss", () => {
    expect(rowsFor(change({ action: "sale.start", changes: [line("salePrice", null, 36, { was: 45 })] }), NOW).at(-1)).toMatchObject({ label: "Ends", to: "No end date" });
    expect(rowsFor(change({ action: "discount.create", make: { type: "discount", data: { type: "percentage", value: 10 } } }), NOW)).toEqual([{ label: "Takes off", from: "New", to: "10%" }, { label: "Ends", from: "", to: "No end date" }]);
  });
  it("stacks long words so both versions can be read", () => {
    expect(rowsFor(change({ changes: [line("description", "Old words about the book", "New words about the same book")] }), NOW)[0]).toMatchObject({ label: "Night Walks, description", long: true });
  });
  it("shows a review by the reader's own words, and hides the buyer's stamp", () => {
    const review = (to: unknown, field = "status", over = {}) => line(field, null, to, { label: "Approve", product: "Night Walks, 5 stars", quote: "Glowing.", ...over });
    const approve = change({ action: "reviews.update", changes: [review("approved"), review(true, "verified")] });
    expect(rowsFor(approve, NOW)).toEqual([{ label: "Night Walks, 5 stars", from: "", to: "Glowing.", long: true }]);
    expect(yesLabel(approve)).toBe("Yes, approve");
    const reply = change({ action: "reviews.update", changes: [review({ body: "Thank you!" }, "reply")] });
    expect(rowsFor(reply, NOW)[0]).toMatchObject({ from: "Glowing.", to: "Thank you!" });
    expect(yesLabel(reply)).toBe("Yes, post the reply");
  });
  it("shows a code's change in words", () => {
    const code = change({ action: "discount.update", changes: [line("value", 10, 15, { label: "Takes off", kind: "percentage" }), line("expiryDate", null, "2027-01-31", { label: "Ends" }), line("isActive", true, false, { label: "Working" })] });
    expect(rowsFor(code, NOW).map((r) => [r.from, r.to])).toEqual([["10%", "15%"], ["No end date", "31 Jan 2027"], ["Yes", "No"]]);
    expect(yesLabel(code)).toBe("Yes, end it");
  });
  it("shows a page as plain words, and where to publish it once it is kept", () => {
    expect(plainPage("<h2>Who</h2><p>A &amp; B</p><ul><li>One</li></ul>")).toBe("Who\nA & B\n• One");
    const page = change({ action: "page.draft", make: { type: "page", data: { title: "Visit", body: "<p>Ring</p>" } } });
    expect(rowsFor(page, NOW).at(-1)?.to).toBe("Not until you publish it");
    expect(finishLink(page)).toBeNull();
    expect(finishLink({ ...page, status: "done" })?.href).toBe("#designer?tab=pages");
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

describe("the morning note", () => {
  it("greets by the hour and counts what is on it", () => {
    expect(greeting(new Date(2026, 11, 22, 9))).toBe("Good morning, Julian");
    expect(greeting(new Date(2026, 11, 22, 19))).toBe("Good evening, Julian");
    expect(noteLine(0, NOW)).toBe("Tuesday 22 December. Nothing needs you in either app.");
    expect(noteLine(1, NOW)).toContain("1 thing for today");
  });
  it("says under a rule whether today's note went by it", () => {
    const rule = { id: "r", at: new Date(2026, 11, 18).toISOString(), text: "" };
    expect(ruleLine(rule, ["r"], NOW)).toBe("Used today");
    expect(ruleLine(rule, [], NOW)).toBe("Told on 18 December");
  });
});

describe("the record", () => {
  const entry = (over: Partial<Entry> = {}): Entry => ({ id: "e", at: "", kind: "question", from: "website", words: "Take $3 off", say: "", looked: [], changeIds: [], ai: "", costMicros: 0, wrong: null, did: [], ...over });
  it("is named by what it prepared, and shows what became of it now, not when it was written", () => {
    const e = entry({ changeIds: ["1", "gone"] });
    const undone = didOf(e, [change({ summary: "New price", status: "undone", changes: [line("retailPrice", 45, 42)] })]);
    expect(entryTitle(e, undone)).toBe("New price");
    expect(entryTag(e, undone)).toEqual(["Undone", "wait"]);
    expect(entryTitle(e, [])).toBe("Take $3 off");
    expect(entryTag(e, [])).toEqual(["Answered", "plain"]);
  });
  it("puts one that still needs an answer before the settled ones", () => {
    const row = { rows: [{ label: "A", from: "$1", to: "$2" }] };
    const e = entry({ from: "inventory", did: [{ summary: "One", status: "done", ...row }, { summary: "Two", status: "waiting", ...row }] });
    expect(entryTag(e, didOf(e, []))[0]).toBe("Waiting");
    expect(entryTitle(e, didOf(e, []))).toBe("One, and 1 more");
  });
  it("shows a practice it didn't pass, and an answer marked wrong", () => {
    expect(entryTag(entry({ kind: "practice", say: "50 of 64 right. It rests until it passes." }), [])[0]).toBe("Didn't pass");
    expect(entryTag(entry({ wrong: { at: "", wanted: "x" } }), [])[0]).toBe("Marked wrong");
  });
  it("groups by day and says small costs in words", () => {
    expect(dayGroup(new Date(2026, 11, 21, 23, 59).toISOString(), NOW)).toBe("Yesterday");
    expect(dayGroup(new Date(2026, 11, 20, 1).toISOString(), NOW)).toBe("Sunday 20 December");
    expect([0, 900, 61000, 1200000].map(costWords)).toEqual(["no cost", "less than 1 cent", "6 cents", "$1.20"]);
  });
});

describe("an answer's words", () => {
  it("keeps paragraphs, dash lists and bold", () => {
    expect(sayBlocks("Two books:\n- **Fog Zine**\n- Night Walks\n\nThat's all.")).toEqual([{ list: false, text: "Two books:" }, { list: true, items: ["**Fog Zine**", "Night Walks"] }, { list: false, text: "That's all." }]);
    expect(boldParts("**Fog Zine**, 3 copies")).toEqual([["Fog Zine", true], [", 3 copies", false]]);
  });
});

describe("jobs kept open", () => {
  const now = new Date(2026, 11, 23, 9);
  it("says when a step is due", () => {
    expect(["2026-12-23", "2026-12-24", "2026-12-22", "2026-12-01", "2027-01-04"].map((d) => stepDay(d, now)!.text)).toEqual(["Today", "Tomorrow", "1 day late", "22 days late", "4 Jan 2027"]);
    expect(stepDay("", now)).toBeNull();
  });
  it("names what comes next and how far along it is", () => {
    const steps = [{ id: "a", title: "Pack the books", by: "2026-12-20", done: true }, { id: "b", title: "Count what came back", by: "2027-01-04", done: false }];
    const goal = { id: "g", kind: "fair" as const, title: "Fair", status: "open" as const, from: "", to: "", steps };
    expect(goalLine(goal, now).replace(/\u00a0/g, " ")).toBe("Next: count what came back, by 4 Jan 2027. 1 of 2 done");
    expect(goalLine({ ...goal, status: "stopped" }, now)).toBe("Stopped");
  });
});
