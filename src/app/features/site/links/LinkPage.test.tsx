// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cardBooks } from "./linkCards";

const data = vi.hoisted(() => ({ now: {} as any }));
vi.mock("../useSiteData", () => ({ useSiteData: () => data.now }));
vi.mock("../../../lib/linkPageTap", () => ({ countLinkVisit: vi.fn(), countLinkTap: vi.fn() }));
vi.mock("../../../CurrencyContext", () => ({ useCurrency: () => ({ formatBookPrice: (b: any) => `$${b.retailPrice}` }) }));
import LinkPage from "./LinkPage";
import { countLinkVisit } from "../../../lib/linkPageTap";

const book = (id: string, more = {}) => ({ id, slug: id, title: id, status: "published", retailPrice: 20, stockLevel: 5, photos: [], ...more });
const books = [book("a"), book("b", { stockLevel: 0 }), book("c"), book("d"), book("e"), book("f")];
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let root: Root, el: HTMLElement;
const open = async (linkPage: any, more = {}) => {
  data.now = { settings: { design: {}, linkPage }, books, pages: [{ slug: "about", status: "published" }], loading: false, fresh: true, loadError: false, ...more };
  el = document.createElement("div");
  document.body.appendChild(el);
  root = createRoot(el);
  await act(async () => root.render(
    <MemoryRouter initialEntries={["/links"]}>
      <Routes><Route path="/links" element={<LinkPage />} /><Route path="/" element={<p>Home page</p>} /></Routes>
    </MemoryRouter>,
  ));
};
beforeEach(() => vi.clearAllMocks());
afterEach(async () => { await act(async () => root?.unmount()); el?.remove(); });

it("sends a visitor home while it is off, and counts nobody", async () => {
  await open({ on: false, cards: [{ id: "link-1", kind: "link", title: "Shop", to: "/" }] });
  expect(el.textContent).toBe("Home page");
  expect(countLinkVisit).not.toHaveBeenCalled();
});

it("waits for the shop's latest answer before sending anyone away", async () => {
  await open(undefined, { fresh: false });
  expect(el.textContent).not.toContain("Home page");
});

it("shows today's cards only, and nothing that leads nowhere", async () => {
  await open({ on: true, cards: [
    { id: "top-1", kind: "top", title: "Over", to: "/page/about", until: "2020-01-01" },
    { id: "products-1", kind: "products" },
    { id: "link-1", kind: "link", title: "About us", to: "/page/about" },
    { id: "link-2", kind: "link", title: "Deleted page", to: "/page/gone" },
    { id: "link-3", kind: "link", title: "Hidden", to: "/", off: true },
    { id: "link-4", kind: "link", title: "Sold out", to: "/books/b" },
  ] });
  expect(countLinkVisit).toHaveBeenCalled();
  expect([...el.querySelectorAll("a")].find(a => /About us/.test(a.textContent!))?.getAttribute("href")).toBe("/page/about");
  for (const no of ["Over", "Deleted page", "Hidden", "Sold out"]) expect(el.textContent).not.toContain(no);
  expect([...document.querySelectorAll("[data-book]")].map(n => n.getAttribute("data-book"))).toEqual(["a", "c", "d", "e"]);
});

it("never leaves an empty page", async () => {
  await open({ on: true, cards: [] });
  expect(document.querySelector(".fm-lp-links a")?.getAttribute("href")).toBe("/");
});

it("a sold-out book makes room for the next; picked books keep their order", () => {
  expect(cardBooks({ items: [] }, books, "a").map(b => b.id)).toEqual(["c", "d", "e", "f"]);
  expect(cardBooks({ items: ["e", "b", "gone", "a"] }, books).map(b => b.id)).toEqual(["e", "a"]);
});
