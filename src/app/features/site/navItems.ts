// Shop categories + in-menu pages form one ordered "header bar". `design.navOrder`
// is a list of keys ("cat:<id>" / "page:<id>") that the Studio › Menus panel edits.
// Anything not listed (a newly added page or category) is appended in default order.

// A category may sit under another one (`parentId` = the parent's id), e.g. BOOKS and ZINES
// under PUBLICATIONS. Sub-categories don't get their own spot in the bar: their parent
// becomes a drop-down listing them (Studio › Menus › Shop categories › "Sits under").

export type NavItem =
  | { kind: "category"; key: string; label: string; category: any; children: any[]; /** Its drop-down opens as photo cards. */ photos?: boolean }
  | { kind: "page"; key: string; label: string; page: any }
  /** Style › Header layout › "Shop link": every product (`to`), with the shop's categories under it in "menu" mode. */
  | { kind: "link"; key: string; label: string; to: string; children: any[]; photos?: boolean }
  /** One of the owner's own links (`design.menus.header`), in the same list as the rest (`navOneList`). */
  | { kind: "own"; key: string; label: string; to: string; item: MenuItem; children: any[] };

export const catKey = (cat: any, index: number) => `cat:${(typeof cat === "object" && cat?.id) || `cat-${index}`}`;
export const pageKey = (page: any) => `page:${page.id || page.slug}`;

import { catName, categoryNames, normalizeCategories, parentOf, childCategories, bookInCategory } from "./categoryMembership.mjs";
import { headerLayout } from "./headerLayout";
import { resolveHref, type MenuItem } from "./storeMenu";
export { catName, categoryNames, normalizeCategories, parentOf, childCategories, bookInCategory };
const catId = (cat: any, index: number) => (typeof cat === "object" && cat?.id) || `cat-${index}`;

/** Rename a category, remembering the old name so books tagged with it still match. */
export function renameCategory(cats: any[], index: number, nextName: string): any[] {
  return cats.map((c, i) => {
    if (i !== index) return c;
    const cur = typeof c === "string" ? { id: `cat-${i}`, name: c, description: "", showInNav: true } : c;
    const name = nextName.trim();
    if (!name || name === cur.name) return cur;
    const aliases = Array.from(new Set([...(cur.aliases || []), cur.name])).filter((a) => a && a !== name);
    return { ...cur, name, aliases };
  });
}

export function buildNavItems(categories: any[], pages: any[], order?: string[]): NavItem[] {
  const items: NavItem[] = [];
  (categories || []).forEach((c, i) => {
    if (typeof c === "object" && c?.showInNav === false) return;
    if (parentOf(c, categories)) return;
    const children = childCategories(typeof c === "string" ? { id: `cat-${i}` } : { ...c, id: catId(c, i) }, categories)
      .filter((k) => k.showInNav !== false);
    items.push({ kind: "category", key: catKey(c, i), label: catName(c), category: c, children });
  });
  [...(pages || [])]
    .sort((a, b) => (a?.order ?? 0) - (b?.order ?? 0))
    .filter((p) => p?.showInNav && p.status === "published")
    .forEach((p) => items.push({ kind: "page", key: pageKey(p), label: p.title, page: p }));
  if (!Array.isArray(order) || order.length === 0) return items;
  const rank = (k: string) => {
    const at = order.indexOf(k);
    return at === -1 ? Number.MAX_SAFE_INTEGER : at;
  };
  // Array.prototype.sort is stable, so unlisted items keep their default order.
  return [...items].sort((a, b) => rank(a.key) - rank(b.key));
}

/** Style › Header layout › "Shop link in the menu": off (default), a link, a drop-down holding the categories, or a link in their place ("only": they stay on the shop page). */
export const shopLinkMode = (design: any): "off" | "link" | "menu" | "only" =>
  design?.navShopLink === "link" || design?.navShopLink === "menu" || design?.navShopLink === "only" ? design.navShopLink : "off";

/**
 * The header bar with the Shop link first (shoppers on Shopify-style shops look for it there). In "menu" mode the
 * top-level categories move under it (a drop-down of All and each one), so a big range keeps a short bar.
 */
export function withShopLink(items: NavItem[], design: any, label: string): NavItem[] {
  const mode = shopLinkMode(design);
  if (mode === "off") return items;
  const cats = items.filter((i): i is NavItem & { kind: "category" } => i.kind === "category");
  const children = mode === "menu" ? cats.map((c) => ({ ...(typeof c.category === "object" ? c.category : {}), id: c.key.slice(4), name: c.label })) : [];
  const shop: NavItem = { kind: "link", key: "shop", label, to: "/collections/all", children };
  return [shop, ...(mode === "menu" || mode === "only" ? items.filter((i) => i.kind !== "category") : items)];
}

/** What the owner changed about one link of the menu: another word for it, hidden, its drop-down as photo cards, its own picture there (`design.navLinkOverrides`, by key). */
export type NavLinkOverride = { label?: string; hidden?: boolean; /** In the full phone menu only, not in the row on a computer. */ phoneOnly?: boolean; photos?: boolean; image?: string };
export const menuKey = (item: MenuItem) => `menu:${item.id}`;
/** What a category's link says: the owner's own word for it, or its name. */
export const navWord = (category: any): string => category?.navLabel || catName(category);

/**
 * The menu as one list (Studio › Header and menu › Menu links, `design.navOneList`): the Shop link, categories, pages and
 * the owner's own links in the order of `navOrder`, on every header and in the phone menu. `hidden` keeps the hidden ones.
 */
