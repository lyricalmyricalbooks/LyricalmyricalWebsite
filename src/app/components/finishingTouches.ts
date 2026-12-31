// Finishing touches (from Colophon's designer, 31 December 2026): the edge a part ends on, the shape of its photos and a photo
// that hangs over the next part. All CSS, scoped to `#section-<id>`, and nothing at all until one is picked.
// - An edge is cut out of the part itself (a mask) and the next part moves up under it, so the next part's own colour or
//   photo shows through and nobody has to match two colours by hand.
// - The next part gets the room it loses back as a clear border, which its own background runs under.
import type { OptionItem } from "./sectionStyleHelpers";
import { PHONE_MAX } from "../features/site/breakpoints";

export const EDGE_SHAPES: OptionItem[] = [
  { value: "", label: "Straight" },
  { value: "line", label: "Line" },
  { value: "curve", label: "Curve" },
  { value: "slope", label: "Slope" },
  { value: "wave", label: "Wave" },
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
const EDGE_ROOM = "clamp(28px,4.5vw,72px)";
const HANG_PX: Record<string, number> = { little: 56, more: 120 };
/** Corners. They win over a website whose corners are all square. */
const FRAME_CSS: Record<string, string> = {
  square: "0", rounded: "24px", arch: "999px 999px 0 0", oval: "50%",
};

/** Kinds of part whose photos sit in a frame of their own (`data-photo-frame`), so a shape shows. A photo that fills its part has none. */
export const FRAMED_PHOTO_TYPES = new Set(["ImageWithTextSection", "MulticolumnSection", "TeamSection", "GallerySection", "ImageCollageSection", "LookbookSection"]);
/** The photo stands free on the part's own colour, so it can hang over the next part. */
export const canHang = (type: string): boolean => type === "ImageWithTextSection";
export const hasFramedPhoto = (type: string): boolean => FRAMED_PHOTO_TYPES.has(type);
/** A setting that would do nothing on this kind of part is not offered for it. */
export const touchFits = (key: string, type: string): boolean => key === "photoFrame" ? hasFramedPhoto(type) : key === "photoHang" ? canHang(type) : true;

/** What comes right after a part, each followed by `inside`. A part can be the last of its run, before a piece of the page's own (the book
 *  grid) or the footer; the Studio preview wraps such a piece in a box that isn't drawn (PageStack.tsx), so its first child counts. */
const after = (root: string, inside: string) => {
  const runs = [`div:has(> ${root}:last-child)`, `main:has(> ${root}:last-child)`, `main:has(> div:last-child > ${root}:last-child)`];
  return `${root} + *${inside},${runs.map(r => `${r} + [data-fm-part] > :first-child,${r} + :not([data-fm-part])`).join(",")}`;
};

/** CSS for one part's finishing touches; "" when none is picked. */
export function finishingCss(sectionId: string, type: string, s: any): string {
  const root = "#section-" + String(sectionId).replace(/[^a-zA-Z0-9_-]/g, "");
  let css = "";
  const path = EDGE_PATHS[s?.edgeShape];
  if (s?.edgeShape === "line") css += `${root}{border-bottom:1px solid color-mix(in srgb,currentColor 18%,transparent)}`;
  if (path) {
    const svg = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 100' preserveAspectRatio='none'%3E%3Cpath d='${path}'/%3E%3C/svg%3E")`;
    const mask = `linear-gradient(black 0 0) top/100% calc(100% - ${EDGE_ROOM} + 1px) no-repeat,${svg} bottom/100% ${EDGE_ROOM} no-repeat`;
    css += `${root} [data-studio-spacing]{border-bottom:calc(${EDGE_ROOM} / 2) solid transparent}`
      + `${root}{z-index:1;margin-bottom:calc(-1 * ${EDGE_ROOM});-webkit-mask:${mask};mask:${mask}}`
      // A next part that is one big photo has no room of its own to give: it simply starts under the edge.
      + `${after(root, " [data-studio-spacing]")}{border-top:${EDGE_ROOM} solid transparent}`
      // The page's last part ends on what follows the page's own box, which may clip.
      + `main:has(> ${root}:last-child,> div:last-child > ${root}:last-child){overflow-x:clip;overflow-y:visible}`;
  }
  const frame = hasFramedPhoto(type) ? FRAME_CSS[s?.photoFrame] : undefined;
  if (frame) {
    css += `${root} [data-photo-frame]{border-radius:${frame}!important;overflow:hidden}`;
    if (s.photoFrame === "arch" || s.photoFrame === "oval") css += `${root} [data-photo-frame="tall"]{aspect-ratio:4/5}`;
  }
  const hang = canHang(type) && !path ? HANG_PX[s?.photoHang] : 0;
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
