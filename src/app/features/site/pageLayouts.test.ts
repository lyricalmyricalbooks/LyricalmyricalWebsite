import { describe, expect, it } from "vitest";
import { indexRows, leadPicture, longestWord, pageFieldShows, pageLayout } from "./pageLayouts";

describe("pageLayout", () => {
  it("is Classic when nothing (or something unknown) is chosen", () => {
    expect(pageLayout(undefined).id).toBe("classic");
    expect(pageLayout({ pageLayout: "nope" }).id).toBe("classic");
    expect(pageLayout({ pageLayout: "poster" }).id).toBe("poster");
  });
  it("shows only the settings the layout uses", () => {
    expect(pageFieldShows("layoutImage", {})).toBe(false);
    expect(pageFieldShows("layoutImage", { pageLayout: "wide" })).toBe(true);
    expect(pageFieldShows("layoutImageSide", { pageLayout: "wide" })).toBe(false);
    expect(pageFieldShows("titleSize", { pageLayout: "big" })).toBe(false);
    expect(pageFieldShows("titleSize", {})).toBe(true);
    expect(pageFieldShows("layoutIntro", {})).toBe(true);
    expect([pageFieldShows("textWidthPx", { pageLayout: "columns" }), pageFieldShows("textWidthPx", { pageLayout: "notes" }), pageFieldShows("showRule", { pageLayout: "notes" }), pageFieldShows("showRule", {})]).toEqual([false, true, false, true]);
  });
  it("measures the longest word", () => {
    expect(longestWord("Open call - Collective book #2")).toBe(10);
    expect(longestWord("")).toBe(1);
  });
});

describe("leadPicture", () => {
  it("takes the first picture out of the text with the paragraph it leaves empty", () => {
    const r = leadPicture('<p>One</p><p><a href="/x"><img src="a.jpg?x=1&amp;y=2" alt="A &amp; B"></a><br></p><p>Two</p>');
    expect(r).toEqual({ src: "a.jpg?x=1&y=2", alt: "A & B", body: "<p>One</p><p>Two</p>" });
  });
  it("keeps words that share the picture's paragraph", () => {
    expect(leadPicture('<p>Hi <img src="a.jpg"> there</p>').body).toBe("<p>Hi  there</p>");
  });
  it("uses the chosen picture, and removes it from the text only when it is there", () => {
    const body = '<p><img src="a.jpg"></p><p><img src="b.jpg"></p>';
    expect(leadPicture(body, "b.jpg")).toMatchObject({ src: "b.jpg", body: '<p><img src="a.jpg"></p>' });
    expect(leadPicture(body, "c.jpg")).toMatchObject({ src: "c.jpg", body });
  });
  it("has nothing to show on a page without pictures", () => {
    expect(leadPicture("<p>Hi</p>")).toEqual({ src: "", alt: "", body: "<p>Hi</p>" });
  });
});

describe("indexRows", () => {
  it("makes a row of each H2 and drops lines and blank paragraphs at the edges", () => {
    const r = indexRows('<p>Lead</p><hr><h2 class="ql-align-center">A</h2><p><br></p><p>one</p><h3>sub</h3><p>x<br>y</p><hr><h2>B</h2><p>two</p>');
    expect(r.lead).toBe("<p>Lead</p>");
    expect(r.rows).toEqual([
      { heading: '<h2 class="ql-align-center">A</h2>', body: "<p>one</p><h3>sub</h3><p>x<br>y</p>" },
      { heading: "<h2>B</h2>", body: "<p>two</p>" },
    ]);
  });
  it("falls back to H3, skips empty headings and headings inside other elements", () => {
    expect(indexRows("<h2><br></h2><h3>A</h3><p>1</p>").rows).toHaveLength(1);
    expect(indexRows("<blockquote><h2>Quoted</h2></blockquote><p>1</p>")).toEqual({ lead: "<blockquote><h2>Quoted</h2></blockquote><p>1</p>", rows: [] });
  });
  it("loses no text", () => {
    const html = "<p>a</p><h2>b</h2><ul><li>c</li></ul><h2>d</h2>";
    const r = indexRows(html);
    expect(r.lead + r.rows.map((x) => x.heading + x.body).join("")).toBe(html);
  });
});
