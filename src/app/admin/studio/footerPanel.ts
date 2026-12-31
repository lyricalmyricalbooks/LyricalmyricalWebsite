// "Footer" as one part of the website (31 December 2026; first built for the Colophon designer): its layouts, the pieces in
// it, and its links in groups the owner names. Pure: what the panel shows and what each choice writes. The panel itself is
// StudioFooterPart.tsx; the storefront side is StoreFooter.tsx, footerStyle.ts and footerNavigation.ts (features/site).
import { inkLettering, OWN_SCHEME_ID } from "../../features/site/colorSchemes";
import { DEFAULT_SOCIAL } from "../../features/site/constants";
import { writeDesignValue } from "../../features/site/designModel";
import {
  everyAutomaticItem, footerCollectionItems, footerGroup, footerItems, footerLinkGroups, GROUP_COPY, isAutomatic, LINK_COPY, namedFooterItems, namedGroups, type FooterLinkGroup,
} from "../../features/site/footerNavigation";
import { BAR_PIECES, footerSpot, type BarPiece, type FooterSpot } from "../../features/site/footerPlaces";
import { footerShape, shapeHoldsSignup } from "../../features/site/footerShapes";
import { footerDesign, footerHalftoneOn, footerInk, footerSignup, type FooterDesign } from "../../features/site/footerStyle";
import { catName } from "../../features/site/navItems";
import { hourRows } from "../../features/site/openingHours";
import { POLICY_KEYS } from "../../features/site/policyPages";
import { socialLinks } from "../../features/site/socialLinks";
import { getCopy } from "../../features/site/storeCopy";
import { newMenuItem, resolveHref, type MenuItem } from "../../features/site/storeMenu";
import { headerLook, linkKind } from "./headerPanel";
import { colourTiles, placeColours, writePlaceColours, yoursFrom, type PlaceColours } from "./partColours";
import type { OwnColours } from "../../features/site/colorSchemes";

const all = (design: any, writes: Record<string, any>) => Object.entries(writes).reduce((d, [key, value]) => writeDesignValue(d, key, value, "all"), design);
/** What the storefront reads: the shop pages' own values first, then the whole website's. */
export const footerLook = headerLook;

// ── Layouts ──────────────────────────────────────────────────────────────────────────────────────
export const FOOTER_TILES: { id: FooterDesign; art: string; label: string }[] = [
  { id: "", art: "columns", label: "Your footer now" }, { id: "wordmark", art: "wordmark", label: "Big name" }, { id: "line", art: "line", label: "One line" },
  { id: "centred", art: "centred", label: "Centred" }, { id: "contact", art: "contact", label: "Contact first" }, { id: "card", art: "card", label: "Card" },
  { id: "signup", art: "signup", label: "Sign-up first" }, { id: "sides", art: "sides", label: "Side by side" },
  { id: "boxes", art: "boxes", label: "Boxes" }, { id: "links", art: "links", label: "Big links" }, { id: "tiles", art: "tiles", label: "Tiles" },
  { id: "picture", art: "picture", label: "Picture beside" }, { id: "ticket", art: "ticket", label: "Ticket" }, { id: "moving", art: "moving", label: "Moving line" },
];
export const footerTile = (design: any): FooterDesign => footerDesign(footerLook(design));
/** One of the six built differently from columns over a bar (footerShapes.ts): it places every piece itself. */
export const footerTileShape = (design: any) => footerShape(footerLook(design));
/** Layouts drawn around the newsletter sign-up. */
export const madeForSignup = (look: any): boolean => ["card", "signup", "sides"].includes(footerDesign(look)) || shapeHoldsSignup(look);

/** Another layout with the same pieces, so going back to "Your footer now" gives back exactly what was there. */
export function pickFooterTile(design: any, tile: FooterDesign): any {
  if (footerTile(design) === tile) return design;
  const look = footerLook(design);
  let next = all(design, {
    footerDesign: tile || undefined,
    // The big name always reaches from edge to edge, unless the owner had already sized it.
    ...(tile === "wordmark" && look.footerGiantSize == null && look.footerNameFit == null ? { footerNameFit: true } : {}),
    ...(footerTile(design) === "wordmark" && look.footerGiantSize == null && look.footerNameFit === true ? { footerNameFit: undefined } : {}),
  });
  // A sign-up switched on only for a layout that is made for it goes with that layout.
  if (next.footerBefore && !madeForSignup(footerLook(next))) {
    const { footerBefore, ...rest } = next;
    next = all(rest, { hideNewsletter: footerBefore.hideNewsletter });
  }
  return next;
}
/** "Show it" beside a layout that has a place for the sign-up: remembered, so another layout doesn't keep it. */
export const showSignupHere = (design: any): any => ({ ...all(design, { hideNewsletter: false }), footerBefore: { hideNewsletter: footerLook(design).hideNewsletter } });

