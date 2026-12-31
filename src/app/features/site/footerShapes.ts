// Six footers that are built differently from columns over a bottom bar (31 December 2026; first built for the Colophon designer):
// ruled boxes, links as large rows, coloured tiles, a picture beside the words, a paper ticket and a line of large type
// that moves. They use the same links, pieces, colours and words as every other layout. The drawing is FooterShapes.tsx. Pure.
import type { CSSProperties } from "react";
import { categoryColours, inkOn } from "./categoryColours";
import { DEVICE_MEDIA } from "./breakpoints";
import { contrastRatio, elementScheme, readableOn } from "./colorSchemes";
import { getCopy } from "./storeCopy";

export const FOOTER_SHAPES = ["boxes", "links", "tiles", "picture", "ticket", "moving"] as const;
export type FooterShape = (typeof FOOTER_SHAPES)[number];
export const footerShape = (d: any): FooterShape | "" => ((FOOTER_SHAPES as readonly string[]).includes(d?.footerDesign) ? d.footerDesign : "");
/** The ones that keep a place for the newsletter sign-up; the other two take it in when the owner asks. */
export const shapeHoldsSignup = (d: any): boolean => ["boxes", "tiles", "ticket", "moving"].includes(footerShape(d));

const num = (value: unknown, fallback: number, min: number, max: number) => {
  const n = Number(value);
  return value !== "" && value != null && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};
const colour = (value: unknown) => (typeof value === "string" && !/[;{}<>]/.test(value) ? value.trim() : "");
/** Widest average letter of a heading face, in em: condensed ones are half as wide as they are tall. */
const letterWidth = (font: unknown): number => (/condensed|anton|bebas|oswald|shoulders|gothic/i.test(String(font ?? "")) && !/grotesk/i.test(String(font)) ? 0.5 : 0.72);
const alike = (a: string, b: string) => (contrastRatio(a, b) ?? 9) < 1.12;

export type FooterTone = { bg: string; ink: string };
/** The footer's own two colours as real values, so what stands on it can keep clear of them. */
export function footerGround(d: any): FooterTone {
  const set = elementScheme(d, "footer");
  if (set) return { bg: set.background, ink: set.text };
  const page = colour(d?.backgroundColor) || "#ffffff", bg = colour(d?.regions?.footerPanelBackground) || colour(d?.footerBg) || page;
  return { bg, ink: colour(d?.footerTextColor) || (alike(bg, page) && colour(d?.textColor) ? colour(d.textColor) : inkOn(bg, d)) };
}
/** The ticket's paper: the owner's colour, else the page's own, else the accent when the footer already has the page's colour. */
export function ticketPaper(d: any): FooterTone {
  const own = colour(d?.footerPaperColor), page = colour(d?.backgroundColor) || "#ffffff", accent = colour(d?.primaryColor), ground = footerGround(d).bg;
  const bg = own || [page, accent, colour(d?.surfaceColor)].find((c) => c && !alike(c, ground)) || footerGround(d).ink;
  return { bg, ink: inkOn(bg, d) };
}

/** The colours the footer stands in, for the CSS below. All of them the shop's. */
export function footerShapeVars(d: any): CSSProperties {
  const { bg, ink } = footerGround(d), set = Boolean(elementScheme(d, "footer")), accent = colour(d?.primaryColor), behind = Boolean(d?.footerPhotoUrl) && !["tiles", "picture"].includes(footerShape(d));
  const strong = !behind && (contrastRatio(ink, bg) ?? 21) >= 10;
  const lost = !accent || (contrastRatio(accent, bg) ?? 9) < 1.6;
  return {
    "--fx-bg": bg, "--fx-ink": ink, "--fx-line": (!set && colour(d?.footerDividerColor)) || "currentColor",
    // Headings step back on a plain ground; on a strong colour they keep their full ink, so they stay readable.
    "--fx-soft": (!set && colour(d?.footerHeadingColor)) || (strong ? `color-mix(in srgb, ${ink} 70%, ${bg})` : ink),
    "--fx-head": (!set && colour(d?.footerHeadingColor)) || "currentColor",
    "--fx-hover": (!set && colour(d?.footerLinkHoverColor)) || "currentColor",
    "--fx-btn": lost ? ink : accent, "--fx-btn-ink": lost ? bg : readableOn(accent),
    "--fx-pick": (contrastRatio(accent, bg) ?? 0) >= 3 ? accent : ink,
    "--fx-size": `${num(d?.footerTextSize, 12, 10, 18) + 4}px`, "--fx-gap": `${num(d?.footerLinkGap, 8, 4, 32)}px`, "--fx-col": `${num(d?.footerColumnGap, 64, 16, 200)}px`,
    "--fx-pad": `${num(d?.footerPaddingY, 32, 16, 160)}px`, "--fx-pad-phone": `${num(d?.footerPaddingYMobile, 28, 16, 120)}px`,
    "--fx-r": `${num(d?.buttonRadius, 999, 0, 999)}px`,
  } as CSSProperties;
}

