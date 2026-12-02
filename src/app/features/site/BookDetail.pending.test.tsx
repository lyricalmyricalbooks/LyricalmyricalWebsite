// @vitest-environment jsdom
// A book missing from the browser's cached catalog may just be newer than the cache: the product page
// must show Loading (and not mark itself noindex) until the fresh catalog read, like PageView does.
import { act, createElement as h } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

const site = vi.hoisted(() => ({ data: {} as any, seo: [] as any[] }));
vi.mock("./useSiteData", () => ({ useSiteData: () => site.data, useLiveDesign: () => site.data.settings?.design || {} }));
vi.mock("../../CartContext", async (orig) => ({ ...(await orig() as any), useCart: () => ({ addToCart: () => true, setIsCartOpen: () => {}, cartCount: 0, cart: [] }) }));
vi.mock("../../../lib/firebase", () => ({ db: {}, auth: {} }));
vi.mock("../../lib/seo", () => ({ useSEO: (meta: any) => { site.seo.push(meta); } }));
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
const { keepPrerenderedPage, endPrerenderedHandoff } = await import("../../lib/prerenderedPage");

const design = { copy: { bookLoading: "Loading-copy", bookNotFound: "Missing-copy", notFoundTitle: "Missing-title" } };
let root: Root | null = null;
afterEach(async () => { if (root) await act(async () => root!.unmount()); root = null; endPrerenderedHandoff(); });

async function open(state: { books: any[]; loading: boolean; fresh: boolean; loadError?: boolean }) {
  site.seo = [];
  site.data = { settings: { design, policies: {}, info: {} }, pages: [], ...state };
  const el = document.createElement("div");
  root = createRoot(el);
  await act(async () => {
    root!.render(h(MemoryRouter, { initialEntries: ["/books/brand-new"] }, h(CurrencyProvider, null, h(Routes, null, h(Route, { path: "/books/:slug", element: h(BookDetail) })))));
  });
  return el;
}

describe("product page before the fresh catalog read", () => {
  it("shows Loading, not 'not found', and stays indexable while the cached catalog lacks the book", async () => {
    const el = await open({ books: [], loading: false, fresh: false });
    expect(el.textContent).toContain("Loading-copy");
    expect(el.textContent).not.toContain("Missing-copy");
    expect(site.seo.at(-1)?.noindex).toBe(false);
  });

  it("shows 'not found' with noindex once the fresh read confirms the book is missing", async () => {
    const el = await open({ books: [], loading: false, fresh: true });
    expect(el.textContent).toContain("Missing-copy");
    // Titled like every other missing page, with no canonical address (seo.ts `notFound`).
    expect(site.seo.at(-1)).toMatchObject({ noindex: true, notFound: true, title: "Missing-title" });
    // Screen readers hear the message as the page's main heading.
    const heading = el.querySelector('[role="heading"]');
    expect(heading?.getAttribute("aria-level")).toBe("1");
    expect(heading?.textContent).toBe("Missing-copy");
    // Inside the shop header and footer like the other missing pages, with the message as the main landmark.
    expect(el.querySelector('[data-store-chrome="page404"] main')?.textContent).toContain("Missing-copy");
  });

  it("renders a cached book straight away without waiting for the fresh read", async () => {
    const el = await open({ books: [{ id: "b1", slug: "brand-new", title: "Brand New Book", status: "published", stockLevel: 2, retailPrice: 20 }], loading: false, fresh: false });
    expect(el.textContent).toContain("Brand New Book");
    expect(el.textContent).not.toContain("Loading-copy");
  });
});

describe("landing on a server-rendered book page", () => {
  function landWithPrerender() {
    window.history.replaceState(null, "", "/books/brand-new");
    const served = document.createElement("div");
    served.innerHTML = '<main><h1>The Served Book</h1></main>';
    keepPrerenderedPage(served);
  }

  it("keeps the served page and its head tags while the shop data is still loading (no empty page for Google)", async () => {
    landWithPrerender();
    const el = await open({ books: [], loading: true, fresh: false });
    expect(el.textContent).toContain("The Served Book");
    expect(el.textContent).not.toContain("Loading-copy");
    expect(site.seo.at(-1)?.keep).toBe(true);
  });

  it("still shows 'not found' once the fresh read confirms the book is missing", async () => {
    landWithPrerender();
    const el = await open({ books: [], loading: false, fresh: true });
    expect(el.textContent).toContain("Missing-copy");
    expect(site.seo.at(-1)?.keep).toBe(false);
  });

  it("keeps the served page and its head tags if the live catalog read fails (prevents Soft 404)", async () => {
    landWithPrerender();
    const el = await open({ books: [], loading: false, fresh: false, loadError: true });
    expect(el.textContent).toContain("The Served Book");
    expect(site.seo.at(-1)?.keep).toBe(true);
  });
});
