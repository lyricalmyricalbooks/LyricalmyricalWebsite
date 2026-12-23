import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { PAGE_LAYOUTS } from "../features/site/pageLayouts";
import { CurrentPageContext, PageContentSection } from "./SectionComponents";

const page = { title: "Open call", body: '<p>First words.</p><p><img src="https://cdn.test/a.jpg" alt="Poster"></p><h2>Rules</h2><p>Be kind.</p>' };
const draw = (settings: any, p: any = page) =>
  renderToStaticMarkup(<MemoryRouter><CurrentPageContext.Provider value={p}><PageContentSection settings={settings} /></CurrentPageContext.Provider></MemoryRouter>);
const count = (html: string, bit: string) => html.split(bit).length - 1;
const extras = { layoutIntro: "Hello", layoutButtonText: "Send", layoutButtonUrl: "/page/contact", items: [{ id: "f1", label: "Fee", value: "Free" }, { id: "f2", label: "Old", value: "x", hidden: true }] };

describe("page layouts", () => {
  it("draws a page with no layout chosen as before, with nothing extra", () => {
    const html = draw({ showTitle: true, showBody: true });
    expect(html).not.toMatch(/class="pl-|data-page-layout|id="page-text/);
    expect(html).toContain(page.body);
    expect(draw({ showTitle: true, showBody: true, pageLayout: "classic", items: [] })).toBe(html);
  });

  it.each(PAGE_LAYOUTS.map((l) => l.id))("%s shows one title, every word, the picture once, and the extras", (id) => {
    const html = draw({ pageLayout: id, showTitle: true, showBody: true, ...extras });
    expect(count(html, "<h1")).toBe(1);
    expect(count(html, "<img")).toBe(1);
    for (const words of ["First words.", "Rules", "Be kind.", "Hello", "Send", "Fee", "Free"]) expect(count(html, `>${words}<`), words).toBe(1);
    expect(html).not.toContain("Old");
    expect(html).toContain('href="/page/contact"');
  });

  it("closes up instead of showing an empty frame to shoppers when a page has no picture", () => {
    const html = draw({ pageLayout: "poster" }, { title: "About", body: "<p>Words</p>" });
    expect(html).toContain("data-bare");
    expect(html).not.toContain("pl-picture");
  });

  it("sends a button without a link to the page's text, and draws none when there is no text to go to", () => {
    const html = draw({ pageLayout: "big", layoutButtonText: "Read" });
    const id = html.match(/href="#([^"]+)"/)![1];
    expect(count(html, `id="${id}"`)).toBe(1);
    expect(draw({ pageLayout: "big", layoutButtonText: "Read", showBody: false })).not.toContain("pl-btn");
  });
});