// ── Tiles and boxes: four across, two on a phone ──
export type FooterCell = "signup" | "group" | "hours" | "picture" | "name" | "small";
export type PlacedCell<T> = { cell: T; wide: number; phone: number };
const WIDE: Record<FooterCell, number> = { signup: 2, group: 1, hours: 1, picture: 1, name: 2, small: 1 };
/** Which cell takes the room a row has left over. */
const STRETCH: FooterCell[] = ["name", "picture", "signup", "small", "hours", "group"];
/** Every row is filled to its end, whatever the shop shows: the cells go in order and the calmest one in a row grows. */
export function placeCells<T extends { kind: FooterCell }>(cells: T[]): PlacedCell<T>[] {
  const rows: PlacedCell<T>[][] = [[]];
  for (const cell of cells) {
    const row = rows[rows.length - 1], used = row.reduce((n, c) => n + c.wide, 0);
    const next = { cell, wide: WIDE[cell.kind], phone: cell.kind === "signup" || cell.kind === "name" ? 2 : 1 };
    if (used + next.wide > 4) rows.push([next]); else row.push(next);
  }
  for (const row of rows) {
    const left = 4 - row.reduce((n, c) => n + c.wide, 0);
    const grows = left > 0 ? STRETCH.map((kind) => row.findLast((c) => c.cell.kind === kind)).find(Boolean) : undefined;
    if (grows) grows.wide += left;
  }
  const all = rows.flat(), single = all.filter((c) => c.phone === 1);
  if (single.length % 2) single[single.length - 1].phone = 2;
  return all;
}

/** Each tile's colour: the shop's four in turn for what people use, its own words' colour under the name. */
export function tileTone(d: any, kind: FooterCell, at: number): FooterTone {
  const page = colour(d?.backgroundColor) || "#ffffff", ground = footerGround(d);
  if (kind === "name") return { bg: ground.ink, ink: ground.bg };
  if (kind === "small") {
    const bg = [colour(d?.surfaceColor), page].find((c) => c && !alike(c, ground.bg));
    return bg ? { bg, ink: inkOn(bg, d) } : { bg: "transparent", ink: ground.ink };
  }
  const bg = categoryColours(d)[at % 4];
  return { bg, ink: inkOn(bg, d) };
}

/** The name in large letters, sized to the box it stands in; a long name of several words may take two lines. */
export function boxedName(name: string, d: any, most: number): CSSProperties {
  const text = String(name || "").trim(), words = text.split(/\s+/), letters = Math.max(3, Array.from(text).length);
  const longest = Math.max(...words.map((w) => Array.from(w).length)), two = words.length > 1 && letters > 9;
  const fits = Math.max(3, two ? Math.max(longest, Math.ceil(letters * 0.62)) : letters) * (letterWidth(d?.headingFont) === 0.5 ? 0.46 : 0.62);
  return { "--fx-name": `min(${Math.round(most * num(d?.footerGiantSize, 100, 30, 100) / 100)}px, ${(100 / fits).toFixed(2)}cqi)`, whiteSpace: two ? "normal" : "nowrap" } as CSSProperties;
}

/** The words of each layout, only when the owner has written them. */
export const inviteHeading = (d: any): string => String(getCopy(d, "footerInviteHeading") ?? "").trim();
export const movingLine = (d: any): string => String(getCopy(d, "footerMovingLine") ?? "").trim();
/** How often the line repeats in one half, so even a short one is wider than a wide screen. */
export const movingRepeats = (line: string): number => Math.max(1, Math.min(12, Math.ceil(64 / (Array.from(line).length + 4))));
export const movingSeconds = (d: any): number => num(d?.footerMovingSpeed, 40, 10, 120);

