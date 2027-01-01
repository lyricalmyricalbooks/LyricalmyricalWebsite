// @vitest-environment jsdom
// The phone app inside the real Dashboard, on the made-up shop of scripts/admin-shots: every screen opens, Back goes back,
// and packing, holding and answering save what the desktop's buttons save. Nothing here reaches the live shop.
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { launchesApi } from "../launches/launchesApi";
// @ts-expect-error a plain script, shared with the screenshots
import { launchesAnswer } from "../../../../scripts/admin-shots/launches.mjs";
// @ts-expect-error a plain script, shared with the screenshots
import { shopAnswer } from "../../../../scripts/admin-shots/google.mjs";
import { googleAnalyticsApi } from "../googleAnalytics";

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
  // Google's figures, as the shop's server would answer.
  const ask = async (b: object) => shopAnswer(b).json;
  Object.assign(googleAnalyticsApi, { report: (range: object) => ask({ action: "ga4Report", range }), searchConsole: (range: object) => ask({ action: "searchConsole", range, detail: true }), searchConsoleDays: (range: object) => ask({ action: "searchConsole", range, days: true }), searchConsoleVisits: () => ask({ action: "searchConsole", op: "visits" }), searchConsoleInspect: (urls: string[]) => ask({ action: "searchConsole", op: "inspect", urls }) });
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
      ["#settings/general", /The shop is open.*Selling.*Behind it/], ["#m/set-state", /Readers can look and buy/], ["#m/set-shop", /Parcels come from/], ["#m/set-policies", /Policies/], ["#m/set-limits", /30 minutes/],
      ["#settings/shipping", /Profiles.*Labels/], ["#m/post-new", /Start with/], ["#m/post-profile/gone", /Not here/], ["#m/post-try", /They would see/], ["#settings/shipping/carrier", /Shippo/], ["#settings/shipping/local", /Free pickup in Toronto/], ["#m/pickup-place/new", /Who can choose it/], ["#m/pickup-zone/new", /Codes that start with/],
      ["#settings/payments", /At checkout.*By hand/], ["#m/pay-stripe", /Stripe/], ["#m/pay-hand/new", /What to tell them/], ["#m/pay-icons", /Visa/], ["#m/pay-test", /Turn on test mode/], ["#settings/taxes", /Collect sales tax/], ["#m/tax/new", /How much/],
      ["#settings/notifications", /Order paid.*Emails to you/], ["#m/email/order_confirmation", /Send it by itself/], ["#settings/notifications/setup", /Answers go to/], ["#settings/notifications/deliveries", /What went out/],
      ["#m/set-links", /Connections/], ["#m/set-ai", /How it should sound/], ["#m/set-privacy", /Someone wrote to you/], ["#m/set-backups", /Each day/], ["#m/set-errors", /Errors readers met/], ["#settings/general/visitors", /Your own visits/],
      ["#inventory", /157 copies.*Low Tide.*For the whole shop/], ["#m/stock-one/winter-ledger", /Winter Ledger.*copies on the shelf.*Why.*What changed/], ["#m/receive", /Arrived.*Blue Hour/],
      ["#m/numbers", /Money in.*came in.*What changed/], ["#overview/sales", /came in.*What it's made of.*Newest orders/], ["#overview/titles", /Most sold.*The Salt Road/], ["#overview/visitors", /came by.*From looking to buying/], ["#overview/visitors/sources", /What found them, and what sold/], ["#overview/visitors/buying", /Checkout trouble.*Put off by delivery/], ["#overview/customers", /of buyers came back.*Your best readers/], ["#overview/search", /They looked for/], ["#overview/stock", /none left.*Low Tide/],
      ["#seo", /Opened your site.*Fix this next.*Nearly at the top.*What people typed/], ["#link-page", /See it.*Your page is off/],
      ["#m/order-all/o1262", /Money.*Total.*Also.*What happened/], ["#m/order-return/o1262", /No return/],
      ["#m/book-edit/winter-ledger", /Winter Ledger.*of 7 ready.*Photos.*On Google.*Delete it/], ["#m/book-edit/winter-ledger/words", /About the book.*Its address/], ["#m/book-edit/winter-ledger/facts", /ISBN.*Lines on its page.*For parcels abroad/],
      ["#m/book-edit/winter-ledger/photos", /Cover.*Add photos|No photos yet.*Add photos/], ["#m/book-edit/winter-ledger/price", /left over from each.*On sale/], ["#m/book-edit/winter-ledger/stock", /Count the copies.*Coming soon/], ["#m/book-edit/salt-road/editions", /Signed.*Unsigned/],
      ["#m/book-edit/winter-ledger/extras", /Extras people can add.*A set of books/], ["#m/book-edit/winter-ledger/filed", /Categories.*Tags/], ["#m/book-edit/winter-ledger/google", /Name on Google.*Checks/], ["#m/book-edit/winter-ledger/asks", /questions/], ["#m/book-edit/winter-ledger/shows", /On the home page/],
      ["#m/book-new", /stays hidden/], ["#m/activity", /Today.*Updated the price/], ["#m/book-edit/no-such-book", /Not here/],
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
    await open("#m/full/settings/payments");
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

  const book = async (id: string) => { const f: any = await import("firebase/firestore"); return (await f.getDoc(f.doc({}, "books", id))).data(); };
  const put = async (path: [string, string], data: object) => { const f: any = await import("firebase/firestore"); await f.setDoc(f.doc({}, ...path), data); };
  it("changes a count with its reason, keeps it in the story, and takes it back", async () => {
    await open("#m/stock-one/winter-ledger");
    await press("One more"); await press("One more");
    expect(words()).toContain("105 now, 2 more");
    expect((await book("winter-ledger")).stockLevel).toBe(105);
    await press("Reprint"); await press("Save 107");
    await until(() => /Reprint.*105 to 107/.test(words()));
    expect((await book("winter-ledger")).stockLevel).toBe(107);
    await press("Undo", document.querySelector(".ph .toast"));
    await until(() => /107 to 105/.test(words()));
    expect((await book("winter-ledger")).stockLevel).toBe(105);
  }, 30000);

  it("asks before a restock that emails the readers who wait, and saves nothing on a no", async () => {
    await put(["stockAlerts", "a1"], { bookId: "low-tide", email: "ana@example.com", status: "waiting" });
    await open("#m/receive");
    await press("One more of Low Tide");
    await press("Save 1 book");
    await until(() => /2 readers are waiting for Low Tide/.test(words(sheet())));
    await press("Not now");
    await until(() => !sheet());
    expect((await book("low-tide")).stockLevel).toBe(0);
    expect(words()).toContain("0 to 1");
    await press("Save 1 book");
    await until(() => sheet());
    await press("Save and email them");
    await until(() => !sheet());
    await vi.waitFor(async () => { await wait(20); expect((await book("low-tide")).stockLevel).toBe(1); }, { timeout: 4000 });
  }, 30000);

  it("only shows the count of a book the inventory app counts", async () => {
    await put(["systemStatus", "inventoryLink"], { links: { "glass-orchard": { _: "inv-1" } } });
    const { forgetInventory } = await import("../useInventory"); forgetInventory();
    await open("#m/stock-one/glass-orchard");
    expect(words()).toMatch(/The inventory app keeps count of this one/);
    expect([...top().querySelectorAll("button")].map(label)).not.toContain("One more");
    await go("#m/receive");
    expect(words()).toMatch(/1 book is counted in the inventory app/);
    expect(words()).not.toContain("Glass Orchard");
  }, 30000);

  it("moves, hides and saves what is on the link page, and turns nothing on by itself", async () => {
    await open("#link-page");
    await until(() => /Change it/.test(words()));
    await press("Change it");
    const rows = () => [...top().querySelectorAll(".row.cnt .t")].map((e) => words(e)), before = rows();
    await press(`Move ${before[1]} up`);
    expect(rows().slice(0, 2)).toEqual([before[1], before[0]]);
    await press("Put back");
    expect(rows()).toEqual(before);
    await press(`Move ${before[1]} up`);
    await press("Save");
    const f: any = await import("firebase/firestore");
    await vi.waitFor(async () => { await wait(20); const page = (await f.getDoc(f.doc({}, "settings", "website"))).data().linkPage; expect(page.cards.length).toBe(before.length); expect(!!page.on).toBe(false); }, { timeout: 4000 });
  }, 30000);
});


