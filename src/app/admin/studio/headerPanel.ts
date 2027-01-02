// "Header and menu" as one part of the website (31 December 2026; first built for the Colophon
// designer): the layouts, the pieces in it, and the menu links as one list. Pure: what the panel shows and what each choice writes. The panel itself
// is StudioHeaderPart.tsx; the storefront side is headerPieces.ts, headerLayout.ts and navItems.ts (features/site).
import { designEqual } from "../../features/site/designEqual";
import { accountsEnabled } from "../../features/site/customerAccounts";
import { isSurfaceKey, layerDesign, writeDesignValue } from "../../features/site/designModel";
import { withThemeDefaults } from "../../features/site/themeDefaults";
import { headerSearchLook, storefrontCategories, type HeaderSearchLook } from "../../features/site/headerPieces";
import { chosenHeaderLayout, headerLayout, headerShape, type HeaderLayout } from "../../features/site/headerLayout";
import { HEADER_SPOTS, headerPlaces, movePiece, placesLike, spotOf, type HeaderPlaces, type HeaderSpot, type PlacedPiece } from "../../features/site/headerPlaces";
import { catName, childCategories, menuKey, oneListItems, pageKey, referenceNavCategories, shopLinkMode, splitNavigation, type NavItem, type NavLinkOverride } from "../../features/site/navItems";
import { resolveLogoPosition } from "../../features/site/selectors";
import { newMenuItem, resolveHref, type MenuItem } from "../../features/site/storeMenu";

type Writes = Record<string, any>;
const all = (design: any, writes: Writes) => Object.entries(writes).reduce((d, [key, value]) => writeDesignValue(d, key, value, "all"), design);

/** The header is the shop pages' own on every page, so the panel reads the same layers the storefront does. */
export const headerLook = (design: any): any => withThemeDefaults(layerDesign(design, design?.storefront));

// ── Layouts ──────────────────────────────────────────────────────────────────────────────────────
export const HEADER_TILES = [
  { id: "", label: "Your header now" },
  { id: "bar", label: "One bar" }, { id: "middle", label: "Logo in the middle" }, { id: "rows", label: "Two rows" },
  { id: "name", label: "Big name" }, { id: "button", label: "Menu button" }, { id: "side", label: "Side menu" },
  { id: "giant", label: "Edge to edge" }, { id: "boxes", label: "Boxes" }, { id: "islands", label: "Islands" }, { id: "dock", label: "Bottom bar" },
  { id: "tabs", label: "Tabs" }, { id: "notice", label: "Noticeboard" },
  { id: "own", label: "Your own" },
] as const;
export type HeaderTile = (typeof HEADER_TILES)[number]["id"];
const TILE_OF: Record<HeaderLayout, HeaderTile> = { modern: "bar", shelf: "bar", split: "middle", centered: "rows", market: "rows", classic: "name", minimal: "button", rail: "side", own: "own", giant: "giant", boxes: "boxes", islands: "islands", dock: "dock", tabs: "tabs", notice: "notice" };
const LAYOUT_OF: Record<Exclude<HeaderTile, "">, HeaderLayout> = { bar: "modern", middle: "split", rows: "centered", name: "classic", button: "minimal", side: "rail", own: "own", giant: "giant", boxes: "boxes", islands: "islands", dock: "dock", tabs: "tabs", notice: "notice" };

const logoSide = (design: any) => resolveLogoPosition(design?.storefront, [design?.heroPage, design]);
/** The picture that is picked: "" while the website still has the header it had before layouts (headerLayout.ts). */
export function headerTile(design: any): HeaderTile {
  if (!chosenHeaderLayout(headerLook(design))) return "";
  const layout = headerLayout(headerLook(design));
  if (layout === "modern" && headerLook(design).navPlacement === "below") return "rows";
  return layout === "modern" && logoSide(design) === "center" ? "middle" : TILE_OF[layout];
}
/** What a layout may set beside itself, and how the menu is kept. "Your header now" puts these back as they were before the
 *  first layout was tried; a menu changed since then stays as the owner made it. */
