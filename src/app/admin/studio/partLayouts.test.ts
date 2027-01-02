// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { SECTION_REGISTRY, getSectionMeta } from "../ThemeEditorExtensions";
import { layoutNow, leftWaiting, partLayouts, withLayout } from "./partLayouts";
import { readySection } from "./readySection";
import type { Section } from "./studioModel";

const reg = SECTION_REGISTRY as any[];
const part = (type: string, settings: Record<string, any>): Section => ({ id: "p1", type, visible: true, settings });
const swap = (s: Section, id: string, options = {}) => withLayout(s, id, partLayouts(reg, s), options);

describe("another layout for a part", () => {
  it("offers every layout that holds the same things, and none that changes which books show", () => {
    const ids = partLayouts(reg, part("ImageWithTextSection", {})).map(d => d.id);
    expect(ids).toEqual(expect.arrayContaining(["ImageWithTextSection", "ImageWithTextSection~words-left", "PhotoOpeningSection~pair", "ColourBandSection~photo", "HeroSection", "TextContentSection"]));
    expect(partLayouts(reg, part("HeroSection", {})).map(d => d.id)).toEqual(ids);
    expect(partLayouts(reg, part("ProductShowcaseGridSection", {}))).toEqual([]);
    expect(partLayouts(reg, part("PageContentSection", {}))).toEqual([]);
    expect(partLayouts(reg, part("TeamSection", {})).map(d => d.id)).toEqual(["TeamSection", "TeamSection~round", "TeamSection~rows"]);
  });
  it("knows every ready design as the layout it is", () => {
    for (const meta of reg) for (const d of partLayouts(reg, readySection(meta.type)).filter(x => x.type === meta.type)) expect(layoutNow(readySection(d.id), partLayouts(reg, readySection(meta.type))), d.id).toBe(d.id);
  });
  it("moves words, photo, crop, phone photo, link and word sizes under the new layout's names", () => {
    const before = part("ImageWithTextSection", { eyebrow: "New", title: "Hello", body: "Words", ctaText: "See it", ctaUrl: "/books/a", imageUrl: "a.jpg", imageUrl__focalX: 20, imageUrl__phone: "b.jpg", imageUrl__phone__focalY: 70, imageAlt: "A book", layout: "text-left", bgColor: "#fff", paddingTop: 40, wordStyles: { body: { size: "L" } } });
    const banner = swap(before, "ImageBannerSection");
    expect(banner).toMatchObject({ id: "p1", type: "ImageBannerSection", settings: { title: "Hello", body: "Words", imageUrl: "a.jpg", imageUrl__focalX: 20, mobileImageUrl: "b.jpg", mobileImageUrl__focalY: 70, imageAlt: "A book", bgColor: "#fff", paddingTop: 40, secondaryCtaText: "" } });
    const hero = swap(banner, "HeroSection");
    expect(hero.settings).toMatchObject({ subtitle: "Words", imageUrl: "a.jpg", imageUrl__phone: "b.jpg", ctaUrl: "/books/a", wordStyles: { subtitle: { size: "L" } } });
    expect(hero.settings.mobileImageUrl).toBeUndefined();
    const back = swap(hero, "ImageWithTextSection~words-left");
    expect(back.settings).toMatchObject(before.settings);
  });
  it("keeps the look of words a layout has no place for apart from the ones it shows", () => {
    const wordStyles = { subtitle: { size: "S" }, content: { size: "L" } };
    const text = part("TextContentSection", { title: "T", subtitle: "Sub", content: "<p>Words</p>", wordStyles }), hero = swap(text, "HeroSection");
    expect(hero.settings.wordStyles).toEqual({ subtitle: { size: "L" } });
    expect(swap(hero, "TextContentSection").settings.wordStyles).toEqual(wordStyles);
  });
  it("keeps what has no place, says so, and brings it back", () => {
    const photo = part("PhotoOpeningSection", { layout: "tall", height: "tall", title: "T", body: "B", imageUrl: "a.jpg", imageUrl__focalX: 10, imageAlt: "x", secondText: "More", secondUrl: "/m" });
    const words = swap(photo, "BigIntroSection");
    expect(leftWaiting(photo, words)).toBe("photo");
    expect(JSON.stringify(words.settings)).not.toContain("a.jpg");
    const edited = { ...words, settings: { ...words.settings, title: "Changed", secondText: "" } };
    const back = swap(edited, "PhotoOpeningSection");
    expect(back.settings).toMatchObject({ title: "Changed", secondText: "", imageUrl: "a.jpg", imageUrl__focalX: 10, imageAlt: "x" });
    expect(leftWaiting(edited, back)).toBe("");
  });
  it("brings a layout's own settings back with it", () => {
    const banner = part("ImageBannerSection", { ...getSectionMeta("ImageBannerSection")!.defaults, height: "full", overlayOpacity: 0.7, accentColor: "#123456" });
    const band = swap(banner, "ColourBandSection~photo");
    expect(band.settings).toMatchObject({ layout: "photo", quote: "" });
    expect(band.settings.height).toBeUndefined();
    expect(swap(band, "ImageBannerSection").settings).toMatchObject({ height: "full", overlayOpacity: 0.7, accentColor: "#123456" });
  });
  it("changes between two layouts of one kind without touching the rest", () => {
    const team = part("TeamSection", { ...getSectionMeta("TeamSection")!.defaults, columns: 4, align: "right" });
    const round = swap(team, "TeamSection~round");
    expect(round.settings).toMatchObject({ columns: 4, photoShape: "round", align: "center" });
    expect(swap(round, "TeamSection").settings).toEqual(team.settings);
  });
  it("turns formatted words into plain ones and back, bold and links included", () => {
    const html = "<p>Made by <b>hand</b> &amp; sent <a href=\"/x\">fast</a>.</p><p>Second</p>";
    const text = part("TextContentSection", { title: "T", content: html });
    const intro = swap(text, "BigIntroSection");
    expect(intro.settings.body).toBe("Made by hand & sent fast.\n\nSecond");
    const banner = swap(intro, "ImageBannerSection");
    expect(swap(banner, "TextContentSection").settings.content).toBe(html);
    const typed = { ...banner, settings: { ...banner.settings, body: "a < b\nc" } };
    expect(swap(typed, "TextContentSection").settings.content).toBe("<p>a &lt; b<br>c</p>");
  });
  it("makes a story of text without adding words, and keeps a story's own through plain text", () => {
    const text = part("RichTextSection", { html: "<p>Real</p>" });
    for (const id of ["StorySection", "StorySection~quote", "StorySection~notes"]) expect(swap(text, id).settings, id).toMatchObject({ title: "", quote: "", notes: "", html: "<p>Real</p>" });
    const words = { title: "Ours", quote: "Said", notes: "Aside", html: "<p>Real</p>" }, story = part("StorySection", { ...words, layout: "quote" }), plain = swap(story, "RichTextSection");
    expect(leftWaiting(story, plain)).toContain("heading");
    expect(swap(plain, "StorySection").settings).toMatchObject({ ...words, layout: "columns" });
  });
  it("moves a list row by row, and keeps what a row has no place for on the row", () => {
    const faq = part("FAQSection", { title: "Q", items: [{ id: "1", question: "Ship?", answer: "Yes" }, { id: "2", question: "Hidden", answer: "x", hidden: true }] });
    const rows = swap(faq, "CollapsibleSection");
    expect(rows.settings.items).toMatchObject([{ id: "1", heading: "Ship?", content: "<p>Yes</p>" }, { id: "2", hidden: true }]);
    expect(swap(rows, "FAQSection").settings.items).toMatchObject(faq.settings.items);
    const collage = part("ImageCollageSection", { title: "", items: Array.from({ length: 6 }, (_, i) => ({ id: `${i}`, imageUrl: `${i}.jpg`, alt: "", caption: `c${i}` })) });
    const grid = swap(collage, "GallerySection");
    expect(leftWaiting(collage, grid)).toBe("captions");
    expect(swap(grid, "ImageCollageSection").settings.items).toMatchObject(collage.settings.items);
    const eight = { ...grid, settings: { ...grid.settings, items: [...grid.settings.items, { id: "7", imageUrl: "7.jpg" }, { id: "8", imageUrl: "8.jpg" }] } };
    expect(leftWaiting(eight, swap(eight, "ImageCollageSection~strip"))).toBe("last 2 photos");
  });
  it("copies a linked block's words, since the link belongs to the other kind", () => {
    const quotes = part("PraiseQuotesSection", { title: "P", items: [{ id: "a", sharedBlockId: "s1" }] });
    const shared = [{ id: "s1", name: "One", sectionType: "PraiseQuotesSection", block: { id: "z", quote: "Good", source: "Ann", publication: "The Star" }, updatedAt: "" }] as any;
    const row = swap(quotes, "TestimonialsSection", { shared }).settings.items[0];
    expect(row).toMatchObject({ id: "a", quote: "Good", author: "Ann", role: "The Star" });
    expect(row.sharedBlockId).toBeUndefined();
  });
  it("starts a photo layout with the shop's own photo only where there is none", () => {
    const photos = [{ url: "book.jpg", alt: "Book" }, { url: "two.jpg", alt: "Two" }];
    const intro = part("BigIntroSection", { title: "T" });
    expect(swap(intro, "PhotoOpeningSection~pair", { photos }).settings).toMatchObject({ imageUrl: "book.jpg", secondImageUrl: "two.jpg", secondImageAlt: "Two" });
    expect(swap(intro, "ColourBandSection", { photos }).settings.imageUrl).toBe("");
  });
});