// ── Colours ──────────────────────────────────────────────────────────────────────────────────────
/** The dots that rise into one sheet of ink: they give the whole footer its colour. */
export const dotsOn = (design: any): boolean => footerHalftoneOn(footerLook(design));
export function setDots(design: any, on: boolean): any {
  const plain = all(design, { footerHalftone: undefined });
  return dotsOn(plain) === on ? plain : all(design, { footerHalftone: on ? "on" : "off" });
}
/** The footer's colours as they show now: with the dots on, their ink and what is printed on it. */
export function footerColours(design: any): PlaceColours {
  const look = footerLook(design), now = placeColours(look, "footer");
  if (now.scheme || !dotsOn(design)) return now;
  const { fill, on } = inkLettering(footerInk(look));
  return { ...now, background: fill, text: on };
}
/** Writes a picked colour set. The colours the dots had are kept under "Yours", so they are one press away. */
export function writeFooterColours(design: any, pick: { scheme: string; own?: OwnColours }, schemes: any[]): any {
  const now = footerColours(design), inked = !now.scheme && dotsOn(design);
  const own = pick.own || (inked && pick.scheme !== OWN_SCHEME_ID ? yoursFrom(now, colourTiles(schemes, design), design) : undefined);
  return writePlaceColours(design, "footer", { scheme: pick.scheme, own });
}

// ── Pieces ───────────────────────────────────────────────────────────────────────────────────────
export type FooterPieceId = "brand" | "signup" | "links" | "contact" | "small" | "social" | "payment" | "policies" | "hours" | "currency" | "top";
export type FooterPieceRow = { id: FooterPieceId; name: string; value: string; hidden: boolean; eye: boolean; optional?: boolean };
export const FOOTER_PIECE_NAMES: Record<FooterPieceId, string> = {
  brand: "Name and words", signup: "Newsletter sign-up", links: "Links", contact: "Email and address", small: "Small print", social: "Social icons", payment: "Payment icons",
  policies: "Policies", hours: "Opening hours", currency: "Currency", top: "Back to top",
};
const writtenPolicies = (settings: any) => POLICY_KEYS.filter(k => String(settings?.policies?.[k] || "").trim());
const words = (design: any, key: string) => String(getCopy(design, key) ?? "").replace(/\s+/g, " ").trim();
export const shopNameNow = (look: any): string => (look?.wordmarkStyle === "two-part" ? `${look.wordmarkPrimary ?? "Lyricalmyrical"} ${look.wordmarkSecondary ?? "Books"}`.trim() : words(look, "footerWordmark"));

export function footerPieceShown(design: any, settings: any, id: FooterPieceId): boolean {
  const look = footerLook(design);
  switch (id) {
    case "brand": return look.hideFooterBrand !== true;
    case "signup": return look.hideNewsletter !== true;
    case "links": return look.hideFooterLinks !== true;
    case "contact": return footerDesign(look) === "contact" || look.footerShowEmail === true || (look.showFooterLocation !== false && Boolean(words(design, "footerLocation")));
    case "social": return look.showSocialInFooter !== false && (look.showSocialInFooter === true || socialLinks(look).length > 0);
    case "policies": return look.hideFooterPolicies !== true && writtenPolicies(settings).length > 0;
    case "payment": return look.showPaymentBadges !== false;
    case "hours": return look.showFooterHours === true;
    case "currency": return look.showFooterCurrency === true;
    case "top": return look.showBackToTop === true;
    default: return true;
  }
}

export function toggleFooterPiece(design: any, id: FooterPieceId, show: boolean): any {
  switch (id) {
    case "brand": return all(design, { hideFooterBrand: show ? undefined : true });
    case "signup": { const { footerBefore: _forgotten, ...rest } = design; return all(rest, { hideNewsletter: !show }); }
    case "links": return all(design, { hideFooterLinks: show ? undefined : true });
    case "contact": return all(design, { footerShowEmail: show ? true : undefined, showFooterLocation: show });
    case "social": return all(design, { showSocialInFooter: show });
    case "policies": return all(design, { hideFooterPolicies: show ? undefined : true });
    case "payment": return all(design, { showPaymentBadges: show });
    case "hours": return all(design, { showFooterHours: show ? true : undefined });
    case "currency": return all(design, { showFooterCurrency: show ? true : undefined });
    case "top": return all(design, { showBackToTop: show ? true : undefined });
    default: return design;
  }
}

