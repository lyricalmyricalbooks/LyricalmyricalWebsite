// Promote › Launches: who is on a list, who may buy before everyone else and how many, what each press does, who is written
// to, and how a launch went (launches.js, earlyAccess.js, launchResults.js, bestReaders.js, stockHolds.js).
import { beforeEach, describe, expect, test } from "vitest";
import { createRequire } from "node:module";
import { buildCustomers } from "../src/app/admin/customerInsights";

const require = createRequire(import.meta.url);
const { checkLine, cleanPlan, copiesOf, earlyOf, guestId, hintOf, passFor, passHolder, usualKeep } = require("./earlyAccess");
const { LAUNCH_TEMPLATES, joinedByWeek, launchDesk, launchWhen, peopleOf } = require("./launches");
const { resultsOf, stillWaiting } = require("./launchResults");
const { readersFrom } = require("./bestReaders");
const { releaseStock, reserveStock } = require("./stockHolds");
const { runInBatches } = require("./sweepLimits");
const { claimEmailSend, EMAIL_BUDGETS } = require("./emailThrottle");
const { footerAddress, optOutId, purposeToken, purposeTokenMatches, unsubscribeToken } = require("./marketingOptOut");

const KEY = "k".repeat(64), NOW = Date.parse("2027-01-10T15:00:00Z"), HOUR = 3600000, DAY = 24 * HOUR;
const iso = ms => new Date(ms).toISOString();

/** Firestore for these paths: documents by path, simple filters, batches and transactions that refuse a read after a write. */
function fakeDb(docs) {
  const store = new Map(Object.entries(docs));
  let turn = Promise.resolve(); // transactions take turns
  const plain = v => v && typeof v === "object" && !Array.isArray(v);
  const merge = (a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b)) out[k] = plain(v) && plain(out[k]) ? merge(out[k], v) : v; return out; };
  const put = (path, d, o) => store.set(path, o?.merge && store.has(path) ? merge(store.get(path), d) : d);
  const patch = (path, d) => { if (!store.has(path)) throw new Error(`no ${path}`); store.set(path, { ...store.get(path), ...d }); };
  const at = (d, f) => f.split(".").reduce((v, k) => v?.[k], d);
  const snap = path => ({ id: path.split("/").pop(), exists: store.has(path), data: () => store.get(path), ref: ref(path) });
  const ref = path => ({ path, id: path.split("/").pop(), get: async () => snap(path), set: async (d, o) => put(path, d, o), update: async d => patch(path, d), delete: async () => { store.delete(path); } });
  const query = (coll, tests = [], max = 1e9, by = null) => ({
    where: (f, op, v) => query(coll, [...tests, d => (op === "in" ? v.includes(at(d, f)) : op === ">=" ? at(d, f) >= v : at(d, f) === v)], max, by),
    limit: n => query(coll, tests, n, by), select: () => query(coll, tests, max, by), orderBy: (f, dir) => query(coll, tests, max, [f, dir]), doc: id => ref(`${coll}/${id}`),
    get: async () => {
      let found = [...store.keys()].filter(p => p.startsWith(`${coll}/`) && tests.every(t => t(store.get(p))));
      if (by) found = found.filter(p => at(store.get(p), by[0]) !== undefined).sort((a, b) => String(at(store.get(a), by[0])).localeCompare(String(at(store.get(b), by[0]))) * (by[1] === "desc" ? -1 : 1));
      return { docs: found.slice(0, max).map(snap) };
    },
  });
  const writes = work => ({ set: (r, d, o) => work.push(() => put(r.path, d, o)), update: (r, d) => work.push(() => patch(r.path, d)), delete: r => work.push(() => store.delete(r.path)) });
  return {
    store, collection: c => query(c), getAll: async (...refs) => refs.map(r => snap(r.path)),
    batch: () => { const work = []; return { ...writes(work), commit: async () => work.forEach(w => w()) }; },
    runTransaction: fn => (turn = turn.catch(() => {}).then(async () => {
      const work = [];
      const out = await fn({ get: async r => { if (work.length) throw new Error("read after write"); return r.path ? snap(r.path) : r.get(); }, ...writes(work) });
      work.forEach(w => w());
      return out;
    })),
  };
}

