// @vitest-environment jsdom
// The layouts of an artist's page and the list of artists (Studio › Artist page, All artists): each keeps every piece, and
// nothing chosen draws the page as it always was.
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";

vi.mock("../../../lib/firebase", () => ({ db: {}, auth: {} }));
const { ArtistContent } = await import("./ArtistPage");
const { ArtistsDirectoryContent } = await import("./ArtistsDirectoryPage");
const { CurrencyProvider } = await import("../../CurrencyContext");
const { artistLayout, gridSteps } = await import("./artistLayouts");

const BOOKS = [{ id: "a", slug: "the-hound", title: "The Hound", retailPrice: 60, photos: [{ url: "https://img.example/hound.jpg", altText: "A red book" }] }, { id: "b", slug: "second-dog", title: "Second Dog", retailPrice: 40 }];
const ARTIST = { slug: "ian", name: "Ian Willms", bio: "Ian is a photographer from Toronto. More words follow.", links: [{ name: "Site", url: "https://ian.example" }], books: BOOKS } as any;
const draw = (el: any) => renderToStaticMarkup(h(MemoryRouter, null, h(CurrencyProvider, null, el)));
const one = (design: any, artist = ARTIST) => draw(h(ArtistContent, { design, artist, bookPath: (b: any) => `/books/${b.slug}` }));
const all = (design: any) => draw(h(ArtistsDirectoryContent, { design, artists: [ARTIST] } as any));
const regions = (html: string) => [...new Set([...html.matchAll(/data-store-region="(\w+)"/g)].map(m => m[1]))].sort();

it("every artist page layout keeps the words, links and books; one h1", () => {
  const usual = one({});
  expect(regions(usual).length).toBeGreaterThan(5);
  for (const id of ["cover", "beside", "books"]) {
    const html = one({ artistPageLayout: id });
    expect(regions(html).filter(r => r !== "artistCover"), id).toEqual(regions(usual));
    expect(html.match(/<h1/g), id).toHaveLength(1);
    for (const text of ["from Toronto", "ian.example", "/books/the-hound", "/books/second-dog"]) expect(html, `${id} ${text}`).toContain(text);
  }
  expect(one({ artistPageLayout: "nonsense" })).toBe(usual);
  const first = one({ artistPageLayout: "books" });
  expect(first.indexOf('data-store-region="artistBooks"')).toBeLessThan(first.indexOf('data-store-region="artistBio"'));
});

it("the big cover needs a photo; without one the ordinary page is drawn", () => {
  expect(regions(one({ artistPageLayout: "cover" }))).toContain("artistCover");
  const bare = { ...ARTIST, books: [BOOKS[1]] };
  expect(artistLayout({ artistPageLayout: "cover" }, bare)).toBe("");
  expect(one({ artistPageLayout: "cover" }, bare)).toBe(one({}, bare));
});

it("every layout of the list of artists links each artist by name and names their books", () => {
  for (const id of ["", "rows", "names"]) {
    const html = all({ artistsPageLayout: id });
    for (const text of ['href="/artists/ian"', "Ian Willms", "The Hound", "Second Dog"]) expect(html, `${id} ${text}`).toContain(text);
  }
  expect(all({ artistsPageLayout: "rows" })).toContain("from Toronto");
});

it("the photo sizes follow the number of books in a row", () => {
  expect(gridSteps({}, 4).map(s => s.cols)).toEqual([2, 3, 4]);
  expect(gridSteps({ regions: { artistBooksColumns: 6, artistBooksMobileColumns: 1 } }, 4).map(s => s.cols)).toEqual([1, 6, 6]);
});
