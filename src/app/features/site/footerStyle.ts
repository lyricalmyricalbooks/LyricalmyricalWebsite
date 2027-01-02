import { DEVICE_MEDIA } from "./breakpoints";
import { accessibleText, contrastRatio, elementScheme, inkLettering, parseColor, readableOn } from "./colorSchemes";
import { footerShape, FOOTER_SHAPES, shapeHoldsSignup, ticketPaper } from "./footerShapes";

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
/** The account icons, 14 pixels until the owner picks another size. */
export const footerIconSize = (d: any): number => num(d?.footerSocialIconSize, 14, 12, 28);

export type FooterLinksAlign = "end" | "start" | "spread";
export function footerLinksAlign(d: any): FooterLinksAlign {
  return d?.footerLinksAlign === "start" || d?.footerLinksAlign === "spread" ? d.footerLinksAlign : "end";
}

/**
 * The footer's layouts (31 December 2026; first built for the Colophon designer): the same pieces laid out other ways,
 * picked from pictures in Studio › Parts › Footer. Empty is the footer as it has always been. "boxes", "links", "tiles",
 * "picture", "ticket" and "moving" are built differently from columns over a bar: footerShapes.ts and FooterShapes.tsx.
 */
export const FOOTER_DESIGNS = ["", "wordmark", "line", "centred", "contact", "card", "signup", "sides", ...FOOTER_SHAPES] as const;
export type FooterDesign = (typeof FOOTER_DESIGNS)[number];
export const FOOTER_DESIGN_OPTIONS: { value: FooterDesign; label: string }[] = [
  { value: "", label: "Your footer now: name on the left, your links beside it" },
  { value: "wordmark", label: "Big name: your shop's name huge across the bottom" },
  { value: "line", label: "One line: name and links in a single quiet row" },
  { value: "centred", label: "Centred: everything stacked down the middle" },
  { value: "contact", label: "Contact first: your email and address large, then the links" },
  { value: "card", label: "Card: a rounded card with the newsletter sign-up beside the links" },
  { value: "signup", label: "Sign-up first: a large newsletter line, your links under it" },
  { value: "sides", label: "Side by side: the newsletter line beside your links, your name large at the foot" },
  { value: "boxes", label: "Boxes: ruled boxes for the sign-up, your links, your name and the small print" },
  { value: "links", label: "Big links: every link a large row across the page" },
  { value: "tiles", label: "Tiles: rounded tiles in your four colours, one of them a picture" },
  { value: "picture", label: "Picture beside: a picture on one half, an invitation and your links on the other" },
  { value: "ticket", label: "Ticket: your name, hours and links on a paper ticket" },
  { value: "moving", label: "Moving line: one sentence of yours running across in large letters" },
];
export function footerDesign(d: any): FooterDesign {
  return (FOOTER_DESIGNS as readonly string[]).includes(d?.footerDesign) ? d.footerDesign : "";
}

/** The giant name's size: it fills the width for a short name and never runs off the screen for a long one. */
export function giantNameSize(name: string, scale: unknown = 100): string {
  const letters = Math.max(4, Array.from(String(name || "").trim()).length);
  // Style › Footer › "Big name size" (%): a wide font needs the name smaller to fit one line.
  const k = num(scale, 100, 30, 100) / 100;
  return `clamp(${k === 1 ? 44 : Math.round(20 * k)}px, ${(150 * k / letters).toFixed(2)}vw, ${Math.round(260 * k)}px)`;
}

/** Narrow, heavy letters that run into each other when set as tight as the rest. */
const TALL_FONTS = /^(Anton|Bebas Neue|Oswald|Archivo Black|Big Shoulders|Saira Extra Condensed)/;

/** Designs whose sign-up is a large line of the footer's own, drawn by the design itself. */
export const footerSignupLarge = (d: any): boolean => footerDesign(d) === "signup" || footerDesign(d) === "sides" || Boolean(footerShape(d));
/** The shop's name set large: always in "Big name", and in "Side by side" until it's switched off. */
export const footerBigName = (d: any): boolean => footerDesign(d) === "wordmark" || (footerDesign(d) === "sides" && d?.footerBigName !== false);
/** A photo behind the whole footer (`footerPhotoUrl`), under a shade of the footer's own colour so the words stay readable. */
export const footerPhoto = (d: any): { url: string; shade: number } | null => {
  const url = String(d?.footerPhotoUrl || "").trim();
  return url ? { url, shade: num(d?.footerPhotoShade, 50, 0, 90) / 100 } : null;
};