const book = { title: "Winter Ledger", subtitle: "H. Lindqvist", slug: "winter-ledger", status: "published", comingSoon: true, publishDate: "2027-01-29", trackInventory: true, stockLevel: 60, photos: [{ url: "https://img.test/cover.jpg" }] };
const MAYA = "maya@example.com", RUTH = "ruth@example.com", SAM = "sam@example.com";
const alert = (email, days, more = {}) => ({ email, bookId: "ledger", variantId: "", status: "waiting", createdAt: iso(NOW - days * DAY), ...more });
const order = (email, total, days, more = {}) => ({ customer: { email, name: email === MAYA ? "Maya Lind" : "" }, total, paymentStatus: "paid", createdAt: iso(NOW - days * DAY), items: [], ...more });
const base = {
  "books/ledger": book,
  "settings/website": { location: { street: "1 Main St", city: "Toronto" } },
  [`stockAlerts/${MAYA}__ledger__`]: alert(MAYA, 1), [`stockAlerts/${RUTH}__ledger__`]: alert(RUTH, 9), "stockAlerts/other": { ...alert("x@example.com", 2), bookId: "else" },
  "orders/m1": order(MAYA, 300, 20), "orders/s1": order(SAM, 400, 30),
};

let db, sent, desk, now, on, admin;
const setUp = docs => {
  db = fakeDb(docs); sent = []; now = NOW; on = {}; admin = true;
  desk = launchDesk({
    db, optOutId, signingKey: async () => KEY, siteLink: p => `https://shop.test${p}`, escapeHtml: v => String(v), footerAddress, unsubscribeToken, purposeToken, purposeTokenMatches, runInBatches,
    requireAdmin: async (_req, res) => { if (!admin) res.status(403).json({ error: "no" }); return admin; },
    loadNotificationSettings: async () => Object.fromEntries(Object.entries(LAUNCH_TEMPLATES).map(([k, t]) => [k, { ...t, enabled: on[k] !== false }])),
    compileEmailTemplate: (id, settings, vars, extra) => ({ subject: `${id}: ${vars.item_title}`, html: `${JSON.stringify(vars)}${extra}` }),
    sendEmail: async m => { sent.push(m); }, claimEmailSend: (...a) => claimEmailSend(a[0], a[1], a[2], { ...a[3], now }),
    identityOf: async req => req.who || null, allowed: async () => true, now: () => now,
  });
};
beforeEach(() => setUp(base));

const call = async (fn, body, more = {}) => {
  let code = 0, data;
  const res = { status: c => { code = c; return res; }, json: d => { data = d; return res; } };
  await fn({ body, ...more }, res);
  return { code, data };
};
const ask = body => call(desk.handleLaunches, body);
const get = path => db.store.get(path);
const plan = (more = {}) => ({ id: "ledger", op: "plan", on: true, who: "best", keep: 40, max: 2, ...more });
/** Presses "Open early buying" and lets the trigger do its part. */
const open = async (more = {}) => {
  await ask(plan(more));
  const before = get("launches/ledger"), done = await ask({ op: "open", id: "ledger" });
  await desk.onWritten("ledger", before, get("launches/ledger"), Infinity);
  return done;
};
const passOf = email => passFor(KEY, "ledger", get("books/ledger").early.round, optOutId(email));

