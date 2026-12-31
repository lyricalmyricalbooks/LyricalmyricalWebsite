// Six headers that are built differently from one straight row : the name
// across the whole page, ruled boxes, pieces floating over the page, a bar at the bottom, folder tabs and a noticeboard.
// They use the same links, pieces, colours and words as every other layout. The drawing is HeaderShapes.tsx. Pure.
import { categoryColourAt, categoryColours, inkOn } from "./categoryColours";
import { contrastRatio } from "./colorSchemes";
import { getCopy } from "./storeCopy";
import type { HeaderShape } from "./headerLayout";
import { childCategories, menuKey, type NavItem, type NavLinkOverride } from "./navItems";
import { resolveHref, type MenuItem } from "./storeMenu";
import type { CSSProperties } from "react";

/** Links in the row turn into a Menu button below this width, where the shape has no second place for them. */
export const SHAPE_LINKS_MIN = 1024;

/** Whether each category's link has a colour of its own (Boxes and Tabs). */
export const categoryColoursOn = (design: any): boolean => design?.headerCategoryColours !== false;
/** The bottom bar's colours: the header's own two swapped, so it stands off the page, unless the owner wants them as they are. */
export const strongBar = (design: any): boolean => design?.headerBarLook !== "plain";
/** How wide the big name goes, as a share of the page. */
export const headerNameScale = (design: any): number => Math.max(40, Math.min(100, Number(design?.headerNameWidth) || 100)) / 100;

export type Tone = { colour: string; ink: string };
/** The colour a link's box or tab has: its category's; the open one takes the accent. */
export function linkTone(shape: HeaderShape, design: any, item: NavItem, active: boolean): Tone | undefined {
  const at = (shape === "boxes" || shape === "tabs") && item.kind === "category" && categoryColoursOn(design) ? categoryColourAt(design, item.category) : -1;
  const colour = at < 0 ? "" : categoryColours(design)[at];
  if (colour) return { colour, ink: inkOn(colour, design) };
  return shape === "tabs" && active ? { colour: "var(--accent)", ink: "var(--on-accent)" } : undefined;
}

/** The colours the header stands in: its own two, the bag's, the lines', and the bottom bar's. All of them the shop's. */
export function shapeVars({ shape, design, bg, ink, line, hair, button }: { shape: HeaderShape; design: any; bg: string; ink: string; line: string; hair: string; button: { bg: string; ink: string; radius: number; /** An outlined button keeps its outline. */ line?: boolean } }): CSSProperties {
  const strong = shape === "dock" && strongBar(design), bar = strong ? { bg: ink, ink: bg } : { bg, ink };
  // A button the colour of the bar it stands in would vanish: it takes the bar's words' colour instead.
  const lost = shape === "dock" && (button.bg === bar.bg || (contrastRatio(button.bg, bar.bg) ?? 9) < 1.4);
  return {
    "--hx-bg": bg, "--hx-ink": ink, "--hx-line": line, "--hx-hair": hair, "--hx-bar": bar.bg, "--hx-bar-ink": bar.ink,
    "--hx-btn": lost ? bar.ink : button.bg, "--hx-btn-ink": lost ? bar.bg : button.ink, "--hx-btn-r": `${button.radius}px`, "--hx-btn-w": button.line && !lost ? "1px" : "0px",
    // The owner's size is for small letters in one row; these links stand on their own, a step larger.
    "--hx-own-size": `${Math.max(9, Math.min(28, Number(design?.navLinkSize) || 13)) + 3}px`,
  } as CSSProperties;
}