const OPTIONAL: FooterPieceId[] = ["contact", "social", "payment", "policies", "hours", "currency", "top"];

/** What is in the footer now: the everyday four, then whatever else shows. */
export function footerPieces(design: any, settings: any, links: number): FooterPieceRow[] {
  const look = footerLook(design), tile = footerDesign(look), inside = footerSignup(look);
  const email = String(settings?.info?.email || "").trim(), policies = writtenPolicies(settings).length;
  const values: Partial<Record<FooterPieceId, string>> = {
    brand: look.footerLogo === "image" ? "Picture" : shopNameNow(look) || "Your name", signup: inside ? "In the footer" : "Just above it",
    links: `${links} link${links === 1 ? "" : "s"}`, contact: (look.footerShowEmail === true || tile === "contact") && email ? email : words(design, "footerLocation"), small: words(design, "footerCopyright"),
    policies: `${policies} polic${policies === 1 ? "y" : "ies"}`, hours: hourRows(getCopy(design, "footerHours")).length ? "" : "No hours yet",
    social: socialLinks(look).map(l => l.name).join(", ") || "No accounts yet",
  };
  const row = (id: FooterPieceId, eye: boolean, optional = false): FooterPieceRow => {
    const hidden = !footerPieceShown(design, settings, id);
    return { id, name: FOOTER_PIECE_NAMES[id], value: hidden ? "Hidden" : values[id] || "", hidden, eye, ...(optional ? { optional } : {}) };
  };
  return [
    // The sign-up takes the place of the name and words, except where the layout has room for both.
    ...(inside && !footerShape(look) ? [] : [row("brand", true)]), row("signup", true), row("links", true),
    ...(tile === "contact" ? [row("contact", false)] : []),
    ...OPTIONAL.filter(id => !(id === "contact" && tile === "contact") && footerPieceShown(design, settings, id)).map(id => row(id, false, true)),
    row("small", false),
  ];
}
export const addableFooterPieces = (design: any, settings: any): FooterPieceId[] => OPTIONAL.filter(id => !footerPieceShown(design, settings, id));

/** The sign-up inside the footer, or in its own band just above it. */
export const setSignupPlace = (design: any, inside: boolean): any => all(toggleFooterPiece(design, "signup", true), { footerSignup: inside || undefined });

// ── Where a piece of the bottom line sits ──
const isBarPiece = (id: string): id is BarPiece => (BAR_PIECES as readonly string[]).includes(id);
/** Null for a piece that has no place to pick, "" when the social icons sit under the name. */
export function footerPieceSpot(design: any, id: FooterPieceId): FooterSpot | "" | null {
  if (!isBarPiece(id) || footerTileShape(design)) return null;
  const look = footerLook(design);
  return id === "social" && look.footerSocialPlace === "brand" ? "" : footerSpot({ ...look, footerPlaces: design?.footerPlaces }, id);
}
export function placeFooterPiece(design: any, id: FooterPieceId, spot: FooterSpot): any {
  if (!isBarPiece(id)) return design;
  const next = id === "social" && footerLook(design).footerSocialPlace === "brand" ? all(design, { footerSocialPlace: undefined }) : design;
  return { ...next, footerPlaces: { ...(next.footerPlaces || {}), [id]: spot } };
}

// ── Links ────────────────────────────────────────────────────────────────────────────────────────
/**
 * The design with its footer links in groups the owner can change. Until then the footer draws its categories and two more
 * groups (or the older single column); the first change writes down what is showing and puts the rest aside, so nothing moves.
 */
