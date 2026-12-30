import { describe, expect, it } from "vitest";
import { climbRange, climbs, missingWords, type ClimbShop } from "./searchClimb";

const shop = (): ClimbShop => ({
  design: { categories: [{ id: "z", name: "Zines", description: "Short books in small runs." }] },
  books: [
    { id: "b1", slug: "the-hound", title: "The Hound", subtitle: "Ian Willms", status: "published", description: "Ten years on the road with one dog.", artistBio: "Ian Willms works in Toronto." },
    { id: "b2", slug: "vegas", title: "Vegas Zine", status: "published", metaTitle: "Las Vegas zine", metaDescription: "A zine made in Las Vegas.", description: "Made in Las Vegas." },
    { id: "b3", slug: "draft", title: "Secret atlas", status: "draft" },
    { id: "b4", slug: "quiet", title: "Quiet atlas", status: "published", seoNoindex: true },
  ],
  pages: [{ id: "p1", slug: "about", title: "About", status: "published", body: "<p>We print in Toronto.</p>" }],
});
type Row = [words: string, path: string, seen?: number, position?: number, was?: number];
const report = (rows: Row[]) => ({
  totals: {} as any, pages: [],
  queries: rows.map(([key, , impressions = 50, position = 9]) => ({ key, clicks: 1, impressions, ctr: 1, position })),
  pageWords: rows.map(([words, path, impressions = 50]) => ({ words, page: `https://www.example.com${path}`, clicks: 1, impressions })),
  queriesBefore: rows.filter(r => r[4]).map(r => ({ key: r[0], clicks: 1, impressions: 9, ctr: 1, position: r[4]! })),
});
const run = (rows: Row[], change: (s: ClimbShop) => void = () => {}) => { const s = shop(); change(s); return climbs(report(rows), s); };
const texts = (c: any) => c.steps.map((s: any) => `${s.done ? "✓" : "○"} ${s.text}`);

describe("missingWords", () => {
  it("names only what the text lacks, neighbours together", () => {
    expect(missingWords("canadian photojournalism book", "A Canadian book")).toEqual(["photojournalism"]);
    expect(missingWords("tree planting photobook", "Cream Show")).toEqual(["tree planting photobook"]);
    expect(missingWords("tree planting photobook", "planting")).toEqual(["tree", "photobook"]);
    expect(missingWords("Books of the sea", "books")).toEqual(["sea"]);
  });
  it("takes plurals, accents and split words as said", () => {
    expect(missingWords("photo book toronto", "Photobooks from Toronto")).toEqual([]);
    expect(missingWords("photobook", "a photo book")).toEqual([]);
    expect(missingWords("montreal zine", "Zines, Montréal")).toEqual([]);
    expect(missingWords("art zine", "party zine")).toEqual(["art"]);
  });
});