const BESIDE = ["logoPosition", "navPlacement", "navAroundLogo", "headerSearch", "showAnnouncement", "navShopLink"] as const;
const MENU = ["navOneList", "navOrder", "navLinkOverrides", "secondaryNavKeys"] as const;
const surfaces = (design: any) => ["", ...Object.keys(design || {}).filter(isSurfaceKey)];
const pick = (from: any, keys: readonly string[]) => Object.fromEntries(keys.filter(k => from?.[k] !== undefined).map(k => [k, from[k]]));
const without = (from: any, keys: readonly string[]) => Object.fromEntries(Object.entries(from || {}).filter(([k]) => !keys.includes(k)));
const besides = (design: any) => Object.fromEntries(surfaces(design).map(id => [id || "all", pick(id ? design[id] : design, BESIDE)]).filter(([, v]) => Object.keys(v as any).length)) as Record<string, any>;
/** `from` is the design as it was, `next` the one its first layout made: what was there, and what the layout wrote. */
const remember = (from: any, next: any): any => ({ ...next, headerBefore: { beside: besides(from), wrote: besides(next), menu: { was: pick(from, MENU), made: pick(next, MENU) } } });
/** A further layout writes too. What still is as the last one left it counts as written by a layout; the rest is the owner's. */
function rememberMore(from: any, next: any): any {
  const before = next.headerBefore;
  if (!before) return next;
  const was = besides(from), now = besides(next), wrote: Record<string, any> = {};
  for (const id of new Set([...Object.keys(before.wrote || {}), ...Object.keys(was), ...Object.keys(now)])) {
    const kept = Object.fromEntries(BESIDE.map(k => [k, designEqual(was[id]?.[k], before.wrote?.[id]?.[k]) ? now[id]?.[k] : before.wrote?.[id]?.[k]]).filter(([, v]) => v !== undefined));
    if (Object.keys(kept).length) wrote[id] = kept;
  }
  const menu = designEqual(pick(from, MENU), before.menu?.made) ? { ...before.menu, made: pick(next, MENU) } : before.menu;
  return { ...next, headerBefore: { ...before, wrote, menu } };
}
function asBefore(design: any): any {
  const before = design.headerBefore, next = all(without(design, ["headerBefore"]), { headerLayout: undefined });
  if (!before) return next;
  const { menu, beside = {}, wrote = {} } = before, untouched = !!menu && designEqual(pick(next, MENU), menu.made), now = besides(next);
  // Only what a layout wrote goes back: an announcement the owner hid meanwhile stays hidden.
  const mine = (id: string) => BESIDE.filter(k => (untouched || k !== "navShopLink") && designEqual(now[id]?.[k], wrote[id]?.[k]));
  const base = untouched ? { ...without(next, MENU), ...menu.was } : next;
  return surfaces(base).reduce((d, id) => {
    const keys = mine(id || "all");
    return id ? { ...d, [id]: { ...without(d[id], keys), ...pick(beside[id], keys) } } : { ...without(d, keys), ...pick(beside.all, keys) };
  }, base);
}

/** Where the logo and links go in each layout, as its drawing shows; whatever already fits stays as it was. */
function placed(design: any, tile: HeaderTile): Record<string, any> {
  const look = headerLook(design), side = logoSide(design);
  return {
    ...(tile === "bar" && side === "center" ? { logoPosition: "left" } : {}),
    ...((tile === "name" || tile === "button") && side !== "center" ? { logoPosition: "center" } : {}),
    ...(tile === "bar" && look.navPlacement === "below" ? { navPlacement: "auto" } : {}),
    ...(tile === "middle" && look.navAroundLogo === true ? { navAroundLogo: false } : {}),
  };
}

/** The bar above the header shows unless switched off; the big-name header starts without one (StoreHeader.tsx). */
export const announcementOn = (design: any): boolean => { const look = headerLook(design); return look.showAnnouncement ?? headerLayout(look) !== "classic"; };