/** Every link these headers draw: the main bar, the small row and an older "Header menu", in one list (they have no second row). */
export function shapeLinks(shape: HeaderShape, design: any, groups: { primary: NavItem[]; secondary: NavItem[] }, categories: any[]): NavItem[] {
  const older: NavItem[] = design?.navOneList === true || design?.hideMenuLinks === true ? [] : ((design?.menus?.header || []) as MenuItem[]).map((item) => ({ kind: "own", key: menuKey(item), label: item.label, to: resolveHref(item), item, children: item.children || [] }));
  const all = [...groups.primary, ...(design?.showSecondaryNavigation === false ? [] : groups.secondary), ...older];
  // What the owner changed about a subcategory (another word, its picture, hidden, phone only) counts here as in every other header.
  const own: Record<string, NavLinkOverride> = design?.navOneList === true ? design.navLinkOverrides || {} : {};
  const under = (c: any) => childCategories(c, categories).filter((k: any) => k.showInNav !== false && !own[`cat:${k.id}`]?.hidden && !own[`cat:${k.id}`]?.phoneOnly)
    .map((k: any) => { const o = own[`cat:${k.id}`]; return o ? { ...k, navLabel: o.label, ...(o.image ? { navImage: o.image } : {}) } : k; });
  // Boxes, tabs and the noticeboard show the categories themselves: a "Shop" drop-down opens into its link and each category.
  const open = shape === "boxes" || shape === "tabs" || shape === "notice" ? all.flatMap((item): NavItem[] => (item.kind === "link" && item.children.length
    ? [{ ...item, children: [] }, ...item.children.map((c: any): NavItem => ({ kind: "category", key: `cat:${c.id}`, label: c.navLabel || c.name, category: c, children: under(c), ...(own[`cat:${c.id}`]?.photos ? { photos: true } : {}) }))] : [item])) : all;
  // A wide menu in columns needs room under its link; where there is none its links open as a list.
  return shape === "boxes" || shape === "tabs" || shape === "dock" ? open.map((item) => (item.kind === "own" && item.item.mega ? { ...item, item: { ...item.item, mega: false } } : item)) : open;
}

/** What is for sale, and everything else: the noticeboard's two columns, the tabs and the row above them. */
export function shopAndRest(items: NavItem[]): { shop: NavItem[]; rest: NavItem[] } {
  const shop = items.filter((i) => i.kind === "link" || i.kind === "category");
  return { shop, rest: items.filter((i) => !(shop as NavItem[]).includes(i)) };
}

/** A link's own type in these headers; the colours come from the box, tab or bar it stands in, and a list it opens keeps the header's. */
export function shapeLinkStyle(design: any, active: boolean, color: string, tone?: Tone): CSSProperties {
  const d = design || {}, capitals = (d.navLinkTransform ?? "uppercase") === "uppercase";
  const plain = d.navLinkColor || color;
  return {
    // The list a coloured box or tab opens lies on the header's own colour, so its words can't take the box's.
    ...(tone ? { "--hx-c": tone.colour, "--fm-list-ink": plain } : {}),
    color: tone ? tone.ink : `var(--hx-in, ${(active && d.navLinkActiveColor) || plain})`,
    fontSize: "var(--hx-size, inherit)", fontWeight: Number(d.navLinkWeight ?? 600), letterSpacing: `${d.navLinkSpacing ?? (capitals ? 0.08 : 0)}em`,
    textTransform: d.navLinkTransform ?? "uppercase", whiteSpace: "nowrap",
  } as CSSProperties;
}

/** The line under the name on the noticeboard: its own words, else the ones written for the footer. Never made-up ones. */
export const headerLine = (design: any): string => (getCopy(design, "headerLine") || (typeof design?.copy?.footerAbout === "string" ? getCopy(design, "footerAbout") : "")).trim();

/** The size the big name starts at, from its letters alone; HeaderShapes.tsx measures the rest. */
export function giantNameSize(name: string): string {
  const letters = Math.max(4, Array.from(String(name || "").trim()).length);
  return `clamp(44px, ${(150 / letters).toFixed(2)}vw, 260px)`;
}

const H = (shape: string) => `header[data-hdr-layout="${shape}"]`;
const SIDE = "var(--page-side, clamp(16px, 2vw, 28px))";
const PHONE = "@media (max-width:767.98px)", WIDE = "@media (min-width:768px)", LINKS = `@media (min-width:${SHAPE_LINKS_MIN}px)`, NARROW = `@media (max-width:${SHAPE_LINKS_MIN - 0.02}px)`;

/** How wide the links are in one row, in the owner's own letter size, from their letters alone. */
const rowOfLinks = (design: any, items: NavItem[]): number => {
  const size = Math.max(12, Number(design?.navLinkSize) || 13), letter = size * ((design?.navLinkTransform ?? "uppercase") === "uppercase" ? 0.78 : 0.6);
  return items.reduce((sum, i) => sum + i.label.length * letter + 28, 0);
};
const CROWDED = 620;

/** Many or long links: the owner's own letter size, without the step up these headers give a short menu. */
export function crowdedVars(design: any, items: NavItem[]): CSSProperties | undefined {
  if (rowOfLinks(design, items) < CROWDED) return undefined;
  const size = Math.max(12, Number(design?.navLinkSize) || 13);
  return { "--hx-size": `${size}px`, "--hx-tab": `${size + 1}px`, "--hx-tab-end": "30px", "--hx-row": "36px", "--hx-cols": "minmax(0,1fr) auto max-content" } as CSSProperties;
}