/** Whether the footer carries the newsletter sign-up where the name and about words sit: the Card design always does,
 *  any other design when Style › Footer › "Newsletter sign-up in the footer" is on; never while the newsletter is hidden. */
export function footerSignup(d: any = {}): boolean {
  return !d?.hideNewsletter && (["card", "signup", "sides"].includes(footerDesign(d)) || shapeHoldsSignup(d) || d?.footerSignup === true);
}

/** The sign-up in a footer that isn't the Card: a big heading, an outlined box and the button in the accent colour. */
function footerSignupCss(d: any): string {
  if (!footerSignup(d) || footerDesign(d) === "card" || footerSignupLarge(d)) return "";
  // Repeated attributes outrank the footer design and newsletter rules with no forced rules.
  const s = `${FOOTER_SCOPE}[data-footer-signup][data-footer-signup]:not(#fm-x)`;
  // On a footer near the accent colour itself, the button takes the footer's own two colours the other way round.
  const same = d?.footerBg && (contrastRatio(String(d?.primaryColor || ""), String(d.footerBg)) ?? 9) < 1.6;
  const button = same ? `background:${d.footerTextColor || "var(--bg-color)"};color:${d.footerBg};` : "background:var(--accent);color:var(--on-accent, var(--bg-color));";
  // On a strong colour (red, orange) the line under the heading keeps its full ink: softened, it is too faint to read.
  const faded = (contrastRatio(String(d?.footerTextColor || ""), String(d?.footerBg || "")) ?? 21) < 7 ? 1 : 0.8;
  // Rounded buttons sit beside the box with a gap; square ones join it.
  const r = Math.max(0, Math.min(999, Number(d?.buttonRadius ?? 0) || 0));
  return `${s} .fm-footer-brand{width:100%;max-width:640px;border:0;padding-right:0;justify-self:start;margin-inline:0;align-items:flex-start;text-align:left;}`
    + `${s} .fm-footer-signup{width:100%;border-top:0;padding:0;margin:0;}`
    + `${s} .fm-footer-signup h3{margin:0 0 10px;font-family:var(--heading-font, inherit);font-size:clamp(26px, 3vw, 44px);line-height:1.05;letter-spacing:-.01em;color:inherit;}`
    + `${s} .fm-footer-signup p[data-empty]{display:none;}`
    + `${s} .fm-footer-signup p{color:inherit;opacity:${faded};letter-spacing:0;font-size:14px;}`
    + `${s} .fm-footer-signup form{width:100%;max-width:420px;gap:${r ? 8 : 0}px;}`
    + `${s} .fm-footer-signup input{min-width:0;border-radius:0;background:transparent;color:inherit;border:1px solid currentColor;font-size:14px;}`
    + `${s} .fm-footer-signup input::placeholder{color:inherit;opacity:.6;}`
    + `${s} .fm-footer-signup .fm-newsletter-btn{white-space:nowrap;flex:none;border-radius:${r}px;box-shadow:none;${button}}`
    + `${s} .fm-footer-signup .fm-newsletter-btn svg{display:none;}`;
}

export function footerDesignCss(d: any = {}): string {
  return footerSignupCss(d) + footerDesignOwnCss(d);
}