/** Another layout with the same pieces: what a layout would switch by itself (the announcement, how search shows) stays as it was. */
export function pickHeaderTile(from: any, tile: HeaderTile, pages: any[]): any {
  const was = headerTile(from);
  if (was === tile) return from;
  if (!tile) return asBefore(from);
  const bigName = headerLayout(headerLook(from)) === "classic";
  // The big-name header had its own way of picking links: moving to or from it keeps the menu as it is now.
  // Your own draws one list of links, so the old "Header menu" beside the links joins it.
  const design = tile === "name" || tile === "own" || bigName ? arrangedNav(from, pages) : from;
  const search = headerSearchLook(headerLook(design)), bar = announcementOn(design);
  let next = all(design, { headerLayout: LAYOUT_OF[tile], ...placed(design, tile) });
  // It starts from the header as it is, so nothing moves until the owner moves it; coming back finds their own places.
  if (tile === "own" && !design.headerPlaces) next = { ...next, headerPlaces: placesLike(headerLook(design), logoSide(design)) };
  if (headerSearchLook(headerLook(next)) !== search) next = all(next, { headerSearch: search });
  if (announcementOn(next) !== bar) next = all(next, { showAnnouncement: bar });
  return was ? rememberMore(from, next) : remember(from, next);
}

/** The choices a layout has of its own, under the drawings. */
export const tileShape = (design: any) => headerShape(headerLayout(headerLook(design)));

// ── Your own: what sits left, in the middle, on the right and in a row below ──────────────────────
export const SPOT_NAMES: Record<HeaderSpot, string> = { left: "Left", middle: "Middle", right: "Right", below: "Row below" };
export const placedName = (id: PlacedPiece): string => PIECE_NAMES[id];
/** The pieces the header draws now, spot by spot: the board of "Your own". */
export function shownPlaces(design: any): HeaderPlaces {
  const places = headerPlaces(headerLook(design));
  return Object.fromEntries(HEADER_SPOTS.map(s => [s, places[s].filter(id => pieceShown(design, id))])) as HeaderPlaces;
}
export const pieceSpot = (design: any, id: HeaderPieceId): HeaderSpot | null => (headerTile(design) !== "own" || id === "announcement" ? null : spotOf(headerPlaces(headerLook(design)), id));
/** One piece to another spot, before another piece or at the end; the pieces that don't show keep their places. */
export const placePiece = (design: any, id: PlacedPiece, spot: HeaderSpot, before?: PlacedPiece | null): any =>
  ({ ...design, headerPlaces: movePiece(headerPlaces(headerLook(design)), id, spot, before) });

// ── Pieces ───────────────────────────────────────────────────────────────────────────────────────
export type HeaderPieceId = "announcement" | "logo" | "links" | "search" | "bag" | "button" | "account" | "saved" | "currency" | "theme" | "social";
export type HeaderPieceRow = { id: HeaderPieceId; name: string; value: string; hidden: boolean; eye: boolean; /** Added from "Add a piece", so it can be taken out again. */ optional?: boolean };

export const PIECE_NAMES: Record<HeaderPieceId, string> = {
  announcement: "Announcement", logo: "Logo", links: "Menu links", search: "Search", bag: "Bag", button: "Button",
  account: "Account", saved: "Saved items", currency: "Currency", theme: "Light and dark", social: "Social icons",
};
/** The switch behind each piece: `on` is the value that shows it. */
const SWITCH: Partial<Record<HeaderPieceId, { key: string; on: any; off: any }>> = {
  announcement: { key: "showAnnouncement", on: true, off: false }, links: { key: "hideMenuLinks", on: undefined, off: true },
  search: { key: "hideHeaderSearch", on: false, off: true }, bag: { key: "hideCartButton", on: false, off: true },
  button: { key: "showHeaderButton", on: true, off: undefined },
  account: { key: "hideHeaderAccount", on: false, off: true }, saved: { key: "hideHeaderWishlist", on: false, off: true },
  currency: { key: "hideCurrencySelector", on: false, off: true }, theme: { key: "hideThemeToggle", on: false, off: true }, social: { key: "showSocialInHeader", on: true, off: undefined },
};
export function pieceShown(design: any, id: HeaderPieceId): boolean {
  const look = headerLook(design);
  if (id === "announcement") return announcementOn(design);
  if (id === "account" && !accountsEnabled(design)) return false;
  const s = SWITCH[id];
  if (!s) return true;
  return s.on === true ? look[s.key] === true : look[s.key] !== true;
}

