// Stickers (2 January 2027): a star, a stamp or a label with the owner's own words, stuck anywhere on a part. They are part of the
// part's settings (`stickers`), drawn over it and never in the way: a shopper's tap goes through to what is under them.
// - A place is a share of the room there is, so a sticker never runs past the side of a screen. Across: 0 is the left edge, 100 the
//   right. Down: its middle goes from the part's top line to its bottom line, so it can sit half over the next part.
// - Phones use the same place until the sticker is dragged on the phone view, which gives it a second one.
import type { CSSProperties } from "react";
import { UP_TO } from "../features/site/breakpoints";
import { inkLettering, parseColor } from "../features/site/colorSchemes";
import { cutsEdge, inkOf, type Ground } from "./finishingTouches";

export type StickerLook = "star" | "stamp" | "label";
export type Sticker = {
  id: string; look: StickerLook; words: string; x: number; y: number;
  size?: "small" | "big"; tilt?: number; color?: string; phoneX?: number; phoneY?: number; hidePhone?: boolean;
};
export const STICKER_LOOKS: { value: StickerLook; label: string }[] = [{ value: "star", label: "Star" }, { value: "stamp", label: "Stamp" }, { value: "label", label: "Label" }];
export const MAX_STICKERS = 6;
/** About as much as a star holds. */
export const MAX_WORDS = 28;
/** Parts that float over the page or are one thin line have no room for one. */
const NO_ROOM = new Set(["StickyAddToBagSection", "NewsletterPopupSection", "PromoStripSection"]);
export const canStick = (type: string): boolean => !NO_ROOM.has(type);

const share = (v: unknown, or: number): number => { const n = Number(v); return v == null || v === "" || !Number.isFinite(n) ? or : Math.round(Math.max(0, Math.min(100, n)) * 10) / 10; };
/** Whatever was saved, as stickers that can be drawn. */
export function stickersOf(type: string, s: any): Sticker[] {
  if (!canStick(type) || !Array.isArray(s?.stickers)) return [];
  return s.stickers.filter((k: any) => k && typeof k === "object" && typeof k.id === "string" && STICKER_LOOKS.some(l => l.value === k.look)).slice(0, MAX_STICKERS).map((k: any): Sticker => ({
    id: k.id, look: k.look, words: typeof k.words === "string" ? k.words.slice(0, MAX_WORDS) : "", x: share(k.x, 90), y: share(k.y, 20),
    ...(k.size === "small" || k.size === "big" ? { size: k.size } : {}), tilt: Math.max(-30, Math.min(30, Number(k.tilt ?? TILT[k.look as StickerLook]) || 0)),
    ...(typeof k.color === "string" && parseColor(k.color) ? { color: k.color.trim() } : {}),
    ...(k.phoneX != null || k.phoneY != null ? { phoneX: share(k.phoneX, share(k.x, 90)), phoneY: share(k.phoneY, share(k.y, 20)) } : {}), ...(k.hidePhone === true ? { hidePhone: true } : {}),
  }));
}
/** How each look leans until it is turned. */
export const TILT: Record<StickerLook, number> = { star: 10, stamp: -9, label: -5 };
/** A new one starts where a part has room: near its top or bottom line and at its sides, off the words, each in a place of its own. */
const SPOTS = [[92, 20], [6, 87], [94, 87], [6, 12], [50, 90], [50, 8]];
export const newSticker = (look: StickerLook, have: Sticker[], id: string): Sticker => ({ id, look, words: "Your words", ...spot(have), tilt: TILT[look] });
const spot = (have: Sticker[]) => { const [x, y] = SPOTS.find(([x, y]) => !have.some(k => Math.abs(k.x - x) < 15 && Math.abs(k.y - y) < 15)) || SPOTS[0]; return { x, y }; };

/** Dragged to a new place, on the phone view for phones only. */
export const placeSticker = (list: any, id: string, x: number, y: number, phone: boolean): any[] | null => Array.isArray(list) && list.some(k => k?.id === id)
  ? list.map(k => k?.id === id ? { ...k, ...(phone ? { phoneX: share(x, 50), phoneY: share(y, 50) } : { x: share(x, 50), y: share(y, 50) }) } : k) : null;

/** A star cut by hand: no two points alike. */
export const STAR = "polygon(50% 0,61% 14%,78% 7%,80% 25%,97% 30%,89% 46%,100% 60%,84% 68%,84% 86%,66% 84%,55% 100%,43% 86%,25% 92%,22% 74%,4% 68%,13% 52%,1% 37%,19% 30%,21% 11%,39% 16%)";
const SIZE = { small: 13, normal: 17, big: 24 };
const IN = 10;
/** Room kept at the top and bottom of a part that is cut or clipped there, for a turned sticker that reaches past its box
 *  (in its own letter size) and for the shape of the edge (in pixels). */
