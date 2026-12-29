import { DEVICE_MEDIA } from "./breakpoints";
import { accessibleText, elementScheme, inkLettering } from "./colorSchemes";

// Studio › Style › Footer & social links → CSS for the one storefront footer (StoreFooter.tsx).
// Spacing always has a value (the defaults are the footer's own look); colours are emitted only
// when set, so an untouched footer keeps the theme's token colours. While the footer follows a colour
// scheme (Theme settings › Colour schemes › Footer), the scheme's colours replace the footer's own colour keys.

const num = (value: unknown, fallback: number, min: number, max: number) => {
  const n = Number(value);
  return value !== "" && value != null && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};
const ownColour = (value: unknown) => typeof value === "string" && value.trim() && !/[;{}<>]/.test(value) ? value.trim() : "";

export const FOOTER_SCOPE = "[data-fm-footer]";

export type FooterLinksAlign = "end" | "start" | "spread";
export function footerLinksAlign(d: any): FooterLinksAlign {
  return d?.footerLinksAlign === "start" || d?.footerLinksAlign === "spread" ? d.footerLinksAlign : "end";
}

export type FooterBrandAlign = "center" | "start";
export function footerBrandAlign(d: any): FooterBrandAlign {
  return d?.footerBrandAlign === "start" ? "start" : "center";
}

// The look picked in October 2026 (design "E3"): accent line on top, accent group headings, the brand
// centred in its own area with a thin line beside it, and square social buttons. Each one is its own
// Studio control; the defaults below are that look.
const RULE = "rgba(var(--fg-rgb, 255, 255, 255), 0.2)";

// Phones: footer links are ~19px-tall lines of small text. Each link gets an invisible tap area of at least
// TAP px (a centred ::after, so nothing moves), and the gap between stacked links grows to at least
// TAP − one line so neighbouring tap areas meet instead of overlapping. A larger Studio link gap still wins.
export const FOOTER_TAP_PX = 42;
const LINE_PX = 19;
function phoneTapTargetsCss(linkGap: number): string {
  const s = FOOTER_SCOPE;
  const stackGap = Math.max(linkGap, FOOTER_TAP_PX - LINE_PX - 1);
  const hit = [`${s} .fm-footer-main a`, `${s} .fm-footer-legal a`, `${s} .fm-footer-icon`];
  return `@media${DEVICE_MEDIA.mobile}{`
    + `${hit.join(",")}{position:relative;}`
    + `${hit.map(h => h + "::after").join(",")}{content:"";position:absolute;left:50%;top:50%;width:max(100%,${FOOTER_TAP_PX}px);height:max(100%,${FOOTER_TAP_PX}px);transform:translate(-50%,-50%);}`
    + `${s} .fm-footer-list>*+*{margin-top:${stackGap}px;}`
    + `${s} .fm-footer-main .space-y-3>*+*{margin-top:${stackGap}px;}`
    + `${s} .fm-footer-legal{row-gap:${stackGap}px;}`
    + `}`;
}

// Phones: the link groups flow down two columns, so a short group has the next one right under it
// instead of a hole beside the longest group.
const PHONE_GROUPS_CSS = `@media${DEVICE_MEDIA.mobile}{${FOOTER_SCOPE} .fm-footer-groups{display:block;columns:2;}`
  + `${FOOTER_SCOPE} .fm-footer-groups>nav{display:block;break-inside:avoid;padding-bottom:28px;}}`;

// Tablets: the logo sits above the link groups. Side by side, the links took the whole width and the logo vanished.
const TABLET_STACK_CSS = `@media${DEVICE_MEDIA.tablet}{${FOOTER_SCOPE} .fm-footer-main:has(> .fm-footer-groups){grid-template-columns:minmax(0,1fr);}`
  + `${FOOTER_SCOPE} .fm-footer-main:has(> .fm-footer-groups) .fm-footer-brand{border-right:0;padding-right:0;}`
  + `${FOOTER_SCOPE} .fm-footer-groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));row-gap:0;justify-self:stretch;}}`;