export function arrangedFooter(design: any, settings: any, pages: any[]): any {
  if (namedGroups(design)) return design;
  const look = footerLook(design), shop = { ...settings, design: { ...look, menus: design?.menus, categories: design?.categories, hideFooterLinks: undefined } };
  const stored: MenuItem[] = design?.menus?.footer || [], auto = everyAutomaticItem(shop, pages);
  const single = look.footerNavigationLayout === "columns", shownItems = footerItems(shop, pages);
  // The single column names every account; the groups only Instagram.
  const accounts = single && !stored.length && look.showSocialInFooter !== false && (look.social ?? DEFAULT_SOCIAL)
    ? socialLinks(look).filter(l => l.key !== "instagram").map(l => newMenuItem({ id: `own-social-${l.key}`, label: l.name, type: "url", value: l.url })) : [];
  const last = shownItems.filter(i => !stored.length && i.id === "footer-contact");
  const base = [...(single ? [] : footerCollectionItems(shop.design).map(i => ({ ...i, footerGroup: "collections" }))), ...shownItems.filter(i => !last.includes(i)), ...accounts, ...last];
  const groups: FooterLinkGroup[] = single ? [{ id: "nav" }]
    : (["collections", "explore", "connect"] as const).filter(id => (id === "collections" ? footerCollectionItems(shop.design).length > 0 : (id === "explore" ? look.showFooterExplore : look.showFooterConnect) !== false)).map(id => ({ id }));
  if (!groups.length) groups.push({ id: "explore" });
  const items = base.map((item): MenuItem => {
    const now = auto.find(a => a.id === item.id);
    const group = single ? "nav" : item.footerGroup === "collections" ? "collections" : footerGroup(item), shown = groups.some(g => g.id === group);
    // An automatic link the owner had reworded or pointed elsewhere becomes their own. Its id is the same on every read, so the
    // link picked from the list is the one that opens and changes.
    const own = isAutomatic(item) && (!now || (stored.some(s => s.id === item.id) && (now.label !== item.label || resolveHref(now) !== resolveHref(item))));
    return { ...item, ...(own ? { id: `own-${item.id}` } : isAutomatic(item) ? { label: "" } : {}), footerGroup: shown ? group : groups[0].id, ...(item.hidden || !shown ? { hidden: true } : {}) };
  });
  const rest = auto.filter(a => !items.some(i => i.id === a.id)).map((a): MenuItem => ({ ...a, label: "", footerGroup: single ? "nav" : a.footerGroup || footerGroup(a), hidden: true }));
  return { ...design, footerGroups: groups, menus: { ...(design?.menus || {}), footer: [...items, ...rest] } };
}

export type FooterLinkRow = { id: string; label: string; kind: string; /** The address it leads to. */ to: string; children: FooterLinkRow[] };
export type FooterGroupRow = { id: string; heading: string; copyKey?: string; links: FooterLinkRow[] };
const asSettings = (design: any, settings: any) => ({ ...settings, design: { ...footerLook(design), menus: design?.menus, categories: design?.categories, footerGroups: design?.footerGroups, hideFooterLinks: undefined } });
const KIND: Record<string, string> = { "footer-shop": "Home page", "footer-artists": "Artists page", "footer-track": "Orders", "footer-trade": "Bookshops page", "footer-instagram": "Your account", "footer-contact": "Email" };
const linkRow = (item: MenuItem): FooterLinkRow => ({ id: item.id, label: item.label, kind: KIND[item.id] || linkKind(item), to: resolveHref(item), children: (item.children || []).map(linkRow) });

/** The groups and their links, as the panel lists them before and after the first change. */
export function footerGroupRows(design: any, settings: any, pages: any[]): FooterGroupRow[] {
  const d = arrangedFooter(design, settings, pages), items = namedFooterItems(asSettings(d, settings), pages).filter(i => !i.hidden);
  return (namedGroups(d) || []).map(g => ({
    id: g.id, heading: g.heading ?? words(design, GROUP_COPY[g.id] || ""), ...(g.heading == null && GROUP_COPY[g.id] ? { copyKey: GROUP_COPY[g.id] } : {}),
    links: items.filter(i => i.footerGroup === g.id).map(linkRow),
  }));
}
export const countFooterLinks = (design: any, settings: any, pages: any[]): number =>
  footerLinkGroups(asSettings(arrangedFooter(design, settings, pages), settings), pages).reduce((n, g) => n + g.items.length, 0);

export type FoundLink = { row: FooterLinkRow; group: FooterGroupRow; parent: FooterLinkRow | null };
export function findFooterLink(groups: FooterGroupRow[], id: string): FoundLink | undefined {
  for (const group of groups) {
    const look = (rows: FooterLinkRow[], parent: FooterLinkRow | null): FoundLink | undefined => {
      for (const row of rows) { const hit = row.id === id ? { row, group, parent } : look(row.children, row); if (hit) return hit; }
      return undefined;
    };
    const hit = look(group.links, null);
    if (hit) return hit;
  }
  return undefined;
}