export function togglePiece(design: any, id: HeaderPieceId, show: boolean): any {
  const s = SWITCH[id];
  if (!s) return design;
  let next = all(design, { [s.key]: show ? s.on : s.off });
  if (id === "account" && show && !accountsEnabled(next)) next = all(next, { customerAccounts: true });
  return next;
}

const OPTIONAL: HeaderPieceId[] = ["button", "account", "saved", "currency", "theme", "social"];
const clip = (text: string) => text.replace(/\s+/g, " ").trim();
const SEARCH_WORDS: Record<HeaderSearchLook, string> = { word: "Word", icon: "Icon", box: "Box" };

/** What is in the header now, in the order it is listed: the everyday five, then whatever the owner added. */
export function headerPieces(design: any, settings: any, links: number): HeaderPieceRow[] {
  const look = headerLook(design);
  const message = (Array.isArray(look.announcements) ? look.announcements : []).map((m: any) => m?.text).find(Boolean) || look.announcementText || settings?.announcements?.[0]?.message || "";
  const row = (id: HeaderPieceId, value: string, eye = true): HeaderPieceRow => { const hidden = !pieceShown(design, id); return { id, name: PIECE_NAMES[id], value: hidden ? "Hidden" : value, hidden, eye }; };
  return [
    row("announcement", clip(String(message)) || "No words yet"), row("logo", look.logoUrl ? "Picture" : "Your name", false),
    row("links", `${links} link${links === 1 ? "" : "s"}`), row("search", SEARCH_WORDS[headerSearchLook(look)]),
    row("bag", headerLayout(look) === "classic" ? "With the total" : look.headerActionsAsWords === true ? "Word" : "Button", false),
    ...OPTIONAL.filter(id => pieceShown(design, id)).map(id => ({ ...row(id, ""), eye: false, optional: true })),
  ];
}

/** The pieces "Add a piece" offers: the ones that aren't in the header. */
export const addablePieces = (design: any): HeaderPieceId[] =>
  OPTIONAL.filter(id => !pieceShown(design, id));

/** Search as a word, an icon or a box; the bag as a word or a button. Each leaves the other as it is. */
export const setSearchLook = (design: any, look: HeaderSearchLook) => all(design, { headerSearch: look });
export function setBagLook(design: any, words: boolean): any {
  const search = headerSearchLook(headerLook(design));
  const next = all(design, { headerActionsAsWords: words });
  return headerSearchLook(headerLook(next)) === search ? next : all(next, { headerSearch: search });
}

// ── Menu links ───────────────────────────────────────────────────────────────────────────────────
const cats = (design: any): any[] => storefrontCategories(design?.categories).map((c, i) => (typeof c === "string" ? { id: `cat-${i}`, name: c, description: "", showInNav: true } : c));
export const withoutKey = (o: any, key: string) => { const { [key]: _gone, ...rest } = o || {}; return rest; };
const tidy = (o: Record<string, NavLinkOverride>) => { const kept = Object.entries(o).filter(([, v]) => v && (v.label || v.hidden || v.phoneOnly || v.photos || v.image)); return kept.length ? Object.fromEntries(kept) : undefined; };

/**
 * The design with its menu as one list. Until the owner changes a link the header draws the automatic menu plus the old
 * "Header menu" beside it; the first change writes down what is showing, in the order it shows, and hides the rest.
 */
