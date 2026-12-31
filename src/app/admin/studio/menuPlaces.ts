// Which links in the website's two menus lead to a page, category or book. Read by the page editor, by the panels of a menu
// link and by the admin's Design page, so all of them agree with the lists in "Header and menu" and "Footer". Pure.
import { getCopy } from "../../features/site/storeCopy";
import type { MenuAddress } from "../../lib/studioLocation";
import { menuRows, pieceShown, type MenuRow } from "./headerPanel";
import { footerGroupRows, footerPieceShown, type FooterLinkRow } from "./footerPanel";

export type MenuAt = "top" | "bottom";
/** One link of a menu. `key` opens it in the panel; `to` is the address it leads to. */
export type MenuPlace = { at: MenuAt; key: string; label: string; to: string; /** Its whole menu is hidden on the website for now. */ off?: true };
type Shop = { design: any; settings?: any; pages: any[] };

export const MENU_NAMES: Record<MenuAt, string> = { top: "Menu at the top", bottom: "Links at the bottom" };

/** Two addresses of one page compare as one: no ending, no last slash. Capitals stay: a book without an address of its own is found by its id. */
export const plainAddress = (to: string): string => String(to || "").trim().replace(/[?#].*$/, "").replace(/\/+$/, "") || "/";

/** Every link of both menus, in order. A hidden menu keeps its links, marked `off`: they come back when it is shown again. */
export function menuPlaces({ design, settings, pages }: Shop): MenuPlace[] {
  const off = { top: !pieceShown(design, "links"), bottom: !footerPieceShown(design, settings, "links") };
  const walk = (at: MenuAt, rows: (MenuRow | FooterLinkRow)[]): MenuPlace[] => rows.flatMap((r) => [
    { at, key: "key" in r ? r.key : r.id, label: r.label, to: r.to, ...(off[at] ? { off: true as const } : {}) }, ...walk(at, r.children)]);
  return [
    ...walk("top", menuRows(design, pages, getCopy(design, "navShopLabel"))),
    ...walk("bottom", footerGroupRows(design, settings, pages).flatMap((g) => g.links)),
  ];
}

export const linksTo = (places: MenuPlace[], to: string): MenuPlace[] => places.filter((p) => p.to.startsWith("/") && plainAddress(p.to) === plainAddress(to));

/** Where a page's link shows, in the few words its row has room for. */
export function menuWords(links: MenuPlace[]): string {
  const top = links.some((l) => l.at === "top" && !l.off), bottom = links.some((l) => l.at === "bottom" && !l.off);
  return top && bottom ? "In header & footer" : top ? "In the header" : bottom ? "In the footer" : "Not in menus";
}

/** What a link of a menu leads to, so its panel can open that. */
export type LeadsTo = { kind: "page" | "category"; slug: string } | { kind: "book"; slug: string; id: string } | { kind: "own"; templateId: string };
const OWN: Record<string, string> = { "/": "heroPage", "/collections/all": "storefront", "/artists": "artistsPage", "/trade": "tradePage", "/track": "trackingPage", "/wishlist": "wishlistPage", "/links": "linkPage", "/account": "accountPage" };
export function leadsTo(to: string, shop: { pages: any[]; categories: string[]; bookId: (slug: string) => string | undefined }): LeadsTo | null {
  if (!to.startsWith("/") || to.startsWith("//")) return null;
  const path = plainAddress(to);
  if (/^\/\?/.test(to)) return { kind: "own", templateId: "storefront" };
  if (OWN[path]) return { kind: "own", templateId: OWN[path] };
  const [, area, slug] = path.match(/^\/(page|collections|books)\/([^/]+)$/) || [];
  if (!slug) return null;
  if (area === "page") return shop.pages.some((p) => p?.slug === slug) ? { kind: "page", slug } : null;
  if (area === "collections") return shop.categories.includes(slug) ? { kind: "category", slug } : null;
  const id = shop.bookId(slug);
  return id ? { kind: "book", slug, id } : null;
}

/** The Design page's two rows: each menu with its first few links by name. Pages still being written are not in them yet. */
export function menuRowsFor(shop: Shop): { at: MenuAt; name: string; links: string; to: { leftTab: "sections"; menu: MenuAddress } }[] {
  const places = menuPlaces({ ...shop, pages: shop.pages.filter((p) => p?.status === "published") });
  return (["top", "bottom"] as const).map((at) => {
    const names = [...new Set(places.filter((p) => p.at === at).map((p) => p.label).filter(Boolean))], off = places.some((p) => p.at === at && p.off);
    return { at, name: MENU_NAMES[at], to: { leftTab: "sections" as const, menu: at },
      links: off ? "Hidden on your website" : names.length > 4 ? `${names.slice(0, 4).join(", ")} and ${names.length - 4} more` : names.join(", ") || "No links yet" };
  });
}
