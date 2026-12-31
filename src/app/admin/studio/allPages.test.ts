import { describe, expect, it } from "vitest";
import { allPages } from "./allPages";

const templates = [
  { id: "productPage", label: "Product page" }, { id: "page404", label: "404" }, { id: "heroPage", label: "Home" },
  { id: "storefront", label: "Catalog / Shop" }, { id: "page", label: "Custom pages" }, { id: "page~about", label: "About", pageSlug: "about" },
];
const options = [
  // Book pages are picked by book.
  ...templates.filter(t => t.id !== "productPage").map(t => ({ id: t.id, label: t.label, templateId: t.id })),
  { id: "book:a", label: "First book", templateId: "productPage", productSlug: "a" },
  { id: "book:b", label: "Second book", templateId: "productPage", productSlug: "b" },
] as any[];
const read = (draft: any, live: any, pages: any[] = [{ slug: "about", title: "About us", status: "published" }]) =>
  allPages({ templates, options, pages, draft, live, productSlug: "b" });
const status = (groups: ReturnType<typeof read>, id: string) => groups.flatMap(g => g.cards).find(c => c.id === id)?.status;

describe("All pages", () => {
  it("shows every page once, in the order a shopper meets them", () => {
    const groups = read({}, {});
    expect(groups.map(g => [g.id, g.cards.map(c => c.label)])).toEqual([
      ["shop", ["Home page", "Shop page", "Book page"]], ["pages", ["About us"]], ["after", ["Page not found"]],
    ]);
    expect(groups[0].cards[2].option.id).toBe("book:b");
  });
  it("says what is waiting to be published, and where", () => {
    expect(status(read({ page404: { smallPageLayout: "large" } }, {}), "page404")).toBe("changed");
    expect(status(read({ page404: { smallPageLayout: "large" } }, {}), "productPage")).toBe("live");
    expect(status(read({ primaryColor: "red" }, {}), "productPage")).toBe("look");
    expect(status(read({}, {}, [{ slug: "about", status: "draft" }]), "page~about")).toBe("hidden");
  });
});