export function arrangedNav(design: any, pages: any[]): any {
  if (design?.navOneList === true) return design;
  const look = headerLook(design), categories = cats(design);
  const classic = headerLayout(look) === "classic";
  const mode = shopLinkMode(look);
  const everything = oneListItems({ ...look, navShopLink: "off", navLinkOverrides: undefined }, categories, pages, "");
  // The big-name header drew the categories first, in their own order, then the pages.
  if (classic) {
    const rank = (i: NavItem) => (i.kind === "category" ? categories.findIndex(c => `cat:${c.id}` === i.key) : categories.length + (i.kind === "own" ? 1 : 0));
    everything.sort((a, b) => rank(a) - rank(b));
  }
  const shownCats = classic ? new Set(referenceNavCategories(categories, look).map((c: any) => `cat:${c.id}`)) : null;
  const overrides: Record<string, NavLinkOverride> = {};
  if (shownCats) for (const item of everything) if (item.kind === "category" && !shownCats.has(item.key)) overrides[item.key] = { hidden: true };
  const next: any = {
    // The small row keeps following the pages by itself until the owner picks a row for one of them.
    ...design, navOneList: true,
    navOrder: [...(mode === "off" || classic ? [] : ["shop"]), ...everything.filter(i => i.kind !== "own").map(i => i.key), ...everything.filter(i => i.kind === "own").map(i => i.key)],
  };
  if (Object.keys(overrides).length) next.navLinkOverrides = overrides;
  // The big-name header never drew the Shop link, so it isn't part of what the owner sees.
  return classic && mode !== "off" ? all(next, { navShopLink: "off" }) : next;
}

export type MenuRow = { key: string; label: string; kind: string; /** The address it leads to. */ to: string; /** Its own small row under the header. */ small?: boolean; children: MenuRow[] };
/** Where a link goes, in a word or two. */
export const linkKind = (item: MenuItem): string => {
  const to = resolveHref(item);
  if (to === "#" || (item.type !== "home" && !String(item.value || "").trim())) return "Nowhere yet";
  if (/^https?:/i.test(to)) return "Another website";
  if (/^(mailto:|tel:)/i.test(to)) return "Contact";
  return to === "/" ? "Home page" : to.startsWith("/page/") ? "Page" : to === "/collections/all" || to.startsWith("/?") ? "Shop page" : to.startsWith("/collections/") ? "Category" : to.startsWith("/books/") ? "Book" : "Page";
};
const ownRow = (item: MenuItem): MenuRow => ({ key: menuKey(item), label: item.label, kind: linkKind(item), to: resolveHref(item), children: (item.children || []).map(ownRow) });

/** The links the menu shows, as rows: what the panel lists before and after the first change. */
const catTo = (name: string) => resolveHref({ id: "", label: "", type: "collection", value: name });
export function menuRows(design: any, pages: any[], shopLabel: string): MenuRow[] {
  const nav = arrangedNav(design, pages), look = headerLook(nav);
  const items = oneListItems(look, cats(nav), pages, shopLabel, { phone: true });
  const small = new Set(splitNavigation(items, look).secondary.map(i => i.key));
  const catRow = (c: any): MenuRow => ({ key: `cat:${c.id}`, label: c.navLabel || c.name, kind: "Category", to: catTo(c.name), children: [] });
  return items.map((i: NavItem): MenuRow => i.kind === "own" ? ownRow(i.item)
    : { key: i.key, label: i.label, kind: i.kind === "link" ? "Shop page" : i.kind === "page" ? "Page" : "Category", to: i.kind === "link" ? i.to : i.kind === "page" ? `/page/${i.page?.slug}` : catTo(catName(i.category)), small: small.has(i.key) || undefined, children: i.kind === "page" ? [] : i.children.map(catRow) });
}
export const findRow = (rows: MenuRow[], key: string): MenuRow | undefined => { for (const r of rows) { const hit = r.key === key ? r : findRow(r.children, key); if (hit) return hit; } return undefined; };