describe("Climb higher on Google", () => {
  it("keeps 5th to 20th place, seen enough, most seen first", () => {
    const list = run([["one", "/books/the-hound", 60, 4.4], ["two", "/books/vegas", 60, 4.6], ["three", "/", 90, 20.4], ["four", "/", 90, 20.6], ["five", "/page/about", 9, 9]]);
    expect(list.map(c => [c.words, c.place])).toEqual([["three", 20], ["two", 5]]);
  });
  it("names the missing words and ticks a step once they are there", () => {
    const row: Row = ["photojournalism toronto", "/books/the-hound", 50, 12, 11];
    const [c] = run([row]);
    expect(c).toMatchObject({ moved: -1, done: false, open: { bookId: "b1", tab: "seo" }, page: { name: "The Hound" } });
    expect(texts(c)).toEqual(["○ Add “photojournalism toronto” to its Google title or description", "○ Say it in the book’s description too", "○ Link to it in the text of another book or page"]);
    const [later] = run([row], s => { s.books[0].metaDescription = "Photojournalism from Toronto."; s.books[0].description += " In Toronto."; s.pages[0].body += '<a href="/books/the-hound">The Hound</a>'; });
    expect(texts(later)).toEqual(["✓ Its Google title or description says it", "○ Say “photojournalism” in the book’s description", "✓ Another book or page links to it"]);
    expect(later.open).toEqual({ bookId: "b1", tab: "details" });
  });
  it("does not count a book's link to itself, a draft's link or a longer address", () => {
    const linked = (change: (s: ClimbShop) => void) => run([["hound photos", "/books/the-hound"]], change)[0].steps[2].done;
    expect(linked(s => { s.books[0].description += " /books/the-hound"; })).toBe(false);
    expect(linked(s => { s.books[2].description = "/books/the-hound"; })).toBe(false);
    expect(linked(s => { s.books[1].description = "/books/the-hound-two"; })).toBe(false);
    expect(linked(s => { s.books[1].description = "Kept at /books/the-hound, https://other.example/books/the-hound"; })).toBe(false);
    expect(linked(s => { s.pages[0].body = '<a href="https://other.example/books/the-hound">x</a> /books/the-hound'; })).toBe(false);
    expect(linked(s => { s.pages[0].body = '<a href="https://example.com/books/the-hound/">x</a>'; })).toBe(true);
    expect(linked(s => { s.books[1].description = "See https://www.example.com/books/the-hound."; })).toBe(true);
    expect(linked(s => { s.books[1].description = "With [The Hound](/books/the-hound)"; })).toBe(true);
    for (const visible of [true, false]) expect(linked(s => { s.design.heroPage = { sections: [{ id: "x", visible, link: "/books/the-hound" }] }; })).toBe(visible);
    // A shared block counts only where a section that shows uses it; one that holds itself never loops.
    const sharedBlock = (sections: any[]) => linked(s => { Object.assign(s.design, { sharedBlocks: [{ id: "b", name: "x", block: { id: "b", type: "button", href: "/books/the-hound", children: [{ id: "c", sharedBlockId: "b" }] } }], heroPage: { sections } }); });
    expect(sharedBlock([])).toBe(false);
    for (const visible of [true, false]) expect(sharedBlock([{ id: "x", visible, settings: { blocks: [{ id: "y", sharedBlockId: "b" }] } }])).toBe(visible);
    expect(linked(s => { s.design.menus = { header: [{ id: "m", label: "x", type: "url", value: "/books/the-hound" }] }; })).toBe(true);
  });
  it("reads the home page, shop pages, collections and artists, and opens each in its own place", () => {
    const list = run([["photobook publisher toronto", "/", 90], ["riso printing", "/page/about", 80], ["risograph zines", "/collections/zines", 70], ["ian willms photographer", "/artists/ian-willms", 60]], s => { s.pages[0].showInNav = true; });
    expect(texts(list[0])).toEqual(["○ Add “publisher” to its Google title or description"]);
    expect(texts(list[1])).toEqual(["○ Add “riso printing” to its Google title or description", "○ Say it on the page too", "✓ Another book or page links to it"]);
    expect(texts(list[2])).toEqual(["○ Add “risograph” to its Google title or description", "○ Say it in the collection’s description too"]);
    expect(texts(list[3])).toEqual(["○ Say “photographer” early in the artist’s bio"]);
    expect(list.map(c => c.open)).toEqual([
      { hash: "#designer?t=heroPage&tab=text&words=site" }, { hash: "#designer?t=page%3Aabout&tab=pages" },
      { hash: "#designer?t=collectionPage&c=zines&tab=menus" }, { bookId: "b1", tab: "details" },
    ]);
  });
  it("reads the publisher description before Studio's default one, as the home page does", () => {
    const row: Row = ["photobook publisher toronto", "/"];
    const [c] = run([row], s => { s.about = "Art books from Italy."; });
    expect(texts(c)).toEqual(["○ Add “photobook publisher toronto” to the publisher description"]);
    expect(c.open).toEqual({ hash: "#settings/general/details" });
    const [later] = run([row], s => { s.about = "A photobook publisher in Toronto."; });
    expect(later.done).toBe(true);
    // Words only in Studio's default description never reach Google while the publisher description is filled in.
    expect(run([row], s => { s.about = "Art books."; s.design.copy = { siteDefaultDescription: "A photobook publisher in Toronto." }; })[0].done).toBe(false);
  });
  it("reads a collection's whole description, as its page does", () => {
    const [c] = run([["risograph zines", "/collections/zines"]], s => { s.design.categories[0].description = `${"Short books in small runs. ".repeat(12)}All risograph.`; });
    expect(c.done).toBe(true);
  });
  it("ticks an artist's step from the bio when a long list of books fills the Google description", () => {
    const [c] = run([["ian willms photographer", "/artists/ian-willms"]], s => { s.books[0].title = "The Hound, ".repeat(16); s.books[0].artistBio = "Ian Willms is a photographer in Toronto."; });
    expect(texts(c)).toEqual(["✓ The artist’s page says it"]);
  });
  it("reads a page's words as shoppers see them, sections included", () => {
    const said = (page: any) => run([["riso workshops", "/page/about"]], s => { s.pages[0].body = page.text || "<p>Hello</p>"; delete page.text; s.design["page:about"] = page; })[0].steps[1].done;
    const words = { id: "a", type: "RichTextSection", settings: { body: "<p>Riso workshops</p>" } }, own = { id: "c", type: "PageContentSection", settings: {} };
    expect(said({ sections: [words] })).toBe(true);
    expect(said({ sections: [{ ...words, visible: false }] })).toBe(false);
    const text = "<p>Riso workshops</p>";
    expect(said({ text })).toBe(true);
    expect(said({ text, hidePageBody: true })).toBe(false);
    expect(said({ text, sections: [own] })).toBe(true);
    expect(said({ text, sections: [{ ...own, visible: false }] })).toBe(false);
    expect(said({ text, sections: [{ ...own, settings: { showBody: false } }] })).toBe(false);
  });

  it("counts only links a page shows, and never a page's link to itself", () => {
    const linked = (path: string, change: (s: ClimbShop) => void) => run([["riso printing", path]], change)[0].steps[2].done;
    const body = '<a href="/books/the-hound">x</a>', words = (to: string) => ({ sections: [{ id: "a", type: "RichTextSection", settings: { body: `<a href="${to}">x</a>` } }] });
    for (const hidePageBody of [true, false]) expect(linked("/books/the-hound", s => { s.pages[0].body = body; s.design["page:about"] = { hidePageBody }; })).toBe(!hidePageBody);
    expect(linked("/books/the-hound", s => { s.design["page:about"] = words("/books/the-hound"); })).toBe(true);
    expect(linked("/page/about", s => { s.design["page:about"] = words("/page/about"); })).toBe(false);
    expect(linked("/page/about", s => { s.design.page = words("/page/about"); })).toBe(false);
    expect(linked("/page/about", s => { s.design.page = words("/page/about"); s.pages.push({ id: "p2", slug: "visit", title: "Visit", status: "published" }); })).toBe(true);
  });

  it("counts nothing a shopper can't see yet: sections outside their dates, unused layouts, scheduled books", () => {
    const linked = (change: (s: ClimbShop) => void) => run([["hound photos", "/books/the-hound"]], change)[0].steps[2].done;
    const section = (settings: any) => ({ sections: [{ id: "x", type: "RichTextSection", settings: { body: '<a href="/books/the-hound">x</a>', ...settings } }] });
    for (const [dates, shows] of [[{ showFrom: "2020-01-01T09:00" }, true], [{ showUntil: "2020-01-01T09:00" }, false], [{ showFrom: "2999-01-01T09:00" }, false]] as const) {
      expect(linked(s => { s.design.heroPage = section(dates); })).toBe(shows);
      expect(linked(s => { s.design["page:about"] = section(dates); })).toBe(shows);
    }
    const layouts = (use: (s: ClimbShop) => void) => linked(s => { Object.assign(s.design, { alternateTemplates: { productPage: [{ id: "poetry", name: "Poetry" }], collectionPage: [{ id: "zines", name: "Zines" }] }, "productPage~poetry": section({}), "collectionPage~zines": section({}) }); use(s); });
    expect(layouts(() => {})).toBe(false);
    expect(layouts(s => { s.books[1].templateId = "poetry"; })).toBe(true);
    expect(layouts(s => { s.books[2].templateId = "poetry"; })).toBe(false);
    expect(layouts(s => { s.design.categories[0].templateId = "zines"; })).toBe(true);
    for (const scheduleDate of ["2020-01-01", "2999-01-01"]) expect(linked(s => { Object.assign(s.books[1], { scheduleDate, description: "With [The Hound](/books/the-hound)" }); })).toBe(scheduleDate < "2026");
    expect(run([["hound photos", "/books/the-hound"]], s => { s.books[0].scheduleDate = "2999-01-01"; })).toEqual([]);
  });

  it("counts a footer-only page as linked unless the owner's own footer menu leaves it out", () => {
    const linked = (footer: any[]) => run([["riso printing", "/page/about"]], s => { s.pages[0].showInFooter = true; s.design.menus = { footer }; })[0].steps[2].done;
    expect(linked([])).toBe(true);
    expect(linked([{ id: "m", label: "Shop", type: "home" }])).toBe(false);
    expect(linked([{ id: "m", label: "About", type: "page", value: "about" }])).toBe(true);
  });
  it("leaves out the shop's own name, hidden books and pages that are gone", () => {
    expect(run([["lyricalmyrical toronto", "/"], ["lyrical myrical", "/"], ["lyrical myrical books", "/"], ["secret atlas", "/books/draft"], ["quiet atlas", "/books/quiet"], ["old page", "/page/gone"], ["bag", "/cart"]])).toEqual([]);
  });
  it("uses the next page Google showed when the first can't be changed", () => {
    const r = report([["las vegas trip", "/books/gone", 60]]);
    r.pageWords.push({ words: "las vegas trip", page: "https://example.com/books/vegas", clicks: 0, impressions: 20 });
    expect(climbs(r, shop())[0].page.name).toBe("Vegas Zine");
  });
  it("shows each page once first, and finished ones last", () => {
    const list = run([["hound dog", "/books/the-hound", 90], ["hound road", "/books/the-hound", 80], ["las vegas zine", "/books/vegas", 70], ["riso", "/page/about", 40]], s => { s.pages[0].body += '<a href="/books/vegas">x</a>'; });
    expect(list.map(c => c.words)).toEqual(["hound dog", "riso", "hound road", "las vegas zine"]);
    expect(list[3].done).toBe(true);
  });
  it("never asks a page to say near me", () => {
    expect(texts(run([["photobooks near me", "/"]])[0])).toEqual(["✓ Its Google title or description says it"]);
  });
  it("says nothing until Google names the page for each search", () => {
    expect(climbs({ ...report([["one", "/"]]), pageWords: undefined }, shop())).toEqual([]);
  });
  it("compares two whole stretches of 90 days that end three days back", () => {
    expect(climbRange(Date.parse("2026-12-30T12:00:00Z"))).toEqual({ startDate: "2026-09-29", endDate: "2026-12-27", prevStartDate: "2026-07-01", prevEndDate: "2026-09-28" });
  });
});