function footerDesignOwnCss(d: any = {}): string {
  const s = `${FOOTER_SCOPE}[data-footer-design="${footerDesign(d)}"]`;
  if (footerShape(d)) return ""; // FooterShapes.tsx brings its own (footerShapeParts.ts).
  switch (footerDesign(d)) {
    case "wordmark":
      return (ownColour(d.footerTextColor) && !elementScheme(d, "footer") ? `${s} .fm-footer-giant{color:${ownColour(d.footerTextColor)} !important;}` : "") + `${s} .fm-footer-giant{margin:0;padding:8px 0 .16em;font-weight:700;line-height:.82;letter-spacing:${TALL_FONTS.test(String(d.headingFont || "")) ? "-.01em" : "-.045em"};white-space:nowrap;overflow-x:clip;overflow-y:visible;color:inherit;}`
        // The last thing on the page: its tails end inside the footer instead of hanging below it.
        + (d.footerNameLast === true ? `${s} .fm-footer-giant[data-last]{overflow:hidden;padding-bottom:.2em;}` : "");
    case "line":
      return `${s} .fm-footer-main{display:flex !important;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px 40px;}`
        + `${s} .fm-footer-brand{max-width:none;border-right:0 !important;padding-right:0 !important;display:flex;flex-flow:row wrap;align-items:center;justify-content:flex-start;gap:12px 20px;}`
        + `${s} .fm-footer-brand>*{margin-top:0 !important;}${s} .fm-footer-brand>p~p:not([data-keep]){display:none !important;}`
        + `${s} .fm-footer-heading{display:none !important;}`
        + `${s} .fm-footer-groups{display:flex !important;flex-wrap:wrap;gap:10px 28px !important;}`
        + `${s} .fm-footer-groups nav{display:block;min-width:0 !important;}`
        + `${s} .fm-footer-list{display:flex;flex-wrap:wrap;gap:10px 28px;}${s} .fm-footer-list>*+*{margin-top:0 !important;}`
        + `${s} .fm-footer-main .space-y-3{display:flex;flex-wrap:wrap;gap:10px 28px;}${s} .fm-footer-main .space-y-3>*{margin-top:0 !important;}`
        + `${s} .fm-footer-hour-list{display:flex;flex-wrap:wrap;gap:10px 28px;}${s} .fm-footer-later{margin-top:0;}`;
    case "centred":
      return `${s} .fm-footer-main{display:flex !important;flex-direction:column;align-items:center;text-align:center;}`
        + `${s} .fm-footer-brand{border-right:0 !important;padding-right:0 !important;align-items:center;text-align:center;margin-inline:auto;}`
        + `${s} .fm-footer-groups{display:flex !important;flex-wrap:wrap;justify-content:center;justify-self:center !important;}@media (max-width:639.98px){${s} .fm-footer-groups{row-gap:32px;}}`
        + `${s} .fm-footer-groups nav,${s} .fm-footer-hours{text-align:center;}${s} .fm-footer-later{margin-top:0;}${s} .fm-footer-hour-list>div{justify-content:center;}`
        + `${s} .fm-footer-legal,${s} .fm-footer-bar{justify-content:center !important;align-items:center !important;text-align:center;}`;
    case "contact":
      return (ownColour(d.footerTextColor) && !elementScheme(d, "footer") ? `${s} .fm-footer-contact-big{color:${ownColour(d.footerTextColor)} !important;}` : "") + `${s} .fm-footer-contact{display:grid;gap:28px;padding:56px 0 40px;border-bottom:1px solid ${RULE};}`
        + `@media (min-width:768px){${s} .fm-footer-contact[data-two]{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:end;}}`
        + `${s} .fm-footer-contact-big{margin:0;font-family:var(--heading-font, inherit);font-size:clamp(28px, 4.4vw, 64px);line-height:1.02;letter-spacing:-.02em;overflow-wrap:normal;color:inherit;}`
        + `${s} .fm-footer-contact-big a{color:inherit;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:.12em;}`
        + `${s} .fm-footer-contact .fm-footer-heading{display:block;margin-bottom:14px;}`;
    case "card": {
      const r = num(d.footerCardRadius, 32, 0, 48);
      return `${s}{${r ? "margin:0 12px 12px;" : ""}border-radius:${Math.round(r * .75)}px !important;border-top:0 !important;overflow:hidden;}`
        + `@media (min-width:768px){${s}{${r ? "margin:0 40px 40px;" : ""}border-radius:${r}px !important;}}`
        + `${s} .fm-footer-main{padding-top:56px;}`
        + `${s} .fm-footer-brand{max-width:520px;border:0 !important;padding-right:0 !important;justify-self:start !important;margin-inline:0 !important;align-items:flex-start !important;text-align:left !important;}`
        + `${s} .fm-footer-signup h3{margin:0 0 12px;text-wrap:balance;font-family:var(--heading-font, inherit) !important;font-size:clamp(26px, 2.6vw, 38px);font-weight:400 !important;line-height:1.15;letter-spacing:-.01em;color:inherit;}`
        + `${s} .fm-footer-signup{border-top:0 !important;padding:0 !important;margin:0 !important;}`
        + `${s} .fm-footer-signup p[data-empty]{display:none;}`
        + `${s} .fm-footer-signup p{color:inherit !important;opacity:.82;letter-spacing:0 !important;font-size:14px;}`
        + `${s} .fm-footer-signup input{background:var(--bg-color, #fff) !important;color:rgb(var(--fg-rgb, 34, 34, 34)) !important;border-color:transparent !important;font-size:13px;}`
        + `${s} .fm-footer-signup input::placeholder{color:rgba(var(--fg-rgb, 34, 34, 34), .55);opacity:1;}`
        + `${s} .fm-footer-signup .fm-newsletter-btn{background:var(--accent-2, #fff) !important;color:rgb(var(--fg-rgb, 34, 34, 34)) !important;}`;
    }
    case "signup": {
      const t = `${FOOTER_SCOPE}[data-footer-design="signup"][data-footer-design][data-footer-design]:not(#fm-x)`;
      const size = num(d.footerSignupSize, 64, 20, 140);
      const text = ownColour(d.footerTextColor) && !elementScheme(d, "footer") ? ownColour(d.footerTextColor) : "inherit";
      const px = num(d.footerTextSize, 12, 10, 18);
      const phone = `@media${DEVICE_MEDIA.mobile}`;
      return `${t}{position:relative;overflow:hidden;border-top-width:0;}`
        + `${t} > .px-6{position:relative;z-index:1;}`
        + `${t} .fm-footer-main{display:block;padding-bottom:0;}`
        + `${t} .fm-footer-brand{display:block;width:auto;max-width:none;border:0;padding:0;margin:0;text-align:left;}`
        + `${t} .fm-footer-signup{border:0;padding:0;margin:0;}`
        + `${t} .fm-footer-signup h3{margin:0;max-width:11ch;font-family:var(--heading-font, inherit);font-weight:var(--rp-heading-weight, 600);font-size:${size}px;line-height:1;letter-spacing:-.035em;text-wrap:balance;color:${text};}`
        + `${t} .fm-footer-signup p{max-width:44ch;font-size:${px}px;letter-spacing:0;text-transform:none;color:${text};}${t} .fm-footer-signup h3 + p:not([data-empty]){margin-top:20px;}${t} .fm-footer-signup p[data-empty]{display:none;}`
        + `${t} .fm-footer-signup form{gap:0;max-width:480px;margin-top:40px;border-bottom:1px solid ${text === "inherit" ? "currentColor" : text};}`
        + `${t} .fm-footer-signup input{height:56px;padding:0;border:0;border-radius:0;background:none;font-size:${px}px;color:${text};}`
        + `${t} .fm-footer-signup input::placeholder{color:${text};opacity:.82;}`
        + `${t} .fm-footer-signup .fm-newsletter-btn{min-height:56px;padding:0 0 0 20px;border:0;background:none;box-shadow:none;font-size:${px}px;font-weight:500;letter-spacing:0;text-transform:none;color:${text};}`
        + `${t} .fm-footer-signup .fm-newsletter-btn:hover{text-decoration:underline;text-underline-offset:5px;transform:none;}${t} .fm-footer-signup .fm-newsletter-btn svg{display:none;}`
        + `${t} .fm-footer-groups{display:flex;flex-wrap:wrap;justify-self:stretch;justify-content:flex-start;gap:40px ${num(d.footerColumnGap, 64, 16, 200)}px;margin-top:${num(d.footerLinksSpace, 120, 24, 300)}px;}`
        + `${t} .fm-footer-groups nav{min-width:0;}`
        + `${t} .fm-footer-rule{border:0;}`
        + `${t} .fm-footer-bar{padding:64px 0 40px;}${t} .fm-footer-legal.fm-footer-bar{padding:32px 0 0;}`
        + `${t} .fm-footer-copy{font-size:15px;letter-spacing:0;text-transform:none;opacity:.86;}`
        + `${phone}{${t} .fm-footer-signup h3{font-size:${Math.round(size * .6875)}px;}${t} .fm-footer-groups{margin-top:64px;gap:40px 48px;}${t} .fm-footer-bar{padding-bottom:32px;}}`;
    }
    case "sides": {
      const t = `${FOOTER_SCOPE}[data-footer-design="sides"][data-footer-design][data-footer-design]:not(#fm-x)`;
      const size = num(d.footerSignupSize, 44, 20, 140), px = num(d.footerTextSize, 12, 10, 18), space = num(d.footerLinksSpace, 120, 24, 300);
      const text = ownColour(d.footerTextColor) && !elementScheme(d, "footer") ? ownColour(d.footerTextColor) : "inherit";
      const big = footerBigName(d), box = d.footerSignupBox === "box", r = num(d.buttonRadius, 0, 0, 999);
      // The white box: its words are near-black or white, whichever reads better on the box's own colour.
      const paper = ownColour(d.footerSignupBoxBg) || "var(--bg-color, #fff)";
      const ink = ownColour(d.footerSignupBoxBg) ? readableOn(ownColour(d.footerSignupBoxBg)) : "rgb(var(--fg-rgb, 26, 26, 26))";
      const phone = `@media${DEVICE_MEDIA.mobile}`;
      const form = box
        ? `${t} .fm-footer-signup form{gap:0;max-width:460px;margin-top:32px;padding:5px;background:${paper};border-radius:${Math.min(r, 32)}px;}`
          + `${t} .fm-footer-signup input{height:48px;padding:0 14px;border:0;background:none;font-size:${px}px;color:${ink};}${t} .fm-footer-signup input::placeholder{color:${ink};opacity:.72;}`
          + `${t} .fm-footer-signup .fm-newsletter-btn{min-height:48px;padding:0 24px;border:0;border-radius:${Math.min(r, 28)}px;background:var(--btn-bg, var(--accent));color:var(--btn-text, var(--on-accent));box-shadow:none;font-size:${px}px;font-weight:600;letter-spacing:0;text-transform:none;}`
          + `${t} .fm-footer-signup .fm-newsletter-btn:hover{background:var(--btn-hover-bg, var(--btn-bg, var(--accent)));color:var(--btn-hover-text, var(--btn-text, var(--on-accent)));transform:none;}`
        : `${t} .fm-footer-signup form{gap:0;max-width:440px;margin-top:22px;border-bottom:1.5px solid ${text === "inherit" ? "currentColor" : text};}`
          + `${t} .fm-footer-signup input{height:48px;padding:0;border:0;border-radius:0;background:none;font-size:${px}px;color:${text};}${t} .fm-footer-signup input::placeholder{color:${text};opacity:.82;}`
          + `${t} .fm-footer-signup .fm-newsletter-btn{min-height:48px;padding:0 0 0 16px;border:0;background:none;box-shadow:none;font-size:${px}px;font-weight:600;letter-spacing:0;text-transform:none;color:${text};}`
          + `${t} .fm-footer-signup .fm-newsletter-btn:hover{text-decoration:underline;text-underline-offset:5px;transform:none;}`;
      // The big name's line is taller than its letters; clipped, the page ends at the footer and not a few pixels below it.
      return `${t}{border-top-width:0;overflow-y:clip;}`
        + `${t} .fm-footer-main{display:block;padding-bottom:0;}`
        + `${t} .fm-footer-brand{display:block;width:auto;max-width:none;border:0;padding:0;margin:0;text-align:left;}`
        + `${t} .fm-footer-signup{border:0;padding:0;margin:0;}`
        + `${t} .fm-footer-signup h3{margin:0;max-width:${big ? 16 : 32}ch;font-family:var(--heading-font, inherit);font-weight:var(--rp-heading-weight, 600);font-size:${size}px;line-height:${big ? 1.08 : 1.3};letter-spacing:-.025em;text-wrap:balance;color:${text};}`
        + `${t} .fm-footer-signup p{max-width:44ch;font-size:${px}px;letter-spacing:0;text-transform:none;color:${text};}${t} .fm-footer-signup h3 + p:not([data-empty]){margin-top:16px;}${t} .fm-footer-signup p[data-empty]{display:none;}`
        + form + `${t} .fm-footer-signup .fm-newsletter-btn svg{display:none;}`
        + `${t} .fm-footer-groups{display:grid;grid-template-columns:repeat(2, minmax(0, 1fr));gap:36px var(--page-gap, 16px);justify-self:stretch;margin-top:56px;}`
        + `${t} .fm-footer-groups nav{min-width:0;}${t} .fm-footer-heading:has(> span:empty){display:none;}`
        + `${t} .fm-footer-rule{border:0;}`
        + `${t} .fm-footer-legal.fm-footer-bar{padding:32px 0 0;}`
        + `${t} .fm-footer-copy{font-size:${px}px;letter-spacing:0;text-transform:none;opacity:1;}`
        // The name keeps its size from its letters (--fm-giant), so a long one never runs into the small print beside it.
        + `${t} .fm-footer-giant{margin:0 0 0 -.045em;padding:0;font-weight:700;font-size:var(--fm-giant);line-height:.86;letter-spacing:${TALL_FONTS.test(String(d.headingFont || "")) ? "-.01em" : "-.065em"};white-space:nowrap;color:${text};}`
        + `${phone}{${t} .fm-footer-signup h3{font-size:${Math.max(24, Math.round(size * .77))}px;}${t} .fm-footer-bar:last-child{padding:36px 0 28px;}${t} .fm-footer-giant{font-size:var(--fm-giant-phone);margin-top:64px;}}`
        + `@media (min-width:768px){${t} > .px-6{display:grid;grid-template-columns:minmax(0, 1fr) auto;gap:0 var(--page-gap, 16px);}`
        + `${t} .fm-footer-main{grid-column:${big ? "1 / -1" : "1"};display:grid;grid-template-columns:repeat(12, minmax(0, 1fr));gap:0 var(--page-gap, 16px);align-items:start;}`
        + `${t} .fm-footer-brand{grid-column:1 / 7;}${t} .fm-footer-groups{grid-column:${big ? "8 / 13" : "8 / 12"};grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:minmax(0, 1fr);margin-top:0;}${t} .fm-footer-main > .fm-footer-groups:first-child{grid-column:1 / 7;}`
        + `${t} .fm-footer-legal{grid-column:1 / -1;}`
        + `${t} .fm-footer-giant{grid-column:1;align-self:end;margin-top:${space}px;padding-bottom:30px;}`
        + (big ? `${t} .fm-footer-bar:last-child{grid-column:2;align-self:end;padding:0 0 36px;max-width:44ch;gap:0;justify-content:flex-end;text-align:right;}`
          : `${t} .fm-footer-bar:last-child{grid-column:2;grid-row:1;align-self:start;align-items:flex-end;flex-direction:column;padding:var(--fm-footer-pad) 0 0;max-width:26ch;text-align:right;}`)
        + `}`;
    }
    default:
      return "";
  }
}

