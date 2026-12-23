import { describe, expect, it, vi } from "vitest";
import { fakeDb } from "./memoryDb.mjs";
import { SHOP, NOW, madeUpWriter } from "./assistantTasks.js";
import { toTidy, lacks, lackWords } from "./assistantTidy.js";
import { createJobs, planJob } from "./assistantJobs.js";
import { createAssistantActions } from "./assistantActions.js";

const now = () => NOW, words = (n) => Array(n).fill("word").join(" ");
const full = { status: "published", description: words(40), metaTitle: "T", metaDescription: "D" };
const setUp = (books, ask = madeUpWriter) => {
  const db = fakeDb({ ...Object.fromEntries(Object.entries(SHOP).filter(([k]) => !k.startsWith("books/"))), ...Object.fromEntries(Object.entries(books).map(([id, b]) => [`books/${id}`, { ...full, title: id, subtitle: "Mara Ito", format: "Zine", ...b }])) });
  const actions = createAssistantActions({ db, deleted: () => null, now });
  const jobs = createJobs({ db, store: {}, now, ask });
  return { db, actions, plan: (input = {}) => planJob({ job: "tidy", ...input }, { jobs, propose: (r, job) => actions.propose(r, "", { job }), replace: actions.replaceJob }) };
};

describe("tidying the book pages", () => {
  it("finds what a page lacks, on show books only", () => {
    expect(lacks({ description: "<p>Two words</p>", metaTitle: "x" })).toEqual(["short", "searchDescription"]);
    expect(lackWords(["description", "searchTitle", "searchDescription"])).toBe("No description, nothing written for Google");
    const books = [["a", { ...full, title: "A", metaTitle: "" }], ["b", { title: "B", status: "published" }], ["c", { title: "C", status: "draft" }], ["d", { ...full, title: "D" }], ["e", { title: "E", status: "published", subtitle: "X", format: "Zine" }], ["g", { title: "Gift", status: "published", productType: "giftCard" }]];
    expect(toTidy(books).map((r) => [r.id, r.mute])).toEqual([["e", false], ["a", false], ["b", true]]);
    expect(toTidy(books, { only: ["c"] }).map((r) => r.id)).toEqual(["c"]);
  });

  it("drafts six at a time, one yes a book, and the next six leave the first waiting", async () => {
    const { plan, actions } = setUp(Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`book${i}`, { metaTitle: "" }])));
    const first = await plan();
    expect(first.plan).toMatchObject({ title: "Words for 6 book pages", next: { label: "Write the next 2", job: { job: "tidy" } } });
    expect(first.changes.every((c) => c.changes.length === 1 && c.changes[0].field === "metaTitle")).toBe(true);
    const second = await plan();
    expect(second.changes).toHaveLength(2);
    expect(second.plan.next).toBeUndefined();
    expect((await actions.list()).filter((c) => c.status === "proposed")).toHaveLength(8);
    expect((await plan()).plan).toMatchObject({ title: "Every book page has its words", changeIds: [] });
  });

  it("writes nothing for a page with only a title, and leaves alone a book that got a No", async () => {
    const ask = vi.fn(madeUpWriter);
    const { plan, actions } = setUp({ bare: { description: "", subtitle: "", format: "" }, thin: { metaDescription: "" } }, ask);
    const { plan: made, changes } = await plan();
    expect(changes).toHaveLength(1);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(made.rows.find((r) => r.id === "bare").sub).toMatch(/Only a title/);
    await actions.dismiss(changes[0].id);
    expect((await plan()).changes).toEqual([]);
  });

  it("keeps the other drafts when one can't be written, and stops at the month's limit", async () => {
    let n = 0;
    const { plan } = setUp({ a: { metaTitle: "" }, b: { metaTitle: "" } }, async () => { n += 1; if (n === 1) throw Object.assign(new Error("busy"), { friendly: true, status: 502 }); return madeUpWriter(); });
    const { plan: made, changes } = await plan();
    expect(changes).toHaveLength(1);
    expect(made.rows.some((r) => /didn't come out right/.test(r.sub))).toBe(true);
    await expect(setUp({ a: { metaTitle: "" } }, async () => { throw Object.assign(new Error("limit"), { friendly: true, rest: "cap" }); }).plan()).rejects.toThrow("limit");
  });
});

describe("the owner's own words in a draft", () => {
  const drafted = async () => { const s = setUp({ a: { description: "", metaTitle: "" } }); const { changes: [change] } = await s.plan(); return { ...s, change }; };
  const at = (field) => ({ productId: "a", field });

  it("puts them on the page after the yes, and Undo brings the old ones back", async () => {
    const { db, actions, change } = await drafted();
    const next = await actions.reword(change.id, { ...at("description"), words: "  My own words.  " });
    expect(next.changes.find((l) => l.field === "description").to).toBe("My own words.");
    await actions.apply(change.id, "");
    expect((await db.collection("books").doc("a").get()).data().description).toBe("My own words.");
    await actions.undo(change.id, "");
    expect((await db.collection("books").doc("a").get()).data().description || "").toBe("");
  });

  it("leaves one out, but never the last, and never anything but words", async () => {
    const { actions, change } = await drafted();
    const next = await actions.reword(change.id, { ...at("description"), words: null });
    expect(next.changes.map((l) => l.field)).toEqual(["metaTitle"]);
    expect(next.summary).toBe("New words for a");
    await expect(actions.reword(change.id, { ...at("metaTitle"), words: null })).rejects.toThrow(/Say No/);
    await expect(actions.reword(change.id, { ...at("metaTitle"), words: "  " })).rejects.toThrow(/Write the search title/);
    const price = await actions.propose({ action: "product.update", items: [{ productId: "a", set: { price: 20 } }] }, "");
    await expect(actions.reword(price.id, { ...at("retailPrice"), words: "1" })).rejects.toThrow(/can't be changed here/);
    await actions.apply(change.id, "");
    await expect(actions.reword(change.id, { ...at("metaTitle"), words: "Late" })).rejects.toThrow(/already answered/);
  });
});
