import { beforeEach, describe, expect, it } from "vitest";
import { createAssistantActions } from "./assistantActions.js";
import { createReads } from "./assistantReads.js";
import { publishDay, validIsbn, weightText } from "./assistantBookFields.js";
import { validIsbn as adminIsbn } from "../src/app/admin/catalogImport";
import { publishDateInput } from "../src/app/admin/bookEditorState";
import { fakeDb } from "./inventoryLink.fakes.mjs";

class DeleteTransform {}
const NOW = new Date("2026-12-23T15:00:00Z");
const SHOP = {
  "books/fog": { title: "Fog Zine", subtitle: "Ines Marsh", authorId: "ines", retailPrice: 15, stockLevel: 20, trackInventory: true, status: "published", tags: ["Fog"], weight: "80 g" },
  "books/salt": { title: "Salt Roads", retailPrice: 40, stockLevel: 9, trackInventory: true, status: "published", variants: [{ id: "std", name: "Standard", price: 40, stockLevel: 6, stock: 6 }, { id: "signed", name: "Signed", price: 90, stockLevel: 3, stock: 3 }] },
  "books/night": { title: "Night Walks", retailPrice: 45, stockLevel: 4, trackInventory: true, status: "published" },
  "authors/ines": { name: "Ines Marsh" }, "authors/mara": { name: "Mara Voss" },
  "shipping-profiles/zines": { name: "Letter post" },
  "systemStatus/inventoryLink": { links: { night: { _: "inv-night" } } },
};
let db, actions;
const setUp = (seed = {}) => { db = fakeDb({ ...SHOP, ...seed }); actions = createAssistantActions({ db, deleted: () => new DeleteTransform(), now: () => NOW }); };
const at = (path) => db.docs[path]?.data;
const ask = (productId, set, more = {}) => actions.propose({ action: "product.update", items: [{ productId, set, ...more }] });
const shown = (plan) => plan.changes.filter((l) => !l.quiet).map((l) => [l.label, l.shown.from, l.shown.to]);
beforeEach(() => setUp());