// Rising dots into a solid ink footer (a Riso halftone): one 14px tile, seven rows of dots that grow until they
// close up. Used as a mask, so the ink can be any colour. Unquoted url: no quotes, spaces or brackets in it.
export const HALFTONE_HEIGHT = 56;
const HALFTONE_MASK = (() => {
  let dots = "";
  for (let row = 0; row < 7; row++) {
    const r = Math.round((row + 1) / 7 * 78) / 10;
    for (const x of row % 2 ? [0, 14] : [7]) dots += `<circle cx="${x}" cy="${row * 7 + 7}" r="${r}"/>`;
  }
  return `url(data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="14" height="${HALFTONE_HEIGHT}">${dots}<rect y="49" width="14" height="7"/></svg>`)})`;
})();

// Unset follows the theme: on for Riso Noir, off elsewhere, so other looks draw exactly as before.
export const footerHalftoneOn = (d: any) => d?.footerHalftone === "on"
  || (d?.footerHalftone !== "off" && d?.themeLibraryPreset === "lyricalmyrical-riso-noir");

function halftoneCss(d: any, schemed: boolean): string {
  // Twice-over attribute selectors: this has to sit above the click-to-edit region colours.
  const k = `html ${FOOTER_SCOPE}${FOOTER_SCOPE}${FOOTER_SCOPE}`;
  const chosen = ownColour(d.footerHalftoneColor) || ownColour(d.footerAccentColor) || ownColour(d.accentColor) || "var(--accent, currentColor)";
  const { fill, on, light } = schemed ? { fill: "var(--bg-color)", on: "var(--text-color)", light: false } : inkLettering(chosen);
  const rule = `color-mix(in srgb, ${on} 40%, transparent)`;
  const parts = `${k} :is(.fm-footer-main,.fm-footer-legal,.fm-footer-bar)`;
  const edge = HALFTONE_HEIGHT - 1;
  return `${k}{border-top:0 !important;background:linear-gradient(to bottom,transparent ${edge}px,${fill} ${edge}px) !important;}`
    + `${k}::before{content:"";display:block;height:${HALFTONE_HEIGHT}px;background:${fill};-webkit-mask:${HALFTONE_MASK} repeat-x left bottom;mask:${HALFTONE_MASK} repeat-x left bottom;}`
    + `${parts},${parts} :not(select,option){color:${on} !important;}`
    + `${k} :is(.fm-footer-rule,.fm-footer-brand,.fm-footer-icon-box){border-color:${rule} !important;}`
    + `${k} :is(.fm-footer-main,.fm-footer-legal,.fm-footer-bar) a:is(:hover,:focus-visible){text-decoration:underline;text-underline-offset:3px;}`
    + `${k} .fm-footer-icon-box:is(:hover,:focus-visible){border-color:${on} !important;}`
    + `${k} :focus-visible{outline-color:${on};}`
    + `${k} .fm-footer-pay-icon{opacity:.8 !important;}${k} .fm-footer-pay-icon:hover{opacity:1 !important;}`
    // The logo picture is printed in the lettering colour, like everything else on the sheet.
    + (schemed ? "" : `${k} .fm-footer-brand img{filter:brightness(0)${light ? " invert(1)" : ""};}`);
}

export function footerStyleCss(d: any = {}): string {
  const s = FOOTER_SCOPE;
  const padY = num(d.footerPaddingY, 32, 16, 160);
  const padYPhone = num(d.footerPaddingYMobile, 28, 16, 120);
  const colGap = num(d.footerColumnGap, 64, 16, 200);
  const linkGap = num(d.footerLinkGap, 8, 4, 32);
  const barPad = num(d.footerBarPaddingY, 12, 4, 40);
  const size = num(d.footerTextSize, 12, 10, 18);
  const schemed = Boolean(elementScheme(d, "footer"));
  const colour = (value: unknown) => schemed ? "" : ownColour(value);
  let css = `${s} .fm-footer-main{padding-top:${padY}px;padding-bottom:${padY}px;}`
    + `@media${DEVICE_MEDIA.mobile}{${s} .fm-footer-main{padding-top:${padYPhone}px;padding-bottom:${padYPhone}px;}}`
    + `${s} .fm-footer-groups{column-gap:${colGap}px;}`
    + `${s} .fm-footer-list>*+*{margin-top:${linkGap}px;}`
    + `${s} .fm-footer-text{font-size:${size}px !important;}`
    + `${s} .fm-footer-brand>[data-empty]{display:none !important;}`
    + `${s} .fm-footer-bar{padding-top:${barPad}px;padding-bottom:${barPad}px;}`
    + PHONE_GROUPS_CSS
    + phoneTapTargetsCss(linkGap);
  // Shop name in the footer brand (Style › Footer & social links › Footer logo & shop name): 0 = the name's own size
  // (20px for the two-part name, 12px for the plain one); a phone size of 0 follows the desktop one.
  const nameSize = num(d.footerNameSize, 0, 0, 64);
  const nameSizePhone = num(d.footerNameSizeMobile, 0, 0, 64);
  if (nameSize > 0) css += `${s} .fm-footer-name{font-size:${nameSize}px !important;}`;
  if (nameSizePhone > 0) css += `@media${DEVICE_MEDIA.mobile}{${s} .fm-footer-name{font-size:${nameSizePhone}px !important;}}`;
  const nameColour = colour(d.footerNameColor);
  if (nameColour) css += `${s} .fm-footer-name{color:${nameColour} !important;}`;
  // The footer's real ground: a Background set on the footer panel (click-to-edit) sits over Footer background.
  const ground = colour(d.regions?.footerPanelBackground) || colour(d.footerBg);
  const readable = (value: string) => accessibleText(value, ground);
  const text = readable(colour(d.footerTextColor));
  const heading = readable(colour(d.footerHeadingColor));
  const hover = readable(colour(d.footerLinkHoverColor));
  const divider = colour(d.footerDividerColor);
  if (text) css += `${s} .fm-footer-text,${s} .fm-footer-text a,${s} .fm-footer-icon{color:${text} !important;}`;
  if (heading) css += `${s} .fm-footer-heading{color:${heading} !important;}`;
  if (hover) css += `${s} a:hover,${s} a:focus-visible{color:${hover} !important;}`;
  if (divider) css += `${s} .fm-footer-rule{border-color:${divider} !important;}`;
  // Payment icons (Style › Footer & social links › What the footer shows): emitted only when changed, so the
  // default draws exactly as the classes do (30% at rest, full on hover).
  const iconRest = num(d.footerPaymentIconOpacity, 30, 10, 100);
  const iconHover = num(d.footerPaymentIconHoverOpacity, 100, 10, 100);
  if (iconRest !== 30 || iconHover !== 100) {
    css += `${s} .fm-footer-pay-icon{opacity:${iconRest / 100} !important;}`
      + `${s} .fm-footer-pay-icon:hover{opacity:${iconHover / 100} !important;}`;
  }
  const iconColour = colour(d.footerPaymentIconColor);
  if (iconColour) css += `${s} .fm-footer-pay-icons{color:${iconColour} !important;}`;
  if (d.showFooterDividers === false) css += `${s} .fm-footer-rule{border-top-width:0 !important;}`;
  const accent = colour(d.footerAccentColor) || "var(--accent, currentColor)";
  const rule = divider || RULE;
  const halftone = footerHalftoneOn(d);
  if (d.showFooterAccentLine !== false && !halftone) {
    css += `${s}{border-top:${num(d.footerAccentLineWidth, 3, 1, 12)}px solid ${accent} !important;}`;
  }
  if (d.footerGroupHeadingsAccent !== false && !heading) css += `${s} .fm-footer-groups .fm-footer-heading{color:${readable(accent)} !important;}`;
  if (footerBrandAlign(d) === "center") {
    const vAlign = d.footerBrandVAlign === "top" ? "flex-start" : "center";
    const centred = `${s} .fm-footer-brand{max-width:none;justify-self:stretch;align-self:stretch;display:flex;flex-direction:column;align-items:center;justify-content:${vAlign};text-align:center;}`
      + `${s} .fm-footer-brand>*{margin-top:0 !important;}${s} .fm-footer-brand>*+*{margin-top:12px !important;}${s} .fm-footer-brand img{margin-inline:auto;}`;
    // Phones stack the logo above the links; "Centre the logo on phones too" centres it there as well.
    css += d.footerBrandCenterMobile !== false ? centred : `@media (min-width:768px){${centred}}`;
  }
  if (d.showFooterBrandDivider !== false) {
    css += `@media (min-width:768px){${s} .fm-footer-brand{border-right:1px solid ${rule};padding-right:${num(d.footerColumnGap, 64, 16, 200)}px;}}`;
  }
  if (d.footerSocialBoxes !== false) {
    const hoverBox = colour(d.footerSocialHoverColor) || accent;
    css += `${s} .fm-footer-icon-box{width:32px;height:32px;display:inline-flex;align-items:center;justify-content:center;border:1px solid ${rule};transition:border-color .15s,color .15s;}`
      + `${s} .fm-footer-icon-box:hover,${s} .fm-footer-icon-box:focus-visible{border-color:${hoverBox} !important;color:${hoverBox} !important;}`;
  }
  return css + TABLET_STACK_CSS + (halftone ? halftoneCss(d, schemed) : "");
}