describe("small rules", () => {
  test("early buying is open only while the book is coming and the owner has opened it", () => {
    const early = { round: "r1", keep: 5, max: 2 };
    expect(earlyOf({ ...book, early })).toEqual(early);
    for (const b of [null, book, { ...book, early: {} }, { ...book, early, comingSoon: false }, { ...book, early, status: "draft" }, { ...book, early, isTest: true }]) expect(earlyOf(b)).toBe(null);
  });
  test("a pass is for one reader, one book and one launch", () => {
    const at = { key: KEY, bookId: "ledger", round: "r1" }, pass = passFor(KEY, "ledger", "r1", optOutId(MAYA));
    expect(passHolder(pass, at)).toBe(optOutId(MAYA));
    for (const bad of ["", "x", null, pass.slice(0, -1) + (pass.endsWith("0") ? "1" : "0"), `${optOutId(RUTH)}.${pass.split(".")[1]}`]) expect(passHolder(bad, at)).toBe("");
    for (const other of [{ bookId: "tide" }, { round: "r2" }, { key: "" }]) expect(passHolder(pass, { ...at, ...other })).toBe("");
  });
  test("copies count every edition, a shared pile once, and nothing when the shop doesn't count", () => {
    expect(copiesOf(book)).toBe(60);
    const editions = { ...book, variants: [{ id: "a", stock: 5 }, { id: "b", stock: 5 }, { id: "c", stock: 2 }] };
    expect(copiesOf(editions)).toBe(12);
    expect(copiesOf(editions, { ledger: { a: "inv", b: "inv" } }, "ledger")).toBe(7);
    expect(copiesOf({ ...book, allowBackorder: true })).toBe(null);
    expect(copiesOf({ ...book, trackInventory: false })).toBe(null);
    expect([usualKeep(60), usualKeep(4), usualKeep(null)]).toEqual([40, 0, 0]);
  });
  test("a plan is checked before it is kept", () => {
    expect(cleanPlan({ who: "picked", picked: ["Maya@Example.com", "maya@example.com", "nope"], keep: -3, max: 500 }, book)).toEqual({ who: "picked", first: 0, picked: [MAYA], keep: 0, max: 99 });
    expect(cleanPlan({ who: "first" }, book)).toMatch(/how many/);
    expect(cleanPlan({}, { ...book, comingSoon: false })).toMatch(/on sale already/);
    expect(cleanPlan({}, { ...book, bundleItems: [{ bookId: "a", quantity: 1 }] })).toMatch(/box sets/);
  });
  test("dates, weeks, people and the hint read plainly", () => {
    expect(launchWhen(book)).toBe("on January 29");
    expect(launchWhen({})).toBe("soon");
    expect(joinedByWeek([iso(NOW), iso(NOW - 8 * DAY), iso(NOW - 60 * DAY)], NOW).map(w => w.n)).toEqual([0, 0, 1, 1]);
    expect(peopleOf([{ email: "A@x.co", joinedAt: "2" }, { email: "a@x.co", joinedAt: "1" }, { email: "b@x.co", joinedAt: "3" }])).toEqual([{ email: "b@x.co", joinedAt: "3" }, { email: "a@x.co", joinedAt: "1" }]);
    expect(hintOf(MAYA)).toBe("m…@example.com");
  });
  test("the best readers are the ones Customers calls Champions", () => {
    const orders = [
      order("a@x.co", 249, 3), order("b@x.co", 250, 3), order("c@x.co", 250, 181), order("d@x.co", 250, 180), order("e@x.co", 300, 3, { refundedAmountMinor: 6000, expectedAmountMinor: 30000 }),
      order("f@x.co", 300, 3, { refundedAmountMinor: 5000, checkoutCurrency: "USD" }), order("g@x.co", 999, 3, { isTest: true }), order("h@x.co", 999, 3, { paymentStatus: "refunded" }),
      order("i@x.co", 999, 3, { paymentStatus: "pending" }), ...Array.from({ length: 5 }, (_, i) => order("J@x.co", 10, i)), ...Array.from({ length: 4 }, (_, i) => order("k@x.co", 10, i)),
    ];
    const mine = [...readersFrom(orders, NOW).values()].filter(r => r.best).map(r => r.email).sort();
    expect(mine).toEqual(buildCustomers(orders, NOW).filter(c => c.segment === "vip").map(c => c.key).sort());
    expect(mine).toEqual(["b@x.co", "d@x.co", "f@x.co", "j@x.co"]);
  });
});

