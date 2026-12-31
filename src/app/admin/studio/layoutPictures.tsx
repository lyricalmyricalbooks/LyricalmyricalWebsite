// The layouts of the website's built-in parts as small pictures: the header, the footer, the shop page, the book page and the
// pages of pieces. The panels and the right-click menu show the same ones, and what each writes stays in the part's own file.
import type { ReactNode } from "react";
import { headerLayout } from "../../features/site/headerLayout";
import { shopPageLayout } from "../../features/site/shopPage";
import { BOOK_LAYOUTS, bookLayout, bookLook, isBookSurface, pickBookLayout } from "./bookPanel";
import { FOOTER_TILES, footerTile, pickFooterTile } from "./footerPanel";
import { HEADER_TILES, headerLook, headerTile, pickHeaderTile, type HeaderTile } from "./headerPanel";
import { isShopSurface, SHOP_LAYOUTS, shopLook } from "./shopPanel";
import { choose, chosen, pageLook, smallPage } from "./smallPages";
import { writeDesignValue } from "../../features/site/designModel";

export const HeaderPicture = ({ id, design }: { id: HeaderTile; design: any }) =>
  <span className="studio-header-art" data-art={id || (headerLayout({ ...headerLook(design), headerLayout: "" }) === "classic" ? "now" : "bar")} aria-hidden="true"><i /><i /><i /><b /></span>;
export const FooterPicture = ({ art }: { art: string }) => <span className="studio-footer-art" data-art={art} aria-hidden="true"><b /><i /><i /><i /><i /></span>;
export const ShopPicture = ({ art }: { art: string }) => <span className="studio-shop-art" data-art={art} aria-hidden="true"><i /><i /><i /></span>;
export const BookPicture = ({ id }: { id: string }) => <span className="studio-book-art" data-art={id} aria-hidden="true"><i /><b><i /><i /><i /></b></span>;
export const PagePicture = ({ surface, id }: { surface: string; id: string }) =>
  <span className="studio-page-art" data-art={`${smallPage(surface)?.layout.own ? "small" : surface}-${id || "usual"}`} aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>;

/** Header layouts that write the whole menu down when they are picked: they wait until the pages in it are known. */
export const WRITES_MENU: string[] = ["name", "own"];
export type LayoutPick = { id: string; label: string; on: boolean; art: ReactNode; /** The named step to undo. */ step: string; /** Writes the menu, so the pages the owner wrote have to be there first. */ needsPages?: boolean; write: (design: any) => any };
/** Every layout of the part a right click landed on: the header's, the footer's, or the page's own. */
export function layoutPicks(part: "header" | "footer" | "page", design: any, surface: string, pages: any[], cover = ""): { title: string; picks: LayoutPick[] } | null {
  if (part === "header") {
    const now = headerTile(design);
    return { title: "Header layout", picks: HEADER_TILES.map(t => ({ id: t.id || "now", label: t.label, on: now === t.id, art: <HeaderPicture id={t.id} design={design} />, step: `Header layout: ${t.label}`, needsPages: [t.id, now].some(x => WRITES_MENU.includes(x)), write: d => pickHeaderTile(d, t.id, pages) })) };
  }
  if (part === "footer") {
    const now = footerTile(design);
    return { title: "Footer layout", picks: FOOTER_TILES.map(t => ({ id: t.art, label: t.label, on: now === t.id, art: <FooterPicture art={t.art} />, step: `Footer layout: ${t.label}`, write: d => pickFooterTile(d, t.id) })) };
  }
  if (isShopSurface(surface)) {
    const now = shopPageLayout(shopLook(design, surface !== "storefront"));
    return { title: "Shop page layout", picks: SHOP_LAYOUTS.map(l => ({ id: l.art, label: l.label, on: now === l.id, art: <ShopPicture art={l.art} />, step: `Books: ${l.label}`, write: d => writeDesignValue(d, "shopPageLayout", l.id || undefined, "all") })) };
  }
  if (isBookSurface(surface)) {
    const now = bookLayout(bookLook(design, surface));
    return { title: "Book page layout", picks: BOOK_LAYOUTS.map(l => ({ id: l.id, label: l.label, on: now === l.id, art: <BookPicture id={l.id} />, step: `Book page: ${l.label}`, write: d => pickBookLayout(d, surface, l.id) })) };
  }
  const page = smallPage(surface);
  if (!page) return null;
  const now = chosen(pageLook(design, surface), page.layout);
  return { title: "Page layout", picks: page.layout.options.map(l => ({ id: l.id || "usual", label: l.label, on: now === l.id, art: <PagePicture surface={surface} id={l.id} />, step: `${page.title}: ${l.label}`, write: d => choose(d, page.layout, l.id, surface, cover) })) };
}
