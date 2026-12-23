import { beforeEach, describe, expect, it } from "vitest";
import { createAssistantActions } from "./assistantActions.js";
import { creatorsOf, matchOrder, pageHtml, pageWords } from "./assistantRecords.js";
import { fakeDb } from "./memoryDb.mjs";
import { SHOP, NOW } from "./assistantTasks.js";
import { creatorNames } from "../src/app/features/site/merchantFeed.mjs";

let db, actions;
const setUp = (seed = {}) => { db = fakeDb({ ...SHOP, ...seed }); actions = createAssistantActions({ db, deleted: () => null, now: () => NOW }); };
const at = (path) => db.docs[path]?.data;
const edit = (path, patch) => db.collection(path.split("/")[0]).doc(path.split("/")[1]).update(patch);
beforeEach(() => setUp());

describe("collections", () => {
  it("puts a book in by the published name, and Undo takes it out again", async () => {
    const plan = await actions.propose({ action: "collection.books", collection: "zine", add: ["fog"] });
    expect(plan.summary).toBe("Add Fog Zine to Zines");
    expect(at("books/fog").categories).toEqual(["Photobooks"]);
    await actions.apply(plan.id);
    expect(at("books/fog").categories).toEqual(["Photobooks", "Zines"]);
    await actions.undo(plan.id);
    expect(at("books/fog").categories).toEqual(["Photobooks"]);
  });

  it("takes a book out under an earlier name too, and leaves the all-books collection alone", async () => {
    setUp({ "settings/website": { design: { categories: [{ id: "all", name: "PUBLICATIONS" }, { id: "p", name: "Photobooks", aliases: ["Photo"] }] } }, "books/night": { ...SHOP["books/night"], categories: ["Photo"], genres: ["Photobooks", "Night"] } });
    const plan = await actions.propose({ action: "collection.books", collection: "Photobooks", remove: ["night"] });
    await actions.apply(plan.id);
    expect(at("books/night")).toMatchObject({ categories: [], genres: ["Night"] });
    await expect(actions.propose({ action: "collection.books", collection: "Publications", add: ["fog"] })).rejects.toThrow("every book by itself");
    await expect(actions.propose({ action: "collection.books", collection: "Maps", add: ["fog"] })).rejects.toThrow("The shop has PUBLICATIONS, Photobooks");
    await expect(actions.propose({ action: "collection.books", collection: "Photobooks", add: ["fog"] })).rejects.toThrow("Already in");
  });

  it("makes one out of the menu in the live list and in Studio's copy, and Undo removes only its own", async () => {
    setUp({ "themes/workspace": { draft: { fonts: "kept", categories: [{ id: "all", name: "PUBLICATIONS" }, { id: "new", name: "Unpublished" }] }, rev: 4 } });
    const plan = await actions.propose({ action: "collection.make", name: "Toronto", productIds: ["night"] });
    await actions.apply(plan.id);
    expect(at("settings/website").design.categories.map((c) => c.name)).toEqual(["PUBLICATIONS", "Photobooks", "Zines", "Toronto"]);
    expect(at("settings/website").design.categories.at(-1).showInNav).toBe(false);
    expect(at("themes/workspace")).toMatchObject({ rev: 5, draft: { fonts: "kept" } });
    expect(at("themes/workspace").draft.categories.map((c) => c.name)).toEqual(["PUBLICATIONS", "Unpublished", "Toronto"]);
    expect(at("books/night").categories).toEqual(["Photobooks", "Toronto"]);
    await actions.undo(plan.id);
    expect(at("settings/website").design.categories).toHaveLength(3);
    expect(at("themes/workspace").draft.categories).toHaveLength(2);
    expect(at("books/night").categories).toEqual(["Photobooks"]);
  });

  it("keeps a made collection the owner has since used", async () => {
    const plan = await actions.propose({ action: "collection.make", name: "Toronto" });
    await actions.apply(plan.id);
    await edit("books/fog", { categories: ["Toronto"] });
    expect((await actions.undo(plan.id)).skipped).toMatchObject([{ reason: expect.stringMatching(/Other books/) }]);
    expect(at("settings/website").design.categories).toHaveLength(4);
  });
});

