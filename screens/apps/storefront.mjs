// The shop as a shopper sees it, on the same made-up books as the practice admin.
import fs from "node:fs";
import path from "node:path";
import { LOOK, PRACTICE } from "./shared.mjs";

// Every address the shop answers, read from App.tsx.
const pages = ({ root }) => [...fs.readFileSync(path.join(root, "src/app/App.tsx"), "utf8").matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]).filter((p) => p !== "/admin/*");
// An address for each route that has a gap in it, on the made-up records.
const FILL = { "/books/:slug": "books/salt-road", "/artists/:slug": "artists/m-okafor", "/collections/:slug": "collections/books", "/page/:slug": "page/about", "/account/*": "account", "*": "no-such-page", "/": "" };

export default {
  ...PRACTICE, name: "storefront", pages,
  papers: { mail: ["functions"], mailSkip: ["functions/assistantTasks.js"], print: ["src/app", "src/styles"], printSkip: ["src/app/admin/"] },
  dirs: ["src/app"],
  look: { ...LOOK, skip: ["src/app/admin/"] },
  parts: ["src/app/components/ui/"],
  once: ["StoreHeader", "StoreFooter", "SiteHeader", "SiteFooter"],
  skip: [],
  // The cookie question is answered "no", so it doesn't sit over every screen.
  init: "localStorage.clear(); sessionStorage.clear(); if (!location.search.includes('ask-cookies')) localStorage.setItem('lm:cookie-consent', JSON.stringify({ necessary: true, analytics: false, marketing: false, timestamp: Date.now() }));"
    // `?bag=1` puts a book in the bag, so the bag and checkout can be seen full.
    + "if (location.search.includes('bag=1')) localStorage.setItem('fm_cart', JSON.stringify([{ id: 'winter-ledger', title: 'Winter Ledger', price: 31.5, retailPrice: 31.5, quantity: 1 }]));",
  // The empty checkout has no header.
  ready: "header, main",
  where: () => location.pathname.slice(1) || "home",
  address: (s) => `${s.page === "home" ? "" : s.page}${s.query ? `?${s.query}` : ""}`,
  async starts() {
    const all = pages({ root: process.cwd() }).map((p) => ({ page: (FILL[p] ?? p.slice(1)) || "home" }));
    // The question shoppers get about cookies, on its own.
    return [...all, { page: "home", query: "ask-cookies=1", shallow: true }, { page: "books/glass-orchard", shallow: true }, { page: "cart", query: "bag=1" }, { page: "checkout", query: "bag=1" }];
  },
};
