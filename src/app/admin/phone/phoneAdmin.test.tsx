// @vitest-environment jsdom
// The phone app inside the real Dashboard, on the made-up shop of scripts/admin-shots: every screen opens, Back goes back,
// and packing, holding and answering save what the desktop's buttons save. Nothing here reaches the live shop.
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { launchesApi } from "../launches/launchesApi";
// @ts-expect-error a plain script, shared with the screenshots
import { launchesAnswer } from "../../../../scripts/admin-shots/launches.mjs";

vi.mock("firebase/firestore", () => import("../../../../scripts/admin-shots/fakeFirestore.js"));
vi.mock("firebase/firestore/lite", () => import("../../../../scripts/admin-shots/fakeFirestore.js"));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
const wait = (ms = 30) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const top = () => document.querySelector<HTMLElement>(".ph .layer:not(.rest):not([inert])")!;
const sheet = () => document.querySelector<HTMLElement>(".ph .stage.open .sheet")!;
const words = (el: Element | null = top()) => (el?.textContent || "").replace(/\s+/g, " ").trim();
const heading = () => words(top().querySelector("h1"));
const until = (check: () => unknown) => vi.waitFor(async () => { await wait(15); if (!check()) throw new Error(`Still: ${words().slice(0, 300)} // ${words(sheet())}`); }, { timeout: 8000, interval: 10 });
const label = (e: Element) => (e.getAttribute("aria-label") || e.textContent || "").replace(/\s+/g, " ").trim();
async function press(name: string | RegExp, where: Element | null = sheet() || top()) {
  const all = [...(where || document).querySelectorAll<HTMLElement>("button, a")];
  const el = all.find((e) => (typeof name === "string" ? label(e) === name : name.test(label(e))));
  if (!el) throw new Error(`No button ${name}. There are: ${all.map(label).join(" | ")}`);
  expect((el as HTMLButtonElement).disabled, String(name)).toBeFalsy();
  await act(async () => { el.click(); }); await wait();
}
async function open(hash = "") {
  window.history.replaceState(null, "", `/admin?debug=true${hash}`);
  const { Dashboard } = await import("../Dashboard"), { CurrencyProvider } = await import("../../CurrencyContext");
  const box = document.createElement("div"); document.body.append(box);
  root = createRoot(box);
  await act(async () => { root!.render(<CurrencyProvider><Dashboard /></CurrencyProvider>); });
  await until(() => document.querySelector(".ph .layer .scr") && !top().querySelector(".wait"));
}
async function go(hash: string) { await act(async () => { window.location.hash = hash; }); await wait(50); await until(() => !top().querySelector(".wait")); }
async function back() { await act(async () => { window.history.back(); }); await wait(60); }
const field = (name: string) => [...(sheet() || top()).querySelectorAll<HTMLInputElement>(".fld input, .fld textarea, .fld select")].find((e) => (e.closest(".fld")!.querySelector("span")?.textContent || "") === name)!;
async function type(name: string, value: string) { const el = field(name); if (!el) throw new Error(`No field ${name} in ${words(sheet() || top())}`); await act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value); el.dispatchEvent(new Event(el.tagName === "SELECT" ? "change" : "input", { bubbles: true })); }); await wait(); }
/** What the shop keeps about an order's handling, as it was saved. */
const saved = async (id: string) => { const f: any = await import("firebase/firestore"); return (await f.getDoc(f.doc({}, "order-operations", id))).data() || {}; };