describe("the phone app's settings save what the settings pages save", () => {
  const fake = async () => { const f: any = await import("firebase/firestore"); return { read: async (...p: [string, string]) => (await f.getDoc(f.doc({}, ...p))).data() || {}, put: (p: [string, string], v: any) => f.setDoc(f.doc({}, ...p), v, { merge: true }) }; };

  it("keeps a limit at checkout, and nothing else", async () => {
    const { adminApi } = await import("../api"), save = vi.spyOn(adminApi, "updateSettings");
    const was = (await adminApi.getSettings()).stockHolds;
    await open("#m/set-limits");
    await type("Most of one book", "4");
    await press("Save");
    await until(() => save.mock.calls.length);
    expect(save.mock.calls.map(([d]) => d)).toEqual([{ stockHolds: { ...was, perBook: 4 } }]);
    expect((await (await fake()).read("settings", "website")).stockHolds).toMatchObject({ perBook: 4 });
  }, 30000);

  it("pauses checkout only after a yes, and opens it again", async () => {
    const { adminApi } = await import("../api"), save = vi.spyOn(adminApi, "updateSettings");
    await open("#m/set-state");
    await press(/^Paused/);
    await until(() => sheet());
    expect(save).not.toHaveBeenCalled();
    await press("Pause it");
    await until(() => !sheet() && /Your message/.test(words()));
    expect(save.mock.calls[0][0]).toMatchObject({ maintenance: { enabled: true } });
    await press(/^Open/);
    await until(() => save.mock.calls.length === 2);
    expect(save.mock.calls[1][0]).toMatchObject({ maintenance: { enabled: false } });
  }, 30000);

  it("keeps a changed postage price as the profile editor does, and the other prices as they were", async () => {
    const { adminApi } = await import("../api"), { withRate } = await import("../shippingEdit"), { forgetLoad } = await import("./useLoad");
    const rate = (id: string, base: number) => ({ id, name: `Price ${id}`, type: "flat", enabled: true, base, additional: 4, deliveryDays: "3-5", minPrice: null, maxPrice: null });
    const was = { id: "general-profile", name: "General Profile", zones: [{ id: "z1", name: "Canada", countries: ["CA"], continents: [], restOfWorld: false, rates: [rate("r1", 14), rate("r2", 24)] }, { id: "z2", name: "Everywhere else", countries: [], continents: [], restOfWorld: true, rates: [rate("r3", 38)] }] };
    vi.spyOn(adminApi, "getShippingProfiles").mockResolvedValue([was] as any);
    const save = vi.spyOn(adminApi, "updateShippingProfile").mockResolvedValue(undefined as any);
    forgetLoad("ship-profiles");
    await open("#m/post-rate/general-profile%2Fz1%2Fr1");
    await type("First book, CA$", "16.50");
    await type("Free over, CA$", "120");
    await press("Save");
    await until(() => save.mock.calls.length);
    const [id, kept] = save.mock.calls[0] as any;
    expect(id).toBe("general-profile");
    expect(kept).toEqual(withRate(was, "z1", { ...rate("r1", 14), base: "16.50", freeOver: "120" }));
    expect(kept.zones[0].rates[0]).toMatchObject({ base: 16.5, additional: 4, freeOver: 120 });
    expect([kept.zones[0].rates[1], kept.zones[1]]).toEqual([was.zones[0].rates[1], was.zones[1]]);
  }, 30000);

  it("says what would stop readers checking out before it keeps it", async () => {
    const { adminApi } = await import("../api"), { forgetLoad } = await import("./useLoad");
    const one = { id: "r1", name: "Standard", type: "flat", enabled: true, base: 14, additional: 4, minPrice: null, maxPrice: null };
    vi.spyOn(adminApi, "getShippingProfiles").mockResolvedValue([{ id: "general-profile", name: "General Profile", zones: [{ id: "z1", name: "Canada", countries: ["CA"], rates: [one] }] }] as any);
    const save = vi.spyOn(adminApi, "updateShippingProfile").mockResolvedValue(undefined as any);
    forgetLoad("ship-profiles");
    await open("#m/post-rate/general-profile%2Fz1%2Fr1");
    await press("Offer it at checkout");
    await press("Save");
    await until(() => /may not be able to check out/.test(words(sheet())));
    expect(save).not.toHaveBeenCalled();
    await press("Save anyway");
    await until(() => save.mock.calls.length);
    expect((save.mock.calls[0] as any)[1].zones[0].rates[0].enabled).toBe(false);
  }, 30000);

  it("adds a way to pay by hand, then changes it, keeping its id and every other payment setting", async () => {
    const { adminApi } = await import("../api"), save = vi.spyOn(adminApi, "updateSettings");
    await open("#m/pay-hand/new");
    await type("Name", "E-transfer");
    await type("What to tell them", "Send it to books@example.com.");
    await press("Add it");
    await until(() => save.mock.calls.length);
    const before = save.mock.calls[0][0].payments, [method] = before.manualMethods.slice(-1);
    expect(method).toEqual({ id: expect.stringMatching(/^manual_\d+$/), type: "bank", name: "E-transfer", instructions: "Send it to books@example.com.", enabled: true });
    await go(`#m/pay-hand/${method.id}`);
    await type("What to tell them", "Send it to pay@example.com.");
    await press("Save");
    await until(() => save.mock.calls.length === 2);
    expect(save.mock.calls[1][0]).toEqual({ payments: { ...before, manualMethods: [...before.manualMethods.slice(0, -1), { ...method, instructions: "Send it to pay@example.com." }] } });
  }, 30000);

  it("changes one tax and leaves the others alone, and refuses one that isn't a number", async () => {
    const { adminApi } = await import("../api"), save = vi.spyOn(adminApi, "updateSettings");
    const was = (await (await fake()).read("settings", "website")).taxes;
    await open("#m/tax/1");
    await type("How much, %", "abc");
    await press("Save");
    await until(() => top().querySelector('[role="alert"]'));
    expect(save).not.toHaveBeenCalled();
    await type("How much, %", "14");
    await press("Save");
    await until(() => save.mock.calls.length);
    expect(save.mock.calls[0][0]).toEqual({ taxes: { ...was, rates: was.rates.map((r: any, n: number) => (n === 1 ? { ...r, rate: "14" } : r)) } });
  }, 30000);

  it("keeps an email's words with every other email as it was", async () => {
    const { adminApi } = await import("../api"), { readEmailSettings } = await import("../emailSettings"), save = vi.spyOn(adminApi, "saveNotificationSettings").mockResolvedValue(undefined as any);
    const { data } = await readEmailSettings();
    await open("#m/email/customer_welcome");
    await type("Subject", "Hello, {{customer_name}}");
    await press("Save");
    await until(() => save.mock.calls.length);
    expect(save.mock.calls[0][0]).toEqual({ ...data, customer_welcome: { ...data.customer_welcome, subject: "Hello, {{customer_name}}" } });
  }, 30000);

  it("asks before it deletes someone's data", async () => {
    const { adminApi } = await import("../api"), act2 = vi.spyOn(adminApi, "privacyAction").mockResolvedValue({ keptOrders: ["o1"] } as any);
    await open("#m/set-privacy");
    await until(() => /Wants everything deleted/.test(words()));
    await press("Delete");
    await until(() => sheet());
    expect(act2).not.toHaveBeenCalled();
    await press("Delete it all");
    await until(() => act2.mock.calls.length);
    expect(act2.mock.calls[0]).toEqual(["privacyErase", "noor@example.com", expect.any(String), { reviewAction: "anonymize" }]);
  }, 30000);
});

