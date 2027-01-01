import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ updateBook: vi.fn(), getRedirects: vi.fn(), saveRedirects: vi.fn(), addShopCategory: vi.fn() }));
vi.mock("./api", () => ({ adminApi: api }));
import { addCategory, changedPart, savePart, saveWholeBook } from "./bookSave";
import { bookForm, bookProblems, bookToSave, blankBook, makeCover, referencePrices, turnPhoto } from "./bookEditorState";

const stored = { id: "b1", title: "Winter Ledger", slug: "winter-ledger", status: "published", retailPrice: 30, photos: [{ id: "p1", url: "https://x/1.jpg" }] };
beforeEach(() => { Object.values(api).forEach((f) => f.mockReset()); api.updateBook.mockResolvedValue({}); api.getRedirects.mockResolvedValue([]); });

describe("saving a book", () => {
  it("writes only what one part changed, with the value it replaced", async () => {
    const was = bookForm(stored), now = { ...was, costPrice: 9 };
    expect(changedPart(now, was)).toEqual({ now: { title: "Winter Ledger", costPrice: 9 }, was: { title: "Winter Ledger", costPrice: 0 }, fields: ["costPrice"] });
    await savePart("b1", now, was, []);
    expect(api.updateBook).toHaveBeenCalledWith("b1", { title: "Winter Ledger", costPrice: 9 }, { title: "Winter Ledger", costPrice: 0 }, { removeMissing: true });
  });
  it("writes nothing when nothing changed, even for a book that never had some of the fields", async () => {
    await savePart("b1", bookForm(stored), bookForm(stored), []);
    expect(api.updateBook).not.toHaveBeenCalled();
  });
  it("takes away a field that is gone, and follows a set's own rules", () => {
    const was = bookForm({ ...stored, relatedBookIds: ["a"] }), { relatedBookIds: _gone, ...rest } = was;
    expect(changedPart(rest, was)).toMatchObject({ now: { title: "Winter Ledger" }, was: { relatedBookIds: ["a"] }, fields: ["relatedBookIds"] });
    expect(changedPart({ ...was, bundleItems: [{ bookId: "a", quantity: 2 }] }, was).now).toMatchObject({ bundleItems: [{ bookId: "a", variantId: null, quantity: 2 }], trackInventory: false });
  });
  it("sends the old address of a live book on to its new one, from either editor", async () => {
    const was = bookForm(stored), now = { ...was, slug: "winter" };
    for (const save of [() => savePart("b1", now, was, [stored]), () => saveWholeBook("b1", bookToSave(now), was, [stored])]) {
      api.saveRedirects.mockClear();
      expect((await save())[0].text).toMatch(/winter-ledger now forwards here/);
      expect(api.saveRedirects).toHaveBeenCalledTimes(1);
    }
  });
  it("says so when paid pre-orders couldn't follow the new date", async () => {
    api.updateBook.mockResolvedValue({ preorderSync: { updated: 0, failed: true } });
    const was = bookForm(stored);
    expect(await savePart("b1", { ...was, publishDate: "2027-03-01" }, was, [])).toEqual([{ text: expect.stringMatching(/Save again/), bad: true }]);
  });
  it("makes a category once", async () => {
    expect(await addCategory("zines", "", [{ name: "Zines" }])).toBeNull();
    expect(await addCategory("Maps", "c1", [{ name: "Zines" }])).toMatchObject({ name: "Maps", parentId: "c1", showInNav: true });
    expect(api.addShopCategory).toHaveBeenCalledTimes(1);
  });
});

describe("a book's form", () => {
  it("lists every problem with the tab that fixes it", () => {
    expect(bookProblems({ ...blankBook(), variants: [{ name: "Signed", price: "" }], preorder: true, publishDate: "2027" }, { catalog: [] }).map((p) => p.tab)).toEqual(["details", "details", "editions"]);
  });
  it("keeps the reference figures beside each price, and the same form when they already fit", () => {
    const f = referencePrices({ ...blankBook(), retailPrice: 10 }, { USD: 0.7, EUR: 0.6 });
    expect([f.usdPrice, f.eurPrice]).toEqual([7, 6]);
    expect(referencePrices(f, { USD: 0.7, EUR: 0.6 })).toBe(f);
  });
  it("shows a hidden photo once it is the cover", () => {
    expect(makeCover([{ id: "a" }, { id: "b", hidden: true }], "b")).toEqual([{ id: "b" }, { id: "a" }]);
    expect(turnPhoto([{ id: "a" }], "a")).toEqual([{ id: "a", hidden: true }]);
  });
});