beforeEach(() => {
  localStorage.clear(); sessionStorage.clear();
  window.matchMedia = ((q: string) => ({ matches: /max-width: 767px/.test(q), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as any;
  (globalThis as any).ResizeObserver ||= class { observe() {} unobserve() {} disconnect() {} };
  (globalThis as any).IntersectionObserver ||= class { observe() {} unobserve() {} disconnect() {} };
  const press = (op: string) => (id: string) => Promise.resolve(launchesAnswer({ op, id }));
  Object.assign(launchesApi, { list: () => Promise.resolve(launchesAnswer({ op: "list" })), one: (id: string) => Promise.resolve(structuredClone(launchesAnswer({ op: "one", id }))), plan: (id: string, c: any) => Promise.resolve(launchesAnswer({ op: "plan", id, ...c })), open: press("open"), remind: press("remind"), release: vi.fn(() => Promise.resolve()) });
  Element.prototype.scrollTo ||= (() => {}) as any;
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(async () => { await act(async () => root?.unmount()); root = null; document.body.innerHTML = ""; vi.restoreAllMocks(); });

describe("the admin's phone app", () => {
  it("opens every screen without a mistake", async () => {
    await open();
    expect(words()).toContain("to pack");
    const screens: Array<[string, RegExp]> = [
      ["#orders", /to send/], ["#orders/o1266", /Mara Ellison.*Send to/], ["#m/pack", /Send to/], ["#m/counter", /parcel/], ["#m/waiting/money", /paid|Not paid/i], ["#m/waiting/ahead", /ahead/i],
      ["#catalog", /on sale/], ["#catalog/book/winter-ledger", /Winter Ledger.*Price.*Copies/], ["#m/waitlist", /Waiting for a book/],
      ["#messages", /Noor Aziz/], ["#reviews", /Beautifully made/], ["#customers", /Everyone/], ["#m/message/m1", /consignment/], ["#m/reader/mara@example.com", /Mara Ellison.*orders/],
      ["#discounts", /WINTER15/], ["#m/discount/d1", /WINTER15.*used/], ["#m/discount-edit/new", /What it does/], ["#gift-cards", /still to spend/], ["#gift-cards/g1", /Ben Osei/], ["#m/gift-new", /Who it's for/],
      ["#bookshops", /owed to you.*Riverside Books.*Harbour Books/], ["#m/shop/harbour@example.com", /Harbour Books.*Terms.*Orders/], ["#m/shop-new", /Email they sign in with/],
      ["#launches", /Low Tide.*Coming up.*Already out/], ["#launches/glass-orchard", /What happens.*Who buys first/], ["#launches/salt-road", /Who bought.*Still waiting/], ["#m/launch-new", /Which book/],
      ["#m/order-all/o1262", /Money.*Total.*Also.*What happened/], ["#m/order-return/o1262", /No return/],
      ["#m/book-edit/winter-ledger", /Winter Ledger.*of 7 ready.*Photos.*On Google.*Delete it/], ["#m/book-edit/winter-ledger/words", /About the book.*Its address/], ["#m/book-edit/winter-ledger/facts", /ISBN.*Lines on its page.*For parcels abroad/],
      ["#m/book-edit/winter-ledger/photos", /Cover.*Add photos|No photos yet.*Add photos/], ["#m/book-edit/winter-ledger/price", /left over from each.*On sale/], ["#m/book-edit/winter-ledger/stock", /Count the copies.*Coming soon/], ["#m/book-edit/salt-road/editions", /Signed.*Unsigned/],
      ["#m/book-edit/winter-ledger/extras", /Extras people can add.*A set of books/], ["#m/book-edit/winter-ledger/filed", /Categories.*Tags/], ["#m/book-edit/winter-ledger/google", /Name on Google.*Checks/], ["#m/book-edit/winter-ledger/asks", /questions/], ["#m/book-edit/winter-ledger/shows", /On the home page/],
      ["#m/book-new", /stays hidden/], ["#m/activity", /Today.*Updated the price/], ["#m/book-edit/no-such-book", /Not here/],
      ["#m/find", /Places/], ["#m/more", /Your shop.*Sign out/],
    ];
    for (const [hash, says] of screens) { await go(hash); expect(words(), hash).toMatch(says); expect(words(), hash).not.toContain("stopped working"); }
  }, 60000);

  it("goes forward and back like an app, and a tab swaps in place", async () => {
    await open("#orders");
    await press(/^Omar Kerr|Omar Kerr/);
    expect(window.location.hash).toMatch(/^#orders\/./);
    await back();
    await until(() => /to send/.test(heading()));
    const dock = document.querySelector(".ph .dock")!;
    await press("Books", dock);
    await until(() => /on sale/.test(heading()));
    expect(dock.querySelector('[aria-current="page"]')?.textContent).toBe("Books");
  }, 30000);

  it("closes a sheet with Back, and stays on the page", async () => {
    await open("#orders/o1266");
    await press("More for this order");
    await until(() => sheet());
    await back();
    await until(() => !sheet());
    expect(window.location.hash).toBe("#orders/o1266");
  }, 30000);

  it("packs a parcel: the address, each book, then the postage, saved step by step", async () => {
    const { adminApi } = await import("../api");
    const rates = vi.spyOn(adminApi, "getCanadaPostLabelRates").mockResolvedValue({ shipmentId: "s1", rates: [{ id: "r1", name: "Expedited Parcel", amount: "11.20", currency: "CAD" }] } as any);
    const buy = vi.spyOn(adminApi, "buyCanadaPostLabel").mockImplementation(async (id: any) => { const f: any = await import("firebase/firestore"); await f.updateDoc(f.doc({}, "orders", id), { labelUrl: "https://example.com/label.pdf", trackingNumber: "123" }); return { success: true, labelUrl: "https://example.com/label.pdf", trackingNumber: "123" } as any; });
    await open("#m/pack");
    expect(heading()).toBe("Harbour Books");
    const { toPack } = await import("./orderWork"), { peekOrders } = await import("../ordersCache");
    const id = toPack(peekOrders() || [])[0].id;
    await press("The address is right");
    await until(() => /of 2 books in/.test(words()));
    expect((await saved(id)).addressReviewed).toBeTruthy();
    await press(/^The Salt Road/); await press(/^Winter Ledger/);
    await press("It's packed");
    await until(() => /Expedited Parcel/.test(words()));
    expect((await saved(id)).packed).toBeTruthy();
    expect(buy).not.toHaveBeenCalled();
    if (!top().querySelector('.pick[aria-pressed="true"]')) await press(/^Expedited Parcel/);
    const knob = [...top().querySelectorAll<HTMLElement>("button")].find((b) => /pay/i.test(label(b)))!;
    await act(async () => { knob.click(); knob.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
    await until(() => buy.mock.calls.length && heading() !== "Harbour Books");
    expect(buy).toHaveBeenCalledTimes(1);
    expect(rates).toHaveBeenCalled();
  }, 30000);

  it("holds an order with a reason, and the line goes on without it", async () => {
    await open("#orders");
    const { peekOrders } = await import("../ordersCache"), { toPack } = await import("./orderWork");
    const o = toPack(peekOrders() || [])[0];
    await go(`#orders/${o.id}`);
    await press("More for this order");
    await until(() => sheet());
    await press("Put on hold");
    const box = await vi.waitFor(async () => { await wait(20); const el = sheet()?.querySelector<HTMLTextAreaElement>("input, textarea"); if (!el) throw new Error(words(sheet())); return el; }, { timeout: 4000 });
    await act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(box), "value")!.set!.call(box, "Waiting for a signature"); box.dispatchEvent(new Event("input", { bubbles: true })); });
    await press("Put on hold");
    await until(() => !sheet());
    expect((await saved(o.id)).hold).toBe("Waiting for a signature");
    expect(toPack(peekOrders() || []).map((x: any) => x.id)).not.toContain(o.id);
  }, 30000);

  it("shows a page it has no screen for whole, in its frame, and keeps the earlier phone layout one tap away", async () => {
    await open("#settings/payments");
    await until(() => document.querySelector(".phframe .rp-page"));
    await until(() => /Payments/.test(words(document.querySelector(".phframe"))));
    await go("#m/more");
    await press(/The admin as it was on a phone/);
    await until(() => !document.querySelector(".ph"));
    expect(localStorage.getItem("lm:phone-view")).toBe("old");
  }, 30000);

  it("lets a bookshop in on the terms chosen, and says so", async () => {
    const { adminApi } = await import("../api");
    const step = vi.spyOn(adminApi, "tradeAdmin").mockImplementation(async (_s: string, b: any) => ({ account: { email: b.email, shop: "Riverside Books", status: "approved", ...b.terms }, emailed: false }));
    await open("#bookshops");
    await press("Look");
    await until(() => heading() === "Riverside Books");
    await press("Let them in");
    expect(step).toHaveBeenCalledWith("approve", { email: "riverside@example.com", terms: { percent: 40, pay: "card", days: expect.any(Number) } });
    await until(() => /their email didn't go out/.test(words(document.querySelector(".ph .toast"))));
    await until(() => /Pause/.test(words()));
  }, 30000);

  it("opens early buying only after a yes, then puts the book on sale", async () => {
    await open("#launches/glass-orchard");
    await press("Open early buying");
    expect(words(sheet())).toMatch(/18 of them get an email now/);
    await press("Open it");
    await until(() => !sheet() && /Put it on sale/.test(words()));
    await press("Put it on sale");
    expect(launchesApi.release).not.toHaveBeenCalled();
    await press("Put it on sale");
    expect(launchesApi.release).toHaveBeenCalledWith("glass-orchard", "Glass Orchard", false);
  }, 30000);

  it("does what the assistant offers only after the press, and nothing when told not now", async () => {
    const { setAssistantBackend } = await import("../assistant/assistantApi"), asked: any[] = [];
    const offer = (id: string, summary: string) => ({ id, action: "product.update", summary, status: "proposed", createdAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 6e8).toISOString(), appliedAt: "", undoneAt: "", skipped: [], make: null, changes: [{ productId: "winter-ledger", variantId: "", field: "retailPrice", from: 31.5, to: 30, label: "Price", product: "Winter Ledger" }] });
    let changes = [offer("c1", "New price for Winter Ledger"), offer("c2", "New price for Night Ferry")];
    const meter = { capDollars: 20, spentMicros: 0, requests: 0, rest: "" };
    setAssistantBackend(async (body: any) => {
      asked.push(body);
      if (body.op === "apply" || body.op === "dismiss") { const change = { ...changes.find((c) => c.id === body.id)!, status: body.op === "apply" ? "done" : "dismissed" }; changes = changes.map((c) => (c.id === body.id ? change : c)); return { change }; }
      return { on: true, changes, meter, note: { at: "", items: [], used: [], missing: "" }, goals: [], rules: [], test: { total: 0, done: 0, right: 0, forbidden: 0, left: [], passed: true } };
    });
    const did = () => asked.filter((b) => b.op === "apply" || b.op === "dismiss");
    await open("#m/assistant-yes");
    await until(() => /2 things/.test(heading()));
    expect(did()).toEqual([]);
    await press(/^Yes/);
    await until(() => did().length);
    expect(did()).toEqual([expect.objectContaining({ op: "apply", id: "c1" })]);
    await press("Not now");
    await until(() => did().length > 1);
    expect(did()[1]).toMatchObject({ op: "dismiss", id: "c2" });
  }, 30000);

  it("refunds the part chosen, and puts back only the copies chosen", async () => {
    const { adminApi } = await import("../api");
    const refund = vi.spyOn(adminApi, "refundOrder").mockResolvedValue({ status: "succeeded" } as any);
    await open("#orders/o1262");
    await press("More for this order");
    await until(() => sheet());
    await press("Refund");
    await until(() => /They paid|Everything they paid/.test(words(sheet())));
    for (const k of ["1", "2", ".", "5"]) await press(k);
    await press("Next");
    await press("One more");
    expect(refund).not.toHaveBeenCalled();
    await press(/^Refund/);
    expect(refund).toHaveBeenCalledWith("o1262", { reason: "Customer request", restock: false, amountMinor: 1250, restockLines: [{ index: 0, quantity: 1 }] });
  }, 30000);

  it("sends what came back from a return only once every line is counted", async () => {
    await open("#orders");
    const { peekOrders } = await import("../ordersCache"), { adminApi } = await import("../api");
    const step = vi.spyOn(adminApi, "manageReturn").mockResolvedValue({} as any);
    const o = (peekOrders() || []).find((x: any) => x.returnProgress?.state === "received");
    await go(`#m/order-return/${o.id}`);
    expect(top().querySelector<HTMLButtonElement>(".ft button:last-child")!.disabled).toBe(true);
    for (const b of [...top().querySelectorAll<HTMLElement>(".bd button")].filter((e) => label(e) === "One more")) await act(async () => { b.click(); });
    for (const b of [...top().querySelectorAll<HTMLElement>(".bd button")].filter((e) => label(e) === "Can be sold")) await act(async () => { b.click(); });
    expect(step).not.toHaveBeenCalled();
    await press("That's what came");
    expect(step).toHaveBeenCalledTimes(1);
    const [id, what, sent] = step.mock.calls[0] as any[];
    expect([id, what]).toEqual([o.id, "inspected"]);
    expect(sent.inspection).toEqual(o.items.map((_: any, index: number) => ({ index, quantity: 1, condition: "resellable" })));
  }, 30000);

  it("saves only what changed in a part of a book, and asks before leaving it unsaved", async () => {
    const { adminApi } = await import("../api");
    const write = vi.spyOn(adminApi, "updateBook").mockResolvedValue({} as any);
    await open("#catalog/book/winter-ledger");
    await press("Edit everything");
    await until(() => /of 7 ready/.test(words()));
    await press(/^Price and sale/);
    expect(top().querySelector<HTMLButtonElement>(".ft button")!.disabled).toBe(true);
    await type("It cost you", "12.25");
    await back();
    await until(() => document.querySelector(".rp-dialog"));
    expect(window.location.hash).toBe("#m/book-edit/winter-ledger/price");
    expect(write).not.toHaveBeenCalled();
    await press(/Stay|Keep editing|Cancel/, document.querySelector(".rp-dialog"));
    await press("Save");
    await until(() => write.mock.calls.length);
    const [id, now, was, how] = write.mock.calls[0] as any[];
    expect(id).toBe("winter-ledger");
    expect(now).toMatchObject({ title: "Winter Ledger", costPrice: 12.25 });
    expect(Object.keys(now).filter((k) => !/^(usd|eur)/.test(k)).sort()).toEqual(["costPrice", "title"]);
    expect(was).toMatchObject({ costPrice: 0 });
    expect(how).toEqual({ removeMissing: true });
    await until(() => window.location.hash === "#m/book-edit/winter-ledger");
  }, 30000);

  it("says what is wrong instead of saving, and takes a book off the site with that one change", async () => {
    const { adminApi } = await import("../api");
    const write = vi.spyOn(adminApi, "updateBook").mockResolvedValue({} as any);
    await open("#m/book-edit/winter-ledger/words");
    await type("Name of the book", " ");
    await press("Save");
    expect(words()).toMatch(/Book title is required/);
    expect(write).not.toHaveBeenCalled();
    await type("Name of the book", "Winter Ledger");
    await go("#m/book-edit/winter-ledger");
    await go("#m/book-edit/night-ferry/shows");
    await type("Now", "draft"); await press("Save");
    await until(() => write.mock.calls.length);
    expect((write.mock.calls[0] as any[])[1]).toEqual({ title: "Night Ferry", status: "draft" });
  }, 30000);

  it("adds a new book hidden, then opens the rest of it", async () => {
    const { adminApi } = await import("../api");
    const add = vi.spyOn(adminApi, "createBook");
    await open("#m/book-new");
    await type("Name of the book", "A Small River"); await type("Price", "28.5"); await type("Copies you have", "40");
    await press("Add it");
    await until(() => /A Small River/.test(words()));
    expect(add.mock.calls[0][0]).toMatchObject({ title: "A Small River", slug: "a-small-river", retailPrice: 28.5, stockLevel: 40, status: "draft", trackInventory: true });
  }, 30000);
});