/** Which half the picture stands on. */
export const pictureRight = (d: any): boolean => footerShape(d) === "picture" && d?.footerPictureSide === "right";

const F = (shape: string) => `[data-fm-footer][data-footer-design="${shape}"]`;
const SIDE = "var(--page-side, clamp(16px, 2vw, 28px))";
const PHONE = `@media${DEVICE_MEDIA.mobile}`, TABLET = "@media (max-width:1023.98px)";
const HEAD = "font-family:var(--heading-font, inherit);font-weight:var(--rp-heading-weight, 600);text-wrap:balance;color:inherit;";
const X = "[data-fm-footer][data-footer-shape][data-footer-shape]:not(#fm-x)";

/** Shared by all six. The attribute twice and :not(#fm-x) outrank the small-letter classes the pieces carry elsewhere. */
const BASE = `${X}{border-top-width:0;background-color:var(--fx-bg);color:var(--fx-ink);}`
  + `${X} .fm-fx{position:relative;z-index:1;font-size:var(--fx-size);line-height:1.4;}`
  + `${X} .fm-fx :is(a,button):hover{color:var(--fx-hover);}${X} .fm-fx p{margin:0;}`
  + `${X} .fm-fx nav{display:block;min-width:0;}`
  + `${X} .fm-fx .fm-footer-heading{margin:0 0 12px;font-size:inherit;letter-spacing:0;text-transform:none;color:var(--fx-head);font-weight:600;}`
  + `${X} .fm-fx .fm-footer-heading:has(> span:empty){display:none;}`
  + `${X} .fm-footer-list{display:grid;gap:var(--fx-gap);overflow-wrap:anywhere;}${X} .fm-footer-list a{text-underline-offset:.25em;}${X} .fm-footer-list a:hover{text-decoration:underline;}`
  + `${X} .fm-footer-list>*+*{margin-top:0;}${X} .fm-footer-hours{min-width:0;}${X} .fm-footer-hour-list{gap:var(--fx-gap);}`
  + `${X} .fm-fx-name{margin:0;${HEAD}font-size:var(--fx-name);line-height:.9;letter-spacing:-.045em;}`
  + `${X} .fm-fx-name img{display:block;max-width:100%;height:auto;object-fit:contain;}`
  + `${X} .fm-fx-words{display:grid;gap:6px;max-width:34em;}`
  // The small print, and the pieces beside it.
  + `${X} .fm-fx-small{display:flex;flex-direction:column;gap:12px;}${X} .fm-fx-laws{display:flex;flex-direction:column;gap:var(--fx-gap);}`
  + `${X} .fm-footer-copy{font-size:max(13px, calc(var(--fx-size) - 2px));line-height:1.5;letter-spacing:0;text-transform:none;color:inherit;opacity:1;}`
  + `${X} .fm-fx-bits{display:flex;flex-wrap:wrap;align-items:center;gap:12px 20px;}${X} .fm-fx-bits:empty{display:none;}`
  + `${X} .fm-fx-bits select{max-width:100%;color:inherit;border-color:color-mix(in srgb, currentColor 35%, transparent);}${X} .fm-fx-bits option{background:var(--bg-color, #fff);color:rgb(var(--fg-rgb, 26, 26, 26));}${X} .fm-fx-bits>*{min-width:0;max-width:100%;}${X} .fm-fx-bits>:empty{display:none;}${X} .fm-fx-bits :is(label,select){min-width:0;}${X} .fm-footer-pay-icons{color:inherit;}${X} .fm-footer-icon{color:inherit;}`
  + `${X} .fm-footer-icon-box{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border:1px solid color-mix(in srgb, currentColor 35%, transparent);}${X} .fm-footer-icon-box:hover{border-color:currentColor;}`
  // The sign-up: a heading, its words and one line to type on.
  + `${X} .fm-footer-signup{display:flex;flex-direction:column;border:0;padding:0;margin:0;text-align:left;}${X} .fm-footer-signup>*{margin:0;}`
  + `${X} .fm-footer-signup h3{margin:0;${HEAD}font-size:clamp(28px, 3vw, 44px);line-height:1.05;letter-spacing:-.025em;}`
  + `${X} .fm-footer-signup p{max-width:38ch;margin-top:12px;font-size:inherit;letter-spacing:0;text-transform:none;color:inherit;}${X} .fm-footer-signup p[data-empty]{display:none;}`
  + `${X} .fm-footer-signup form{gap:0;width:100%;max-width:none;margin-top:28px;border-bottom:1px solid currentColor;}`
  + `${X} .fm-footer-signup input{height:48px;padding:0;border:0;border-radius:0;background:none;font-size:max(16px, var(--fx-size));color:inherit;}${X} .fm-footer-signup input::placeholder{color:inherit;opacity:.78;}`
  + `${X} .fm-footer-signup form:focus-within{outline:2px solid currentColor;outline-offset:3px;}${X} .fm-footer-signup input:focus{outline:none;}`
  + `${X} .fm-footer-signup .fm-newsletter-btn{min-height:44px;padding:0 0 0 16px;border:0;background:none;box-shadow:none;color:inherit;font-size:max(15px, var(--fx-size));font-weight:600;letter-spacing:0;text-transform:none;}`
  + `${X} .fm-footer-signup .fm-newsletter-btn:hover{color:inherit;transform:none;text-decoration:underline;text-underline-offset:.25em;}${X} .fm-footer-signup .fm-newsletter-btn svg{display:none;}`
  // Phones: every link is a comfortable tap.
  + `${PHONE}{${X} .fm-footer-list{gap:max(0px, calc(var(--fx-gap) - 8px));}${X} .fm-footer-list a,${X} .fm-fx-laws a{display:flex;align-items:center;min-height:42px;}${X} .fm-fx-laws{gap:0;}${X} .fm-fx .fm-footer-heading{margin-bottom:6px;}}`;