/** Edge to edge, Islands and Bottom bar: below this width the links would need three rows or more, so they wait behind the Menu button. */
export function shapeLinksMin(shape: HeaderShape, design: any, items: NavItem[]): number {
  const row = shape === "giant" || shape === "islands" || shape === "dock" ? rowOfLinks(design, items) : 0;
  return row < CROWDED ? SHAPE_LINKS_MIN : Math.max(SHAPE_LINKS_MIN, Math.round(row * 0.6 + (shape === "dock" ? 520 : 700)));
}

/** Shared by all six: the small resets, the bag, and the quiet pieces. */
const BASE = `.fm-hx{color:var(--hx-ink);--hx-size:var(--hx-own-size, 16px);}`
  + `.fm-hx a,.fm-hx button,.fm-hx summary{touch-action:manipulation;}`
  + `.fm-hx-links{display:flex;min-width:0;}.fm-hx-links>*{flex-shrink:0;}`
  + `.fm-hx-links :is(a,button){display:inline-flex;align-items:center;min-height:44px;text-underline-offset:.3em;text-decoration-thickness:.09em;}`
  + `.fm-hx-links :is(a,button):hover,.fm-hx-links [aria-current]{text-decoration-line:underline;}`
  + `.fm-hx-acts{display:flex;align-items:center;gap:4px 14px;}.fm-hx-acts .fm-hdr-word{font-size:var(--hx-own-size, 16px);}`
  + `.fm-hx-menu{display:flex;font-weight:600;}`
  + `.fm-hx-menu summary,.fm-hx-menu>div>button.fm-hdr-word{font-size:var(--hx-own-size, 16px);font-weight:600;letter-spacing:0;text-transform:none;}`
  + `.fm-hx-bag{display:inline-flex;flex-shrink:0;align-items:center;justify-content:center;gap:9px;min-height:44px;padding:0 20px;border:var(--hx-btn-w, 0) solid currentColor;background:var(--hx-btn);color:var(--hx-btn-ink);border-radius:var(--hx-btn-r);font-size:var(--hx-own-size, 16px);font-weight:600;white-space:nowrap;cursor:pointer;transition:opacity .15s;}`
  + `.fm-hx-bag:hover{opacity:.86;}.fm-hx-bag[data-words]{background:none;color:inherit;padding:0;border-width:0;}`
  + `.fm-hx-bag i{font-style:normal;font-variant-numeric:tabular-nums;}`
  + `.fm-hx-name{display:block;min-width:0;text-decoration:none;color:var(--hx-name, inherit);}.fm-hx-name .fm-logo{white-space:normal;}`
  // The fold-out menu opens towards the middle of the screen, whichever side its button is on.
  + `.fm-hx-menu details>nav{left:auto;right:0;color:var(--text-color, inherit);font-weight:400;}`
  // Narrower than the row of links there is no room for a search box: the small icon opens the same search.
  + `${NARROW}{header[data-hdr-search="box"][data-hdr-layout] .fm-hx .fm-hdr-searchbox{display:none;}header[data-hdr-search="box"][data-hdr-layout] .fm-hx .fm-hdr-search-icon{display:flex;}}`;

const GIANT = `${H("giant")} .fm-hx-keep{display:grid;grid-template-columns:var(--hx-cols, minmax(min-content,1fr) minmax(0,auto) minmax(max-content,1fr));align-items:center;gap:20px;min-height:60px;padding:6px ${SIDE};background:var(--hx-bg);}`
  + `${H("giant")} .fm-hx-links{flex-wrap:wrap;column-gap:clamp(16px,2vw,30px);}`
  + `${H("giant")} .fm-hx-end{display:flex;justify-content:flex-end;align-items:center;gap:18px;}`
  + `${H("giant")} .fm-hx-small{visibility:hidden;opacity:0;transform:translateY(8px);transition:opacity .2s,transform .2s,visibility .2s;text-align:center;font-size:20px;line-height:1.1;overflow:hidden;text-overflow:ellipsis;}`
  + `${H("giant")}[data-hdr-past] .fm-hx-small{visibility:visible;opacity:1;transform:none;}`
  + `${H("giant")} .fm-hx-menu details>nav{left:0;right:auto;}`
  + `${H("giant")} .fm-hx-giant{padding:0 ${SIDE};overflow:clip;}`
  + `${H("giant")} .fm-hx-giant *{transition:none !important;}${H("giant")} .fm-hx-giant p{margin:0;line-height:1;padding:0 0 .12em;white-space:nowrap;}`
  + `${H("giant")} .fm-hx-links{display:none;}${LINKS}{${H("giant")} .fm-hx-links{display:flex;}${H("giant")} .fm-hx-menu{display:none;}}`
  + `${PHONE}{${H("giant")} .fm-hx-keep{min-height:54px;gap:12px;}${H("giant")} .fm-hx-acts{display:none;}${H("giant")} .fm-hx-small{font-size:17px;}}`;