type Ctx = { settings: any; pages: any[] };
/** Every link written down in the order it shows, ready to be changed: automatic ones that joined later are included. */
function written(design: any, { settings, pages }: Ctx): { d: any; items: MenuItem[] } {
  const d = arrangedFooter(design, settings, pages), stored: MenuItem[] = d.menus?.footer || [];
  const live = namedFooterItems(asSettings(d, settings), pages), known = new Map(stored.map(i => [i.id, i]));
  const seen = new Set(live.map(i => i.id));
  return { d, items: [
    ...live.map(i => ({ ...(known.get(i.id) || { ...i, label: "" }), footerGroup: i.footerGroup })),
    // Links that aren't on right now (a page being rewritten) keep the place they were given.
    ...stored.filter(i => !seen.has(i.id)),
  ] };
}
const save = (d: any, footer: MenuItem[], groups?: FooterLinkGroup[]) => ({ ...d, ...(groups ? { footerGroups: groups } : {}), menus: { ...(d.menus || {}), footer } });
const mapLinks = (items: MenuItem[], id: string, fn: (item: MenuItem) => MenuItem | null): MenuItem[] => items.flatMap(item => {
  if (item.id === id) { const next = fn(item); return next ? [next] : []; }
  return [item.children ? { ...item, children: mapLinks(item.children, id, fn) } : item];
});
export const findStored = (items: MenuItem[] | undefined, id: string): MenuItem | undefined => { for (const i of items || []) { const hit = i.id === id ? i : findStored(i.children, id); if (hit) return hit; } return undefined; };

export function editFooterLink(design: any, ctx: Ctx, id: string, patch: Partial<MenuItem>): any {
  const { d, items } = written(design, ctx);
  return save(d, mapLinks(items, id, item => ({ ...item, ...patch })));
}
/** Takes a link out. A page or another automatic link is put aside, so "Add a link" can bring it back. */
export function removeFooterLink(design: any, ctx: Ctx, id: string): any {
  const { d, items } = written(design, ctx);
  return save(d, mapLinks(items, id, item => (isAutomatic(item) ? { ...item, hidden: true } : null)));
}
/** The links in a new order: `order` holds every link under its group, as dragged. */
export function reorderFooterLinks(design: any, ctx: Ctx, order: { group: string; id: string }[]): any {
  const { d, items } = written(design, ctx);
  const moved = order.flatMap(o => { const item = items.find(i => i.id === o.id); return item ? [{ ...item, footerGroup: o.group }] : []; });
  return save(d, [...moved, ...items.filter(i => !order.some(o => o.id === i.id))]);
}
export const moveToGroup = (design: any, ctx: Ctx, id: string, group: string): any => {
  const { d, items } = written(design, ctx), item = items.find(i => i.id === id);
  return item ? save(d, [...items.filter(i => i !== item), { ...item, footerGroup: group }]) : design;
};
export function reorderChildren(design: any, ctx: Ctx, parent: string, order: string[]): any {
  const { d, items } = written(design, ctx);
  return save(d, mapLinks(items, parent, item => ({ ...item, children: order.flatMap(id => (item.children || []).filter(c => c.id === id)) })));
}

/** A heading: the first groups' words live in Text & labels, the owner's own groups keep theirs. */
export function nameGroup(design: any, ctx: Ctx, id: string, heading: string): any {
  const { d, items } = written(design, ctx);
  return save(d, items, (namedGroups(d) || []).map(g => (g.id === id ? { ...g, heading } : g)));
}
export function addGroup(design: any, ctx: Ctx, heading: string): { design: any; id: string } {
  const { d, items } = written(design, ctx), id = newMenuItem().id;
  return { id, design: save(d, items, [...(namedGroups(d) || []), { id, heading }]) };
}
/** Takes a whole group out: its automatic links are put aside, the owner's own go with it. */
export function removeGroup(design: any, ctx: Ctx, id: string): any {
  const { d, items } = written(design, ctx), groups = (namedGroups(d) || []).filter(g => g.id !== id);
  return save(d, items.flatMap(i => (i.footerGroup !== id ? [i] : isAutomatic(i) ? [{ ...i, hidden: true }] : [])), groups);
}
export function moveGroup(design: any, ctx: Ctx, id: string, by: -1 | 1): any {
  const { d, items } = written(design, ctx), groups = [...(namedGroups(d) || [])], at = groups.findIndex(g => g.id === id), to = at + by;
  if (at < 0 || to < 0 || to >= groups.length) return design;
  [groups[at], groups[to]] = [groups[to], groups[at]];
  return save(d, items, groups);
}

