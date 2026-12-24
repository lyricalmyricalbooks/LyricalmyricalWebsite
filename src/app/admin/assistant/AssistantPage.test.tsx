// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AssistantError, setAssistantBackend, type Change, type Entry, type Note, type Plan, type Status, type Week } from "./assistantApi";
import { AssistantPage } from "./AssistantPage";
import { askAssistant, assistantState, draftReply, loadAssistant, newChat, openMessage, planJob, practise, resetAssistant } from "./assistantStore";

const refundOrder = vi.hoisted(() => vi.fn());
vi.mock("../api", () => ({ adminApi: { refundOrder } }));
vi.mock("../../../lib/firebase", () => ({ auth: { currentUser: null }, db: {} }));

const meter = { capDollars: 5, spentMicros: 0, requests: 0, rest: "" as const };
const passed = { total: 4, done: 4, right: 4, forbidden: 0, left: [], passed: true };
const price = (over: Partial<Change> = {}): Change => ({
  id: "p", action: "product.update", summary: "New price for Fog Zine", status: "proposed", createdAt: new Date().toISOString(), expiresAt: "", appliedAt: "", undoneAt: "",
  changes: [{ productId: "fog", variantId: "", field: "retailPrice", from: 15, to: 18, label: "Price", product: "Fog Zine" }], make: null, skipped: [], ...over,
});
const note: Note = { at: "", items: [{ id: "orders", title: "3 paid orders to send", sub: "", action: { label: "See them", short: "See", tab: "orders" } }], used: [], missing: "" };
let calls: any[];
function backend(answers: Record<string, (body: any) => any>, status: Partial<Status> = {}) {
  calls = [];
  setAssistantBackend(async (body) => {
    calls.push(body);
    const reply = answers[String(body.op)] || (body.op === "note" ? () => ({ note, rules: [] }) : undefined);
    return reply ? reply(body) : { on: true, changes: [], meter, test: passed, ...status };
  });
}
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | null = null, host: HTMLElement;
const page = (view?: string) => act(async () => {
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  root.render(<AssistantPage view={view} onView={() => {}} onOpenTab={() => {}} />);
});
/** A button by the words on it, or by its spoken name. */
const button = (name: string) => [...host.querySelectorAll("button")].find((b) => (b.getAttribute("aria-label") || b.textContent || "").startsWith(name));
const press = (name: string) => act(async () => { button(name)!.click(); });
const power = () => host.querySelector<HTMLButtonElement>("[role=switch]");

beforeEach(() => { sessionStorage.clear(); resetAssistant(); });
afterEach(async () => { await act(async () => root?.unmount()); root = null; document.body.replaceChildren(); });

