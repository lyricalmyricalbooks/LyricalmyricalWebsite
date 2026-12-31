/**
 * The header's named layouts (Studio › Header and menu, 31 December 2026; first built for the Colophon designer). Left
 * empty, every page keeps the header it had before layouts existed: the shop pages follow Catalog layout › Layout, the
 * other pages their one-row header. Choosing one draws it on every page except checkout.
 *
 *   - "classic": the big masthead (wordmark, bag total) over a ruled category bar.
 *   - "modern": logo, links and icons in one bar. "centered": the logo in the middle, the links in a row below.
 *   - "minimal": logo and icons; every link sits behind the Menu button on every screen size.
 *   - "rail": a side menu on computers, the page beside it. "market" / "shelf": a search box in the middle / by the bag.
 *   - "split": links left, logo in the middle, search and bag right. "own": the owner places each piece (headerPlaces.ts).
 *   - "giant", "boxes", "islands", "dock", "tabs", "notice": built differently from a row (headerShapes.ts).
 *
 * On phones the row layouts draw one ordinary row.
 */

export const HEADER_LAYOUTS = ["classic", "modern", "centered", "minimal", "rail", "market", "shelf", "split", "own", "giant", "boxes", "islands", "dock", "tabs", "notice"] as const;
export type HeaderLayout = (typeof HEADER_LAYOUTS)[number];
/** The ones that aren't one straight row: HeaderShapes.tsx draws them. */
export const HEADER_SHAPES = ["giant", "boxes", "islands", "dock", "tabs", "notice"] as const satisfies readonly HeaderLayout[];
export type HeaderShape = (typeof HEADER_SHAPES)[number];
export const headerShape = (layout: unknown): HeaderShape | "" => ((HEADER_SHAPES as readonly unknown[]).includes(layout) ? (layout as HeaderShape) : "");

/** Computers wide enough for the side menu; below this the "rail" header draws as the one-bar header. */
export const RAIL_MIN_WIDTH = 1024;
/** How wide the side menu is. */
export const RAIL_WIDTH = 248;

/**
 * The side menu's look: the header is fixed down the left edge and the page (announcement bar, sections, footer) moves
 * over by its width. Only colours the header already has are used (its own background, the theme's border token).
 */
export const RAIL_HEADER_CSS = `@media (min-width:${RAIL_MIN_WIDTH}px){`
  + `body:has(header[data-hdr-layout="rail"]){padding-left:${RAIL_WIDTH}px;}`
  + `header[data-hdr-layout="rail"]{position:fixed !important;top:0 !important;left:0;bottom:0;width:${RAIL_WIDTH}px;overflow-y:auto;border-bottom:0 !important;border-right:1px solid rgba(var(--border-rgb), 0.35) !important;backdrop-filter:none !important;}`
  + `header[data-hdr-layout="rail"] .fm-hdr-row{display:flex !important;flex-direction:column;align-items:stretch;justify-content:space-between;gap:40px;min-height:100%;max-width:none !important;padding:40px 28px 32px !important;}`
  + `header[data-hdr-layout="rail"] .fm-hdr-row>div{flex:0 0 auto !important;flex-direction:column;align-items:flex-start !important;justify-content:flex-start !important;gap:36px !important;order:0 !important;}`
  + `header[data-hdr-layout="rail"] .fm-hdr-row>div:last-child{flex-direction:row;flex-wrap:wrap;gap:16px !important;}`
  + `header[data-hdr-layout="rail"] nav[data-ga-menu="categories"]{flex-direction:column;align-items:flex-start;row-gap:calc(var(--nav-gap, 28px) / 2);column-gap:0 !important;white-space:normal;}`
  // A long shop name wraps inside the rail instead of running out under the page ("Hollis & Pine Joinery").
  + `header[data-hdr-layout="rail"] .fm-logo{flex-wrap:wrap;row-gap:0.15em;}header[data-hdr-layout="rail"] .fm-logo,header[data-hdr-layout="rail"] .fm-logo *{white-space:normal !important;overflow-wrap:break-word;max-width:100%;}header[data-hdr-layout="rail"] .fm-logo{font-size:var(--rail-name) !important;}`
  + `header[data-hdr-layout="rail"] nav[data-ga-menu="categories"] :is(a,button){white-space:normal !important;text-align:left;}`
  + `}`;

/** The name's size in the side menu: the owner's own, or as large as its longest word fits. */
export function railNameSize(logo: any): string {
  const two = logo?.wordmarkStyle === "two-part", words = two ? `${logo?.wordmarkPrimary ?? "Lyricalmyrical"} ${logo?.wordmarkSecondary ?? "Books"}` : String(logo?.logoText || "");
  const longest = Math.max(4, ...words.split(/\s+/).map((w) => Array.from(w).length));
  return `${Math.floor(Math.min(two ? (Number(logo?.wordmarkSize) || 1.75) * 16 : 30, (RAIL_WIDTH - 56) / (longest * 0.52)))}px`;
}

/** The layout the owner picked; "" while the header is the one the website always had. */
export const chosenHeaderLayout = (design: any): HeaderLayout | "" =>
  ((HEADER_LAYOUTS as readonly string[]).includes(design?.headerLayout) ? design.headerLayout : "");

/** The header layout the shop pages draw. */
export function headerLayout(design: any): HeaderLayout {
  return chosenHeaderLayout(design) || (design?.catalogLayoutStyle === "modern" ? "modern" : "classic");
}

/**
 * The "market" header's search box: computers only (phones keep the search icon), and the box takes the place of the
 * icon there. Colours come from the header's own text colour and the theme's border token.
 */
export const MARKET_HEADER_CSS = `header[data-hdr-layout="market"] .fm-hdr-searchbox{display:none;}`
  + `@media (min-width:768px){`
  + `header[data-hdr-layout="market"] .fm-hdr-searchbox{display:flex;flex:1 1 auto;max-width:520px;min-height:44px;margin:0 auto;align-items:center;gap:10px;padding:0 16px;border:1px solid rgba(var(--border-rgb), 0.9);background:transparent;font-size:13px;text-align:left;cursor:text;}`
  + `header[data-hdr-layout="market"] .fm-hdr-searchbox>span{opacity:.78;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}`
  + `header[data-hdr-layout="market"] .fm-hdr-searchbox:hover{border-color:currentColor;}`
  + `}`;

/**
 * The "shelf" header's search box: a rounded box just before the bag, computers only (phones keep the search icon).
 * Colours come from the header's own text colour and the theme's border token.
 */
export const SHELF_HEADER_CSS = `header[data-hdr-layout="shelf"] .fm-hdr-searchbox{display:none;}`
  + `@media (min-width:768px){`
  + `header[data-hdr-layout="shelf"] .fm-hdr-searchbox{display:flex;flex:0 1 260px;min-width:160px;min-height:40px;margin-left:auto;align-items:center;gap:10px;padding:0 16px;border:1px solid rgba(var(--border-rgb), 0.9);border-radius:999px;background:transparent;font-size:13px;text-align:left;cursor:text;}`
  + `header[data-hdr-layout="shelf"] .fm-hdr-searchbox>span{opacity:.78;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}`
  + `header[data-hdr-layout="shelf"] .fm-hdr-searchbox:hover{border-color:currentColor;}`
  + `header[data-hdr-layout="shelf"] .fm-hdr-row>div:first-child,header[data-hdr-layout="shelf"] .fm-hdr-row>div:last-child{flex:0 1 auto;}`
  + `}`;