// The lines between the boxes are the gaps: the row behind them has the colour of the words.
const boxesCss = (rowMin: number) => `${H("boxes")} .fm-hx-row{display:flex;flex-wrap:wrap;gap:2px;background:var(--hx-line);border-bottom:2px solid var(--hx-line);}`
  + `${H("boxes")} .fm-hx-row :is(.fm-hx-cell,.fm-hx-acts>*,.fm-hx-links>a,.fm-hx-links>button,.fm-hx-links>div>button){background:var(--hx-c, var(--hx-bg));min-height:76px;display:flex;align-items:center;justify-content:center;border-radius:0;opacity:1;}`
  + `${H("boxes")} .fm-hx-keep{display:contents;}`
  + `${H("boxes")} .fm-hx-row>.fm-hx-keep>.fm-hx-name.fm-hx-cell{flex:2 1 auto;justify-content:flex-start;padding:8px ${SIDE};font-size:32px;line-height:1.05;order:0;}`
  + `${H("boxes")} .fm-hx-links{flex:6 1 auto;flex-wrap:wrap;gap:2px;order:1;}${H("boxes")} .fm-hx-links>*{flex:1 0 auto;display:flex;}${H("boxes")} .fm-hx-links>div>button{flex:1;}`
  + `${H("boxes")} .fm-hx-links :is(a,button){padding:0 clamp(14px,1.6vw,26px);}`
  + `${H("boxes")} .fm-hx-links :is(a,button):is(:hover,[aria-current]){text-decoration:none;box-shadow:inset 0 -5px 0 currentColor;}`
  + `${H("boxes")} .fm-hx-acts{align-items:stretch;gap:2px;order:2;}${H("boxes")} .fm-hx-acts>*{padding:0 18px;width:auto;height:auto;min-width:56px;}${H("boxes")} .fm-hx-acts>*.hidden{display:none;}`
  + `${H("boxes")} .fm-hx-bag{border:0;border-radius:0;min-height:76px;padding:0 clamp(18px,2vw,32px);order:3;font-size:16px;}${H("boxes")} .fm-hx-bag[data-words]{background:var(--hx-bg);}`
  + `${H("boxes")} .fm-hx-row>.fm-hx-keep>.fm-hx-menu.fm-hx-cell{display:none;order:2;}`
  + `${H("boxes")}[data-hdr-search="box"] .fm-hx-row .fm-hx-acts>.fm-hdr-searchbox{border:0;border-radius:0;padding:0 20px;background:var(--hx-bg);}`
  + `${WIDE}{${H("boxes")} .fm-hx-acts>*.hidden{display:flex;}${H("boxes")} .fm-hx-row .fm-hx-acts>.md\\:hidden{display:none;}${H("boxes")}[data-hdr-search="box"] .fm-hx-acts>.fm-hdr-search-icon{display:none;}}`
  // Too narrow for everything in one row: the links take a row of their own.
  + `@media (min-width:768px) and (max-width:${rowMin - 0.02}px){${H("boxes")} .fm-hx-row .fm-hx-links{order:4;flex:1 0 100%;}${H("boxes")} .fm-hx-row .fm-hx-links :is(a,button){min-height:56px;}}`
  + `@media (min-width:768px) and (max-width:${SHAPE_LINKS_MIN - 0.02}px){${H("boxes")}[data-hdr-search="box"] .fm-hx-acts>.fm-hdr-search-icon{display:flex;}}`
  + `${PHONE}{${H("boxes")} .fm-hx-row{flex-flow:column nowrap;}${H("boxes")} .fm-hx-keep{display:flex;gap:2px;background:var(--hx-line);}`
  + `${H("boxes")} .fm-hx-row>.fm-hx-keep>.fm-hx-name.fm-hx-cell{flex:1 1 0;font-size:22px;}${H("boxes")} .fm-hx-row :is(.fm-hx-cell,.fm-hx-bag){min-height:58px;}${H("boxes")} .fm-hx-row>.fm-hx-keep>.fm-hx-menu.fm-hx-cell{display:flex;}${H("boxes")} .fm-hx-menu :is(summary,button){min-height:58px;padding:0 16px;}`
  + `${H("boxes")} .fm-hx-acts{display:none;}${H("boxes")} .fm-hx-links{--hx-size:15px;flex:none;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;}${H("boxes")} .fm-hx-links>*{min-width:max(23vw,max-content);}`
  + `${H("boxes")} .fm-hx-row :is(.fm-hx-links>a,.fm-hx-links>button,.fm-hx-links>div>button){min-height:50px;}}`;

