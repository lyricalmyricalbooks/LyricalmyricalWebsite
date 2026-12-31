import { getCopy } from "./storeCopy";
import { DEFAULT_SOCIAL } from "./constants";
import { type MenuItem } from "./storeMenu";
import { childCategories, normalizeCategories, parentOf } from "./categoryMembership.mjs";

export type FooterGroup = "explore" | "connect";
export function footerGroup(item: MenuItem): FooterGroup {
  if (item.footerGroup === "explore" || item.footerGroup === "connect") return item.footerGroup;
  return (/submission|open[-\s]?call|contact|instagram|mailto:|\/track/i.test(`${item.value || ""} ${item.label}`) ? "connect" : "explore");
}

/** A published page linked from the footer: every page in the header menu, plus "footer only" pages
 *  (Studio › Pages › Where the link shows, `showInFooter`). */
export const pageInFooter = (p: any) => !!p && p.status === "published" && !!(p.showInNav || p.showInFooter);

/** Build editable menu records without changing the published page collection. */
export function automaticFooterItems(settings: any, pages: any[]): MenuItem[] {
  const d = settings?.design || {};
  const visible = (pages || []).filter(pageInFooter);
  const items: MenuItem[] = [
    { id: "footer-shop", label: getCopy(d, "footerLinkShop"), type: "home", footerGroup: "explore" },
    ...(d.showFooterArtists !== false ? [{ id: "footer-artists", label: getCopy(d, "footerLinkArtists"), type: "url" as const, value: "/artists", footerGroup: "explore" as const }] : []),
    { id: "footer-track", label: getCopy(d, "footerLinkTrack"), type: "url", value: "/track", footerGroup: "connect" },
    ...(d.showFooterBookshops !== false ? [{ id: "footer-trade", label: getCopy(d, "footerLinkTrade"), type: "url" as const, value: "/trade", footerGroup: "connect" as const }] : []),
    ...visible.map(p => ({ id: `footer-page-${p.id}`, label: p.title, type: "page" as const, value: p.slug })),
  ];
  const instagram = (d.social ?? DEFAULT_SOCIAL).instagram;
  if (d.showSocialInFooter !== false && instagram) items.push({ id: "footer-instagram", label: getCopy(d, "footerLinkInstagram"), type: "url", value: instagram, footerGroup: "connect" });
  // A contact page already supplies the contact destination; do not repeat it.
  if (!visible.some(p => /^(contact|contact-us)$/i.test(p.slug))) items.push({ id: "footer-contact", label: getCopy(d, "footerLinkContact"), type: "url", value: `mailto:${settings?.info?.email || "lyricalmyricalbooks@gmail.com"}`, footerGroup: "connect" });
  return items;
}

/** The footer links shoppers see. A menu of the owner's own also gets the Bookshops page link, unless it already links
 *  there or the link is switched off (Style › Footer), because that page is reached from nowhere else. */
export function footerItems(settings: any, pages: any[]): MenuItem[] {
  const own: MenuItem[] = settings?.design?.menus?.footer || [], auto = automaticFooterItems(settings, pages);
  if (!own.length) return auto;
  const linked = own.some(i => [i, ...(i.children || [])].some(l => /^\/trade\/?$/.test(String(l.value || ""))));
  return linked ? own : [...own, ...auto.filter(i => i.id === "footer-trade")];
}

export function groupedFooterItems(items: MenuItem[]) {
  const groups: Record<FooterGroup, MenuItem[]> = { explore: [], connect: [] };
  for (const item of items) {
    if (item.hidden) continue;
    groups[footerGroup(item)].push(item);
  }
  return groups;
}

/** The footer's Collections group (Style › Footer & social links › Show Collections link group, on unless switched off):
 *  every shop category shown in the menu, each sub-category right after its parent, as one flat list (same rhythm as
 *  the other groups), so every page links to every collection. */
export function footerCollectionItems(design: any): MenuItem[] {
  if (design?.showFooterCollections === false) return [];
  const cats = design?.categories;
  const shown = (c: any) => c?.name && c.showInNav !== false;
  const item = (c: any): MenuItem => ({ id: `footer-collection-${c.id}`, label: c.name, type: "collection", value: c.name });
  return normalizeCategories(Array.isArray(cats) ? cats : [])
    .filter((c: any) => shown(c) && !parentOf(c, cats))
    .flatMap((c: any) => [item(c), ...childCategories(c, cats).filter(shown).map(item)]);
}

