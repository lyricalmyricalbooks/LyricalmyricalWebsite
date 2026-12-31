// Six footers that are built differently from columns over a bottom bar (31 December 2026; first built for the Colophon designer):
// ruled boxes, links as large rows, coloured tiles, a picture beside the words, a paper ticket and a line of large type
// that moves. They use the same links, pieces, colours and words as every other layout. The drawing is FooterShapes.tsx, its look footerShapeParts.ts (both loaded by frameShapes.ts). Pure.
import type { CSSProperties } from "react";
import { inkOn } from "./categoryColours";
import { contrastRatio, elementScheme, readableOn } from "./colorSchemes";
import { getCopy } from "./storeCopy";

export const FOOTER_SHAPES = ["boxes", "links", "tiles", "picture", "ticket", "moving"] as const;
export type FooterShape = (typeof FOOTER_SHAPES)[number];
export const footerShape = (d: any): FooterShape | "" => ((FOOTER_SHAPES as readonly string[]).includes(d?.footerDesign) ? d.footerDesign : "");
/** The ones that keep a place for the newsletter sign-up; the other two take it in when the owner asks. */
export const shapeHoldsSignup = (d: any): boolean => ["boxes", "tiles", "ticket", "moving"].includes(footerShape(d));

export const num = (value: unknown, fallback: number, min: number, max: number) => {
  const n = Number(value);
  return value !== "" && value != null && Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
};
export const colour = (value: unknown) => (typeof value === "string" && !/[;{}<>]/.test(value) ? value.trim() : "");
/** Widest average letter of a heading face, in em: condensed ones are half as wide as they are tall. */
export const letterWidth = (font: unknown): number => (/condensed|anton|bebas|oswald|shoulders|gothic/i.test(String(font ?? "")) && !/grotesk/i.test(String(font)) ? 0.5 : 0.72);
export const alike = (a: string, b: string) => (contrastRatio(a, b) ?? 9) < 1.12;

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

/** The words of each layout, only when the owner has written them. */
export const inviteHeading = (d: any): string => String(getCopy(d, "footerInviteHeading") ?? "").trim();
export const movingLine = (d: any): string => String(getCopy(d, "footerMovingLine") ?? "").trim();
/** Which half the picture stands on. */
export const pictureRight = (d: any): boolean => footerShape(d) === "picture" && d?.footerPictureSide === "right";
