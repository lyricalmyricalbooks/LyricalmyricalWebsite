// What sits in the shop header beside the logo and the links (Studio › Header and menu): how search
// shows, the owner's own button and the social icons. The layout decides where each one goes (StoreHeader.tsx). Pure.
import { CATEGORIES } from "./constants";
import { headerLayout } from "./headerLayout";

export const SEARCH_LOOKS = ["word", "icon", "box"] as const;
export type HeaderSearchLook = (typeof SEARCH_LOOKS)[number];

/**
 * How search shows on computers (Style › Header & announcement bar › Search in the header). Left empty it is what each
 * layout always drew: a box in the two search-box layouts, the word on the big-name header and with "plain words" on,
 * the small icon everywhere else. Phones keep the icon.
 */
export function headerSearchLook(design: any): HeaderSearchLook {
  const own = design?.headerSearch;
  if ((SEARCH_LOOKS as readonly string[]).includes(own)) return own;
  const layout = headerLayout(design);
  if (layout === "market" || layout === "shelf") return "box";
  return layout === "classic" || design?.headerActionsAsWords === true ? "word" : "icon";
}

/** Where the header's own button goes; empty while it is off (Style › Header & announcement bar › Button in the header). */
export const headerButtonTo = (design: any): string =>
  design?.showHeaderButton === true ? String(design.headerButtonLink || "").trim() || "/collections/all" : "";

/** The shop's categories as the header and the shop page list them; a malformed saved list never breaks a page. */
export function storefrontCategories(value: unknown): any[] {
  return (Array.isArray(value) ? value : CATEGORIES).filter(
    (category: any) => typeof category === "string" || (category && typeof category === "object"),
  );
}

/** The search box's own look outside the two search-box layouts, which style theirs (and whose rules this must never beat):
 *  a box among the icons, the full width of the side menu. */
const OTHER = `header[data-hdr-search="box"]:not([data-hdr-layout="market"]):not([data-hdr-layout="shelf"])`;
export const SEARCH_BOX_CSS = `${OTHER} .fm-hdr-searchbox{display:none;}`
  + `@media (min-width:768px){`
  + `${OTHER} .fm-hdr-searchbox{display:flex;flex:0 1 200px;min-width:120px;min-height:40px;align-items:center;gap:10px;padding:0 14px;border:1px solid rgba(var(--border-rgb), 0.9);border-radius:6px;background:transparent;color:inherit;font-size:13px;font-weight:400;letter-spacing:0;text-transform:none;text-align:left;cursor:text;}`
  + `${OTHER} .fm-hdr-searchbox>span{opacity:.78;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;}`
  + `${OTHER} .fm-hdr-searchbox:hover{border-color:currentColor;}`
  + `header[data-hdr-search="box"] .fm-hdr-search-icon{display:none;}`
  + `}`
  + `@media (min-width:1024px){header[data-hdr-search="box"][data-hdr-layout="rail"] .fm-hdr-searchbox{flex:1 0 100%;}}`;
