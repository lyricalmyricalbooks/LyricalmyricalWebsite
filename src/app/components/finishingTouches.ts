// Finishing touches (from Colophon's designer, 31 December 2026): the edge a part ends on, the shape of its photos and a photo
// that hangs over the next part. Since 2 January 2027 also what a print shop does: titles in a second ink, on paper strips or in outline,
// edges in dots, torn or cut like a ticket, a dotted ground, and photos set off in ink, taped or stacked. All CSS, scoped to `#section-<id>`, and nothing at all until one is picked.
// - An edge is cut out of the part itself (a mask) and the next part moves up under it, so the next part's own colour or
//   photo shows through and nobody has to match two colours by hand.
// - The next part gets the room it loses back as a clear border, which its own background runs under.
import type { OptionItem } from "./sectionStyleHelpers";
import { PHONE_MAX, UP_TO } from "../features/site/breakpoints";
import { contrastRatio, inkLettering, parseColor, readableOn } from "../features/site/colorSchemes";
import { canHang, HALFTONE_DOTS, HALFTONE_HEIGHT } from "./touchKeys";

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
  { value: "offset", label: "Two colours" },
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
  { value: "offset", label: "Colour edge" },
  { value: "tape", label: "Taped" },
  { value: "stack", label: "Stacked prints" },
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
    let seed = 4177, at = "M0 0H480V14";
    const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let x = 472; x > 6; x -= 5 + next() * 9) at += `L${x.toFixed(1)} ${(4 + next() * 17 + drop * (.4 + next())).toFixed(1)}`;
    return at + "L0 14Z";
  };
  return `<path d="${line(0)}"/><path d="${line(6)}" opacity=".55"/>`;
})();
/** Edges that repeat along the part at their own size: a tile, how wide it is and how tall. Also drawn on the designer's tiles. */
export const EDGE_TILES: Record<string, { w: number; h: number; art: string }> = {
  dots: { w: 14, h: HALFTONE_HEIGHT, art: `<mask id="d"><rect width="14" height="56" fill="white"/><g fill="black">${HALFTONE_DOTS}</g></mask><rect width="14" height="56" mask="url(#d)"/>` },
  torn: { w: 480, h: 30, art: TORN },
  ticket: { w: 44, h: 24, art: `<path d="M0 0H44V24H37A15 15 0 0 0 7 24H0Z"/>` },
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
const NO_TITLE = new Set(["RichTextSection", "MarqueeSection", "LogoListSection", "CustomHTMLSection", "EphemeraRowSection", "PromoStripSection", "StickyAddToBagSection"]);
export const hasTitle = (type: string): boolean => !NO_TITLE.has(type);
/** Photos that can be taped, stacked or set off in ink. Columns show theirs as small round portraits; a written page has one in two of its layouts. */
export const canTouchPhoto = (type: string, s?: any): boolean => type === "PageContentSection" ? s?.pageLayout === "poster" || s?.pageLayout === "side" : type !== "MulticolumnSection" && hasFramedPhoto(type);
/** A photo fills these from edge to edge. */
const FILLED = ["HeroSection", "VideoHeroSection", "ImageBannerSection", "SlideshowSection"];
/** A photo that fills its part leaves no ground to see, and a few kinds have no ground of their own to print on. */
export const hasGround = (type: string, s?: any): boolean => ![...FILLED, "ProductCoverCarouselSection", "ProductGridHeaderSection", "PhotomontageSection", "MarqueeSection", "CustomHTMLSection"].includes(type) && !(type === "PhotoOpeningSection" && (s?.layout || "over") === "over");
/** Something on this part is printed in the second colour. */
export const usesInk = (type: string, s: any): boolean => (hasTitle(type) && (s?.titleLook === "offset" || s?.titleLook === "strips")) || (canTouchPhoto(type, s) && Boolean(s?.photoTouch));
export { canHang };
export const hasFramedPhoto = (type: string): boolean => FRAMED_PHOTO_TYPES.has(type);
/** A setting that would do nothing on this kind of part is not offered for it. */
export const touchFits = (key: string, type: string, s?: any): boolean => key === "photoFrame" ? hasFramedPhoto(type) : key === "photoHang" ? canHang(type)
  : key === "titleLook" ? hasTitle(type) : key === "photoTouch" ? canTouchPhoto(type, s) : key === "dotGround" ? hasGround(type, s) : key === "touchInk" ? usesInk(type, s) : true;

/** What comes right after a part, each followed by `inside`. A part can be the last of its run, before a piece of the page's own (the book
 *  grid) or the footer; the Studio preview wraps such a piece in a box that isn't drawn (PageStack.tsx), so its first child counts. */
const after = (root: string, inside: string) => {
  const runs = [`div:has(> ${root}:last-child)`, `main:has(> ${root}:last-child)`, `main:has(> div:last-child > ${root}:last-child)`];
  return `${root} + *${inside},${runs.map(r => `${r} + [data-fm-part] > :first-child,${r} + :not([data-fm-part])`).join(",")}`;
};

const colour = (v: unknown): string => typeof v === "string" && parseColor(v) ? v.trim() : "";
const light = (v: string): boolean => !inkLettering(v).light;
/** The shop's own second ink is the colour of its buttons. On a part already in that colour it would not show, so it prints in white or black there. */
export function inkOf(s: any, on: Ground): string {
  const ink = colour(s.touchInk), ground = on.band ? colour(s.bandColor) || on.buttons : colour(s.bgColor) || colour(on.ground);
  if (ink) return ink;
  if (!(ground && colour(on.buttons) && (contrastRatio(ground, on.buttons!) ?? 9) < 1.4)) return "var(--btn-bg,var(--accent))";
  const title = colour(s.headingColor) || (on.band && colour(s.bandTextColor)) || colour(on.words) || (on.buttons && readableOn(on.buttons)) || "";
  return light(title) ? "black" : "white";
}
/** What a part stands on: its colour set's ground and words, and the colour of the shop's buttons. `band`: it is painted in that colour. */
export type Ground = { ground?: string; words?: string; buttons?: string; band?: boolean; /** How many parts still follow. */ left?: number };

/** The colour letters have when they are cut out of a title's own colour: what the part stands on. Where that is a photo or runs from one
 *  colour to another there is no such colour, so it is black or white, whichever reads on the title's. */
function paperOf(type: string, s: any, on: Ground): string {
  if (on.band) return "var(--band-bg,var(--btn-bg,var(--accent)))";
  if (type === "ProductGridHeaderSection") return colour(s.backgroundColor) || "var(--part-bg,black)";
  const runs = s.bgGradientFrom && s.bgGradientTo, solid = runs ? "" : colour(s.bgColor) || colour(s.bgGradientFrom) || colour(s.bgGradientTo);
  const white = type === "ProductCoverCarouselSection" || (type === "PhotoOpeningSection" && (s.layout || "over") === "over");
  if (white || runs || FILLED.includes(type) || (s.bgImageUrl && !solid)) {
    const title = (type === "SlideshowSection" ? colour(s.slideTextColor) : colour(s.headingColor)) || (white ? "white" : colour(on.words));
    if (title) return title === "white" ? "black" : readableOn(title);
  }
  return solid || colour(s.backgroundColor) || colour(on.ground) || "var(--bg-color)";
}

/** A title set the way a press would. The words stay real words; only how they are inked changes. */
function titleCss(root: string, type: string, s: any, on: Ground): string {
  // Headings someone wrote inside a text are part of that text.
  const page = type === "PageContentSection";
  const t = page ? `${root} h1:is(.pl-title,[data-page-title])` : `${root} :is(h1,h2):not(:is([data-theme-field="html"],[data-theme-field="content"],.prose) *)`;
  const own = colour(s.touchInk), paper = paperOf(type, s, on);
  const fade = s.headingGradientFrom && s.headingGradientTo ? colour(s.headingGradientFrom) : "";
  if (s.titleLook === "offset") return `${t}{${fade ? `filter:drop-shadow(.055em .05em 0 ${inkOf(s, on)})` : `text-shadow:.055em .05em 0 ${inkOf(s, on)}`}}${fade ? "" : `@media${UP_TO.mobile}{${t}{text-shadow:.042em .038em 0 ${inkOf(s, on)}}}`}`;
  if (s.titleLook === "outline") return fade ? "" : `${t}{-webkit-text-fill-color:${paper};-webkit-text-stroke:max(1.8px,.042em) currentColor;paint-order:stroke fill;letter-spacing:.01em}`;
  // The title's own colour becomes the paper and the letters are cut out of it, so any pair of colours that could be read still can. The
  // paper is a border image that reaches past the words: it takes no room, so a title sized to its longest word still fits. A title
  // with two colours has see-through letters of its own, set on the title itself, so the letters' colour has to win.
  if (s.titleLook === "strips") {
    const sheet = own || fade || "currentColor";
    const strip = `padding:.04em 0;-webkit-box-decoration-break:clone;box-decoration-break:clone;background:none!important;border-image:linear-gradient(${sheet} 0 0) fill 0/0/0 .15em;-webkit-text-fill-color:${own || fade ? readableOn(own || fade) : paper}!important`;
    const lines = "line-height:1.3!important;text-wrap:balance";
    return page ? `${t}{${lines}}${t}>[data-strip]{${strip}}` : `${t}{display:inline;width:fit-content;${lines};${strip}}${t}+*{margin-top:28px}`;
  }
  return "";
}

/** What holds a photo to the page. Ink and paper go around the picture; only the corners of the tape touch it. */
function photoCss(root: string, type: string, s: any, on: Ground): string {
  // Photos side by side: smaller touches, so each keeps its own room.
  const many = type !== "ImageWithTextSection" && type !== "PageContentSection";
  const f = `${root} :is([data-photo-frame],.pl-picture)`, ink = colour(s.touchInk), tilt = `${f}:nth-child(even):not(.pl-picture),${root} :is(figure,[data-block-id]):nth-child(even) [data-photo-frame]`;
  if (s.photoTouch === "offset") { const by = many ? "clamp(4px,.5vw,7px)" : "clamp(7px,.9vw,13px)"; const edge = `${by} ${by} 0 ${inkOf(s, on)}`; return `${f}{box-shadow:${edge}}${s.hoverEffect === "glow" ? `${f}:hover{box-shadow:${edge},0 0 32px 4px var(--glow-color,transparent)}` : ""}`; }
  // The top of a page has less room than the rest of it.
  const free = `${root}{overflow-x:clip}${root} .pl-picture{margin-top:${s.photoTouch === "tape" ? 30 : 14}px}${root} [data-photo-frame],:where(${root} .pl-picture){position:relative}${f}{overflow:visible!important}${f}>div{overflow:hidden;border-radius:inherit}`;
  const third = `:is(${f}:nth-child(3n):not(.pl-picture),${root} :is(figure,[data-block-id]):nth-child(3n) [data-photo-frame])`;
  const sheet = (at: string, css: string) => `${f}::${at}{content:"";position:absolute;pointer-events:none;${css}}`;
  if (s.photoTouch === "tape") {
    const tall = many ? "clamp(12px,1.7vw,24px)" : "clamp(22px,2vw,28px)", strip = `z-index:2;top:calc(${tall} / -4);width:clamp(52px,22%,92px);height:${tall};background:${ink || "rgb(233 230 207/.86)"};box-shadow:0 1px 3px rgb(0 0 0/.18);`;
    return `${free}${f}{rotate:-1.6deg${many ? ";scale:.95" : ""}}${tilt}{rotate:1.3deg}${sheet("before", `${strip}left:clamp(-20px,-1.4vw,-12px);rotate:-32deg`)}${sheet("after", `${strip}right:clamp(-20px,-1.4vw,-12px);rotate:29deg`)}`
      // A photo with no corners, or one of several, hangs from one strip at the top.
      + (many || s.photoFrame === "arch" || s.photoFrame === "oval" ? `${f}::before{top:calc(${tall} / -2);left:34%;width:32%;rotate:-3deg}${f}::after{content:none}` : "")
      // No two in a row hang alike.
      + (many ? `${third}{rotate:-.5deg}${third}::before{left:46%;rotate:4deg}` : "");
  }
  if (s.photoTouch === "stack") {
    const print = "inset:0;z-index:-1;border-radius:inherit;box-shadow:0 1px 5px rgb(0 0 0/.3);";
    return `${free}${f}{isolation:isolate;border-color:transparent${many ? ";scale:.93" : ""}}${f}>div{border:clamp(5px,.7vw,10px) solid white;box-shadow:0 1px 5px rgb(0 0 0/.3)}`
      + sheet("before", `${print}background:${ink || "color-mix(in srgb,white 84%,black)"};rotate:4deg`) + sheet("after", `${print}background:white;rotate:-2.6deg`);
  }
  return "";
}

/** CSS for one part's finishing touches; "" when none is picked. `on` is what its colour set and the shop's design say about its colours. */
export function finishingCss(sectionId: string, type: string, s: any, colours: Omit<Ground, "band"> = {}): string {
  const root = "#section-" + String(sectionId).replace(/[^a-zA-Z0-9_-]/g, "");
  let css = "";
  if (!s) return "";
  const on: Ground = { ...colours, band: type === "ColourBandSection", ...(type === "ColourBandSection" && { words: undefined }) };
  const edge = edgeStrip(s?.edgeShape);
  if (s?.edgeShape === "line") css += `${root}{border-bottom:1px solid color-mix(in srgb,currentColor 18%,transparent)}`;
  if (edge) {
    const { image, room } = edge;
    const mask = `linear-gradient(black 0 0) top/100% calc(100% - ${room} + 1px) no-repeat,${image}`;
    css += `${root} [data-studio-spacing]{border-bottom:calc(${room} / 2) solid transparent}`
      // A part with no colour of its own stands on the page's, or there would be nothing to cut.
      // Each part lies over the next, so the one with fewer after it lies lower.
      + `${root}{background-color:var(--bg-color);z-index:${Math.max(1, Math.min(30, (colours.left || 0) + 1))};margin-bottom:calc(-1 * ${room});-webkit-mask:${mask};mask:${mask}}`
      // A next part that is one big photo has no room of its own to give: it simply starts under the edge.
      + `${after(root, " [data-studio-spacing]")}{border-top:${room} solid transparent}`
      // The page's last part ends on what follows the page's own box, which may clip.
      + `main:has(> ${root}:last-child,> div:last-child > ${root}:last-child){overflow-x:clip;overflow-y:visible}`;
  }
  if (s.titleLook && hasTitle(type)) css += titleCss(root, type, s, on);
  // Dots in the part's own ink, faint enough to read over, on the part's own ground: behind its words and photos, never over them.
  const dot = s.dotGround === "fine" ? [1.3, 11] : s.dotGround === "big" ? [3.4, 22] : null;
  if (dot && hasGround(type, s)) css += `${root} :is(:has(>[data-studio-spacing]):not(.fm-band),.fm-band-main){background-image:radial-gradient(circle,color-mix(in srgb,${colour(s.headingColor) || "currentColor"} ${s.dotGround === "big" ? 13 : 17}%,transparent) ${dot[0]}px,transparent ${dot[0] + .6}px);background-size:${dot[1]}px ${dot[1]}px;background-position:0 0;background-repeat:repeat}`;
  if (canTouchPhoto(type, s)) css += photoCss(root, type, s, on);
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
  // The part itself moves up over the one before it, over its edge too.
  const over = Math.max(0, Math.min(240, Number(s?.overlapAbove) || 0));
  if (over) css += `${root}{margin-top:-${over}px;position:relative;z-index:31}`;
  return css;
}