export const CLEAR = { em: 1.4, px: 16 };
/** One set of rules for all of a part's stickers. `inside`: the part is cut or clipped at its edge, so nothing may hang over it. */
const rules = (root: string, inside: boolean) => `${root} [data-sticker]{--x:var(--sx);--y:var(--sy);position:absolute;z-index:31;left:calc(${IN}px + (100% - ${IN * 2}px)*var(--x)/100);top:${inside ? `calc(${CLEAR.em}em + ${CLEAR.px}px + (100% - ${CLEAR.em * 2}em - ${CLEAR.px * 2}px)*var(--y)/100)` : "calc(1%*var(--y))"};translate:calc(-1%*var(--x)) ${inside ? "calc(-1%*var(--y))" : "-50%"};rotate:var(--tilt);display:grid;place-items:center;width:max-content;max-width:min(15em,70%);margin:0;text-align:center;font-family:var(--heading-font,inherit);font-size:var(--size);font-weight:800;line-height:1.02;letter-spacing:0;text-transform:uppercase;white-space:pre-line;pointer-events:none;color:var(--on)}`
  + `${root} [data-sticker]>span{font:inherit;font-size:var(--fit);color:inherit;text-wrap:balance}`
  + `${root} [data-sticker=star]{width:calc(var(--wide)*1em);height:calc(var(--wide)*1em);isolation:isolate}${root} [data-sticker=star]>span{max-width:calc(.68em*var(--wide)/var(--k))}${root} [data-sticker=star]::before{content:"";position:absolute;inset:0;z-index:-1;background:var(--ink);clip-path:${STAR}}`
  + `${root} [data-sticker=stamp]{padding:.55em .8em;border:.2em solid var(--ink);box-shadow:0 0 0 .14em var(--under),0 0 0 .21em var(--ink);background:var(--under);color:var(--ink)}`
  + `${root} [data-sticker=label]{padding:.55em .85em;background:var(--ink);box-shadow:0 1px 4px rgb(0 0 0/.25)}`
  // A part with nothing to show (no books in its category, no slides) shows no stickers either.
  + `${root}:not(:has(>:not(style,link,[hidden],[aria-hidden=true].absolute,[data-sticker],[style*=opacity]:empty)))>[data-sticker]{display:none}`
  + `@media${UP_TO.mobile}{${root} [data-sticker]{--x:var(--px,var(--sx));--y:var(--py,var(--sy));--phone:1;font-size:calc(var(--size)*.8)}${root} [data-sticker][data-no-phone]{display:none}}`;

/** A long word makes a star a little bigger and its words a little smaller, until it fits. */
const longest = (k: Sticker): number => Math.max(1, ...k.words.split(/\s+/).map(w => w.length));
const wideOf = (k: Sticker): number => k.look === "star" ? Math.min(10.5, Math.max(7.2, 7.2 + (longest(k) - 7) * .6)) : 0;
const fitOf = (k: Sticker): number => k.look === "star" ? Math.max(.45, Math.min(1, wideOf(k) * .86 / longest(k))) : 1;

export function Stickers({ id, type, settings, on, edit }: { id: string; type: string; settings: any; on: Ground; /** In the designer an empty one still shows, so it can be found. */ edit?: boolean }) {
  const list = stickersOf(type, settings).filter(k => edit || k.words.trim());
  if (!list.length) return null;
  const root = "#section-" + id.replace(/[^a-zA-Z0-9_-]/g, ""), band = type === "ColourBandSection";
  const inside = cutsEdge(settings.edgeShape) || Number(settings.cornerRadius) > 0 || typeof settings.cornerRadius === "string" && settings.cornerRadius !== "";
  const under = (band && settings.bandColor) || settings.bgColor || on.ground || (band ? "var(--btn-bg,var(--accent))" : "var(--bg-color)");
  return <>
    <style>{rules(root, inside)}</style>
    {list.map(k => {
      const ink = inkOf({ ...settings, touchInk: k.color }, { ...on, band, ...(band && { words: undefined }) });
      const on_ = k.color ? inkLettering(k.color).on : ink === "black" ? "white" : ink === "white" ? "black" : "var(--btn-text,white)", fit = fitOf(k);
      return <div key={k.id} data-sticker={k.look} data-sticker-id={k.id} data-inside={inside || undefined} data-no-phone={k.hidePhone || undefined}
        style={{ "--sx": k.x, "--sy": k.y, ...(k.phoneX != null && { "--px": k.phoneX, "--py": k.phoneY }), "--tilt": `${k.tilt}deg`, "--size": `${SIZE[k.size || "normal"]}px`, "--k": fit, "--wide": wideOf(k), "--fit": `${fit}em`, "--ink": ink, "--on": on_, "--under": under } as CSSProperties}>
        <span>{k.words || " "}</span>
      </div>;
    })}
  </>;
}