/** "Side by side": the name fills about two thirds of a computer's width and most of a phone's, less for a long one. */
export function sidesNameSizes(name: string, scale: unknown = 100): { desktop: string; phone: string } {
  const letters = Math.max(4, Array.from(String(name || "").trim()).length), k = num(scale, 100, 30, 100) / 100;
  return { desktop: `min(${(105 * k / letters).toFixed(2)}vw, ${Math.round(260 * k)}px)`, phone: `min(${(200 * k / letters).toFixed(2)}vw, ${Math.round(160 * k)}px)` };
}

/** A photo behind the footer: the photo, the shade over it, then everything else. */
export function footerPhotoCss(shade: number): string {
  const s = `${FOOTER_SCOPE}[data-footer-photo]`;
  return `${s}{position:relative;overflow:hidden;}${s} > .px-6{position:relative;z-index:1;}`
    + `${s} .fm-footer-photo{position:absolute;inset:0;z-index:0;}${s} .fm-footer-photo img{width:100%;height:100%;object-fit:cover;}`
    + `${s} .fm-footer-photo::after{content:"";position:absolute;inset:0;background:var(--fm-footer-shade);opacity:${shade};}`;
}

/**
 * With the rising dots on, the whole footer is one sheet of ink (halftoneCss). The other layouts then take that ink and its
 * lettering as the footer's two colours, so every box, line and button in them follows it. Without the dots: the design itself.
 */