// Nothing behind the pieces, so the page is seen between them and can be clicked there.
const ISLANDS = `${H("islands")}{pointer-events:none;}${H("islands")} .fm-hx-row>*{pointer-events:auto;}`
  + `${H("islands")} .fm-hx-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px ${SIDE};}`
  + `${H("islands")} .fm-hx-isle{display:flex;align-items:center;min-height:56px;padding:0 26px;border-radius:30px;background:var(--hx-bg);box-shadow:0 1px 2px rgba(var(--fg-rgb), .1),0 10px 30px rgba(var(--fg-rgb), .12);}`
  + `${H("islands")} .fm-hx-name{font-size:23px;}${H("islands")} .fm-hx-name .fm-logo{white-space:nowrap;}${LINKS}{${H("islands")} .fm-hx-isle:first-child{flex-shrink:0;}}`
  + `${H("islands")} .fm-hx-links{column-gap:clamp(16px,2vw,30px);flex-wrap:wrap;justify-content:center;}${H("islands")} .fm-hx-links :is(a,button){min-height:var(--hx-row, 44px);}`
  + `${H("islands")} .fm-hx-end{gap:12px;padding:0 6px 0 20px;}${H("islands")} .fm-hx-end[data-words]{padding-right:24px;}${H("islands")} .fm-hx-end:not(:has(.fm-hx-acts>*)){padding-left:6px;}`
  + `${H("islands")} .fm-hx-bag:not([data-words]){border-radius:999px;}`
  + `${H("islands")} .fm-hx-mid{display:none;}${LINKS}{${H("islands")} .fm-hx-mid{display:flex;}${H("islands")} .fm-hx-menu{display:none;}}`
  + `${PHONE}{${H("islands")} .fm-hx-row{padding:12px 14px;}${H("islands")} .fm-hx-isle{min-height:50px;padding:0 16px;}${H("islands")} .fm-hx-name{font-size:17px;}${H("islands")} .fm-hx-acts{display:none;}`
  + `${H("islands")} .fm-hx-end,${H("islands")} .fm-hx-end:not(:has(.fm-hx-acts>*)){padding:0 5px 0 18px;}${H("islands")} .fm-hx-bag:not([data-words]){min-height:40px;padding:0 16px;}}`;