/** A filled box with the button inside, for the layouts that stand on strong colours. */
const boxedForm = (s: string, line = "") => `${s} .fm-footer-signup form{align-items:center;padding:5px;border:0;${line}border-radius:min(var(--fx-r), 32px);background:var(--bg-color, #fff);color:rgb(var(--fg-rgb, 26, 26, 26));}`
  + `${s} .fm-footer-signup input{padding:0 0 0 16px;}`
  + `${s} .fm-footer-signup .fm-newsletter-btn{padding:0 22px;border-radius:min(var(--fx-r), 28px);background:rgb(var(--fg-rgb, 26, 26, 26));color:var(--bg-color, #fff);}`
  + `${s} .fm-footer-signup .fm-newsletter-btn:hover{color:var(--bg-color, #fff);text-decoration:none;opacity:.86;}`;

/** Four across and two on a phone (placeCells). */
const cells = (s: string, gap: string) => `${s} .fm-fx-grid{display:grid;grid-template-columns:repeat(4, minmax(0, 1fr));gap:${gap};}`
  + `${s} .fm-fx-cell{grid-column:span var(--w);display:flex;flex-direction:column;min-width:0;container-type:inline-size;}`
  + `${s} .fm-fx-cell[data-cell="signup"]{justify-content:space-between;}${s} .fm-fx-cell[data-cell="signup"]>.fm-footer-signup{flex:1;justify-content:space-between;}`
  + `${s} .fm-fx-cell[data-cell="name"]{justify-content:space-between;gap:36px;}${s} .fm-fx-cell[data-cell="name"] .fm-fx-name{margin-top:auto;padding-bottom:.06em;}`
  + `${s} .fm-fx-cell[data-cell="small"] .fm-fx-small{flex:1;justify-content:flex-end;}`
  // The small print with a row to itself lies flat.
  + `@media (min-width:768px){${s} .fm-fx-cell[data-row]{min-height:0;}${s} .fm-fx-cell[data-row] .fm-fx-small{flex-flow:row wrap;align-items:center;justify-content:space-between;gap:12px 32px;}${s} .fm-fx-cell[data-row] .fm-fx-laws{flex-flow:row wrap;gap:6px 22px;}}`
  + `${PHONE}{${s} .fm-fx-grid{grid-template-columns:repeat(2, minmax(0, 1fr));}${s} .fm-fx-cell{grid-column:span var(--p);}${s} .fm-fx-cell[data-cell="name"]{order:9;gap:24px;}}`;