describe("a book's details", () => {
  it("shows them in plain words, makes them, and Undo puts every one back", async () => {
    const before = structuredClone(at("books/fog"));
    const plan = await ask("fog", { weight: "0.09 kg", pages: 32, featured: true, sellWhenSoldOut: true, addTags: ["Toronto", "fog"], publicationDate: "2026-5", shippingProfile: "letter POST" });
    expect(shown(plan)).toEqual([["Weight", "80 g", "90 g"], ["Pages", "None", "32"], ["Publication date", "None", "2026-05"], ["Featured", "No", "Yes"], ["Sold when out of stock", "No", "Yes"], ["Tags", "Fog", "Fog, Toronto"], ["Shipping rates", "The usual rates", "Letter post"]]);
    await actions.apply(plan.id);
    expect(at("books/fog")).toMatchObject({ weight: "90 g", pageCount: 32, isFeatured: true, allowBackorder: true, tags: ["Fog", "Toronto"], publishDate: "2026-05", shippingProfileId: "zines" });
    await actions.undo(plan.id);
    expect({ ...at("books/fog"), updatedAt: undefined }).toEqual({ ...before, updatedAt: undefined });
  });

  it("moves the book to the new author's page with the name", async () => {
    const plan = await ask("fog", { author: "mara voss" });
    expect(shown(plan)).toEqual([["Author", "Ines Marsh", "mara voss"]]);
    expect(plan.summary).toBe("Author for Fog Zine");
    await actions.apply(plan.id);
    expect(at("books/fog").authorId).toBe("mara");
    await actions.undo(plan.id);
    expect(at("books/fog")).toMatchObject({ subtitle: "Ines Marsh", authorId: "ines" });
  });

  it("keeps what a copy costs and its shelf where shoppers can't read them", async () => {
    setUp({ "inventoryCosts/fog": { costPrice: 3, currency: "CAD" } });
    const plan = await ask("fog", { cost: 4.5, shelf: "B2" });
    expect(shown(plan)).toEqual([["What a copy costs you", "Not set", "$4.50"], ["Shelf", "None", "B2"]]);
    await actions.apply(plan.id);
    expect(at("books/fog/private/admin")).toMatchObject({ costPrice: 4.5, shelfLocation: "B2" });
    expect(at("inventoryCosts/fog")).toMatchObject({ costPrice: 4.5, currency: "CAD" });
    expect(at("books/fog").costPrice).toBeUndefined();
    await actions.undo(plan.id);
    expect(at("books/fog/private/admin").costPrice).toBeUndefined();
    expect(at("inventoryCosts/fog").costPrice).toBe(3);
  });

  it("keeps an edition's shelf beside the others'", async () => {
    setUp({ "books/salt/private/admin": { variantShelf: { std: "A1" } } });
    const plan = await ask("salt", { shelf: "A2" }, { variantId: "signed" });
    await actions.apply(plan.id);
    expect(at("books/salt/private/admin").variantShelf).toEqual({ std: "A1", signed: "A2" });
    await actions.undo(plan.id);
    expect(at("books/salt/private/admin").variantShelf).toEqual({ std: "A1" });
  });

  it.each([
    [{ isbn: "978-0-306-40615-8" }, "isn't a valid ISBN"], [{ weight: "heavy" }, "grams or kilos"], [{ pages: 3.5 }, "whole number"], [{ publicationDate: "2026-02-30" }, "publication date"],
    [{ format: "E-book (PDF)" }, "needs its file"], [{ format: "Scroll" }, "one of these"], [{ shippingProfile: "Balloon" }, "Letter post"], [{ preorder: true, comingSoon: true }, "not both"],
    [{ goesWith: ["fog"] }, "beside itself"], [{ goesWith: ["gone"] }, "no such book"], [{ editionName: "Signed" }, "which edition"], [{ featured: false }, "Nothing would change"], [{ chargeTax: true }, "Nothing would change"],
  ])("refuses %j", async (set, message) => { await expect(ask("fog", set)).rejects.toThrow(message); });

  it("leaves counting on for a book whose stock comes from the inventory app", async () => {
    await expect(ask("night", { countStock: false })).rejects.toThrow("inventory app");
    await expect(ask("salt", { pages: 10 }, { variantId: "std" })).rejects.toThrow("not to one edition");
  });

  it("reads ISBNs and dates as the book's own page does", () => {
    for (const v of ["9780306406157", "978-0-306-40615-8", "0-306-40615-2", "080442957X", "12", ""]) expect(validIsbn(v)).toBe(adminIsbn(v));
    for (const v of ["2024", "2024-5", "2024-05-14", "2024-02-30", "2024-13", "May"]) expect(publishDay(v)).toBe(publishDateInput(v).ok ? publishDateInput(v).value : null);
    expect([weightText("450"), weightText("1 lb"), weightText("0.5 kilos"), weightText("")]).toEqual(["450 g", "454 g", "500 g", ""]);
  });
});