/** Room the bottom bar takes: anything else that sits at the foot of the screen stands on top of it, and the footer ends above it. */
const DOCK_ROOM = "calc(92px + env(safe-area-inset-bottom, 0px))";
const DOCK = `${H("dock")} .fm-hx-top{display:flex;justify-content:center;padding:22px ${SIDE};text-align:center;color:var(--hx-top, inherit);}${H("dock")} .fm-hx-name{font-size:clamp(24px,2.2vw,32px);}`
  + `${H("dock")} .fm-hx-dock{position:fixed;z-index:1;left:24px;right:24px;bottom:calc(20px + env(safe-area-inset-bottom, 0px));width:fit-content;max-width:calc(100% - 48px);margin:0 auto;display:flex;align-items:center;gap:clamp(14px,1.8vw,26px);padding:8px 8px 8px 28px;border-radius:20px;background:var(--hx-bar);color:var(--hx-bar-ink);--hx-in:var(--hx-bar-ink);box-shadow:0 1px 2px rgba(var(--fg-rgb), .14),0 16px 40px rgba(var(--fg-rgb), .22);}`
  + `${H("dock")} .fm-hx-dock[data-words]{padding-right:28px;}`
  + `${H("dock")} .fm-hx-links{column-gap:clamp(16px,2vw,30px);flex-wrap:wrap;justify-content:center;}`
  + `${H("dock")} .fm-hx-bag:not([data-words]){border-radius:13px;min-height:48px;padding:0 24px;}`
  + `${H("dock")} .fm-hx-menu details>nav{top:auto;bottom:100%;margin-bottom:18px;left:0;right:auto;}`
  + `${H("dock")} .fm-hx-links{display:none;}${LINKS}{${H("dock")} .fm-hx-links{display:flex;}${H("dock")} .fm-hx-menu{display:none;}}`
  + `${PHONE}{${H("dock")} .fm-hx-top{padding:16px;}${H("dock")} .fm-hx-dock{left:14px;right:14px;bottom:calc(12px + env(safe-area-inset-bottom, 0px));width:auto;max-width:none;justify-content:space-between;padding-left:22px;}${H("dock")} .fm-hx-acts a{display:none;}}`
  + `body:has(${H("dock")}) [data-fm-footer]{border-bottom:${DOCK_ROOM} solid transparent;}`
  + `body:has(${H("dock")}) :is(.fm-pdp-sticky,.fm-back-to-top,.fm-cookie,.fm-stick-bar){bottom:${DOCK_ROOM};}`
  + `@media (max-width:899px){body:has(${H("dock")}) .fm-trade-total{bottom:${DOCK_ROOM};}}`;

const TABS = `${H("tabs")} .fm-hx-keep{display:flex;align-items:center;gap:clamp(14px,2vw,28px);min-height:72px;padding:10px ${SIDE};background:var(--hx-bg);}`
  + `${H("tabs")} .fm-hx-name{margin-right:auto;font-size:27px;}`
  + `${H("tabs")} .fm-hx-keep .fm-hx-links{column-gap:clamp(16px,2vw,28px);flex-wrap:wrap;justify-content:flex-end;}`
  + `${H("tabs")} .fm-hx-tabs{--hx-size:var(--hx-tab, max(18px, calc(var(--hx-own-size, 16px) * 1.25)));flex-wrap:wrap;align-items:flex-end;padding:8px calc(${SIDE} + 14px) 0 ${SIDE};row-gap:0;}`
  + `${H("tabs")} .fm-hx-tabs>*{position:relative;flex:1 0 auto;display:flex;margin-right:-14px;}`
  + `${H("tabs")} .fm-hx-tabs :is(a,button){flex:1;min-height:58px;padding:0 var(--hx-tab-end, 36px) 0 24px;border-radius:18px 18px 0 0;background:var(--hx-c, color-mix(in srgb, var(--hx-ink) 9%, var(--hx-bg)));box-shadow:-5px 0 12px rgba(var(--fg-rgb), .09);text-decoration:none;}`
  + `${H("tabs")} .fm-hx-tabs :is(a,button):hover{min-height:64px;}${H("tabs")} .fm-hx-tabs [aria-current]{min-height:66px;position:relative;z-index:1;}`
  + `${LINKS}{${H("tabs")} .fm-hx-menu{display:none;}}`
  + `${NARROW}{${H("tabs")} .fm-hx-keep .fm-hx-links{display:none;}${H("tabs")} .fm-hx-tabs{flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;}}`
  + `${PHONE}{${H("tabs")} .fm-hx-keep{min-height:60px;gap:14px;}${H("tabs")} .fm-hx-name{font-size:21px;}${H("tabs")} .fm-hx-acts{display:none;}`
  + `${H("tabs")} .fm-hx-tabs{--hx-size:17px;padding:6px 0 0 12px;}${H("tabs")} .fm-hx-tabs :is(a,button){min-height:48px;padding:0 30px 0 18px;border-radius:15px 15px 0 0;}${H("tabs")} .fm-hx-tabs :is(a,button):hover{min-height:48px;}${H("tabs")} .fm-hx-tabs [aria-current]{min-height:54px;}}`;

