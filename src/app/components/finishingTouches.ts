// Finishing touches (from Colophon's designer, 31 December 2026): the edge a part ends on, the shape of its photos and a photo
// that hangs over the next part. Since 2 January 2027 also what a print shop does: titles in a second ink, on paper strips or in outline,
// edges in dots, torn or cut like a ticket, a dotted ground, and photos set off in ink, taped or stacked. All CSS, scoped to `#section-<id>`, and nothing at all until one is picked.
// - An edge is cut out of the part itself (a mask) and the next part moves up under it, so the next part's own colour or
//   photo shows through and nobody has to match two colours by hand.
// - The next part gets the room it loses back as a clear border, which its own background runs under.
import type { OptionItem } from "./sectionStyleHelpers";
import { PHONE_MAX } from "../features/site/breakpoints";
import { parseColor, readableOn } from "../features/site/colorSchemes";
import { HALFTONE_DOTS, HALFTONE_HEIGHT } from "../features/site/footerStyle";

export const EDGE_SHAPES: OptionItem[] = [
  { value: "", label: "Straight" },
  { value: "line", label: "Line" },
  { value: "curve", label: "Curve" },
  { value: "slope", label: "Slope" },
  { value: "wave", label: "Wave" },
  { value: "dots", label: "Rising dots" },
  { value: "torn", label: "Torn paper" },
  { value: "ticket", label: "Ticket" },
];
export const TITLE_LOOKS: OptionItem[] = [
  { value: "", label: "Plain" },
  { value: "offset", label: "Second ink" },
  { value: "strips", label: "Paper strips" },
  { value: "outline", label: "Outline" },
];
export const GROUNDS: OptionItem[] = [
  { value: "", label: "Plain" },
  { value: "fine", label: "Fine dots" },
  { value: "big", label: "Big dots" },
];
export const PHOTO_TOUCHES: OptionItem[] = [
  { value: "", label: "As it is" },
  { value: "offset", label: "Ink edge" },
  { value: "tape", label: "Taped" },
  { value: "stack", label: "Stack of prints" },
];
export const PHOTO_FRAMES: OptionItem[] = [
  { value: "", label: "As it is" },
  { value: "square", label: "Square" },
  { value: "rounded", label: "Rounded" },
  { value: "arch", label: "Arch" },
  { value: "oval", label: "Oval" },
];
export const PHOTO_HANGS: OptionItem[] = [
  { value: "", label: "No" },
  { value: "little", label: "A little" },
  { value: "more", label: "More" },
];