const mapOwn = (items: MenuItem[], key: string, fn: (item: MenuItem) => MenuItem | null): MenuItem[] => items.flatMap(item => {
  if (menuKey(item) === key) { const next = fn(item); return next ? [next] : []; }
  return [item.children ? { ...item, children: mapOwn(item.children, key, fn) } : item];
});
export const findOwn = (items: MenuItem[] | undefined, key: string): MenuItem | undefined => { for (const i of items || []) { const hit = menuKey(i) === key ? i : findOwn(i.children, key); if (hit) return hit; } return undefined; };
const withMenu = (design: any, header: MenuItem[]) => ({ ...design, menus: { ...(design.menus || {}), header } });

export function editOwnLink(design: any, pages: any[], key: string, patch: Partial<MenuItem>): any {
  const d = arrangedNav(design, pages);
  return withMenu(d, mapOwn(d.menus?.header || [], key, item => {
    const next: any = { ...item, ...patch };
    for (const k of ["featuredImage", "featuredTitle", "featuredLink", "mega", "photos", "image"]) if (!next[k]) delete next[k];
    return next;
  }));
}

/** Another word for a page or a category in the menu (its own name stays); empty = its own name again. */
export function nameLink(design: any, pages: any[], key: string, label: string): any {
  const d = arrangedNav(design, pages);
  return writeDesignValue(d, "navLinkOverrides", tidy({ ...(d.navLinkOverrides || {}), [key]: { ...(d.navLinkOverrides?.[key] || {}), label } }), "all");
}
/** How the links under a link open: a list, wide columns (the owner's own links) or photo cards. */
export type MenuOpens = "list" | "columns" | "photos";
export const opensAs = (design: any, key: string): MenuOpens => {
  const own = key.startsWith("menu:") ? findOwn(design?.menus?.header, key) : undefined;
  return (own ? own.photos : design?.navLinkOverrides?.[key]?.photos) === true ? "photos" : own?.mega === true ? "columns" : "list";
};
const override = (design: any, pages: any[], key: string, patch: NavLinkOverride): any => {
  const d = arrangedNav(design, pages), next: any = { ...(d.navLinkOverrides?.[key] || {}), ...patch };
  for (const k of Object.keys(next)) if (!next[k]) delete next[k];
  return writeDesignValue(d, "navLinkOverrides", tidy({ ...(d.navLinkOverrides || {}), [key]: next }), "all");
};
/** A link kept for the full phone menu, so the row on a computer stays short. */
export const phoneOnlyLink = (design: any, key: string): boolean => design?.navLinkOverrides?.[key]?.phoneOnly === true;
export const setPhoneOnly = (design: any, pages: any[], key: string, on: boolean): any => override(design, pages, key, { phoneOnly: on });
export const setOpensAs = (design: any, pages: any[], key: string, opens: MenuOpens): any => (key.startsWith("menu:")
  ? editOwnLink(design, pages, key, { mega: opens === "columns", photos: opens === "photos" }) : override(design, pages, key, { photos: opens === "photos" }));
/** A link's own picture on its photo card; empty = its category's or book's photo again. */
export const setLinkPicture = (design: any, pages: any[], key: string, image: string): any =>
  (key.startsWith("menu:") ? editOwnLink(design, pages, key, { image }) : override(design, pages, key, { image }));
export const linkPicture = (design: any, key: string): string => (key.startsWith("menu:") ? findOwn(design?.menus?.header, key)?.image : design?.navLinkOverrides?.[key]?.image) || "";
function rowAbove(list: MenuRow[], key: string, over: MenuRow | null = null): MenuRow | null | undefined {
  for (const r of list) { if (r.key === key) return over; const hit = rowAbove(r.children, key, r); if (hit !== undefined) return hit; }
  return undefined;
}
/** The link a link sits under, when that one opens as photo cards. */
export function photoParent(design: any, rows: MenuRow[], key: string): MenuRow | null {
  const up = rowAbove(rows, key);
  return up && opensAs(design, up.key) === "photos" ? up : null;
}
const hide = (d: any, keys: string[], hidden: boolean) => writeDesignValue(d, "navLinkOverrides", tidy({
  ...(d.navLinkOverrides || {}), ...Object.fromEntries(keys.map(k => [k, { ...(d.navLinkOverrides?.[k] || {}), hidden: hidden || undefined }])),
}), "all");

