// @vitest-environment jsdom
// A book page draws the same with no layout picked as with "Photo on the left", and every layout keeps the photo, the title and
// Add to bag (Studio › a book's page › Photos and buying).
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BOOK_LAYOUTS, pickBookLayout } from "../../admin/studio/bookPanel";

const site = vi.hoisted(() => ({ data: {} as any }));
vi.mock("./useSiteData", () => ({ useSiteData: () => site.data, useLiveDesign: () => site.data.settings?.design || {} }));
vi.mock("../../CartContext", async (orig) => ({ ...(await orig() as any), useCart: () => ({ addToCart: () => true, setIsCartOpen: () => {}, cartCount: 0, cart: [] }) }));
vi.mock("../../../lib/firebase", () => ({ db: {}, auth: {} }));
vi.mock("../../lib/reviews", () => ({ reviewsApi: { listApproved: async () => [], summary: async () => null } }));
vi.mock("../../lib/commerce", () => ({ funnelApi: new Proxy({}, { get: () => () => {} }) }));
vi.mock("../../components/sectionRender", () => ({ TemplateSections: () => null, GlobalSections: () => null, SectionList: () => null }));
vi.mock("./RecentlyViewedRow", () => ({ default: () => null }));
vi.mock("./ReviewsSection", () => ({ default: () => null }));
vi.mock("./StoreHeader", () => ({ StoreHeader: () => null }));
vi.mock("./StoreFooter", () => ({ StoreFooter: () => null }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(globalThis as any).fetch = () => Promise.reject(new Error("offline"));

const { default: BookDetail } = await import("./BookDetail");
const { CurrencyProvider } = await import("../../CurrencyContext");
let root: Root | null = null;
afterEach(async () => { if (root) await act(async () => root!.unmount()); root = null; });

const book = { id: "b1", slug: "hound", title: "The Hound", price: 75, stock: 4, category: "Books", photos: [1, 2, 3].map(n => ({ url: `https://img.example/${n}.jpg` })) };
async function draw(design: any) {
  site.data = { settings: { design, policies: {}, info: {} }, pages: [], books: [book], loading: false, fresh: true };
  const el = document.createElement("div");
  root = createRoot(el);
  await act(async () => { root!.render(h(MemoryRouter, { initialEntries: ["/books/hound"] }, h(CurrencyProvider, null, h(Routes, null, h(Route, { path: "/books/:slug", element: h(BookDetail) }))))); });
  return el;
}
const pictures = (el: Element) => [...el.querySelectorAll("[data-pdp-piece=photos] img")].map(i => i.getAttribute("src")).filter(s => s?.startsWith("https://img.example/"));

describe("book page layouts", () => {
  it("each keeps the photo, the title and Add to bag", async () => {
    for (const l of BOOK_LAYOUTS) {
      const el = await draw(pickBookLayout({}, "productPage", l.id));
      expect(pictures(el).length, l.id).toBeGreaterThan(0);
      expect(el.querySelector('[data-pdp-piece="heading"]')?.textContent, l.id).toContain("The Hound");
      expect(el.querySelector('[data-pdp-piece="buy"] button'), l.id).toBeTruthy();
      await act(async () => root!.unmount()); root = null;
    }
  });
  it("Photos in a column shows every photo at once", async () => {
    expect(new Set(pictures(await draw(pickBookLayout({}, "productPage", "column")))).size).toBe(3);
  });
  it("Big photo on top puts everything in one column on a computer; the others keep two", async () => {
    const one = (el: Element) => el.innerHTML.includes("lg:!grid-cols-1");
    expect(one(await draw(pickBookLayout({}, "productPage", "top")))).toBe(true);
    await act(async () => root!.unmount()); root = null;
    expect(one(await draw({}))).toBe(false);
  });
});