describe("the assistant, returns and the whole book, on a phone", () => {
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

  it("leaves an unsaved screen once the owner says so, asking once", async () => {
    await open("#catalog/book/winter-ledger");
    await press("Edit everything");
    await until(() => /of 7 ready/.test(words()));
    await press(/^Price and sale/);
    await type("It cost you", "12.25");
    await back();
    await until(() => document.querySelector(".rp-dialog"));
    await press(/Leave/, document.querySelector(".rp-dialog"));
    await until(() => window.location.hash === "#m/book-edit/winter-ledger" && !document.querySelector(".rp-dialog"));
    await wait(100);
    expect(document.querySelector(".rp-dialog")).toBeNull();
    expect(words()).toMatch(/of 7 ready/);
  }, 30000);

  it("reaches messages older than the first page, from the list and by their own address", async () => {
    const api = await import("../messageApi"), { forgetPeople } = await import("./peopleData");
    const one = (id: string, name: string) => ({ id, name, email: `${id}@example.com`, subject: "Hello", message: `From ${name}`, status: "read" }) as any;
    forgetPeople();
    const pages = vi.spyOn(api, "loadMessages").mockImplementation(async (after) => (after ? { list: [one("old", "Older Reader")], cursor: null, more: false } : { list: [one("new", "Newer Reader")], cursor: { id: "new" } as any, more: true }));
    vi.spyOn(api, "loadMessage").mockImplementation(async (id) => (id === "oldest" ? one("oldest", "Oldest Reader") : null));
    await open("#messages");
    expect(words()).not.toContain("Older Reader");
    await press("Show older messages");
    await until(() => /Newer Reader.*Older Reader/.test(words()));
    expect(pages).toHaveBeenLastCalledWith({ id: "new" });
    expect(words()).not.toContain("Show older messages");
    await go("#m/message/oldest");
    await until(() => /From Oldest Reader/.test(words()));
    await go("#m/message/nobody");
    await until(() => /This message was deleted/.test(words()));
    forgetPeople();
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