describe("reviews", () => {
  it("approves, stamps a real buyer, and never names the reviewer", async () => {
    const plan = await actions.propose({ action: "reviews.update", items: [{ reviewId: "r1", status: "approved" }, { reviewId: "r2", status: "approved" }] });
    expect(plan.summary).toBe("Approve 2 reviews");
    expect(JSON.stringify(plan)).not.toMatch(/Lovelace|Reed/);
    await actions.apply(plan.id);
    expect(at("reviews/r1").status).toBe("approved");
    expect("verified" in at("reviews/r1")).toBe(false);
    await actions.undo(plan.id);
    expect(at("reviews/r1").status).toBe("pending");

    setUp({ "reviewContacts/r1": { email: "ada@example.com" } });
    const bought = await actions.propose({ action: "reviews.update", items: [{ reviewId: "r1", status: "approved" }] });
    await actions.apply(bought.id);
    expect(at("reviews/r1")).toMatchObject({ status: "approved", verified: true });
  });

  it("replies, and Undo takes the reply away", async () => {
    const plan = await actions.propose({ action: "reviews.update", items: [{ reviewId: "r3", reply: "Thank you!" }] });
    expect(plan.summary).toBe("Reply to the review of Fog Zine");
    await actions.apply(plan.id);
    expect(at("reviews/r3").reply).toEqual({ body: "Thank you!", at: NOW.toISOString() });
    await actions.undo(plan.id);
    expect(at("reviews/r3").reply ?? null).toBeNull();
  });

  it("refuses deleting and anything else that isn't an answer", async () => {
    await expect(actions.propose({ action: "reviews.update", items: [{ reviewId: "r1", status: "deleted" }] })).rejects.toThrow("approved, or kept off");
    await expect(actions.propose({ action: "reviews.update", items: [{ reviewId: "r1" }] })).rejects.toThrow("Nothing would change");
  });
});

describe("artist pages", () => {
  it("writes the words on their books and puts the old ones back", async () => {
    setUp({ "books/tide": { title: "Tide", subtitle: "Ines Marsh", artistBio: "Old", status: "published" }, "books/duo": { title: "Duo", subtitle: "Ines Marsh & Ana Ruiz", artistBio: "Both", status: "published" } });
    const plan = await actions.propose({ action: "artist.update", name: "ines marsh", bio: "New" });
    expect(plan.summary).toBe("New words about Ines Marsh");
    await actions.apply(plan.id);
    expect([at("books/tide").artistBio, at("books/moons").artistBio, at("books/duo").artistBio]).toEqual(["New", "New", "Both"]);
    await actions.undo(plan.id);
    expect(at("books/tide").artistBio).toBe("Old");
    await expect(actions.propose({ action: "artist.update", name: "Nobody", bio: "x" })).rejects.toThrow("No book on the website");
  });

  it("names the same people as the shop does", () => {
    for (const subtitle of ["Ian Willms", "Ian Willms & Ana Ruiz", "A. One, B. Two and C. Three", "Various artists", "Collection of International Artists", "Zoë  Leon", ""]) {
      expect(creatorsOf({ subtitle, authorName: "Fallback" })).toEqual(creatorNames({ subtitle, authorName: "Fallback" }));
    }
  });
});