/** What is left of the part's last strip, in a box of 1440 by 100. Also drawn on the designer's own tiles. */
export const EDGE_PATHS: Record<string, string> = {
  curve: "M0 0H1440Q720 200 0 0Z",
  slope: "M0 0H1440L0 100Z",
  wave: "M0 0H1440V60C1200 0 960 100 720 50C480 0 240 100 0 40Z",
};
/** A torn edge, the same on every visit: one ragged line, and a thinner sheet of fibre showing just below it. 480 by 30, and its ends meet. */
const TORN = (() => {
  const line = (drop: number) => {
    let seed = 7, at = "M0 0H480V14";
    const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let x = 472; x > 6; x -= 5 + next() * 9) at += `L${x.toFixed(1)} ${(4 + next() * 17 + drop * (.4 + next())).toFixed(1)}`;
    return at + "L0 14Z";
  };
  return `<path d="${line(0)}"/><path d="${line(6)}" opacity=".55"/>`;
})();
/** Edges that repeat along the part at their own size: a tile, how wide it is and how tall. Also drawn on the designer's tiles. */
export const EDGE_TILES: Record<string, { w: number; h: number; art: string }> = {
  dots: { w: 14, h: HALFTONE_HEIGHT, art: `<mask id="d"><rect width="14" height="56" fill="#fff"/>${HALFTONE_DOTS}</mask><rect width="14" height="56" mask="url(#d)"/>` },
  torn: { w: 480, h: 30, art: TORN },
  ticket: { w: 28, h: 16, art: `<path d="M0 0H28V16H23A9 9 0 0 0 5 16H0Z"/>` },
};
const svgUrl = (head: string, art: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' ${head}>${art}</svg>`)}")`;
/** The strip an edge is cut from, and how tall it is; nothing for a straight edge or a line. */
const edgeStrip = (shape: unknown): { image: string; room: string } | null => {
  const key = String(shape), path = Object.hasOwn(EDGE_PATHS, key) && EDGE_PATHS[key], tile = Object.hasOwn(EDGE_TILES, key) && EDGE_TILES[key];
  if (path) return { image: `${svgUrl("viewBox='0 0 1440 100' preserveAspectRatio='none'", `<path d='${path}'/>`)} bottom/100% ${WAVE_ROOM} no-repeat`, room: WAVE_ROOM };
  return tile ? { image: `${svgUrl(`width='${tile.w}' height='${tile.h}'`, tile.art)} bottom/${tile.w}px ${tile.h}px round no-repeat`, room: `${tile.h}px` } : null;
};
/** An edge that is cut out of the part, so the next one shows through it. */
export const cutsEdge = (shape: unknown): boolean => edgeStrip(shape) !== null;
const WAVE_ROOM = "clamp(28px,4.5vw,72px)";
const HANG_PX: Record<string, number> = { little: 56, more: 120 };
/** Corners. They win over a website whose corners are all square. */
const FRAME_CSS: Record<string, string> = {
  square: "0", rounded: "24px", arch: "999px 999px 0 0", oval: "50%",
};

/** Kinds of part whose photos sit in a frame of their own (`data-photo-frame`), so a shape shows. A photo that fills its part has none. */
export const FRAMED_PHOTO_TYPES = new Set(["ImageWithTextSection", "MulticolumnSection", "TeamSection", "GallerySection", "ImageCollageSection", "LookbookSection"]);
/** Kinds of part with no title of their own to give a look. */
const NO_TITLE = new Set<string>([]);
export const hasTitle = (type: string): boolean => !NO_TITLE.has(type);
/** Photos that can be taped, stacked or set off in ink. Columns show theirs as small round portraits; a written page has one in two of its layouts. */
export const canTouchPhoto = (type: string, s?: any): boolean => type === "PageContentSection" ? s?.pageLayout === "poster" || s?.pageLayout === "side" : type !== "MulticolumnSection" && hasFramedPhoto(type);
/** Something on this part is printed in the second colour. */
export const usesInk = (type: string, s: any): boolean => (hasTitle(type) && (s?.titleLook === "offset" || s?.titleLook === "strips")) || (canTouchPhoto(type, s) && Boolean(s?.photoTouch));
/** The photo stands free on the part's own colour, so it can hang over the next part. */
export const canHang = (type: string): boolean => type === "ImageWithTextSection";
export const hasFramedPhoto = (type: string): boolean => FRAMED_PHOTO_TYPES.has(type);
/** A setting that would do nothing on this kind of part is not offered for it. */
export const touchFits = (key: string, type: string, s?: any): boolean => key === "photoFrame" ? hasFramedPhoto(type) : key === "photoHang" ? canHang(type)
  : key === "titleLook" ? hasTitle(type) : key === "photoTouch" ? canTouchPhoto(type, s) : key === "touchInk" ? usesInk(type, s) : true;

/** What comes right after a part, each followed by `inside`. A part can be the last of its run, before a piece of the page's own (the book
 *  grid) or the footer; the Studio preview wraps such a piece in a box that isn't drawn (PageStack.tsx), so its first child counts. */
const after = (root: string, inside: string) => {
  const runs = [`div:has(> ${root}:last-child)`, `main:has(> ${root}:last-child)`, `main:has(> div:last-child > ${root}:last-child)`];
  return `${root} + *${inside},${runs.map(r => `${r} + [data-fm-part] > :first-child,${r} + :not([data-fm-part])`).join(",")}`;
};

const colour = (v: unknown): string => typeof v === "string" && parseColor(v) ? v.trim() : "";
/** A title set the way a press would. The words stay real words; only how they are inked changes. */
function titleCss(root: string, s: any, ground: unknown): string {
  // Headings someone wrote inside a text are part of that text.
  const t = `${root} :is(h1,h2):not(:is([data-theme-field="html"],[data-theme-field="content"],.prose,.pl-text,.pl-row-head) *)`;
  const ink = colour(s.touchInk), paper = colour(s.bgColor) || colour(ground) || "var(--bg-color)", fade = Boolean(s.headingGradientFrom && s.headingGradientTo);
  if (s.titleLook === "offset") return `${t}{${fade ? `filter:drop-shadow(.045em .04em 0 ${ink || INK})` : `text-shadow:.045em .04em 0 ${ink || INK}`}}`;
  if (s.titleLook === "outline") return fade ? "" : `${t}{-webkit-text-fill-color:${s.bgImageUrl && !s.bgColor ? "transparent" : paper};-webkit-text-stroke:max(2px,.036em) currentColor;paint-order:stroke fill;letter-spacing:.01em}`;
  // The title's own colour becomes the paper and the letters are cut out of it, so any pair of colours that could be read still can.
  if (s.titleLook === "strips") return `${t}{display:inline;width:fit-content;max-width:100%;padding:.04em .16em;line-height:1.34;text-wrap:wrap;-webkit-box-decoration-break:clone;box-decoration-break:clone;`
    + `-webkit-background-clip:border-box!important;background-clip:border-box!important;background-color:${ink || "currentColor"};-webkit-text-fill-color:${ink ? readableOn(ink) : paper}}${t}+*{margin-top:28px}`;
  return "";
}
const INK = "var(--btn-bg,var(--accent))";

/** What holds a photo to the page. Ink and paper go around the picture; only the corners of the tape touch it. */
function photoCss(root: string, s: any): string {
  const f = `${root} :is([data-photo-frame],.pl-picture)`, ink = colour(s.touchInk), tilt = `${f}:nth-child(even),${root} :nth-child(even)>[data-photo-frame]`;
  if (s.photoTouch === "offset") return `${f}{box-shadow:clamp(7px,.9vw,13px) clamp(7px,.9vw,13px) 0 ${ink || INK}}`;
  const free = `${f}{position:relative;overflow:visible!important}${f}>div{overflow:hidden;border-radius:inherit}`;
  const sheet = (at: string, css: string) => `${f}::${at}{content:"";position:absolute;pointer-events:none;${css}}`;
  if (s.photoTouch === "tape") {
    const strip = `z-index:2;top:-14px;width:clamp(56px,24%,104px);height:28px;background:${ink || "rgb(233 230 207/.86)"};box-shadow:0 1px 3px rgb(0 0 0/.18);`;
    return `${free}${f}{rotate:-1.6deg}${tilt}{rotate:1.3deg}${sheet("before", `${strip}left:-26px;rotate:-38deg`)}${sheet("after", `${strip}right:-26px;rotate:36deg`)}`;
  }
  if (s.photoTouch === "stack") {
    const print = "inset:0;z-index:-1;border-radius:inherit;box-shadow:0 1px 5px rgb(0 0 0/.3);";
    return `${free}${f}{isolation:isolate;border-color:transparent}${f}>div{border:clamp(5px,.7vw,10px) solid white;box-shadow:0 1px 5px rgb(0 0 0/.3)}`
      + sheet("before", `${print}background:${ink || "color-mix(in srgb,white 84%,black)"};rotate:4deg`) + sheet("after", `${print}background:white;rotate:-2.6deg`);
  }
  return "";
}

/** CSS for one part's finishing touches; "" when none is picked. `ground` is the colour the part stands on, where its colour set says so. */
export function finishingCss(sectionId: string, type: string, s: any, ground?: unknown): string {
  const root = "#section-" + String(sectionId).replace(/[^a-zA-Z0-9_-]/g, "");
  let css = "";
  if (!s) return "";
  const edge = edgeStrip(s?.edgeShape);
  if (s?.edgeShape === "line") css += `${root}{border-bottom:1px solid color-mix(in srgb,currentColor 18%,transparent)}`;
  if (edge) {
    const { image, room } = edge;
    const mask = `linear-gradient(black 0 0) top/100% calc(100% - ${room} + 1px) no-repeat,${image}`;
    css += `${root} [data-studio-spacing]{border-bottom:calc(${room} / 2) solid transparent}`
      + `${root}{z-index:1;margin-bottom:calc(-1 * ${room});-webkit-mask:${mask};mask:${mask}}`
      // A next part that is one big photo has no room of its own to give: it simply starts under the edge.
      + `${after(root, " [data-studio-spacing]")}{border-top:${room} solid transparent}`
      // The page's last part ends on what follows the page's own box, which may clip.
      + `main:has(> ${root}:last-child,> div:last-child > ${root}:last-child){overflow-x:clip;overflow-y:visible}`;
  }
  if (s.titleLook && hasTitle(type)) css += titleCss(root, s, ground);
  // Dots in the part's own ink, faint enough to read over, on the part's own ground: behind its words and photos, never over them.
  const dot = s.dotGround === "fine" ? [1.3, 11] : s.dotGround === "big" ? [3.4, 22] : null;
  if (dot) css += `${root} :has(>[data-studio-spacing]){background-image:radial-gradient(circle,color-mix(in srgb,currentColor 17%,transparent) ${dot[0]}px,transparent ${dot[0] + .6}px);background-size:${dot[1]}px ${dot[1]}px;background-position:0 0;background-repeat:repeat}`;
  if (canTouchPhoto(type, s)) css += photoCss(root, s);
  const frame = hasFramedPhoto(type) ? FRAME_CSS[s?.photoFrame] : undefined;
  if (frame) {
    css += `${root} [data-photo-frame]{border-radius:${frame}!important;overflow:hidden}`;
    if (s.photoFrame === "arch" || s.photoFrame === "oval") css += `${root} [data-photo-frame="tall"]{aspect-ratio:4/5}`;
  }
  const hang = canHang(type) && !edge ? HANG_PX[s?.photoHang] : 0;
  // On phones the photo sits above the words, so it stays put.
  if (hang) {
    css += `@media (min-width:${PHONE_MAX + 1}px){${root}{z-index:1}${root} [data-studio-spacing]{padding-bottom:0!important}`
      + `${root} [data-photo-frame]{align-self:end;margin-bottom:-${hang}px;z-index:1}${root} [data-photo-frame] ~ *{padding-bottom:72px}`
      + `${after(root, " [data-studio-spacing]")},${root} + :not(:has([data-studio-spacing])){border-top:${hang}px solid transparent}}`;
  }
  // The part itself moves up over the one before it.
  const over = Math.max(0, Math.min(240, Number(s?.overlapAbove) || 0));
  if (over) css += `${root}{margin-top:-${over}px;position:relative;z-index:1}`;
  return css;
}