describe("the page", () => {
  test("lists what is coming with who waits for it, for the owner alone", async () => {
    const { data } = await ask({ op: "list" });
    expect(data.upcoming).toMatchObject([{ id: "ledger", title: "Winter Ledger", author: "H. Lindqvist", date: "2027-01-29", waiting: 2, draft: false, open: false, early: null }]);
    expect(data.past).toEqual([]);
    admin = false;
    expect((await ask({ op: "list" })).code).toBe(403);
  });
  test("one launch shows its people, and who its early buying would let in", async () => {
    const { data } = await ask({ op: "one", id: "ledger" });
    expect(data.people.map(p => [p.email, p.name, p.first])).toEqual([[MAYA, "Maya Lind", false], [RUTH, "", false]]);
    expect(data.early).toMatchObject({ on: false, open: false, who: "best", keep: 40, max: 2, copies: 60, reach: { mailed: 1, others: 1 } });
    await ask(plan());
    expect((await ask({ op: "one", id: "ledger" })).data.people.map(p => p.first)).toEqual([true, false]);
    for (const id of ["nope", "../x", ""]) expect((await ask({ op: "one", id })).code).toBe(404);
  });
  test("the choice stays private until the owner opens it", async () => {
    await ask(plan());
    expect(get("launches/ledger").plan).toMatchObject({ on: true, open: false, who: "best", openedAt: "" });
    expect(get("books/ledger").early).toBeUndefined();
    expect(sent).toEqual([]);
  });
  test("planning a launch marks the book as coming, never one readers already pre-order", async () => {
    db.store.set("books/tide", { title: "Low Tide", status: "published", stockLevel: 3 });
    expect((await ask({ op: "start", id: "tide", date: "2027-01-10" })).data.error).toMatch(/still to come/);
    expect((await ask({ op: "start", id: "tide", date: "2027-02-01" })).code).toBe(200);
    expect(get("books/tide")).toMatchObject({ comingSoon: true, publishDate: "2027-02-01" });
    db.store.set("books/tide", { title: "Low Tide", preorder: true });
    expect((await ask({ op: "start", id: "tide", date: "" })).data.error).toMatch(/pre-order/);
  });
  test("readers to pick are found by name or address", async () => {
    expect((await ask({ op: "find", id: "ledger", q: "lind" })).data.people).toEqual([{ email: MAYA, name: "Maya Lind" }]);
    expect((await ask({ op: "find", id: "ledger", q: "ruth" })).data.people).toEqual([{ email: RUTH, name: "" }]);
  });
});

describe("opening early buying", () => {
  test("lets the best readers in and writes only to those who asked for email", async () => {
    expect((await open()).code).toBe(200);
    expect(get("books/ledger").early).toMatchObject({ keep: 40, max: 2 });
    expect(get(`launchGuests/${guestId("ledger", optOutId(MAYA))}`)).toMatchObject({ email: MAYA, name: "Maya Lind", mail: "sent" });
    expect(get(`launchGuests/${guestId("ledger", optOutId(SAM))}`)).toMatchObject({ mail: "none" });
    expect(sent.map(m => [m.to, m.subject])).toEqual([[MAYA, "launch_early: Winter Ledger"]]);
    expect(sent[0].html).toContain(`?early=${encodeURIComponent(passOf(MAYA))}`);
    expect(sent[0].html).toContain("/track?unsubscribe=1");
  });
  test("pressing twice, or the sweep after it, never writes to anyone twice", async () => {
    await open();
    await ask({ op: "open", id: "ledger" });
    await desk.finishMail(Infinity);
    expect(sent).toHaveLength(1);
  });
  test("the first to join goes by when they joined", async () => {
    await open({ who: "first", first: 1 });
    expect(sent.map(m => m.to)).toEqual([RUTH]);
  });
  test("a reader who unsubscribed after joining gets no email; one who joined after unsubscribing does", async () => {
    db.store.set(`marketing-optout/${optOutId(MAYA)}`, { at: iso(NOW - HOUR) });
    db.store.set(`marketing-optout/${optOutId(RUTH)}`, { at: iso(NOW - 30 * DAY) });
    await open({ who: "list" });
    expect(sent.map(m => m.to)).toEqual([RUTH]);
    expect(get(`launchGuests/${guestId("ledger", optOutId(MAYA))}`)).toMatchObject({ mail: "none" });
  });
  test("needs copies to spare, an address and a published book", async () => {
    await ask(plan({ keep: 60 }));
    expect((await ask({ op: "open", id: "ledger" })).data.error).toMatch(/none to buy early/);
    await ask(plan());
    db.store.set("settings/website", {});
    expect((await ask({ op: "open", id: "ledger" })).data.error).toMatch(/address/);
    db.store.set("books/ledger", { ...book, status: "draft" });
    expect((await ask({ op: "open", id: "ledger" })).data.error).toMatch(/draft/);
    expect(get("books/ledger").early).toBeUndefined();
  });
  test("once open only the two numbers change, and closing takes the box off the book page", async () => {
    await open();
    await ask(plan({ who: "list", keep: 10, max: 1 }));
    expect(get("launches/ledger").plan).toMatchObject({ who: "best", keep: 10, max: 1, open: true });
    expect(get("books/ledger").early).toMatchObject({ keep: 10, max: 1 });
    await ask({ op: "plan", id: "ledger", on: false });
    expect(get("books/ledger").early).toBe(null);
    expect(get("launches/ledger").plan).toMatchObject({ on: false, open: false });
    await open({ max: 1 });
    expect(earlyOf(get("books/ledger"))).toMatchObject({ max: 1 });
    expect(sent).toHaveLength(1);
  });
  test("past the hour's allowance the rest wait for the sweep", async () => {
    db.store.set("contact-email-throttle/_launchMail_hour", { windowStart: NOW, count: EMAIL_BUDGETS.launchMail.hour.max });
    await open();
    expect(sent).toEqual([]);
    expect((await ask({ op: "one", id: "ledger" })).data.early).toMatchObject({ sent: 0, left: 1 });
    now = NOW + 2 * HOUR;
    await desk.finishMail(Infinity);
    expect(sent.map(m => m.to)).toEqual([MAYA]);
  });
});