describe("notes on orders", () => {
  it("finds the order by the buyer's name on the server, writes only the private notes, and Undo keeps the others", async () => {
    setUp({ "order-operations/2": { held: true, activity: [{ type: "event", message: "Packed" }] } });
    const before = structuredClone(at("orders/2"));
    const plan = await actions.propose({ action: "order.note", order: "Tomas", note: "Gift wrap it" });
    await actions.apply(plan.id);
    expect(at("order-operations/2")).toMatchObject({ held: true, activity: [{ message: "Packed" }, { type: "note", message: "Gift wrap it" }] });
    expect(at("orders/2")).toEqual(before);
    await actions.undo(plan.id);
    expect(at("order-operations/2").activity).toEqual([{ type: "event", message: "Packed" }]);
  });

  it("asks which order when several fit, without saying whose they are", async () => {
    await expect(actions.propose({ action: "order.note", order: "Ada", note: "x" })).rejects.toThrow(/More than one order fits: #WEB-\w+ from 2026/);
    await expect(actions.propose({ action: "order.note", order: "Nobody", note: "x" })).rejects.toThrow("can't find that order");
  });

  it("reads a number however it is written", () => {
    const rows = [{ id: "Ab12Cd34", data: {} }, { id: "zz99-1", data: {} }];
    for (const said of ["#WEB-AB12CD34", "web-ab12cd34", "Ab12Cd34", "order #WEB-AB12CD34", "cd34"]) expect(matchOrder(rows, said).map((r) => r.id)).toEqual(["Ab12Cd34"]);
  });
});

describe("codes that already exist", () => {
  it("ends one without touching how often it was used", async () => {
    const plan = await actions.propose({ action: "discount.update", code: "spring", on: false });
    expect(plan.summary).toBe("End the code SPRING");
    await edit("discounts/spring", { usageCount: 8 });
    await actions.apply(plan.id);
    expect(at("discounts/spring")).toMatchObject({ isActive: false, usageCount: 8 });
    await actions.undo(plan.id);
    expect(at("discounts/spring").isActive).toBe(true);
  });

  it("reads an older code's `active`, and changes its amount and last day", async () => {
    setUp({ "discounts/old": { code: "OLD", type: "percentage", value: 5, active: true } });
    await actions.apply((await actions.propose({ action: "discount.update", code: "OLD", on: false })).id);
    expect(at("discounts/old").isActive).toBe(false);
    const plan = await actions.propose({ action: "discount.update", code: "SPRING", value: 15, expiryDate: "2027-01-31" });
    expect(plan.changes.map((c) => [c.label, c.from, c.to])).toEqual([["Takes off", 10, 15], ["Ends", null, "2027-01-31"]]);
  });

  it.each([[{ value: 150 }, "no more than 100"], [{ usageLimit: 5 }, "already used 7 times"], [{ expiryDate: "2026-01-01" }, "has passed"], [{}, "Nothing would change"], [{ code: "NOPE" }, "no code called"]])("refuses %j", async (extra, message) => {
    await expect(actions.propose({ action: "discount.update", code: "SPRING", ...extra })).rejects.toThrow(message);
  });

  it("won't restart a code whose last day has passed", async () => {
    setUp({ "discounts/old": { code: "OLD", type: "percentage", value: 5, isActive: false, expiryDate: "2026-01-01" } });
    await expect(actions.propose({ action: "discount.update", code: "OLD", on: true })).rejects.toThrow("new end date");
    expect((await actions.propose({ action: "discount.update", code: "OLD", on: true, expiryDate: "2027-01-01" })).summary).toBe("Switch the code OLD back on");
  });
});

describe("page drafts", () => {
  it("never changes a page shoppers can see: the new words are a hidden copy", async () => {
    const before = structuredClone(at("pages/about"));
    const plan = await actions.propose({ action: "page.draft", pageId: "about", text: "## Who we are\nTwo people & a press.\n- Zines\n- Books" });
    expect(plan.summary).toBe("Draft new words for the page About");
    await actions.apply(plan.id);
    expect(at("pages/about")).toEqual(before);
    expect(at(`pages/assistant-${plan.id}`)).toMatchObject({ title: "About, new words", status: "draft", showInNav: false, order: 2, body: "<h2>Who we are</h2><p>Two people &amp; a press.</p><ul><li>Zines</li><li>Books</li></ul>" });
    await actions.undo(plan.id);
    expect(at(`pages/assistant-${plan.id}`)).toBeUndefined();
  });

  it("changes a plain draft in place, but copies one that holds pictures", async () => {
    setUp({ "pages/a": { title: "Visit", status: "draft", body: "<p>Old</p>" }, "pages/b": { title: "Press", status: "draft", body: '<p>Old</p><img src="x">' } });
    const plan = await actions.propose({ action: "page.draft", pageId: "a", text: "New" });
    expect(plan.make).toBeNull();
    await actions.apply(plan.id);
    expect(at("pages/a")).toMatchObject({ body: "<p>New</p>", status: "draft" });
    expect((await actions.propose({ action: "page.draft", pageId: "b", text: "New" })).make.data.copyOf).toBe("Press");
  });

  it("keeps a draft the owner has worked on since", async () => {
    const plan = await actions.propose({ action: "page.draft", title: "Visit", text: "Ring the bell" });
    await actions.apply(plan.id);
    await edit(`pages/assistant-${plan.id}`, { status: "published" });
    expect((await actions.undo(plan.id)).skipped).toHaveLength(1);
    expect(at(`pages/assistant-${plan.id}`)).toBeDefined();
  });

  it("writes only plain words, and reads a page back as them", () => {
    expect(pageHtml('<script>x</script>')).toBe("<p>&lt;script&gt;x&lt;/script&gt;</p>");
    expect(pageWords("<h2>Who</h2><p>Two &amp; a <b>press</b>.</p><ul><li>One</li></ul>")).toBe("## Who\nTwo & a press.\n- One");
  });
});