// ── Groups the owner names (Studio › Parts › Footer › Links) ────────────────────────────────────────
// `design.footerGroups` is written the first time the owner changes a link. From then on `menus.footer` holds the order,
// the group and any new words of each link, while the automatic ones (the shop, tracking, your pages and your
// categories) still follow the shop: a page switched on for the footer appears by itself, one taken off goes away.

export type FooterLinkGroup = { id: string; /** The owner's own heading; the first groups use Text & labels. */ heading?: string };
/** The words behind the first groups' headings and the automatic links, so they stay in step with Text & labels. */
export const GROUP_COPY: Record<string, string> = { collections: "footerCollectionsHeading", explore: "footerExploreHeading", connect: "footerConnectHeading", nav: "footerNavHeading" };
export const LINK_COPY: Record<string, string> = {
  "footer-shop": "footerLinkShop", "footer-artists": "footerLinkArtists", "footer-track": "footerLinkTrack", "footer-trade": "footerLinkTrade",
  "footer-instagram": "footerLinkInstagram", "footer-contact": "footerLinkContact",
};
/** A link the shop makes by itself (rather than one the owner typed). */
export const isAutomatic = (item: MenuItem) => item.id in LINK_COPY || /^footer-(page|collection)-/.test(item.id);
/** Every link the shop makes by itself: the categories first, as the footer has always listed them. */
export const everyAutomaticItem = (settings: any, pages: any[]): MenuItem[] =>
  [...footerCollectionItems(settings?.design).map(i => ({ ...i, footerGroup: "collections" })), ...automaticFooterItems(settings, pages)];

export const namedGroups = (d: any): FooterLinkGroup[] | null => (Array.isArray(d?.footerGroups) ? d.footerGroups : null);

/** Every link of a footer with named groups, hidden ones too, with the automatic ones brought up to date. */
export function namedFooterItems(settings: any, pages: any[]): MenuItem[] {
  const d = settings?.design || {}, stored: MenuItem[] = d.menus?.footer || [], groups = namedGroups(d) || [];
  const auto = everyAutomaticItem(settings, pages), known = new Set(stored.map(i => i.id));
  const place = (item: MenuItem): MenuItem => {
    if (groups.some(g => g.id === item.footerGroup)) return item;
    return { ...item, footerGroup: groups.find(g => g.id === footerGroup(item))?.id ?? groups[footerGroup(item) === "connect" ? groups.length - 1 : 0]?.id };
  };
  return [
    ...stored.flatMap(item => {
      if (!isAutomatic(item)) return [item];
      const now = auto.find(a => a.id === item.id);
      return now ? [{ ...item, type: now.type, value: now.value, label: (item.id in LINK_COPY ? "" : item.label) || now.label }] : [];
    }),
    // A new category joins its own group; without that group there is no place it belongs.
    ...auto.filter(a => !known.has(a.id) && (a.footerGroup !== "collections" || groups.some(g => g.id === "collections"))),
  ].map(place);
}

export type FooterGroupShown = { id: string; heading: string; copyKey?: string; items: MenuItem[]; copyKeys: Record<string, string> };

/** The link groups the footer draws: the three automatic ones, or the owner's own. */
export function footerLinkGroups(settings: any, pages: any[]): FooterGroupShown[] {
  const d = settings?.design || {}, named = namedGroups(d);
  if (d.hideFooterLinks === true) return [];
  const words = (g: FooterLinkGroup) => ({ heading: g.heading ?? String(getCopy(d, GROUP_COPY[g.id] || "") ?? ""), ...(g.heading == null && GROUP_COPY[g.id] ? { copyKey: GROUP_COPY[g.id] } : {}) });
  if (named) {
    const items = namedFooterItems(settings, pages).filter(i => !i.hidden);
    return named.map(g => ({ id: g.id, ...words(g), copyKeys: LINK_COPY, items: items.filter(i => i.footerGroup === g.id) })).filter(g => g.items.length);
  }
  const custom = d.menus?.footer?.length > 0;
  // Collections are already left out when switched off (footerCollectionItems).
  const groups = { collections: footerCollectionItems(d), ...groupedFooterItems(footerItems(settings, pages)) };
  return (["collections", "explore", "connect"] as const)
    .filter(id => (id === "explore" ? d.showFooterExplore : id === "connect" ? d.showFooterConnect : true) !== false && groups[id].length)
    .map(id => ({ id, ...words({ id }), copyKeys: id === "collections" ? {} : custom ? { "footer-trade": "footerLinkTrade" } : LINK_COPY, items: groups[id] }));
}
