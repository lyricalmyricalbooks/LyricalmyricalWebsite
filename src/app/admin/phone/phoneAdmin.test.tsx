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
  const { Dashboard } = await import("../Dashboard");
  const box = document.createElement("div"); document.body.append(box);
  root = createRoot(box);
  await act(async () => { root!.render(<Dashboard />); });
  await until(() => document.querySelector(".ph .layer .scr") && !top().querySelector(".wait"));
}
async function go(hash: string) { await act(async () => { window.location.hash = hash; }); await wait(50); await until(() => !top().querySelector(".wait")); }
async function back() { await act(async () => { window.history.back(); }); await wait(60); }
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
      ["#design", /Look of the site.*Home.*Book page.*Menu at the top.*Versions/],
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

  it("opens the page editor at the place picked on Look, and comes back to Look", async () => {
    await open("#design");
    await until(() => /Book page/.test(words()));
    await press("Book page");
    await until(() => document.querySelector(".studio-editor [aria-label='Page to edit']"));
    expect(window.location.hash).toMatch(/^#designer\?t=productPage/);
    await press("Exit", document.body);
    await until(() => !document.querySelector(".studio-editor") && window.location.hash === "#design" && /Look of the site/.test(words()));
    await press(/^Versions/);
    await until(() => document.querySelector(".studio-editor") && /Version history/.test(document.body.textContent || ""));
  }, 40000);
});