export function oneListItems(design: any, categories: any[], pages: any[], shopLabel: string, { hidden = false, phone = false }: { hidden?: boolean; phone?: boolean } = {}): NavItem[] {
  const own: Record<string, NavLinkOverride> = design?.navLinkOverrides || {};
  const shown = (key: string) => hidden || (own[key]?.hidden !== true && (phone || own[key]?.phoneOnly !== true));
  const word = (item: NavItem): NavItem => (own[item.key]?.label ? { ...item, label: own[item.key].label! } : item);
  const picture = (key: string) => (own[key]?.image ? { navImage: own[key].image } : {});
  const items = buildNavItems(categories, pages).map(word).map((item) => (item.kind !== "category" ? item : {
    ...item, ...(own[item.key]?.photos ? { photos: true } : {}), children: item.children.filter((c) => shown(`cat:${c.id}`)).map((c) => ({ ...c, navLabel: own[`cat:${c.id}`]?.label, ...picture(`cat:${c.id}`) })),
  }));
  const mode = shopLinkMode(design);
  const cats = items.filter((i): i is NavItem & { kind: "category" } => i.kind === "category" && shown(i.key));
  const under = mode === "menu" ? cats.map((c) => ({ ...(typeof c.category === "object" ? c.category : {}), id: c.key.slice(4), name: catName(c.category), navLabel: c.label, ...picture(c.key) })) : [];
  const list: NavItem[] = [
    ...(mode === "off" ? [] : [{ kind: "link" as const, key: "shop", label: shopLabel, to: "/collections/all", children: under, ...(own.shop?.photos ? { photos: true } : {}) }]),
    ...items.filter((i) => i.kind !== "category" || (mode !== "menu" && mode !== "only")),
    ...((design?.menus?.header || []) as MenuItem[]).map((item) => ({ kind: "own" as const, key: menuKey(item), label: item.label, to: resolveHref(item), item, children: item.children || [] })),
  ].filter((i) => shown(i.key));
  const order: string[] = Array.isArray(design?.navOrder) ? design.navOrder : [];
  const rank = (key: string) => (order.includes(key) ? order.indexOf(key) : Number.MAX_SAFE_INTEGER);
  return list.sort((a, b) => rank(a.key) - rank(b.key));
}

/** The header's links, main bar and publisher row: what every header and the phone menu draw. */
export function headerNav(design: any, categories: any[], pages: any[], shopLabel: string, phone?: boolean): { primary: NavItem[]; secondary: NavItem[] } {
  if (design?.hideMenuLinks === true) return { primary: [], secondary: [] };
  if (design?.navOneList === true) return splitNavigation(oneListItems(design, categories, pages, shopLabel, { phone }), design);
  const groups = splitNavigation(buildNavItems(categories, pages, design?.navOrder), design);
  return { primary: withShopLink(groups.primary, design, shopLabel), secondary: groups.secondary };
}

/** A new order of some links written into the whole menu's order (`navOneList`): the Shop link and own links keep their places. */
export function intoWholeOrder(design: any, next: string[]): string[] {
  const order: string[] = Array.isArray(design?.navOrder) ? design.navOrder : [];
  if (design?.navOneList !== true) return next;
  const moved = next.filter((k) => order.includes(k));
  let n = 0;
  return [...order.map((k) => (next.includes(k) ? moved[n++] : k)), ...next.filter((k) => !order.includes(k))];
}

/** navOrder that keeps categories where they are and puts pages, in their own slots, in `orderedPages` order. */
export function reslotPages(items: NavItem[], orderedPages: any[]): string[] {
  const pageKeys = orderedPages.map((p) => pageKey(p)).filter((k) => items.some((i) => i.key === k));
  let n = 0;
  return items.map((i) => (i.kind === "page" ? pageKeys[n++] ?? i.key : i.key));
}

/** New navOrder after moving the item at `index` by `delta` within the visible list. */
export function moveNavItem(items: NavItem[], index: number, delta: number): string[] {
  const j = index + delta;
  const keys = items.map((i) => i.key);
  if (j < 0 || j >= keys.length) return keys;
  [keys[index], keys[j]] = [keys[j], keys[index]];
  return keys;
}

/** Publisher information gets its own row; an explicit Studio list overrides the initial grouping. */
export function splitNavigation(items: NavItem[], design: any): { primary: NavItem[]; secondary: NavItem[] } {
  const configured = Array.isArray(design?.secondaryNavKeys) ? design.secondaryNavKeys : null;
  const isSecondary = (item: NavItem) => item.kind === "page" && (configured
    ? configured.includes(item.key)
    // A page's own title decides, so another word for it in the menu never moves it to the other row.
    : (/^(?:project\s+)?submissions?\b|^(?:our\s+)?history\b|^open[ -]calls?\b/i.test(String(item.page?.title || item.label).trim()) || /^(?:submissions?|history(?:-of-.+)?|open-call)(?:$|-)/i.test(item.page?.slug || "")));
  return { primary: items.filter(item => !isSecondary(item)), secondary: items.filter(isSecondary) };
}

/**
 * Whether the shop header draws its classic ("Reference") masthead: Header and menu › Header layout, or, when
 * that is left empty, every catalog layout except Modern (headerLayout.ts).
 */
export const usesReferenceHeader = (design: any) => headerLayout(design) === "classic";

/** How many categories the Reference header's bar shows — Catalog layout (advanced) › "Max categories in the nav". */
export const referenceCategoryLimit = (design: any) => Math.max(1, Math.min(12, Number(design?.referenceCategoryLimit ?? 1) || 1));

/**
 * Top-level, visible categories the Reference header's bar shows (first N in Shop categories order). Shared by
 * StoreHeader and Studio › Menus › Shop categories, so the menu manager can say which categories are left out.
 */
export function referenceNavCategories(categories: any[], design: any): any[] {
  return categories.filter((c: any) => c.showInNav !== false && !parentOf(c, categories)).slice(0, referenceCategoryLimit(design));
}
