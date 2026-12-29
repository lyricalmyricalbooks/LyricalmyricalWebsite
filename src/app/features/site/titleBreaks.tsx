import { Fragment, type ReactNode } from "react";
import { PHONE_MAX } from "./breakpoints";

// Long book and page titles on narrow screens. A title such as "Sistema_non_autorizzato" has no space to
// break at, so the browser used to split it mid-word; a page title could split one long word the same way.

/**
 * The title with an invisible break point after each underscore or slash. The text itself is unchanged.
 * `transform` is the title's letter case: with "capitalize" the browser takes a break point for a new word, so
 * the later pieces keep their own letters ("Sistema_non", never "Sistema_Non").
 */
export function breakableTitle(title: unknown, transform?: unknown): ReactNode {
  const text = String(title ?? "");
  const parts = text.split(/(?<=[_/])(?=[^_/\s])/);
  return parts.length < 2 ? text : parts.map((part, i) => (
    <Fragment key={i}>{i > 0 && <wbr />}{i > 0 && transform === "capitalize" ? <span style={{ textTransform: "none" }}>{part}</span> : part}</Fragment>
  ));
}

/** Letters in the longest piece that has to stay on one line. */
export const longestTitlePiece = (title: unknown): number =>
  String(title ?? "").split(/\s+|(?<=[_/])/).reduce((n, w) => Math.max(n, Array.from(w).length), 0);

/** Widest average capital letter of a wide heading font, in em (Archivo at full width needs about 0.77). */
const WIDE_LETTER_EM = 0.8;
/** Tailwind sizes the page titles use on phones (text-3xl … text-6xl), in px. */
const PHONE_TITLE_PX: Record<string, number> = { sm: 30, md: 36, lg: 48, xl: 60 };

/**
 * Phones: a page title shrinks just enough for its longest word to stay whole. `size` is the size the owner
 * set (0 = the picked step). Empty when even the narrowest phone has room. 48px = the page's side margins.
 */
export function phoneTitleFitCss(selector: string, title: unknown, step: unknown, size = 0): string {
  const px = size || PHONE_TITLE_PX[String(step)] || PHONE_TITLE_PX.md;
  const em = Math.round(longestTitlePiece(title) * WIDE_LETTER_EM * 100) / 100;
  if (!em || em * px <= 320 - 48) return "";
  return `@media (max-width:${PHONE_MAX}px){${selector}{font-size:min(${px}px, calc((100vw - 48px) / ${em})) !important;}}`;
}