export const addFooterLink = (design: any, ctx: Ctx, group: string, item: MenuItem, parent?: string): any => {
  const { d, items } = written(design, ctx);
  return parent ? save(d, mapLinks(items, parent, p => ({ ...p, children: [...(p.children || []), item] }))) : save(d, [...items.filter(i => i.id !== item.id), { ...item, footerGroup: group }]);
};
export type AddableFooterLink = { key: string; label: string; kind: string; item: MenuItem };
/** What "Add a link" offers: links put aside, then the pages and categories the footer doesn't have. */
export function addableFooterLinks(design: any, settings: any, pages: any[]): AddableFooterLink[] {
  const d = arrangedFooter(design, settings, pages), items = namedFooterItems(asSettings(d, settings), pages);
  const shown = new Set((function walk(list: MenuItem[]): string[] { return list.flatMap(i => (i.hidden ? [] : [resolveHref(i), ...walk(i.children || [])])); })(items));
  const out: AddableFooterLink[] = [];
  for (const i of items) if (i.hidden && !shown.has(resolveHref(i))) out.push({ key: i.id, label: i.label, kind: linkRow(i).kind, item: { ...(findStored(d.menus?.footer, i.id) || i), hidden: undefined } });
  const have = new Set([...shown, ...out.map(o => resolveHref({ ...o.item, ...(items.find(i => i.id === o.key) || {}) }))]);
  const offer = (label: string, kind: string, link: Partial<MenuItem>) => {
    const item = newMenuItem({ label, ...link });
    if (!have.has(resolveHref(item))) out.push({ key: resolveHref(item), label, kind, item });
  };
  offer(words(design, "footerLinkArtists") || "Artists", "Artists page", { type: "url", value: "/artists" });
  offer(words(design, "footerLinkTrade") || "Bookshops", "Bookshops page", { type: "url", value: "/trade" });
  for (const p of pages) if (p?.status === "published") offer(p.title || p.slug, "Page", { type: "page", value: p.slug });
  for (const c of Array.isArray(d.categories) ? d.categories : []) offer(catName(c), "Category", { type: "collection", value: catName(c) });
  return out;
}
export { LINK_COPY };

// ── Which part of the panel a click on the page opens ────────────────────────────────────────────
/** "main", "add", "addLink", a piece or "link:<id>". */
export type FooterView = string;
const VIEW_OF: Record<string, FooterView> = {
  Footer: "main", "Footer photo": "main", "Footer brand": "brand", "Footer collections": "links", "Footer link groups": "links", "Footer navigation groups": "links", "Footer links": "links", "Footer legal & location": "policies",
  "Footer legal links": "policies", "Footer contact": "contact", "Footer location": "contact", "Footer big name": "main", "Footer moving line": "main", "Footer bottom bar": "small", "Payment icons": "payment",
  "Social media icons": "social", "Footer currency picker": "currency", "Footer opening hours": "hours", "Back to top button": "top", "Footer admin link": "small", "Newsletter box": "signup",
};
export const footerViewOf = (el: { label: string; footerView?: string } | null | undefined): FooterView | null => (el ? el.footerView || VIEW_OF[el.label] || null : null);
/** The labels a view's outline can sit on, best first. */
export const FOOTER_LABELS_OF: Record<string, string[]> = {
  main: ["Footer"], brand: ["Footer brand"], signup: ["Newsletter box"], links: ["Footer link groups", "Footer links"], contact: ["Footer contact", "Footer location"], small: ["Footer bottom bar"],
  social: ["Social media icons"], payment: ["Payment icons"], policies: ["Footer legal links", "Footer legal & location"], hours: ["Footer opening hours"], currency: ["Footer currency picker"], top: ["Back to top button"],
};
export function footerParentView(view: FooterView, groups: FooterGroupRow[]): FooterView | null {
  if (view === "main") return null;
  if (view === "addLink") return "links";
  if (!view.startsWith("link:")) return "main";
  const parent = findFooterLink(groups, view.slice(5))?.parent;
  return parent ? `link:${parent.id}` : "links";
}
