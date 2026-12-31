// The look an owner gives one piece of words with the bar above them in Studio: six sizes (one of their own on phones), bold,
// italic, and a colour (one of the site's own, or any). It is kept beside the words:
//   a section's words   settings.wordStyles = { title: { size: "L", bold: true, color: "accent" } }   (a card's on the card)
//   the shop's own      design.siteWords    = { footerAbout: { italic: true } }   by `data-studio-copy` / `data-studio-style-text`
// Words that are a whole part of a page (a region) have settings of their own already, and the bar writes those instead.
// Nothing set = nothing drawn, so a page without word styles is exactly as it was.
import { UP_TO } from "./breakpoints";

export type WordSize = "XS" | "S" | "M" | "L" | "XL" | "XXL";
export type WordColor = "text" | "soft" | "accent";
export type WordStyle = { size?: Exclude<WordSize, "M">; /** On phones only; none = the same as everywhere. */ phoneSize?: WordSize; bold?: boolean; italic?: boolean; color?: WordColor | string };
export type WordStyles = Record<string, WordStyle>;

/** The site's own colours, by the names the storefront already uses, so a part's colour scheme moves them too. */
export const WORD_COLORS: Record<WordColor, string> = { text: "rgb(var(--fg-rgb))", soft: "var(--muted)", accent: "var(--accent)" };
/** Every heading has its own size rules, so a size scales what is there instead of naming one. Smallest first: the bar steps through them. */
export const WORD_SIZES: { id: WordSize; label: string; scale: number }[] = [
  { id: "XS", label: "Tiny", scale: 0.65 }, { id: "S", label: "Small", scale: 0.8 }, { id: "M", label: "Normal", scale: 1 },
  { id: "L", label: "Large", scale: 1.3 }, { id: "XL", label: "Larger", scale: 1.7 }, { id: "XXL", label: "Huge", scale: 2.2 },
];
const SIZES = Object.fromEntries(WORD_SIZES.map(s => [s.id, String(s.scale)])) as Record<WordSize, string>;
export const isWordSize = (v: unknown): v is WordSize => typeof v === "string" && Object.hasOwn(SIZES, v);
/** The two biggest would run off a phone, so there they draw as Large until phones get a size of their own. */
const TOO_BIG_FOR_PHONES = new Set<unknown>(["XL", "XXL"]);
/** How much bigger or smaller a size draws, on computers or on phones; undefined = as it is. */
export function wordScale(size: unknown, phoneSize?: unknown, phone = false): string | undefined {
  if (!phone) return isWordSize(size) && size !== "M" ? SIZES[size] : undefined;
  return isWordSize(phoneSize) ? SIZES[phoneSize] : TOO_BIG_FOR_PHONES.has(size) ? SIZES.L : undefined;
}
const isHex = (c: unknown): c is string => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c);
const safeId = (id: unknown) => String(id ?? "").replace(/[^\w:.-]/g, "");
// Parts paint their words inline, so the owner's own choice for these words has to outrank that.
const outrank = (rules: string[]) => rules.map(rule => `${rule}!important`).join(";");

// The footer's and a part's own colour rules name their words through several attributes; a choice for these very words wins over them.
const strong = (selector: string) => selector.repeat(6);

function declarations(style: WordStyle): string {
  const out: string[] = [];
  const scale = wordScale(style.size);
  if (scale) out.push(`zoom:${scale}`);
  if (typeof style.bold === "boolean") out.push(`font-weight:${style.bold ? 700 : 400}`);
  if (typeof style.italic === "boolean") out.push(`font-style:${style.italic ? "italic" : "normal"}`);
  if (style.color && Object.hasOwn(WORD_COLORS, style.color)) out.push(`color:${WORD_COLORS[style.color as WordColor]}`);
  else if (isHex(style.color)) out.push(`color:${style.color}`);
  return outrank(out);
}

function rulesFor(styles: unknown, selector: (key: string) => string): string {
  if (!styles || typeof styles !== "object") return "";
  return Object.entries(styles as WordStyles).map(([key, style]) => {
    if (!/^[\w-]+$/.test(key) || !style || typeof style !== "object") return "";
    const words = selector(key), body = declarations(style);
    const onPhones = wordScale(style.size, style.phoneSize, true);
    return (body ? `${words}{${body}}` : "") + (onPhones ? `@media ${UP_TO.mobile}{${words}{${outrank([`zoom:${onPhones}`])}}}` : "");
  }).join("");
}

/** The CSS for every styled piece of words in one section, its cards included. "" when nothing is styled. */
export function wordStyleCss(sectionId: string, settings: any): string {
  const section = strong(`[data-fm-section="${safeId(sectionId)}"]`), at = (key: string) => `[data-theme-field="${key}"]`;
  // A card's words share key names with the section's own ("title"), so the section's rules stop at its cards.
  let css = rulesFor(settings?.wordStyles, key => `${section} ${at(key)}:not([data-fm-block] ${at(key)},[data-block-id] ${at(key)})`);
  const walk = (blocks: unknown, depth: number) => {
    if (!Array.isArray(blocks) || depth > 6) return;
    for (const block of blocks) {
      if (!block || typeof block !== "object" || !block.id) continue;
      const id = safeId(block.id), card = `:is([data-fm-block="${id}"],[data-block-id="${id}"])`;
      css += rulesFor(block.wordStyles, key => `${section} ${card} ${at(key)}:not(${card} :is([data-fm-block],[data-block-id]) ${at(key)})`);
      walk(block.children, depth + 1);
    }
  };
  for (const value of Object.values(settings || {})) walk(value, 0);
  return css;
}

/** The CSS for the shop's own words (header, footer, bag, buttons), wherever each is used. */
export const siteWordsCss = (design: any): string =>
  rulesFor(design?.siteWords, key => strong(`:is([data-studio-copy="${key}"],[data-studio-style-text="${key}"])`));

/** One change from the bar, merged into what is there. Normal size and an empty style leave nothing behind. */
export function mergeWordStyle(styles: unknown, key: string, patch: Record<string, unknown>): WordStyles | undefined {
  const all: WordStyles = { ...(styles && typeof styles === "object" ? styles as WordStyles : {}) };
  const next: WordStyle = { ...all[key] };
  if ("size" in patch) { if (isWordSize(patch.size) && patch.size !== "M") next.size = patch.size; else delete next.size; }
  if ("phoneSize" in patch) { if (isWordSize(patch.phoneSize)) next.phoneSize = patch.phoneSize; else delete next.phoneSize; }
  for (const k of ["bold", "italic"] as const) if (k in patch) { if (typeof patch[k] === "boolean") next[k] = patch[k] as boolean; else delete next[k]; }
  if ("color" in patch) { if (typeof patch.color === "string" && (Object.hasOwn(WORD_COLORS, patch.color) || isHex(patch.color))) next.color = patch.color; else delete next.color; }
  if (Object.keys(next).length) all[key] = next; else delete all[key];
  return Object.keys(all).length ? all : undefined;
}