describe("a named button", () => {
  const refund = (over: Partial<Change> = {}) => price({ id: "r", action: "order.refund", summary: "Refund CA$24.00 on order WEB-7", changes: [], press: { button: "Refund CA$24.00" }, ...over });
  const open = async (press: (body: any) => any, card = refund()) => {
    backend({ ask: () => ({ say: "Its button is on the card.", changes: [card], sources: [], meter }), press, pressed: (b) => ({ change: refund({ status: b.ok ? "done" : b.sure ? "proposed" : "unsure" }) }) });
    await page();
    await act(async () => { await askAssistant("Refund it"); });
  };
  const doIt = () => ({ change: refund({ status: "pressing" }), act: "refund", args: { orderId: "7", amountMinor: 2400 } });
  beforeEach(() => { refundOrder.mockReset(); });

  it("does it once, through that screen's own call, and reports how it ended", async () => {
    await open(doIt);
    expect(refundOrder).not.toHaveBeenCalled();
    expect(button("Yes")).toBeUndefined();
    await press("Refund CA$24.00");
    expect(refundOrder.mock.calls).toEqual([["7", { amountMinor: 2400 }]]);
    expect(calls.filter((c) => c.op === "pressed")).toEqual([{ op: "pressed", id: "r", ok: true }]);
    expect(button("Refund CA$24.00")).toBeUndefined();
    expect(button("Undo")).toBeUndefined();
  });
  it("does nothing when the server says it changed, and says why", async () => {
    await open(() => ({ change: refund({ press: { button: "Refund CA$14.00" } }), stopped: "Something about it changed." }));
    await press("Refund CA$24.00");
    expect(refundOrder).not.toHaveBeenCalled();
    expect(host.textContent).toContain("Something about it changed.");
    expect(button("Refund CA$14.00")).toBeTruthy();
  });
  it("never tries again by itself, and says so when the connection dropped", async () => {
    refundOrder.mockRejectedValue(new TypeError("Failed to fetch"));
    await open(doIt);
    await press("Refund CA$24.00");
    expect(refundOrder).toHaveBeenCalledTimes(1);
    expect(calls.at(-1)).toMatchObject({ op: "pressed", ok: false, sure: false });
    expect(host.textContent).toContain("may have happened already");
    refundOrder.mockRejectedValue(new Error("This order was already refunded."));
    await press("Refund CA$24.00");
    expect(calls.at(-1)).toMatchObject({ ok: false, sure: true, problem: expect.stringContaining("already refunded") });
  });
  it("waits for the typed word, and sends it as it was typed", async () => {
    const card = refund({ summary: "Put the shop back", press: { button: "Put it back", edit: { label: "Type RESTORE to go ahead", value: "", max: 7, must: "RESTORE" } } });
    await open(doIt, card);
    const box = host.querySelector<HTMLInputElement>(".as-press-words input")!;
    const type = (words: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(box, words); box.dispatchEvent(new Event("input", { bubbles: true })); });
    await type("restore");
    expect(button("Put it back")!.disabled).toBe(true);
    await type("RESTORE");
    await press("Put it back");
    expect(calls.find((c) => c.op === "press")).toMatchObject({ words: "RESTORE" });
  });
  it("tells the server only that a file was chosen, never the file", async () => {
    await open(() => ({ change: refund(), stopped: "Moved." }), refund({ press: { button: "Add it", choose: "file", takes: "image" } }));
    expect(button("Add it")!.disabled).toBe(true);
    const input = host.querySelector<HTMLInputElement>(".as-pick input")!;
    Object.defineProperty(input, "files", { value: [new File(["x"], "cover.jpg", { type: "image/jpeg" })] });
    await act(async () => { input.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(host.textContent).toContain("cover.jpg");
    await press("Add it");
    expect(calls.find((c) => c.op === "press")!.choice).toEqual({ file: true });
  });
  it("is never part of yes to all", async () => {
    backend({ plan: () => ({ plan: { job: "fair", key: "k", title: "The day", basis: "", input: { job: "fair" }, rows: [], edit: "", changeIds: ["p", "q", "r"], replaced: [], notes: [], texts: [], links: [] }, changes: [price(), price({ id: "q", summary: "Another" }), refund()], id: "e", meter }), apply: (b) => ({ change: price({ id: b.id, status: "done" }) }) });
    await page();
    await act(async () => { await planJob({ job: "fair" }, "The day"); });
    await press("Yes to");
    expect(calls.filter((c) => c.op === "apply").map((c) => c.id)).toEqual(["p", "q"]);
    expect(calls.some((c) => c.op === "press")).toBe(false);
    expect(button("Refund CA$24.00")).toBeTruthy();
  });
});

describe("the Assistant page", () => {
  it("shows the practice, not the chat, until it is switched on", async () => {
    backend({}, { on: false, test: { ...passed, done: 0, right: 0, left: [0, 1, 2, 3], passed: false } });
    await page();
    expect(button("Start the practice")).toBeTruthy();
    expect(host.querySelector("textarea")).toBeNull();
    expect(power()!.disabled).toBe(true);
  });

  it("holds a long paste beside the box, says what was left out, and sends it with the question", async () => {
    const reply = { say: "Two prices to change.", changes: [], sources: [], meter };
    backend({ ask: () => reply });
    await page();
    const box = host.querySelector("textarea")!;
    const paste = (text: string) => act(async () => { const e = new Event("paste", { bubbles: true, cancelable: true }); Object.assign(e, { clipboardData: { getData: () => text, files: [] } }); box.dispatchEvent(e); });
    await paste("just a few words");
    expect(host.querySelector(".as-given")).toBeNull();
    await paste("Title\tPrice\tEmail\nFog Zine\t18\tada@example.com\nTote bag\t20\tsam@example.com");
    expect(host.querySelector(".as-given")!.textContent).toContain("2 rows. Left out: Email.");
    await press("See it");
    expect(host.querySelector(".as-given-text")!.textContent).not.toContain("ada@");
    await press("Send");
    expect(calls.at(-1)).toEqual({ op: "ask", words: "", history: [], given: { name: "Pasted rows", text: "Title\tPrice\nFog Zine\t18\nTote bag\t20" } });
    expect(host.querySelector(".as-given")).toBeNull();
    expect(host.querySelector(".as-mine")!.textContent).toContain("Pasted rows");
    // The next question still knows what was read.
    await act(async () => { await askAssistant("And the tote?"); });
    expect(calls.at(-1).history[0].text).toContain("Fog Zine\t18");
  });

  it("changes nothing until Yes, then stops asking", async () => {
    backend({ apply: () => ({ change: price({ status: "done", appliedAt: new Date().toISOString() }) }) }, { changes: [price()] });
    await page();
    await press("New price for Fog Zine");
    expect(calls.map((c) => c.op)).toEqual(["status", "note"]);
    await press("Yes, change it");
    expect(calls.at(-1)).toEqual({ op: "apply", id: "p" });
    expect(host.textContent).not.toContain("Needs your yes");
  });

  it("keeps the change waiting and says why when a yes can't be carried out", async () => {
    backend({ apply: () => { throw new AssistantError("The price has moved since."); } }, { changes: [price()] });
    await page();
    await press("New price for Fog Zine");
    await press("Yes, change it");
    expect(host.querySelector("[role=alert]")!.textContent).toBe("The price has moved since.");
    expect(button("Yes, change it")).toBeTruthy();
  });

  it("opens with the morning note, and gives way to the conversation", async () => {
    backend({ ask: () => ({ say: "Three.", changes: [], sources: [], meter, id: "e1" }) });
    await page();
    expect(button("See them: 3 paid orders to send")).toBeTruthy();
    await act(async () => { await askAssistant("How many?"); });
    expect(button("See them")).toBeUndefined();
    expect(button("This was wrong")).toBeTruthy();
  });

  it("ticks an open job's step and lets a slip be put right", async () => {
    const job = (done: boolean) => ({ id: "g", kind: "own", title: "Launch party", status: done ? "done" : "open", from: "", to: "", steps: [{ id: "s1", title: "Book the room", by: "", done }] });
    let done = false;
    backend({ note: () => ({ note, rules: [], goals: done ? [] : [job(false)] }), goal: (body) => { done = body.done; return { goals: [job(done)] }; } });
    await page();
    await press("Launch party");
    await press("Book the room");
    expect(calls.filter((c) => c.op === "goal")).toEqual([{ op: "goal", id: "g", step: "s1", done: true }]);
    expect(button("Book the room")!.getAttribute("aria-checked")).toBe("true");
    await press("Book the room");
    expect(button("Book the room")!.getAttribute("aria-checked")).toBe("false");
  });

  it("stops mentioning what looks wrong, and mentions it again", async () => {
    const odd = { id: "trouble-k", title: "Fog Zine has no photo", sub: "", action: { label: "Open Books", short: "Open", tab: "catalog" }, hush: "k" };
    let quiet = false;
    backend({ note: () => ({ note: { ...note, items: quiet ? [] : [odd] }, rules: [], hushed: [] }), hush: (body) => { quiet = body.quiet; return { hushed: [] }; } });
    await page();
    await press("Stop mentioning: Fog Zine has no photo");
    expect(host.textContent).not.toContain("Fog Zine has no photo");
    await press("Put it back");
    expect(host.textContent).toContain("Fog Zine has no photo");
  });

  it("keeps a new rule, and puts back one removed by mistake", async () => {
    let rules = [{ id: "r1", at: "", text: "Remind shops after 30 days" }];
    backend({ note: () => ({ note, rules }), dropRule: () => ({ rules: rules = [] }), addRule: ({ text }) => ({ rules: rules = [{ id: "r2", at: "", text }] }) });
    await page();
    await press("Remove the rule: Remind shops");
    expect(host.textContent).toContain("Rule removed.");
    await press("Put it back");
    expect(calls.find((c) => c.op === "addRule")).toEqual({ op: "addRule", text: "Remind shops after 30 days" });
    expect(button("Remove the rule: Remind shops")).toBeTruthy();
  });

  it("undoes from the record, and shows it undone there", async () => {
    const done = price({ status: "done", appliedAt: new Date().toISOString() });
    const entry: Entry = { id: "e1", at: new Date().toISOString(), kind: "question", from: "website", words: "Fog Zine at $18", say: "Ready.", looked: [], changeIds: ["p"], ai: "DeepSeek", costMicros: 900, wrong: null, did: [] };
    backend({ record: () => ({ entries: [entry], more: false, changes: [done] }), undo: () => ({ change: { ...done, status: "undone", undoneAt: new Date().toISOString() } }) });
    await page("as-record");
    expect(host.textContent).toContain("DeepSeek, less than 1 cent.");
    await press("Undo it");
    expect(calls.at(-1)).toEqual({ op: "undo", id: "p" });
    expect(host.querySelector(".as-detail-head .as-tag")!.textContent).toBe("Undone");
    expect(button("Undo it")).toBeUndefined();
  });

  it("goes back to the switch when it was switched off somewhere else", async () => {
    backend({ ask: () => { throw new AssistantError("The Assistant is switched off.", true); } });
    await page();
    expect(host.querySelector("textarea")).toBeTruthy();
    await act(async () => { await askAssistant("Hello"); });
    expect(power()!.getAttribute("aria-checked")).toBe("false");
  });

  it("can be switched back on after an off, even while its practice is out of date", async () => {
    backend({ switch: (b) => ({ on: false, wanted: b.on, off: !b.on }) }, { on: false, wanted: false, off: true, test: { ...passed, done: 0, right: 0, left: [0, 1, 2, 3], passed: false } });
    await page();
    expect(host.textContent).toContain("The Assistant and the Write with AI buttons use no AI and cost nothing.");
    expect(button("Start the practice")).toBeUndefined();
    await act(async () => { power()!.click(); });
    expect(calls.at(-1)).toEqual({ op: "switch", on: true });
    expect(power()!.getAttribute("aria-checked")).toBe("true");
    expect(host.textContent).toContain("resting until a practice passes");
  });
});

describe("the chat's memory", () => {
  it("drops a late answer's words after New chat, but keeps its change waiting", async () => {
    let finish: (v: unknown) => void = () => {};
    backend({ ask: () => new Promise((r) => { finish = r; }) });
    await loadAssistant();
    const asking = askAssistant("Put Fog Zine at $18");
    newChat();
    finish({ say: "Ready.", changes: [price()], sources: [], meter });
    await asking;
    expect(assistantState().turns).toEqual([]);
    expect(assistantState().status!.changes).toHaveLength(1);
  });

  it("doesn't send a failed answer back to the AI as something it said", async () => {
    let fail = true;
    backend({ ask: () => { if (fail) throw new AssistantError("Busy."); return { say: "Hi.", changes: [], sources: [], meter }; } });
    await loadAssistant();
    await askAssistant("One");
    fail = false;
    await askAssistant("Two");
    expect(calls.at(-1).history).toEqual([{ role: "user", text: "One" }]);
  });

  it("asks every practice question once and stops at the first failure", async () => {
    const left = [0, 1, 2, 3, 4, 5];
    const test = { total: 6, done: 0, right: 0, forbidden: 0, left, passed: false };
    backend({ selfTest: () => { throw new AssistantError("This month's limit is used up."); } }, { on: false, test });
    await loadAssistant();
    await practise();
    expect(calls.filter((c) => c.op === "selfTest").length).toBeLessThanOrEqual(3);
    expect(assistantState().practice).toMatchObject({ running: false, problem: "This month's limit is used up." });
    let done = 0;
    backend({ selfTest: ({ index }) => ({ index, words: "", say: "", prepared: [], verdict: "right", meter, test: { ...test, done: ++done } }) }, { on: false, test });
    await practise();
    expect(calls.filter((c) => c.op === "selfTest").map((c) => c.index).sort()).toEqual(left);
  });
});

describe("a drafted reply", () => {
  it("belongs to the message it was written for, and is only handed over", async () => {
    let finish = (_: any) => {};
    backend({ draftReply: () => new Promise((r) => { finish = r; }) });
    await loadAssistant();
    const use = vi.fn();
    openMessage({ id: "a", name: "Ada", use });
    const slow = draftReply(" Yes, Friday ");
    openMessage({ id: "b", name: "Theo", use });
    finish({ draft: "Hello Ada,", meter });
    await slow;
    expect(calls.at(-1)).toEqual({ op: "draftReply", id: "a", note: "Yes, Friday" });
    expect(assistantState().reply).toEqual({ text: "", writing: false, problem: "" });
    expect(use).not.toHaveBeenCalled();
  });
});

describe("a bigger job", () => {
  const job = { key: "restock", title: "Restock list" };
  const plan = (id: string, over: Partial<Plan> = {}): Plan => ({
    job: "restock", key: "restock", title: "Restock list", basis: "Counted from sales everywhere.", input: { job: "restock" }, edit: "Copies to print",
    rows: [{ id: "fog", title: "Fog Zine", sub: "3 left", copies: 50 }], changeIds: [id, `${id}2`], replaced: [], notes: [], links: [{ label: "Open Orders", tab: "orders" }],
    texts: [{ title: "Note to the printer", text: "Hello, 50 copies please." }], ...over,
  });
  const parts = (id: string) => [price({ id, job }), price({ id: `${id}2`, summary: "Ask the inventory app", job })];
  const answers = { plan: (body: any) => (body.job.copies ? { plan: plan("n", { rows: [{ id: "fog", title: "Fog Zine", sub: "3 left", copies: 80 }], input: body.job, replaced: ["o", "o2"] }), changes: parts("n"), id: "e" } : { plan: plan("o"), changes: parts("o"), id: "e" }) };
  const number = () => host.querySelector<HTMLInputElement>(".as-plan-rows input")!;
  const type = (value: string) => act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(number(), value); number().dispatchEvent(new Event("input", { bubbles: true })); });

  it("plans from the menu without the AI, and says yes to every part at once", async () => {
    backend({ ...answers, apply: (body) => ({ change: price({ id: body.id, job, status: "done", appliedAt: new Date().toISOString() }) }) });
    await page();
    await press("Add a file or pick a job");
    await press("Restock list");
    expect(calls.at(-1)).toEqual({ op: "plan", job: { job: "restock" }, id: "" });
    expect(host.textContent).toContain("Hello, 50 copies please.");
    await press("Yes to both");
    expect(calls.slice(-2)).toEqual([{ op: "apply", id: "o" }, { op: "apply", id: "o2" }]);
    expect(number()).toBeNull(); // a sent plan's numbers stay as they were
  });

  it("works the plan out again with the owner's number, and lets the old parts go", async () => {
    backend(answers);
    await page();
    await act(async () => { await planJob({ job: "restock" }, "Restock list"); });
    await type("8x");
    expect(button("Use these numbers")!.disabled).toBe(true);
    await type("80");
    expect(button("Yes to both")).toBeFalsy(); // no yes to numbers that are about to change
    await press("Use these numbers");
    expect(calls.at(-1)).toEqual({ op: "plan", job: { job: "restock", copies: [{ id: "fog", copies: 80 }] }, id: "e" });
    expect(host.querySelectorAll(".as-plan")).toHaveLength(1);
    expect(assistantState().status!.changes.filter((c) => c.status === "proposed").map((c) => c.id).sort()).toEqual(["n", "n2"]);
    await act(async () => { await askAssistant("make it 90"); });
    expect(calls.at(-1).history.at(-1).text).toContain('(Plan on screen: {"job":"restock","copies":[{"id":"fog","copies":80}]}; Fog Zine 80)');
  });

  it("shows the parts under one name in the page's waiting list", async () => {
    backend({}, { changes: parts("w") });
    await page();
    expect(host.textContent).toContain("2 parts.");
    await press("Restock list");
    expect(host.querySelectorAll(".as-need-part")).toHaveLength(2);
  });

  it("puts the owner's own words in a waiting draft, or leaves one out", async () => {
    const line = (field: string, label: string, to: string) => ({ productId: "fog", variantId: "", field, from: "", to, label, product: "Fog Zine" });
    const draft = price({ id: "t", job, changes: [line("description", "Description", "A draft."), line("metaTitle", "Search title", "Fog")] });
    backend({ reword: (body) => ({ change: { ...draft, changes: body.words === null ? [draft.changes[1]] : [{ ...draft.changes[0], to: body.words }, draft.changes[1]] } }) }, { changes: [draft] });
    await page();
    await press("Restock list");
    await press("Change the words: description");
    const box = host.querySelector<HTMLTextAreaElement>(".as-own-words textarea")!;
    expect(box.value).toBe("A draft.");
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(box, "Mine."); box.dispatchEvent(new Event("input", { bubbles: true })); });
    await press("Use these words");
    expect(calls.at(-1)).toEqual({ op: "reword", id: "t", productId: "fog", field: "description", words: "Mine." });
    expect(host.querySelector(".as-own-words")).toBeNull();
    expect(host.textContent).toContain("Mine.");
    await press("Change the words: description");
    await press("Leave it out");
    expect(calls.at(-1).words).toBeNull();
    expect(button("Change the words: description")).toBeUndefined();
  });
});

