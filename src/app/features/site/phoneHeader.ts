// Studio › Style › Header & announcement bar › "Compact header on phones" (`phoneCompactHeader`, on by default).
// Below the phone breakpoint it makes the announcement small and tight (a long one wraps in full, never cut off), tightens the header row so the
// whole wordmark, search and bag sit on one line, and makes the bag button smaller. Emitted by
// StorefrontOverrides on every storefront surface; the parts opt in with `fm-announce`, `fm-hdr-row`,
// `fm-hdr-cart` (StoreHeader) and `.fm-logo` (LogoMark).
import { DEVICE_MEDIA, PHONE_MAX } from "./breakpoints";

export const phoneCompactHeader = (d: any): boolean => d?.phoneCompactHeader !== false;

/** Name, search, bag and the word Menu on one phone row: the same air between each, both ends on the page's margin. */
const WORD_ROW = `@media (max-width:${PHONE_MAX}px){`
  + `.fm-hdr-row.fm-hdr-row{padding-right:16px;}`
  + `header .fm-hdr-row .fm-logo,.fm-menu-panel .fm-hdr-row .fm-logo{font-size:min(22px,4.8vw) !important;}`
  + `header .fm-hdr-search-icon{margin-inline:-9px;}`
  + `.fm-hdr-cart.fm-hdr-cart{padding-inline:9px;letter-spacing:.1em;}`
  + `.fm-hdr-row [data-ga-menu="phone"] .fm-hdr-word,.fm-menu-panel .fm-hdr-row .fm-hdr-word{font-size:15px;font-weight:600;}`
  + `.fm-hdr-row [data-ga-menu="phone"]{margin-left:6px;}`
  + `}@media (max-width:359.98px){header .fm-hdr-search-icon{display:none !important;}}`;

export function phoneHeaderCss(design: any): string {
  if (!phoneCompactHeader(design)) return "";
  return `@media (max-width:${PHONE_MAX}px){`
    + `.fm-announce.fm-announce{padding:6px 12px;font-size:11px;letter-spacing:0.04em !important;line-height:1.4;text-wrap:balance;overflow:hidden;}`
    + `.fm-hdr-row.fm-hdr-row{padding:6px 8px 6px 16px;gap:8px;}`
    + `.fm-hdr-row .fm-logo{font-size:min(22px,5.2vw) !important;white-space:nowrap;}`
    + `[data-hdr-layout="minimal"] .fm-hdr-row .fm-logo{font-size:min(20px,4.6vw) !important;}`
    + `.fm-hdr-cart.fm-hdr-cart{padding:8px 12px;gap:6px;}`
    + `}`
    // The smallest phones: the name, bag and Menu fill the row; search stays in the menu.
    + (design?.showMobileNavigation !== false && design?.phoneMenuWord === true && design?.mobileNavStyle === "icon" ? WORD_ROW : "");
}

/** Tablets: a large text logo gives way to the search, wishlist, currency and bag beside it (they used to sit on top of it). */
export function tabletHeaderCss(design: any): string {
  const size = Number(design?.wordmarkSize) || 1.75;
  return `@media ${DEVICE_MEDIA.tablet}{`
    + `.fm-hdr-row [data-hdr-fixed]{gap:12px !important;}`
    + (design?.wordmarkStyle === "two-part" ? `.fm-hdr-row .fm-logo{font-size:min(${size}rem,4.4vw) !important;}` : "")
    + `}`
    // A picked layout that stands more beside the name: smaller letters on a small laptop.
    + (design?.wordmarkStyle === "two-part" ? `@media (min-width:768px) and (max-width:1279.98px){header:is([data-hdr-layout="minimal"],[data-hdr-layout="market"],[data-hdr-layout="shelf"],[data-hdr-layout="split"]) .fm-hdr-row .fm-logo{font-size:min(${size}rem,3vw) !important;}}` : "");
}