describe("buying early", () => {
  const line = (more = {}) => checkLine(db, { key: async () => KEY, bookId: "ledger", book: get("books/ledger"), pass: passOf(MAYA), email: "Maya@Example.com ", copies: 1, optOutId, ...more });
  const buy = (id, copies, more = {}) => reserveStock(db, id, [{ id: "ledger", quantity: copies, earlyGuest: guestId("ledger", optOutId(MAYA)), ...more }], NOW, "me", { early: true });
  test("the guest may, and nobody else", async () => {
    await open();
    expect(await line()).toEqual({ guest: guestId("ledger", optOutId(MAYA)) });
    expect(await line({ pass: "" })).toBe(null);
    expect(await line({ pass: passOf(RUTH) })).toBe(null);
    expect(await line({ email: RUTH })).toMatchObject({ code: "early_email" });
    expect(await line({ copies: 3 })).toMatchObject({ code: "early_limit" });
    const pass = passOf(MAYA);
    await ask({ op: "plan", id: "ledger", on: false });
    expect(await checkLine(db, { key: async () => KEY, bookId: "ledger", book: get("books/ledger"), pass, email: MAYA, copies: 1, optOutId })).toBe(null);
  });
  test("what they bought before counts, and a cancelled order gives it back", async () => {
    await open();
    await buy("o1", 2);
    db.store.set("orders/o1", { paymentStatus: "paid" });
    await expect(buy("o2", 1)).rejects.toMatchObject({ code: "early_limit" });
    expect((await ask({ op: "one", id: "ledger" })).data.early.bought).toEqual({ people: 1, onList: 1, copies: 2 });
    db.store.set("orders/o1", { paymentStatus: "paid", status: "cancelled" });
    await buy("o2", 2);
    expect(get(`launchGuests/${guestId("ledger", optOutId(MAYA))}`).orders).toMatchObject({ o2: 2 });
  });
  test("the copies kept for everyone else stay out of reach, but a payment already made is never refused", async () => {
    await open({ keep: 59, max: 0 });
    await expect(buy("o1", 2)).rejects.toMatchObject({ code: "early_gone" });
    await buy("o1", 1);
    await expect(reserveStock(db, "o9", [{ id: "ledger", quantity: 1, earlyGuest: guestId("ledger", optOutId(SAM)) }], NOW, "sam", { early: true })).rejects.toMatchObject({ code: "early_gone" });
    await reserveStock(db, "o9", [{ id: "ledger", quantity: 2, earlyGuest: guestId("ledger", optOutId(SAM)) }], NOW, "sam");
  });
  test("two checkouts at once can't pass the most each reader may buy, or take the kept copies", async () => {
    await open();
    const guest = guestId("ledger", optOutId(MAYA)), paid = [{ id: "ledger", quantity: 2, earlyGuest: guest }];
    await buy("o1", 2);
    await expect(buy("o2", 1)).rejects.toMatchObject({ code: "early_limit", message: expect.stringMatching(/another order/) });
    await buy("o1", 2); // the same order again: a declined card
    await releaseStock(db, "o1", paid); // the retry that names its earlier attempt
    expect(get(`launchGuests/${guest}`).open).toEqual({});
    await buy("o2", 2);
    await expect(reserveStock(db, "o3", paid, NOW + HOUR / 2 - 1, "me", { early: true })).rejects.toMatchObject({ code: "early_limit" });
    await reserveStock(db, "o3", paid, NOW + HOUR, "me", { early: true }); // o2 was never paid
  });
  test("one reader's two checkouts both count against the copies that can go early", async () => {
    await open({ keep: 58, max: 0 });
    await buy("o1", 2);
    await expect(buy("o2", 1)).rejects.toMatchObject({ code: "early_gone" });
  });
  test("the book page learns only about the visitor who asks", async () => {
    await open();
    const early = (body, more) => call(desk.handleLaunchEarly, { bookId: "ledger", ...body }, more).then(r => r.data);
    expect(await early({ pass: passOf(MAYA) })).toEqual({ early: true, pass: passOf(MAYA), name: "Maya", email: "m…@example.com", max: 2, bought: 0 });
    expect(await early({}, { who: { email: SAM, email_verified: true } })).toMatchObject({ early: true, max: 2 });
    for (const more of [{}, { who: { email: SAM, email_verified: false } }, { who: { email: RUTH, email_verified: true } }]) expect(await early({}, more)).toEqual({ early: false });
    expect(await early({ bookId: "../x" })).toEqual({ early: false });
  });
});