/** Takes a link out of the menu. A page or category stays where it is and can be put back with "Add a link". */
export function removeLink(design: any, pages: any[], key: string): any {
  const d = arrangedNav(design, pages);
  if (key === "shop") return all(d, { navShopLink: "off" });
  if (key.startsWith("menu:")) return { ...withMenu(d, mapOwn(d.menus?.header || [], key, () => null)), navOrder: (d.navOrder || []).filter((k: string) => k !== key) };
  return hide(d, [key], true);
}

const reorderIn = <T,>(list: T[], id: (x: T) => string, order: string[]): T[] => {
  const moved = order.map(k => list.find(x => id(x) === k)).filter(Boolean) as T[];
  let n = 0;
  return list.map(x => (order.includes(id(x)) ? moved[n++] : x));
};
/** Moves links among their neighbours: the whole bar (`parent` null), or the links under one of them. */
export function reorderLinks(design: any, pages: any[], parent: string | null, order: string[]): any {
  const d = arrangedNav(design, pages);
  if (parent === null) return { ...d, navOrder: [...order, ...(d.navOrder || []).filter((k: string) => !order.includes(k))] };
  if (parent.startsWith("menu:")) return withMenu(d, mapOwn(d.menus?.header || [], parent, item => ({ ...item, children: reorderIn(item.children || [], menuKey, order) })));
  return { ...d, categories: reorderIn(cats(d), (c: any) => `cat:${c.id}`, order) };
}

const topCategories = (d: any, pages: any[]): string[] => oneListItems({ ...headerLook(d), navShopLink: "off" }, cats(d), pages, "", { hidden: true }).filter(i => i.kind === "category").map(i => i.key);
/** What sits under Shop: the categories, or nothing (they leave the menu; each can be put back on its own). The ones the
 *  owner had taken out stay out when the others come back, unless that would leave none. */
export function setUnderShop(design: any, pages: any[], categories: boolean): any {
  const d = arrangedNav(design, pages);
  if (!categories) return all(d, { navShopLink: "only" });
  const top = topCategories(d, pages), none = top.every(k => d.navLinkOverrides?.[k]?.hidden);
  return all(none ? hide(d, top, false) : d, { navShopLink: "menu" });
}
/** One category back in the menu while the others stay out of it. */
function putBack(design: any, pages: any[], key: string): any {
  const d = arrangedNav(design, pages);
  if (shopLinkMode(headerLook(d)) !== "only") return hide(d, [key], false);
  return all(hide(hide(d, topCategories(d, pages), true), [key], false), { navShopLink: "link" });
}
export const setSmallRow = (design: any, pages: any[], key: string, small: boolean): any => {
  const d = arrangedNav(design, pages), look = headerLook(d);
  const now: string[] = Array.isArray(look.secondaryNavKeys) ? look.secondaryNavKeys : splitNavigation(oneListItems(look, cats(d), pages, "", { hidden: true }), look).secondary.map(i => i.key);
  const keys = now.filter(k => k !== key);
  return { ...d, secondaryNavKeys: small ? [...keys, key] : keys };
};