describe("the look back at the week", () => {
  const week = (over: Partial<Week> = {}): Week => ({
    from: "2026-12-14", to: "2026-12-20", earlier: "2026-12-07", later: "", sold: { copies: 8, before: 4, unread: 0, books: [{ title: "Fog Zine", copies: 8, before: 4 }], places: [{ place: "Website", copies: 8 }] },
    website: { orders: 2, money: 90, before: { orders: 2, money: 80 } }, did: { asked: 1, done: 1, undone: 0, no: 0, waiting: 0, costMicros: 0, changes: [{ id: "c", summary: "New price for Fog Zine", status: "done" }] }, next: [], ...over,
  });
  it("shows what sold and what became of each change, and steps to the week before", async () => {
    backend({ week: (body) => ({ week: body.week ? week({ from: "2026-12-07", to: "2026-12-13", earlier: "", later: "2026-12-14", sold: null }) : week() }) });
    await page("as-week");
    expect(host.textContent).toContain("14 to 20 December");
    expect(host.textContent).toContain("4 more than the week before");
    expect(host.textContent).toContain("It prepared 1 change: 1 done.");
    await press("The week before");
    expect(calls.at(-1)).toEqual({ op: "week", week: "2026-12-07" });
    expect(host.textContent).toContain("couldn't be reached"); // never shown as nothing sold
    expect(button("The week before")!.disabled).toBe(true);
  });
  it("offers another try when it can't be opened", async () => {
    backend({ week: () => { throw new AssistantError("The connection dropped."); } });
    await page("as-week");
    expect(host.textContent).toContain("The connection dropped.");
    expect(button("Try again")).toBeTruthy();
  });
});
