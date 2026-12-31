import { describe, expect, it } from "vitest";
import { askedGroups } from "./StudioSearch.tsx";
import { ANSWER_IDS } from "./studioAnswers";
import { buildStudioIndex } from "./studioSearch";
import { STYLE_GROUPS } from "./styleSchema";
import { EXTRA_STYLE_CATEGORIES } from "./settingsMap";
import { SECTION_REGISTRY } from "../ThemeEditorExtensions";
import { COPY_SCHEMA } from "../../features/site/storeCopySchema";

const index = buildStudioIndex({
  styleGroups: [...STYLE_GROUPS, ...Object.entries(EXTRA_STYLE_CATEGORIES).map(([id, c]) => ({ id, title: c.title, hint: c.blurb, fields: [] }))],
  copySchema: COPY_SCHEMA, templates: [{ id: "heroPage", label: "Home" }], pages: [], sectionsByTemplate: {}, sectionLabel: t => t,
});
const find = (q: string) => askedGroups(index, q, SECTION_REGISTRY);

describe("Find, asked in an owner's own words", () => {
  it.each([
    ["video", "Video"], ["add a video", "Video"], ["youtube", "Video"], ["google map", "Map"], ["questions", "FAQ"], ["testimonials", "Testimonials"], ["slider", "Slideshow"],
    ["montage", "Photomontage"], ["mailing list", "Newsletter"], ["staff picks", "Staff Notes Table"],
  ])("“%s” offers to add %s to the page", (q, part) => {
    expect(find(q).find(g => g.title === "Add to this page")?.entries.map(e => e.title), q).toContain(part);
  });
  it.each([
    ["text too small", "Base text size"], ["how do I change the text size", "Base text size"], ["line spacing", "Line height"], ["square photos", "Image shape (proportions)"], ["covers cut off", "Image shape (proportions)"],
    ["number of books in a row", "Columns (desktop)"], ["books per row", "Columns (desktop)"], ["add a page", "Add a new page (About, Journal…)"], ["about page", "Pages"], ["undo", "Undo"],
    ["delete a section", "Delete, move or duplicate a section"], ["hide prices", "Show the price on book cards"], ["round buttons", "Corner radius"], ["too much space", "Space between sections (0 = none)"],
    ["make text bold", "Body weight"], ["tiktok", "TikTok URL"], ["remove menu item", "Header & footer links"],
  ])("“%s” finds %s first", (q, title) => { const g = find(q)[0]; expect(`${g?.title}: ${g?.entries[0]?.title}`).toBe(`Most likely: ${title}`); });
  it("offers a section only when that is what was asked, and never lists an answer twice", () => {
    for (const q of ["change logo", "hide prices", "about page", "publish"]) expect(find(q).some(g => g.title === "Add to this page"), q).toBe(false);
    for (const q of ["text too small", "undo"]) { const ids = find(q).flatMap(g => g.entries.map(e => e.id)); expect(new Set(ids).size).toBe(ids.length); }
    expect(find("> undo").some(g => g.title === "Most likely")).toBe(false);
  });
  it("names only settings and places that exist", () => {
    const all = new Set(index.map(e => e.id));
    expect(ANSWER_IDS.filter(id => !all.has(id))).toEqual([]);
  });
});
