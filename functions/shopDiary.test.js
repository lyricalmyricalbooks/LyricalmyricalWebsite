import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
const require = createRequire(import.meta.url);
const { bookChanges, mergeEntry, noteChange, profileChanges, writeDiary } = require("./shopDiary.js");

const at = new Date("2027-01-10T16:00:00Z");
const book = (over = {}) => ({ status: "published", title: "Low Tide", retailPrice: 42, photos: [{ url: "https://x/a.jpg?token=1" }, { url: "https://x/b.jpg" }], sortOrder: 3, ...over });
const kinds = (a, b) => bookChanges("b1", a, b, at).map(c => c.kind);

/** Just enough of Firestore for the diary. */
function store() {
  const docs = new Map(), ref = id => ({ id, set: async d => { docs.set(id, d); } });
  return { docs, collection: () => ({ doc: ref }), runTransaction: fn => fn({ get: async r => ({ exists: docs.has(r.id), data: () => docs.get(r.id) }), set: (r, d) => docs.set(r.id, d), delete: r => docs.delete(r.id) }) };
}

describe("what counts as a change", () => {
  it("a price a shopper pays: the book's, a sale's or an edition's", () => {
    expect(bookChanges("b1", book(), book({ retailPrice: 38 }), at)[0]).toMatchObject({ kind: "price", bookId: "b1", name: "Low Tide", was: { book: 42 }, now: { book: 38 } });
    expect(bookChanges("b1", book(), book({ isOnSale: true, salePrice: 30 }), at)[0].now).toEqual({ book: 30 });
    // A sale that hasn't begun changes nothing yet.
    expect(kinds(book(), book({ isOnSale: true, salePrice: 30, saleStartsAt: "2027-02-01" }))).toEqual([]);
    const editions = price => book({ variants: [{ id: "s", name: "Signed", price }, { id: "p", name: "Plain", price: 42 }] });
    expect(bookChanges("b1", editions(60), editions(55), at)[0]).toMatchObject({ was: { e_s: 60 }, now: { e_s: 55 }, labels: { e_s: "Signed" } });
  });
  it("a photo, a title or the order of the shop, never stock or a new link to the same file", () => {
    expect(kinds(book(), book({ photos: [{ url: "https://x/c.jpg" }, { url: "https://x/b.jpg" }] }))).toEqual(["photo"]);
    expect(kinds(book(), book({ title: "Low Tides" }))).toEqual(["title"]);
    expect(bookChanges("b1", book(), book({ sortOrder: 1 }), at)[0]).toMatchObject({ kind: "order", thing: "shop", name: "Shop page", bookId: null });
    expect(kinds(book(), book({ stockLevel: 2, photos: [{ url: "https://x/a.jpg?token=2" }, { url: "https://x/b.jpg" }] }))).toEqual([]);
  });
  it("a cover photo hidden from the shop, and never a hidden one added", () => {
    expect(bookChanges("b1", book(), book({ photos: [{ url: "https://x/a.jpg", hidden: true }, { url: "https://x/b.jpg" }] }), at)[0].now.first).toBe("https://x/b.jpg");
    expect(kinds(book(), book({ photos: [...book().photos, { url: "https://x/c.jpg", hidden: true }] }))).toEqual([]);
  });
  it("the days a dated sale began and ended, once it is taken off the book", () => {
    const sale = book({ isOnSale: true, salePrice: 30, saleStartsAt: "2027-01-02", saleEndsAt: "2027-01-05" });
    expect(bookChanges("b1", sale, book({ isOnSale: false }), at).map(c => [c.day, c.was.book, c.now.book])).toEqual([["2027-01-02", 42, 30], ["2027-01-06", 30, 42]]);
    expect(kinds(sale, { ...sale, stockLevel: 1 })).toEqual([]);
  });
  it("reads two quick saves right, whichever arrives first", () => {
    const one = bookChanges("b1", book(), book({ retailPrice: 38 }), at)[0], two = bookChanges("b1", book({ retailPrice: 38 }), book({ retailPrice: 35 }), at)[0], later = new Date(at.getTime() + 900);
    for (const entry of [mergeEntry(mergeEntry(null, one, at), two, later), mergeEntry(mergeEntry(null, two, later), one, at)]) expect(entry).toMatchObject({ was: { book: 42 }, now: { book: 35 }, at: later.toISOString() });
  });
  it("never a draft, a new book or one taken off the shop", () => {
    expect([kinds(book({ status: "draft" }), book({ retailPrice: 9 })), kinds(undefined, book()), kinds(book(), undefined), kinds(book(), book({ status: "draft", retailPrice: 9 }))]).toEqual([[], [], [], []]);
  });
  it("a delivery price, by place", () => {
    const profile = (base, over = {}) => ({ name: "General", zones: [{ id: "z", name: "Canada", rates: [{ id: "r", name: "Standard", base }] }], freeShippingOver: null, ...over });
    expect(profileChanges("g", profile(12), profile(10))).toEqual([{ kind: "delivery", thing: "g", name: "General", bookId: null, was: { z_r: 12 }, now: { z_r: 10 }, labels: { z_r: "Canada" } }]);
    expect(profileChanges("g", profile(12), profile(12, { freeShippingOver: 100 }))[0]).toMatchObject({ was: { free: null }, now: { free: 100 } });
    const rate = over => ({ name: "General", zones: [{ id: "z", name: "Canada", rates: [{ id: "r", name: "Standard", base: 12, ...over }] }] }), now = (a, b) => profileChanges("g", rate(a), rate(b))[0]?.now;
    expect(now({}, { additional: 4 })).toEqual({ z_r_additional: 4 });
    expect(now({ type: "weight", perKg: 3 }, { type: "weight", perKg: 5 })).toEqual({ z_r_perKg: 5 });
    expect(now({ type: "percent", percent: 5 }, { type: "percent", percent: 8 })).toEqual({ z_r_percent: 8 });
    expect(now({}, { handlingFee: 2, freeOver: 90 })).toEqual({ z_r_handling: 2, z_r_freeOver: 90 });
    // A price its type never charges is not a change.
    expect(now({ type: "weight", perKg: 3 }, { type: "weight", perKg: 3, additional: 9 })).toBeUndefined();
    expect(profileChanges("g", undefined, profile(12))).toEqual([]);
  });
});