const boxes = F("boxes") + "[data-footer-shape][data-footer-shape]:not(#fm-x)", tiles = F("tiles") + "[data-footer-shape][data-footer-shape]:not(#fm-x)", links = F("links") + "[data-footer-shape][data-footer-shape]:not(#fm-x)";
const picture = F("picture") + "[data-footer-shape][data-footer-shape]:not(#fm-x)", ticket = F("ticket") + "[data-footer-shape][data-footer-shape]:not(#fm-x)", moving = F("moving") + "[data-footer-shape][data-footer-shape]:not(#fm-x)";

const CSS: Record<FooterShape, string> = {
  // Each box draws its own top and left line; the first of each is the footer's edge.
  boxes: cells(boxes, "0") + `${boxes}{border-bottom:1px solid var(--fx-line);overflow-x:clip;}${boxes} .fm-fx-grid{margin-left:-1px;}`
    + `${boxes} .fm-fx-cell{padding:var(--fx-pad) ${SIDE};border:0 solid var(--fx-line);border-width:1px 0 0 1px;min-height:200px;}`
    + `${boxes} .fm-fx .fm-footer-heading{color:var(--fx-soft);font-weight:inherit;}`
    + `${boxes} .fm-fx-cell[data-cell="name"]{background:color-mix(in srgb, var(--fx-ink) 7%, transparent);}`
    + `${PHONE}{${boxes} .fm-fx-cell{padding:var(--fx-pad-phone) 16px;min-height:0;}}`,
  tiles: cells(tiles, "14px") + `${tiles} .fm-fx-grid{padding:var(--fx-pad) ${SIDE};}`
    + `${tiles} .fm-fx-cell{min-height:210px;padding:clamp(18px, 2vw, 24px) clamp(18px, 2.1vw, 26px);border-radius:26px;overflow:hidden;background:var(--t);color:var(--ti);}`
    + `${tiles} .fm-fx-cell[data-cell="signup"]{min-height:260px;}${tiles} .fm-footer-signup h3{font-size:clamp(32px, 3.7vw, 54px);line-height:1;letter-spacing:-.035em;max-width:9em;}`
    + `${tiles} .fm-footer-signup form{max-width:440px;}` + boxedForm(tiles)
    + `${tiles} .fm-fx .fm-footer-heading{${HEAD}font-size:1.25em;letter-spacing:-.01em;}`
    + `${tiles} .fm-fx-cell[data-cell="picture"]{padding:0;position:relative;}${tiles} .fm-fx-cell[data-cell="picture"] img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;}`
    + `${tiles} .fm-fx-cell :is(a,button):not(.fm-newsletter-btn):hover{color:inherit;}`
    + `${PHONE}{${tiles} .fm-fx-grid{gap:10px;padding:var(--fx-pad-phone) 14px;}${tiles} .fm-fx-cell{min-height:0;border-radius:20px;padding:18px;}${tiles} .fm-fx-cell[data-cell="signup"]{min-height:0;}${tiles} .fm-fx-cell[data-cell="picture"]{min-height:160px;}${tiles} .fm-fx-cell[data-cell="name"]{min-height:130px;}}`,
  links: `${links} .fm-fx{padding:calc(var(--fx-pad) - 14px) ${SIDE} var(--fx-pad);}`
    + `${links} .fm-fx-rows[data-two]{display:grid;grid-template-columns:repeat(2, minmax(0, 1fr));column-gap:clamp(24px, 4vw, 64px);}`
    + `${links} .fm-fx-row{position:relative;display:grid;grid-template-columns:minmax(0, 1fr) auto auto;align-items:center;gap:0 36px;padding:.18em 0 .22em;border-bottom:1px solid color-mix(in srgb, var(--fx-line) 32%, transparent);font-size:var(--row, 72px);}`
    + `${links} .fm-fx-row a{${HEAD}font-size:1em;line-height:1.02;letter-spacing:-.04em;padding:.08em 0;overflow-wrap:anywhere;}${links} .fm-fx-row a::after{content:"";position:absolute;inset:0;}`
    + `${links} .fm-fx-row small{font-size:var(--fx-size);line-height:1.35;opacity:.86;}${links} .fm-fx-row svg{grid-column:3;width:.6em;height:.6em;flex:none;transition:transform .2s;}`
    + `${links} .fm-fx-row[data-strong] :is(a,small,svg){color:var(--fx-pick);}${links} .fm-fx-row:hover svg{transform:translate(.06em, -.06em);}${links} .fm-fx-row:hover :is(a,svg){color:var(--fx-hover);}`
    + `${links} .fm-fx-foot{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:28px var(--fx-col);padding-top:28px;}`
    + `${links} .fm-fx-foot .fm-fx-name{font-size:1.25em;line-height:1.2;letter-spacing:-.01em;}${links} .fm-fx-foot .fm-footer-signup{flex:0 1 420px;}${links} .fm-footer-signup h3{font-size:1.5em;}${links} .fm-footer-signup form{margin-top:12px;}`
    + `${links} .fm-fx-small{max-width:46em;}${links} .fm-fx-laws{flex-flow:row wrap;gap:6px 22px;}`
    + `@media (min-width:768px){${links} .fm-fx-foot>.fm-fx-small{align-items:flex-end;text-align:right;}${links} .fm-fx-laws{justify-content:flex-end;}}`
    + `${TABLET}{${links} .fm-fx-row{font-size:min(var(--row, 72px), 48px);}${links} .fm-fx-rows[data-two]{display:block;}}`
    + `${PHONE}{${links} .fm-fx{padding:calc(var(--fx-pad-phone) - 16px) 16px var(--fx-pad-phone);}${links} .fm-fx-row{grid-template-columns:minmax(0, 1fr) auto;gap:0 12px;padding:14px 0;font-size:min(var(--row, 72px), 35px);}${links} .fm-fx-row small{grid-row:2;}${links} .fm-fx-row svg{grid-column:2;grid-row:1 / -1;}${links} .fm-fx-row a{padding:0;}${links} .fm-fx-foot{flex-direction:column;}${links} .fm-fx-foot .fm-footer-signup{flex:none;width:100%;}}`,
  picture: `${picture} .fm-fx{display:grid;grid-template-columns:minmax(0, 1fr);}${picture} .fm-fx:has(>.fm-fx-pic){grid-template-columns:repeat(2, minmax(0, 1fr));min-height:min(680px, 86vh);}`
    + `${picture} .fm-fx-pic{position:relative;overflow:hidden;min-height:260px;display:flex;align-items:flex-end;padding:clamp(20px, 3vw, 44px);background:var(--fx-btn);color:var(--fx-btn-ink);container-type:inline-size;}${picture}[data-footer-side="right"] .fm-fx-pic{order:2;}`
    + `${picture} .fm-fx-pic img:not(.fm-fx-name img){position:absolute;inset:0;width:100%;height:100%;object-fit:cover;}`
    + `${picture} .fm-fx-side{display:flex;flex-direction:column;gap:clamp(36px, 5vw, 72px);min-width:0;padding:calc(var(--fx-pad) + 12px) clamp(20px, 3vw, 44px) var(--fx-pad);}`
    + `${picture} .fm-fx-invite{margin:0;${HEAD}font-size:clamp(34px, 4.2vw, 60px);line-height:1.02;letter-spacing:-.035em;max-width:10em;}${picture} .fm-fx-invite+*{margin-top:18px;}${picture} .fm-fx-words{font-size:1.12em;line-height:1.5;}`
    + `${picture} .fm-fx-cols{display:grid;grid-template-columns:repeat(auto-fit, minmax(130px, 1fr));gap:32px min(var(--fx-col), 4vw);margin-top:auto;}`
    + `${picture} .fm-fx .fm-footer-heading{color:var(--fx-soft);font-weight:inherit;}${picture} .fm-fx-laws{flex-flow:row wrap;gap:6px 22px;}`
    + `${PHONE}{${picture} .fm-fx:has(>.fm-fx-pic){grid-template-columns:minmax(0, 1fr);min-height:0;}${picture} .fm-fx-pic,${picture}[data-footer-side="right"] .fm-fx-pic{order:0;}${picture} .fm-fx-side{padding:var(--fx-pad-phone) 16px;}${picture} .fm-fx-cols{grid-template-columns:repeat(2, minmax(0, 1fr));}${picture} .fm-footer-hours:nth-child(odd){grid-column:1 / -1;}${picture} .fm-fx-laws{gap:0 22px;}}`,
  // The bites along both short sides are cut out of the paper, so whatever lies behind shows through them.
  ticket: `${ticket} .fm-fx{padding:calc(var(--fx-pad) * 2) ${SIDE} var(--fx-pad);}`
    + `${ticket} .fm-fx-paper{display:grid;grid-template-columns:minmax(0, 1.35fr) repeat(var(--n, 2), minmax(0, 1fr));max-width:1500px;margin:0 auto;padding:44px 20px;background:var(--paper);color:var(--paper-ink);--r:14px;--fx-hover:currentColor;--fx-head:currentColor;`
      + `-webkit-mask:radial-gradient(circle var(--r) at 0 50%, transparent 97%, black) 0 0 / 51% 44px repeat-y, radial-gradient(circle var(--r) at 100% 50%, transparent 97%, black) 100% 0 / 51% 44px repeat-y;mask:radial-gradient(circle var(--r) at 0 50%, transparent 97%, black) 0 0 / 51% 44px repeat-y, radial-gradient(circle var(--r) at 100% 50%, transparent 97%, black) 100% 0 / 51% 44px repeat-y;}`
    + `${ticket} .fm-fx-part{display:flex;flex-direction:column;justify-content:center;gap:14px;min-width:0;padding:6px clamp(18px, 2.6vw, 40px);container-type:inline-size;}${ticket} .fm-fx-part:has(>nav){gap:var(--fx-gap);}${ticket} .fm-fx-part+.fm-fx-part{border-left:3px dashed color-mix(in srgb, currentColor 34%, transparent);}`
    + `${ticket} .fm-fx-part .fm-fx-name{color:var(--paper-name);}${ticket} .fm-fx-words{font-size:1.15em;}`
    + `${ticket} .fm-footer-hours{min-width:0;}${ticket} .fm-footer-hour-list>div{flex-wrap:nowrap;gap:8px;align-items:baseline;}${ticket} .fm-footer-hour-list dt{flex:1;display:flex;align-items:baseline;gap:8px;}${ticket} .fm-footer-hour-list div:has(dd) dt::after{content:"";flex:1;min-width:12px;border-bottom:2px dotted color-mix(in srgb, currentColor 45%, transparent);}${ticket} .fm-footer-hour-list dd{text-align:right;}`
    + `${ticket} .fm-fx-part .fm-footer-list{${HEAD}font-size:1.3em;line-height:1.3;}${ticket} .fm-fx-part[data-many] .fm-footer-list{font-size:1.05em;}${ticket} .fm-fx .fm-footer-heading{margin-bottom:8px;opacity:.86;}`
    + `${ticket} .fm-fx-paper[data-lone]{grid-template-columns:minmax(0, 1fr);}${ticket} .fm-fx-paper[data-lone] .fm-footer-list{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 44px;}${ticket} .fm-fx-pair{display:grid;grid-template-columns:repeat(2, minmax(0, 1fr));gap:20px;}${ticket} .fm-fx-stub{display:flex;flex-direction:column;align-items:center;gap:28px;padding-top:28px;text-align:center;}`
    + `${ticket} .fm-footer-signup{align-items:center;width:100%;max-width:560px;text-align:center;}${ticket} .fm-footer-signup h3{font-size:1.5em;letter-spacing:-.01em;}${ticket} .fm-footer-signup p{margin-inline:auto;}${ticket} .fm-footer-signup form{align-items:center;margin-top:16px;padding:5px;border:2px solid currentColor;border-radius:min(var(--fx-r), 32px);}${ticket} .fm-footer-signup input{padding:0 0 0 18px;}`
    + `${ticket} .fm-footer-signup .fm-newsletter-btn{padding:0 24px;border-radius:min(var(--fx-r), 28px);background:var(--fx-btn);color:var(--fx-btn-ink);}${ticket} .fm-footer-signup .fm-newsletter-btn:hover{color:var(--fx-btn-ink);text-decoration:none;opacity:.88;}`
    + `${ticket} .fm-fx-small{align-items:center;}${ticket} .fm-fx-laws{flex-flow:row wrap;justify-content:center;gap:6px 22px;}${ticket} .fm-fx-bits{justify-content:center;}`
    + `${TABLET}{${ticket} .fm-fx-paper{grid-template-columns:minmax(0, 1fr);padding:22px 30px;--r:9px;text-align:center;}${ticket} .fm-fx-part{padding:22px 0;}${ticket} .fm-fx-part+.fm-fx-part{border-left:0;border-top:3px dashed color-mix(in srgb, currentColor 34%, transparent);}${ticket} .fm-fx-words{margin-inline:auto;}${ticket} .fm-footer-hours{width:100%;max-width:440px;margin-inline:auto;}${ticket} .fm-fx-part .fm-footer-list a{justify-content:center;}}`
    + `${PHONE}{${ticket} .fm-fx{padding:var(--fx-pad-phone) 16px;}}`,
  moving: `${moving}{overflow-x:clip;}${moving} .fm-fx-line{overflow:hidden;border-bottom:3px solid var(--fx-line);}`
    + `${moving} .fm-fx-run{display:flex;width:max-content;${HEAD}font-size:clamp(46px, 5.7vw, 96px);line-height:1;letter-spacing:-.04em;white-space:nowrap;padding:.42em 0 .5em;animation:marquee var(--fx-time, 40s) linear infinite;}`
    + `${moving} .fm-fx-run>span{flex:none;padding-left:${SIDE};}${moving} .fm-fx-run i{font-style:normal;margin:0 .3em;color:var(--fx-pick);}${moving} .fm-fx-run i:empty{margin:0 .35em;}`
    + `${moving} .fm-fx-line{position:relative;}${moving} .fm-fx-pause{position:absolute;right:${SIDE};bottom:10px;display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border:0;border-radius:999px;background:var(--fx-ink);color:var(--fx-bg);opacity:0;transition:opacity .15s;}${moving} .fm-fx-line:hover .fm-fx-pause,${moving} .fm-fx-pause:focus-visible,${moving} .fm-fx-line[data-still] .fm-fx-pause{opacity:1;}${moving} .fm-fx-pause:hover{color:var(--fx-bg);}@media (hover:none){${moving} .fm-fx-pause{opacity:1;width:32px;height:32px;bottom:6px;}}`
    + `${moving} .fm-fx-line:hover .fm-fx-run,${moving} .fm-fx-line[data-still] .fm-fx-run{animation-play-state:paused;}`
    + `@media (prefers-reduced-motion:reduce){${moving} .fm-fx-run{animation:none;}${moving} .fm-fx-pause{display:none;}}`
    + `${moving} .fm-fx-body{display:grid;grid-template-columns:repeat(var(--n, 2), minmax(0, 1fr)) minmax(0, 2fr);gap:36px min(var(--fx-col), 4vw);padding:var(--fx-pad) ${SIDE} calc(var(--fx-pad) * 1.5);}${moving} .fm-fx-body[data-plain]{grid-template-columns:repeat(var(--n, 2), minmax(0, 1fr));}`
    + `${moving} .fm-fx .fm-footer-heading{${HEAD}font-size:1.2em;letter-spacing:-.01em;}${moving} .fm-footer-signup h3{font-size:1.5em;letter-spacing:-.015em;}${moving} .fm-footer-signup form{margin-top:16px;}` + boxedForm(moving, "box-shadow:inset 0 0 0 1.5px var(--fx-ink);")
    + `${moving} .fm-fx-last{display:grid;grid-template-columns:minmax(0, 1fr);min-width:0;gap:28px;align-content:start;}`
    + `${moving} .fm-fx-small{flex-flow:row wrap;align-items:center;justify-content:space-between;gap:12px 28px;padding:0 ${SIDE} var(--fx-pad);}${moving} .fm-fx-laws{flex-flow:row wrap;gap:6px 22px;}`
    + `${TABLET}{${moving} .fm-fx-body{grid-template-columns:repeat(2, minmax(0, 1fr));}${moving} .fm-fx-last{grid-column:1 / -1;order:-1;}${moving} .fm-footer-hours:nth-child(odd){grid-column:1 / -1;}}`
    + `${PHONE}{${moving} .fm-fx-body{padding:var(--fx-pad-phone) 16px;gap:28px 16px;}${moving} .fm-fx-small{padding:0 16px var(--fx-pad-phone);}}`,
};
export const footerShapeCss = (d: any): string => { const shape = footerShape(d); return shape ? BASE + CSS[shape] : ""; };

/** Large links stay large while there are few of them, and stand in two columns once there are many. */
export const linkRowSize = (count: number): number => (count <= 5 ? 72 : count <= 7 ? 58 : 46);