const NOTICE = `${H("notice")} .fm-hx-board{display:flex;gap:28px clamp(28px,4vw,64px);padding:26px ${SIDE} 32px;font-size:16px;line-height:1.5;}`
  + `${H("notice")} .fm-hx-lead{flex:1.8 1 260px;min-width:0;}${H("notice")} .fm-hx-lead .fm-hx-name{font-size:clamp(40px,4.4vw,68px);line-height:1;overflow-wrap:break-word;}`
  + `${H("notice")} .fm-hx-line{max-width:21em;margin:12px 0 0;font-size:19px;line-height:1.35;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden;}`
  + `${H("notice")} .fm-hx-col{flex:1 1 130px;min-width:0;}${H("notice")} .fm-hx-col+.fm-hx-col{flex-grow:1.6;}${H("notice")} .fm-hx-col>p{margin:0 0 4px;opacity:.68;}`
  + `${H("notice")} .fm-hx-links{display:block;}${H("notice")} .fm-hx-links[data-many]{columns:2;column-gap:24px;}${H("notice")} .fm-hx-links>*{display:flex;break-inside:avoid;}${H("notice")} .fm-hx-links :is(a,button){min-height:28px;white-space:normal !important;text-align:left;}`
  + `${H("notice")} .fm-hx-hours{margin:0;}${H("notice")} .fm-hx-hours>div{padding:2px 0;}${H("notice")} .fm-hx-hours dd{margin:0;opacity:.8;}`
  + `${H("notice")} .fm-hx-end{display:flex;align-items:flex-start;gap:14px;}${H("notice")} .fm-hx-end .fm-hx-menu{display:none;}`
  + `${H("notice")} .fm-hx-slim{position:fixed;left:0;right:0;z-index:1;display:flex;align-items:center;gap:20px;min-height:58px;padding:6px ${SIDE};background:var(--hx-bg);border-bottom:1px solid var(--hx-hair);}`
  + `${H("notice")} .fm-hx-slim .fm-hx-name{margin-right:auto;font-size:22px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}`
  + `${H("notice")} .fm-hx-slim .fm-logo{white-space:nowrap;}`
  + `@media (prefers-reduced-motion:no-preference){${H("notice")} .fm-hx-slim{animation:fm-hx-in .25s ease-out;}@keyframes fm-hx-in{from{transform:translateY(-100%);}}}`
  + `@media (min-width:768px) and (max-width:1100px){${H("notice")} .fm-hx-board{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));}${H("notice")} .fm-hx-lead{grid-column:span 2;}${H("notice")} .fm-hx-end{justify-content:flex-end;order:1;}${H("notice")} .fm-hx-col{order:2;}}`
  + `${PHONE}{${H("notice")} .fm-hx-board{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;padding:8px 16px 24px;}${H("notice")} .fm-hx-end{order:-1;grid-column:span 2;justify-content:space-between;align-items:center;}${H("notice")} .fm-hx-end .fm-hx-menu{display:flex;}${H("notice")} .fm-hx-end .fm-hx-acts{margin-left:auto;}${H("notice")} .fm-hx-acts a{display:none;}`
  + `${H("notice")} .fm-hx-menu details>nav{left:0;right:auto;}${H("notice")} .fm-hx-lead{grid-column:span 2;}${H("notice")} .fm-hx-lead .fm-hx-name{font-size:40px;}${H("notice")} .fm-hx-line{font-size:18px;}${H("notice")} .fm-hx-links[data-many]{columns:1;}${H("notice")} .fm-hx-links :is(a,button){min-height:36px;}}`;

const CSS: Record<Exclude<HeaderShape, "boxes">, string> = { giant: GIANT, islands: ISLANDS, dock: DOCK, tabs: TABS, notice: NOTICE };
/** Boxes: how wide the page must be for the name, every link, search and the bag in one row. Its words decide, so a short menu keeps one row. */
export function boxesRowMin(design: any, name: string, items: NavItem[]): number {
  const size = Number(design?.navLinkSize) || 13, letter = (size + 3) * ((design?.navLinkTransform ?? "uppercase") === "uppercase" ? 0.78 : 0.6);
  const links = items.reduce((sum, i) => sum + i.label.length * letter + 54, 0);
  return Math.round(Math.max(SHAPE_LINKS_MIN, links + name.length * 18 + 60 + (design?.headerSearch === "box" ? 390 : 250)));
}
export const headerShapeCss = (shape: HeaderShape, boxesRow = 1280, linksMin = SHAPE_LINKS_MIN): string => {
  const css = BASE + (shape === "boxes" ? boxesCss(boxesRow) : CSS[shape]);
  return linksMin === SHAPE_LINKS_MIN ? css : css.replaceAll(LINKS, `@media (min-width:${linksMin}px)`).replaceAll(NARROW, `@media (max-width:${linksMin - 0.02}px)`);
};