describe("the list's own emails", () => {
  const ref = () => db.collection("stockAlerts").doc(`${MAYA}__ledger__`);
  test("joining gets one email, with a link that takes that address off that list", async () => {
    await desk.onSignup(ref());
    await desk.onSignup(ref());
    expect(sent.map(m => m.subject)).toEqual(["launch_joined: Winter Ledger"]);
    const url = new URL(/https:\/\/shop\.test\/track[^"]+/.exec(sent[0].html)[0]);
    const body = { bookId: url.searchParams.get("leave"), email: url.searchParams.get("e"), token: url.searchParams.get("t") };
    expect((await call(desk.handleLaunchLeave, { ...body, bookId: "else" })).code).toBe(400);
    expect((await call(desk.handleLaunchLeave, { ...body, email: RUTH })).code).toBe(400);
    expect((await call(desk.handleLaunchLeave, body)).data).toEqual({ left: true });
    expect(get(`stockAlerts/${MAYA}__ledger__`)).toBeUndefined();
    expect(get(`stockAlerts/${RUTH}__ledger__`)).toBeTruthy();
  });
  test("a back-in-stock sign-up, or the email switched off, gets none", async () => {
    on.launch_joined = false;
    expect(await desk.onSignup(ref())).toBe(false);
    on = {};
    db.store.set("books/ledger", { ...book, comingSoon: false });
    expect(await desk.onSignup(ref())).toBe(false);
    expect(sent).toEqual([]);
  });
});

describe("going on sale and after", () => {
  const release = async (more = {}) => {
    const done = await ask({ op: "release", id: "ledger", ...more });
    if (done.code === 200) await desk.recordRelease("ledger", get("books/ledger"), now);
    return done;
  };
  test("keeps who was waiting and what early buying was, then starts from nothing", async () => {
    await open();
    await release();
    expect(get("books/ledger")).toMatchObject({ comingSoon: false, early: null });
    expect(get("launches/ledger")).toMatchObject({ launchedAt: iso(NOW), waited: 2, plan: null, early: { who: "best", picked: [], open: false } });
    expect(get(`launchPeople/ledger__${optOutId(RUTH)}`)).toMatchObject({ email: RUTH, launch: iso(NOW) });
    const skip = await desk.skipOut("ledger");
    expect(skip(MAYA, "")).toBe(false);
  });
  test("whoever bought early isn't told it is out", async () => {
    await open();
    db.store.get(`launchGuests/${guestId("ledger", optOutId(MAYA))}`).orders = { o1: 1 };
    db.store.set("orders/o1", { paymentStatus: "paid" });
    await release();
    const skip = await desk.skipOut("ledger");
    expect([skip(MAYA, ""), skip(RUTH, "")]).toEqual([true, false]);
  });
  test("no copies: only pre-orders can open, and only for a day still to come", async () => {
    db.store.set("books/ledger", { ...book, stockLevel: 0 });
    expect((await release()).data.error).toMatch(/no copies/);
    await release({ preorder: true });
    expect(get("books/ledger")).toMatchObject({ comingSoon: false, preorder: true, allowBackorder: true });
    db.store.set("books/ledger", { ...book, publishDate: "2027-01-01" });
    expect((await release({ preorder: true })).data.error).toMatch(/still to come/);
  });
  test("the book editor's own switch leaves nothing behind for the next launch", async () => {
    await open();
    db.store.set("books/ledger", { ...get("books/ledger"), comingSoon: false });
    await desk.recordRelease("ledger", get("books/ledger"), NOW);
    expect(get("books/ledger").early).toBe(null);
  });
  test("a release that couldn't be kept is kept before its emails, once", async () => {
    await release();
    const kept = get("launches/ledger");
    db.store.delete("launches/ledger");
    await desk.recordRelease("ledger", get("books/ledger"), Date.parse(kept.launchedAt));
    expect(get("launches/ledger")).toMatchObject({ launchedAt: kept.launchedAt, waited: 2 });
    db.store.delete(`stockAlerts/${MAYA}__ledger__`);
    await desk.recordRelease("ledger", get("books/ledger"), Date.parse(kept.launchedAt));
    expect(get("launches/ledger").waited).toBe(2);
  });
  test("two tabs pressing at once: one press counts, and nobody already written to goes back in line", async () => {
    await release();
    now = NOW + 2 * DAY;
    const answers = await Promise.all([ask({ op: "remind", id: "ledger" }), ask({ op: "remind", id: "ledger" })]);
    expect(answers.map(a => a.code).sort()).toEqual([200, 400]);
    expect((await ask({ op: "remind", id: "ledger" })).data.error).toMatch(/already/);
    db.store.set("launches/ledger", { ...get("launches/ledger"), reminder: null, busyAt: now - 6 * 60000 });
    expect((await ask({ op: "remind", id: "ledger" })).code).toBe(200); // a press that died isn't in the way for good
  });
  test("the same release heard of twice leaves a reminder under way alone", async () => {
    await release();
    now = NOW + 2 * DAY;
    await ask({ op: "remind", id: "ledger" });
    await desk.recordRelease("ledger", get("books/ledger"), Date.parse(get("launches/ledger").launchedAt));
    await desk.finishMail(Infinity);
    expect(sent.map(m => m.to).sort()).toEqual([MAYA, RUTH]);
  });
  test("a reminder held back for weeks still goes", async () => {
    await release();
    now = NOW + 2 * DAY;
    await ask({ op: "remind", id: "ledger" });
    now = NOW + 30 * DAY;
    await desk.finishMail(Infinity);
    expect(sent.map(m => m.to).sort()).toEqual([MAYA, RUTH]);
  });
  test("one reminder, to those who haven't bought, and never a second", async () => {
    await release();
    db.store.set("orders/m2", order(MAYA, 46, 0, { createdAt: iso(NOW + HOUR), items: [{ id: "ledger", quantity: 1, price: 46 }] }));
    now = NOW + 2 * DAY;
    const before = get("launches/ledger");
    expect((await ask({ op: "remind", id: "ledger" })).code).toBe(200);
    await desk.onWritten("ledger", before, get("launches/ledger"), Infinity);
    expect(sent.map(m => [m.to, m.subject])).toEqual([[RUTH, "launch_reminder: Winter Ledger"]]);
    expect((await ask({ op: "remind", id: "ledger" })).data.error).toMatch(/already/);
    await desk.finishMail(Infinity);
    expect(sent).toHaveLength(1);
    const { data } = await ask({ op: "one", id: "ledger" });
    expect(data).toMatchObject({ upcoming: false, reminder: { expected: 1, left: 0 }, results: { over: true, money: 46, waiting: 1 } });
    expect((await ask({ op: "list" })).data.past).toMatchObject([{ id: "ledger", waited: 2, firstDay: 46 }]);
    // A first-day order paid by hand a week later still counts; the total is kept once such things have settled.
    db.store.set("orders/r2", order(RUTH, 46, 0, { createdAt: iso(NOW + HOUR), items: [{ id: "ledger", quantity: 1, price: 46 }] }));
    expect((await ask({ op: "list" })).data.past).toMatchObject([{ firstDay: 92 }]);
    now = NOW + 91 * DAY;
    await ask({ op: "list" });
    expect(get("launches/ledger").firstDay).toBe(92);
  });
  test("leaving the list after it is out stops the reminder too", async () => {
    await release();
    const body = { bookId: "ledger", email: RUTH, token: purposeToken(RUTH, KEY, "launch-leave:ledger") };
    expect((await call(desk.handleLaunchLeave, body)).data).toEqual({ left: true });
    const before = get("launches/ledger");
    now = NOW + 2 * DAY;
    await ask({ op: "remind", id: "ledger" });
    await desk.onWritten("ledger", before, get("launches/ledger"), Infinity);
    expect(sent.map(m => m.to)).toEqual([MAYA]);
  });
  test("no reminder for a book that is sold out", async () => {
    await release();
    db.store.set("books/ledger", { ...get("books/ledger"), stockLevel: 0 });
    expect((await ask({ op: "remind", id: "ledger" })).data.error).toMatch(/no copies/);
  });
});

describe("how a launch went", () => {
  const START = NOW, at = (email, hours, item = {}, more = {}) => ({ customer: { email }, createdAt: iso(START + hours * HOUR), paymentStatus: "paid", items: [{ id: "b", quantity: 1, price: 38, ...item }], ...more });
  const args = { bookId: "b", launchedAt: iso(START), early: { who: "best", first: 0, openedAt: iso(START - DAY), expected: { mailed: 30, others: 8 } }, list: ["ann@x.co", "bo@x.co", "cy@x.co"], now: START + 2 * DAY, left: 36 };
  test("each sale counts once, in the group that reader came from", () => {
    const r = resultsOf({ ...args, orders: [at("Ann@x.co", -20, { earlyGuest: "b__a", quantity: 2 }), at("bo@x.co", 0.2), at("bo@x.co", 3), at("new@x.co", 0.5, { quantity: 3 }), at("cy@x.co", 30)] });
    expect(r).toMatchObject({ over: true, money: 266, copies: 7, orders: 4, left: 36, waiting: 0, early: { of: 38, people: 1, money: 76 }, list: { of: 3, people: 1, money: 76 }, others: { people: 1, money: 114 } });
    expect(r.hours).toEqual([2, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
  });
  test("tests, unpaid orders, gifts, other books and orders from before never count", () => {
    const orders = [at("a@x.co", 1, {}, { isTest: true }), at("b@x.co", 1, {}, { paymentStatus: "unpaid" }), at("c@x.co", 1, {}, { paymentStatus: "refunded" }), at("d@x.co", 1, { promoGift: true }), at("e@x.co", 1, { id: "z" }), at("f@x.co", -48)];
    expect(resultsOf({ ...args, orders })).toMatchObject({ money: 0, orders: 0, waiting: 3 });
    expect(stillWaiting({ ...args, orders: [at("Ann@x.co", -20), at("bo@x.co", 200)] })).toEqual(["cy@x.co"]);
    // Placed to be paid by hand: not money yet, but they don't need telling there are copies left.
    const byHand = [at("bo@x.co", 1, {}, { paymentStatus: "pending" })];
    expect(resultsOf({ ...args, orders: byHand })).toMatchObject({ money: 0, waiting: 2 });
    expect(stillWaiting({ ...args, orders: [{ ...byHand[0], status: "cancelled" }] })).toHaveLength(3);
  });
});
