// Where the bar above the words keeps what is picked, by whose words they are.
import { describe, expect, it } from "vitest";
import { readWordHome, wordLookCss, writeWordLook } from "./wordLook";
import { applyInlineText } from "./inlineText";
import { lastPickShows } from "./lastPick";
import { commit, initHistory } from "./studioModel";
import { placeByWords } from "./StudioWordColour";

const schema = { sectionFields: () => [{ key: "title", kind: "text" }], blockFields: () => [{ key: "title", kind: "text" }], blocksKey: () => "cards" } as any;
const design = () => ({ home: { sections: [{ id: "s1", type: "text", settings: { title: "Hi", cards: [{ id: "c1", title: "Card" }] } }] } }) as any;

describe("words picked on the page", () => {
  it("believes only a home it knows", () => {
    expect(readWordHome({ how: "site", key: "footerAbout" })).toEqual({ how: "site", key: "footerAbout" });
    for (const bad of [null, {}, { how: "site", key: "a]{" }, { how: "region", key: "constructor" }, { how: "section", key: "title" }, { how: "else", key: "a" }]) expect(readWordHome(bad)).toBeNull();
  });
  it("keeps the shop's own words together and writes a page part's into that part's settings", () => {
    expect(writeWordLook({}, { how: "site", key: "footerAbout" }, { bold: true }, schema).siteWords).toEqual({ footerAbout: { bold: true } });
    const region = readWordHome({ how: "region", key: "footerPanel" })!;
    const after = writeWordLook({}, region, { size: "L", bold: true, italic: true, color: "#112233" }, schema);
    expect(after.regions).toMatchObject({ footerPanelScale: "L", footerPanelWeight: "700", footerPanelItalic: true, footerPanelColor: "#112233" });
    expect(wordLookCss(after, region, "home")).toMatchObject({ sheet: "site" });
  });
  it("an exact size picked in the panel takes over from the bar's step", () => {
    const start = { regions: { footerPanelScale: "L", footerPanelMobileScale: "S", footerPanelSize: 20 } };
    const after = lastPickShows(start, "regions.footerPanelSize", 20);
    expect([after.regions.footerPanelScale, after.regions.footerPanelMobileScale]).toEqual([undefined, undefined]);
  });
  it("writes to a section's words, and to one card's, and to nothing that isn't words", () => {
    const own = writeWordLook(design(), { how: "section", key: "title", sectionId: "s1" }, { italic: true }, schema);
    const card = writeWordLook(design(), { how: "section", key: "title", sectionId: "s1", blockId: "c1" }, { size: "S" }, schema);
    expect(own.home.sections[0].settings.wordStyles).toEqual({ title: { italic: true } });
    expect(card.home.sections[0].settings).toMatchObject({ cards: [{ id: "c1", title: "Card", wordStyles: { title: { size: "S" } } }] });
    expect(card.home.sections[0].settings.wordStyles).toBeUndefined();
    const d = design();
    expect(writeWordLook(d, { how: "section", key: "other", sectionId: "s1" }, { italic: true }, schema)).toBe(d);
    expect(applyInlineText(d, { kind: "section", sectionId: "gone", key: "title", value: "x" } as any, schema)).toBe(d);
  });
});

it("one visit to some words is one step to undo, however long it takes", () => {
  const visit = { coalesce: "typing:1", session: true };
  let h = commit(initHistory("a"), "ab", { ...visit, now: 0 });
  h = commit(h, "abc", { ...visit, now: 60_000 });
  expect([h.present, h.past]).toEqual(["abc", ["a"]]);
  expect(commit(h, "abcd", { coalesce: "typing:2", session: true, now: 60_100 }).past).toEqual(["a", "abc"]);
});

describe("the colour box beside the words", () => {
  const box = { width: 280, height: 300 }, screen = { width: 1200, height: 800 };
  const covers = (at: any, p: any) => p.left < at.right && p.left + box.width > at.left && p.top < at.bottom && p.top + box.height > at.top;
  it("never lies over the words, and stays on the screen", () => {
    for (const top of [20, 380, 740]) for (const left of [10, 1100]) {
      const at = { left, top, right: left + 90, bottom: top + 20 }, p = placeByWords(at, box, screen);
      expect(covers(at, p)).toBe(false);
      expect(p.left >= 8 && p.top >= 8 && p.left + box.width <= 1192 && p.top + box.height <= 792).toBe(true);
    }
  });
});