describe("one entry a day", () => {
  const save = (db, a, b, when = at) => writeDiary(db, bookChanges("b1", a, b, when), when);
  it("keeps the day's first and last price", async () => {
    const db = store();
    await save(db, book(), book({ retailPrice: 40 })); await save(db, book({ retailPrice: 40 }), book({ retailPrice: 38 }));
    expect([...db.docs.entries()].map(([id, d]) => [id, d.was, d.now, d.day])).toEqual([["2027-01-10_b1_price", { book: 42 }, { book: 38 }, "2027-01-10"]]);
  });
  it("knows a price put back the same day, and keeps another day's apart", async () => {
    const db = store();
    await save(db, book(), book({ retailPrice: 40 })); await save(db, book({ retailPrice: 40 }), book());
    expect(db.docs.get("2027-01-10_b1_price")).toMatchObject({ was: { book: 42 }, now: { book: 42 } });
    await save(db, book(), book({ retailPrice: 40 })); await save(db, book({ retailPrice: 40 }), book(), new Date("2027-01-12T16:00:00Z"));
    expect([...db.docs.keys()]).toEqual(["2027-01-10_b1_price", "2027-01-12_b1_price"]);
  });
  it("reads a save that arrives after the price was put back", async () => {
    const t = n => new Date(at.getTime() + n * 1000), to = price => book({ retailPrice: price }), steps = [[42, 38, 1], [38, 35, 2], [35, 42, 3]];
    for (const order of [[0, 2, 1], [2, 1, 0], [1, 2, 0]]) {
      const db = store();
      for (const n of order) await save(db, to(steps[n][0]), to(steps[n][1]), t(steps[n][2]));
      expect(db.docs.get("2027-01-10_b1_price")).toMatchObject({ was: { book: 42 }, now: { book: 42 } });
    }
  });
  it("one entry however many books are moved", async () => {
    const db = store();
    for (const id of ["a", "b", "c"]) await writeDiary(db, bookChanges(id, book(), book({ sortOrder: 9 }), at), at);
    expect([...db.docs.keys()]).toEqual(["2027-01-10_shop_order"]);
  });
  it("uses the shop's own day, and never throws into the trigger", async () => {
    expect(mergeEntry(null, { kind: "title", name: "x", bookId: "b", was: { title: "a" }, now: { title: "b" }, labels: {} }, new Date("2027-01-11T03:00:00Z")).day).toBe("2027-01-10");
    await expect(noteChange({ collection: () => { throw new Error("down"); } }, "books", { params: { bookId: "b1" }, data: { before: { data: () => book() }, after: { data: () => book({ title: "New" }) } } })).resolves.toBeUndefined();
  });
});