export type AddableLink = { key: string; label: string; kind: string; /** The page it would lead to. */ to?: string; add: (design: any) => any; opens: string };
/** What "Add a link" offers first: the shop page, and every page and category that isn't in the menu. */
export function addableLinks(design: any, pages: any[], shopLabel: string): AddableLink[] {
  const d = arrangedNav(design, pages), look = headerLook(d), categories = cats(d), over = d.navLinkOverrides || {};
  const linked = new Set((function walk(items: MenuItem[]): string[] { return items.flatMap(i => [resolveHref(i), ...walk(i.children || [])]); })(d.menus?.header || []));
  const own = (label: string, link: Partial<MenuItem>): Pick<AddableLink, "add" | "opens"> => {
    const item = newMenuItem({ label, ...link });
    return { opens: menuKey(item), add: x => addOwnLink(x, pages, null, item) };
  };
  const out: AddableLink[] = [];
  if (shopLinkMode(look) === "off") out.push({ key: "shop", label: shopLabel, kind: "Shop page", opens: "shop", add: x => { const n = arrangedNav(x, pages); return all({ ...n, navOrder: ["shop", ...(n.navOrder || []).filter((k: string) => k !== "shop")] }, { navShopLink: "link" }); } });
  for (const p of pages) {
    const key = pageKey(p), to = `/page/${p.slug}`;
    if (p.showInNav && over[key]?.hidden) out.push({ key, label: p.title || p.slug, kind: "Page", to, opens: key, add: x => hide(arrangedNav(x, pages), [key], false) });
    else if (!p.showInNav && p.status === "published" && !linked.has(to)) out.push({ key, label: p.title || p.slug, kind: "Page", to, ...own(p.title || p.slug, { type: "page", value: p.slug }) });
  }
  for (const c of categories) {
    const key = `cat:${c.id}`, name = catName(c), parent = categories.find((x: any) => x.id !== c.id && childCategories(x, categories).some((k: any) => k.id === c.id));
    if (c.showInNav !== false && (over[key]?.hidden || (!parent && shopLinkMode(look) === "only"))) out.push({ key, label: name, kind: parent ? `Category, under ${catName(parent)}` : "Category", opens: key, add: x => putBack(x, pages, key) });
    else if (c.showInNav === false && !linked.has(resolveHref({ id: "", label: "", type: "collection", value: name }))) out.push({ key, label: name, kind: "Category", ...own(name, { type: "collection", value: name }) });
  }
  return out;
}

/** The owner's own link, at the end of the menu or under one of their links. */
export function addOwnLink(design: any, pages: any[], parent: string | null, item: MenuItem = newMenuItem({ type: "url", value: "" })): any {
  const d = arrangedNav(design, pages), header: MenuItem[] = d.menus?.header || [];
  if (parent) return withMenu(d, mapOwn(header, parent, p => ({ ...p, children: [...(p.children || []), item] })));
  return { ...withMenu(d, [...header, item]), navOrder: [...(d.navOrder || []), menuKey(item)] };
}

// ── Which part of the panel a click on the page opens ────────────────────────────────────────────
/** "main", "add", "addLink", a piece, or "link:<key>". */
export type HeaderView = string;
const VIEW_OF: Record<string, HeaderView> = {
  Header: "main", "Header icons & cart": "main", Logo: "logo", Masthead: "logo", "Category bar": "links", "Category drop-down": "links", "Header menu drop-down": "links",
  "Publisher navigation": "links", "Mobile navigation": "links", "Search box": "search", "Header search": "search", "Header bag": "bag", "Header account": "account",
  "Header saved items": "saved", "Announcement bar": "announcement", "Announcement close button": "announcement", "Header button": "button", "Header social icons": "social", "Header opening hours": "main", "Line under your name": "main",
};
export const headerViewOf = (el: { label: string; view?: string } | null | undefined): HeaderView | null => (el ? el.view || VIEW_OF[el.label] || null : null);
/** The labels a view's outline can sit on, best first. */
export const LABELS_OF: Record<string, string[]> = {
  main: ["Header"], add: ["Header"], announcement: ["Announcement bar"], logo: ["Logo", "Masthead"], links: ["Category bar", "Mobile navigation"], addLink: ["Category bar", "Mobile navigation"],
  search: ["Search box", "Header search"], bag: ["Header bag"], button: ["Header button"], account: ["Header account"], saved: ["Header saved items"], social: ["Header social icons"],
};
/** Where the way back goes: a link to its list (or the link above it), everything else to the header itself. */
export function parentView(view: HeaderView, rows: MenuRow[]): HeaderView | null {
  if (view === "main") return null;
  if (view === "addLink") return "links";
  if (!view.startsWith("link:")) return "main";
  const key = view.slice(5);
  const up = rowAbove(rows, key);
  return up && up.key.startsWith("menu:") ? `link:${up.key}` : "links";
}
