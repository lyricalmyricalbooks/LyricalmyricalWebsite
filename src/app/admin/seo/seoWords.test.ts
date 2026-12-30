import { describe, expect, it } from "vitest";
import { bookMark, cleanRecord, pageMark, recordWords, shopMarks, type WordsRecord } from "./seoWords";

const empty: WordsRecord = { seen: {}, changes: [] };
const mark = (words: string, was?: string) => ({ key: "book:a", name: "A", words, ...(was === undefined ? {} : { was }) });

describe("the record of changed Google words", () => {
  it("only starts watching a page it sees for the first time", () => {
    const r = recordWords(empty, [mark("one")], "2026-12-30");
    expect(r).toEqual({ seen: { "book:a": "one" }, changes: [] });
    expect(recordWords(r, [mark("one")], "2026-12-31")).toBe(r);
  });
  it("counts the first save when the words before it are known", () => {
    expect(recordWords(empty, [mark("two", "one")], "2026-12-30").changes).toEqual([{ key: "book:a", name: "A", day: "2026-12-30" }]);
    expect(recordWords(empty, [mark("one", "one")], "2026-12-30").changes).toEqual([]);
  });
  it("starts again when words change twice within four weeks, and keeps an earlier finished one", () => {
    let r = recordWords(empty, [mark("two", "one")], "2026-11-01");
    r = recordWords(r, [mark("three")], "2026-11-10");
    expect(r.changes.map(c => c.day)).toEqual(["2026-11-10"]);
    r = recordWords(r, [mark("four")], "2026-12-30");
    expect(r.changes.map(c => c.day)).toEqual(["2026-12-30", "2026-11-10"]);
  });
  it("reads a broken record as empty", () => {
    expect(cleanRecord({ seen: { a: 1, b: "x" }, changes: [{ key: "a" }, null, { key: "a", name: "A", day: "soon" }] })).toEqual({ seen: { b: "x" }, changes: [] });
  });
  it("leaves out drafts, hidden pages and gift cards", () => {
    expect(bookMark({ id: "a", title: "A", status: "draft" })).toBeNull();
    expect(bookMark({ id: "a", title: "A", status: "published", seoNoindex: true })).toBeNull();
    expect(pageMark({ slug: "a", status: "draft" })).toBeNull();
    const live = { id: "a", title: "A", status: "published", metaTitle: "New", metaDescription: "D" };
    // Publishing a draft is a new page, not a change of words.
    expect(bookMark(live, { ...live, status: "draft" })?.was).toBeUndefined();
    expect(bookMark(live, { ...live, metaTitle: "Old" })?.was).toContain("Old");
  });
  it("reads the home page's words from Settings, and each collection's own", () => {
    const marks = shopMarks({ info: { description: "A small press." }, design: { categories: [{ id: "c", name: "Zines", description: "All our zines." }] } });
    expect(marks.map(m => m.key)).toEqual(["/", "collection:zines"]);
    expect(marks[0].words).toContain("A small press.");
    expect(marks[1].words).toContain("All our zines.");
  });
});