export function inkedFooter(d: any): any {
  if (!footerDesign(d) || !footerHalftoneOn(d) || elementScheme(d, "footer")) return d || {};
  const { fill, on } = inkLettering(footerInk(d));
  return { ...d, footerBg: fill, footerTextColor: on, footerHeadingColor: "", footerLinkHoverColor: "", footerDividerColor: "", footerPaymentIconColor: "", regions: { ...d.regions, footerPanelBackground: "" } };
}
/** A photo behind the whole footer. Tiles and "Picture beside" give the photo a place of its own instead. */
const photoBehind = (d: any): boolean => Boolean(footerPhoto(d)) && !["tiles", "picture"].includes(footerShape(d));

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
/** Rows of dots growing downward in a 14 by 56 tile. The footer is drawn in them; a part's dotted edge is cut out by them (finishingTouches.ts). */
export const HALFTONE_DOTS = (() => {
  let dots = "";
  for (let row = 0; row < 7; row++) {
    const r = Math.round((row + 1) / 7 * 78) / 10;
    for (const x of row % 2 ? [0, 14] : [7]) dots += `<circle cx="${x}" cy="${row * 7 + 7}" r="${r}"/>`;
  }
  return `${dots}<rect y="49" width="14" height="7"/>`;
})();
const HALFTONE_MASK = `url(data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="14" height="${HALFTONE_HEIGHT}">${HALFTONE_DOTS}</svg>`)})`;

// Unset follows the theme: on for Riso Noir, off elsewhere, so other looks draw exactly as before.
export const footerHalftoneOn = (d: any) => d?.footerHalftone === "on"
  || (d?.footerHalftone !== "off" && d?.themeLibraryPreset === "lyricalmyrical-riso-noir");

/** The ink as a real colour, for the layouts that work out what stands on it. */
export const footerInk = (d: any): string => ownColour(d.footerHalftoneColor) || ownColour(d.footerAccentColor) || ownColour(d.accentColor) || ownColour(d.primaryColor) || "#e8402a";

function halftoneCss(d: any, schemed: boolean): string {
  // Twice-over attribute selectors: this has to sit above the click-to-edit region colours.
  const k = `html ${FOOTER_SCOPE}${FOOTER_SCOPE}${FOOTER_SCOPE}`;
  const design = footerDesign(d), shape = footerShape(d);
  const chosen = design ? footerInk(d) : ownColour(d.footerHalftoneColor) || ownColour(d.footerAccentColor) || ownColour(d.accentColor) || "var(--accent, currentColor)";
  const { fill, on, light } = schemed ? { fill: "var(--bg-color)", on: "var(--text-color)", light: false } : inkLettering(chosen);
  const rule = `color-mix(in srgb, ${on} 40%, transparent)`;
  const parts = `${k} :is(.fm-footer-main,.fm-footer-legal,.fm-footer-bar)`;
  const edge = HALFTONE_HEIGHT - 1;
  if (design) return otherLayoutInk();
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

  /** The same sheet of ink under the other layouts. A card stands clear of the page and a photo fills the footer, so neither has dots. */
  function otherLayoutInk(): string {
    const flat = design === "card" || photoBehind(d);
    const sheet = flat ? `${k}{border-top:0 !important;background-color:${fill} !important;}`
      : `${k}{border-top:0 !important;background:linear-gradient(to bottom,transparent ${edge}px,${fill} ${edge}px) !important;}`
        + `${k}::before{content:"";display:block;height:${HALFTONE_HEIGHT}px;background:${fill};-webkit-mask:${HALFTONE_MASK} repeat-x left bottom;mask:${HALFTONE_MASK} repeat-x left bottom;}`;
    const print = (ink: string) => `filter:brightness(0)${(parseColor(ink)?.[0] ?? 0) > 127 ? " invert(1)" : ""};`;
    // The boxes and papers of the six built differently have colours of their own (footerShapeVars); a logo is printed in their lettering.
    // Colours picked for one piece by hand were chosen for the footer without the dots, so they step aside like everywhere else on the sheet.
    if (shape) return sheet + `${k} .fm-fx :focus-visible{outline-color:currentColor;}${k} .fm-fx :is(.fm-fx-words,.fm-fx-small,.fm-fx-laws,.fm-fx-rows),${k} .fm-fx :is(.fm-fx-words,.fm-fx-small) :where(p,span,label,select,button,a),${k} .fm-fx .fm-fx-rows :where(a:not([data-strong]),a:not([data-strong]) span){color:inherit !important;}`
      + (schemed ? "" : `${k} .fm-fx-name img{${print(shape === "ticket" ? readableOn(ticketPaper(inkedFooter(d)).bg) : on)}}`);
    const words = `${k} :is(.fm-footer-main,.fm-footer-legal,.fm-footer-bar,.fm-footer-contact)`;
    return sheet
      + `${words},${words} :not(select,option,.fm-footer-signup form,.fm-footer-signup form *),${k} .fm-footer-giant{color:${on} !important;}`
      + `${k} :is(.fm-footer-rule,.fm-footer-brand,.fm-footer-icon-box,.fm-footer-contact){border-color:${rule} !important;}`
      + `${words} a:is(:hover,:focus-visible){text-decoration:underline;text-underline-offset:3px;}`
      + `${k} .fm-footer-icon-box:is(:hover,:focus-visible){border-color:${on} !important;}`
      + `${k} :focus-visible{outline-color:${on};}`
      + `${k} .fm-footer-pay-icon{opacity:.8 !important;}${k} .fm-footer-pay-icon:hover{opacity:1 !important;}`
      + (schemed ? "" : `${k} .fm-footer-brand img{${print(on)}}`);
  }
}

export function footerStyleCss(d: any = {}): string {
  const s = FOOTER_SCOPE;
  const padY = num(d.footerPaddingY, 32, 16, 160);
  const padYPhone = num(d.footerPaddingYMobile, 28, 16, 120);
  const colGap = num(d.footerColumnGap, 64, 16, 200);
  const linkGap = num(d.footerLinkGap, 8, 4, 32);
  const barPad = num(d.footerBarPaddingY, 12, 4, 40);
  const size = num(d.footerTextSize, 12, 10, 18);
  const design = footerDesign(d), shaped = Boolean(footerShape(d));
  // The six built differently put their own colours on every box, tile and paper (footerShapeVars).
  const schemed = shaped || Boolean(elementScheme(d, "footer"));
  const colour = (value: unknown) => schemed ? "" : ownColour(value);
  let css = `${s} .fm-footer-main{padding-top:${padY}px;padding-bottom:${padY}px;}`
    + `@media${DEVICE_MEDIA.mobile}{${s} .fm-footer-main{padding-top:${padYPhone}px;padding-bottom:${padYPhone}px;}}`
    + `${s} .fm-footer-groups{column-gap:${colGap}px;}`
    + `${s} .fm-footer-list>*+*{margin-top:${linkGap}px;}`
    + `${s} .fm-footer-text{font-size:${size}px !important;}`
    + `${s} .fm-footer-brand>[data-empty]{display:none !important;}`
    + `${s} .fm-footer-bar{padding-top:${barPad}px;padding-bottom:${barPad}px;}`
    // The other layouts place the link groups themselves; Big name, Contact first and Card keep the usual columns.
    + (["", "wordmark", "contact", "card"].includes(design) ? PHONE_GROUPS_CSS : "")
    + phoneTapTargetsCss(linkGap);
  if (design) css += `${s}{--fm-footer-pad:${padY}px;}@media${DEVICE_MEDIA.mobile}{${s}{--fm-footer-pad:${padYPhone}px;}}`;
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
  if (text && design) css += `${s} .fm-footer-copy{color:${text} !important;opacity:1;}` + (nameColour ? "" : `${s} .fm-footer-name{color:${text} !important;}`);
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
  const iconColour = shaped ? ownColour(d.footerPaymentIconColor) : colour(d.footerPaymentIconColor);
  if (iconColour) css += `${s} .fm-footer-pay-icons{color:${iconColour} !important;}`;
  if (d.showFooterDividers === false) css += `${s} .fm-footer-rule{border-top-width:0 !important;}`;
  const accent = colour(d.footerAccentColor) || "var(--accent, currentColor)";
  const rule = divider || RULE;
  const halftone = footerHalftoneOn(d);
  if (d.showFooterAccentLine !== false && !halftone && !shaped) {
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
  if (d.footerSocialBoxes !== false && !shaped) {
    const hoverBox = colour(d.footerSocialHoverColor) || accent;
    const box = Math.max(32, footerIconSize(d) + 18);
    css += `${s} .fm-footer-icon-box{width:${box}px;height:${box}px;display:inline-flex;align-items:center;justify-content:center;border:1px solid ${rule};transition:border-color .15s,color .15s;}`
      + `${s} .fm-footer-icon-box:hover,${s} .fm-footer-icon-box:focus-visible{border-color:${hoverBox} !important;color:${hoverBox} !important;}`;
  }
  return css + (["", "wordmark", "contact", "card"].includes(design) ? TABLET_STACK_CSS : "") + (halftone ? halftoneCss(d, Boolean(elementScheme(d, "footer"))) : "");
}