describe("coming soon and pre-orders", () => {
  it("turns one off when the other goes on", async () => {
    setUp({ "books/fog": { ...SHOP["books/fog"], comingSoon: true } });
    const plan = await ask("fog", { preorder: true, publicationDate: "2027-03-01" });
    expect(shown(plan)).toEqual([["Publication date", "None", "2027-03-01"], ["Takes pre-orders", "No", "Yes"], ["Shown as coming soon", "Yes", "No"]]);
  });

  it("never emails the people who are waiting: not when planned, not when said yes to, not on Undo", async () => {
    const alert = { bookId: "fog", status: "waiting" };
    setUp({ "books/fog": { ...SHOP["books/fog"], comingSoon: true }, "stockAlerts/a": alert });
    await expect(ask("fog", { comingSoon: false })).rejects.toThrow("1 person has asked");

    setUp({ "books/fog": { ...SHOP["books/fog"], comingSoon: true } });
    const off = await ask("fog", { comingSoon: false });
    await db.collection("stockAlerts").doc("b").set(alert);
    await expect(actions.apply(off.id)).rejects.toThrow("1 person has asked");
    expect(at("books/fog").comingSoon).toBe(true);

    setUp();
    const on = await ask("fog", { comingSoon: true });
    await actions.apply(on.id);
    await db.collection("stockAlerts").doc("c").set(alert);
    await expect(actions.undo(on.id)).rejects.toThrow("1 person has asked");
  });

  it("moves the release day of pre-orders already paid, and back on Undo", async () => {
    const order = (over) => ({ paymentStatus: "paid", items: [{ id: "fog", preorder: true, releaseDate: "2027-02-01" }], ...over });
    setUp({ "books/fog": { ...SHOP["books/fog"], preorder: true, publishDate: "2027-02-01" }, "orders/a": order(), "orders/b": order({ fulfillmentStatus: "shipped" }), "orders/c": order({ paymentStatus: "unpaid" }) });
    const plan = await ask("fog", { publicationDate: "2027-03-01" });
    await actions.apply(plan.id);
    expect(["a", "b", "c"].map((id) => at(`orders/${id}`).items[0].releaseDate)).toEqual(["2027-03-01", "2027-02-01", "2027-02-01"]);
    await actions.undo(plan.id);
    expect(at("orders/a").items[0].releaseDate).toBe("2027-02-01");
  });
});

describe("editions", () => {
  const edit = (productId, more) => ask(productId, undefined, more);
  it("adds one, counts it in the book's stock, and Undo takes it off again", async () => {
    const plan = await edit("salt", { addEditions: [{ name: "Slipcase", price: 120, stock: 2 }] });
    expect(plan.summary).toBe("Add an edition to Salt Roads");
    await actions.apply(plan.id);
    expect(at("books/salt").variants.map((v) => v.name)).toEqual(["Standard", "Signed", "Slipcase"]);
    expect(at("books/salt").stockLevel).toBe(11);
    await actions.undo(plan.id);
    expect(at("books/salt").variants).toHaveLength(2);
    expect(at("books/salt").stockLevel).toBe(9);
  });

  it("puts one it took off back in its place", async () => {
    const plan = await edit("salt", { removeEditions: ["std"] });
    await actions.apply(plan.id);
    expect(at("books/salt").variants.map((v) => v.id)).toEqual(["signed"]);
    await actions.undo(plan.id);
    expect(at("books/salt").variants).toEqual(SHOP["books/salt"].variants);
  });

  it("never takes off an edition that sold since, by Undo or by the yes", async () => {
    const plan = await edit("salt", { removeEditions: ["std"] });
    await db.collection("books").doc("salt").update({ variants: SHOP["books/salt"].variants.map((v) => (v.id === "std" ? { ...v, stock: 5, stockLevel: 5 } : v)) });
    await expect(actions.apply(plan.id)).rejects.toThrow("has changed");
  });

  it.each([
    ["fog", { addEditions: [{ name: "Signed", price: 30 }] }, "at least two"], ["night", { addEditions: [{ name: "A" }, { name: "B" }] }, "one count"], ["salt", { addEditions: [{ name: "signed", price: 1 }] }, "already has"],
    ["salt", { removeEditions: ["std", "signed"] }, "no editions"], ["salt", { removeEditions: ["gone"] }, "isn't on the book"],
  ])("refuses for %s: %j", async (id, more, message) => { await expect(edit(id, more)).rejects.toThrow(message); });
});

it("looks details up for some books or all, with the private ones for the owner", async () => {
  setUp({ "books/fog/private/admin": { costPrice: 4, shelfLocation: "B2" } });
  const reads = createReads({ db, store: { readCatalog: async () => [] }, now: () => NOW });
  expect((await reads.bookDetails({ ids: ["fog"] })).books).toEqual([{ id: "fog", title: "Fog Zine", author: "Ines Marsh", weight: "80 g", tags: ["Fog"], shelf: "B2", cost: 4 }]);
  expect((await reads.bookDetails()).books).toHaveLength(3);
});
