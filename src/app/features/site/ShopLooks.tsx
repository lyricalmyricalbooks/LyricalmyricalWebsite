// How the shop page draws its eight other layouts (Studio › Shop page › Books › Layout) and the owner's own notes among the
// books. Downloaded only by a shop that uses one (frameShapes.ts). The cards are the same cards everywhere: this gives the
// grid and each card their attributes, and the styles that put a card's photo, name and price in the layout's places.
// Layouts from the Colophon designer (29 December 2026), redrawn for this shop's cards and page width.
import { Fragment, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type FocusEvent, type ReactNode } from "react";
import { categoryColours, inkOn } from "./categoryColours";
import { framingStyle } from "./photoFraming";
import { PhotoToneDefs } from "./PhotoToneDefs";
import { photoSrcSet } from "./photoSources";
import { resolveDynamicSettings } from "./dynamicSources";
import type { ShopPageLayout, ShopPiece } from "./shopPage";
import { wallCells } from "./wallCells";

type Attrs = Record<string, string | undefined>;
export type ShopLook = {
  layout: ShopPageLayout;
  /** From one edge of the screen to the other; the page's other pieces keep the page's sides. */
  wide: boolean;
  /** One book per line with a small photo: sold out is said beside the name, not on the photo. */
  plain: boolean;
  /** The layout sets the photo's shape and corners itself. */
  frameless: boolean;
  css: string;
  grid: { attrs: Attrs; style: CSSProperties };
  card: (index: number) => { attrs: Attrs; style?: CSSProperties };
  /** How many of these photos fit across a computer screen, so a large one is fetched large. */
  across: (index: number) => number | undefined;
};

const PLAIN: string[] = ["list", "rows", "halves"], CONTAINED: string[] = ["list", "staggered", "ruled"];
const words = (text: unknown) => Array.from(String(text ?? ""));
const longestWord = (text: unknown) => String(text ?? "").split(/\s+/).reduce((n, w) => Math.max(n, words(w).length), 1);

export function shopLookOf(layout: ShopPageLayout, design: any, titles: unknown[], columns: number, phoneColumns: number, pageWidth: string): ShopLook {
  const count = titles.length, large = design?.shopWallLarge !== false;
  const cells = layout === "wall" ? wallCells(count, large, columns, phoneColumns) : [];
  const colours = layout === "band" || layout === "halves" ? categoryColours(design) : [];
  // Each row starts one colour further on when four in a row would stack the same colour in a column.
  const colourOf = (i: number) => colours[(i + (columns % 4 === 0 ? Math.floor(i / columns) : 0)) % 4];
  const style: CSSProperties = {};
  if (layout === "ruled" || layout === "rows" || layout === "list" || layout === "halves") style.gap = 0;
  if (layout === "wall") Object.assign(style, { gap: "var(--shop-line)", rowGap: "var(--shop-line)", "--wall-cols": Math.max(2, columns) });
  if (layout === "band") Object.assign(style, { gap: 0, "--band-cols": columns, "--band-cols-phone": phoneColumns });
  if (layout === "line") Object.assign(style, { gap: 0 });
  // One size for every name: the longest word always fits, and a long name takes two lines.
  if (layout === "rows") Object.assign(style, { "--row-letters": Math.max(8, ...titles.map(t => Math.max(longestWord(t), words(t).length > 20 ? Math.ceil(words(t).length / 2) + 2 : words(t).length))) });
  if (style.gap === 0) style.rowGap = 0;
  return {
    layout, wide: !CONTAINED.includes(layout), plain: PLAIN.includes(layout), frameless: !["staggered", "ruled"].includes(layout),
    css: shopLookCss(layout, pageWidth),
    grid: { attrs: { "data-shop-layout": layout, "data-photos": layout === "rows" ? design?.shopRowPhotos || undefined : undefined }, style },
    card: i => layout === "wall" ? { attrs: { "data-large": large && i === 0 && count > 1 ? "" : undefined }, style: { "--wall-c": cells[i]?.across, "--wall-r": cells[i]?.down, "--wall-p": cells[i]?.phone } as CSSProperties }
      : layout === "band" ? { attrs: {}, style: { "--band": colourOf(i), "--band-ink": inkOn(colourOf(i), {}) } as CSSProperties }
      : { attrs: layout === "halves" ? { "data-half-at": String(i) } : {} },
    across: i => (layout === "wall" ? columns / (cells[i]?.across || 1) : layout === "list" || layout === "rows" || layout === "halves" ? 6 : undefined),
  };
}

function shopLookCss(layout: ShopPageLayout, pageWidth: string): string {
  const M = `[data-fm-store] [data-shop-look="${layout}"]`, G = `${M} .fm-shop-grid`, C = `${G}>.fm-card`;
  const wideAt = (css: string) => `@media (min-width:768px){${css}}`;
  const line = "var(--shop-line) solid rgba(var(--fg-rgb),.85)", photo = `${C} .fm-photo-frame`, info = `${C} .fm-card-info`;
  const side = `calc((100% - min(100%,${pageWidth}))/2 + 24px)`;
  let css = `${M}{--shop-line:1.5px;}`;
  if (!CONTAINED.includes(layout)) {
    // The page's title, buttons and bar keep the page's sides; the books run to the edges of the screen.
    css += `${M}{max-width:none!important;padding-inline:0;}`;
    if (layout !== "halves") css += `${M}>:not(.fm-shop-grid,[data-shop-piece]),${M}>[data-shop-piece]>:not(.fm-shop-grid){margin-inline:0;max-width:none;padding-inline:${side};}`;
    css += `${C}{border:0;border-radius:0!important;box-shadow:none;translate:none!important;}`;
  }
  if (PLAIN.includes(layout)) {
    // One line per book: the photo, the name, then the price, and the heart at the very end.
    css += `${C}{display:flex;flex-wrap:wrap;align-items:center;gap:0 12px;border-top:${line};}${G}{border-bottom:${line};}${C}>a:first-of-type{flex:1 1 0;min-width:0;}`
      + `${photo}{margin:0;border:0;box-shadow:none;}${photo}>:not(div:first-child,svg){display:none!important;}`
      + `${C}>button.absolute{position:static;order:9;opacity:1;background:none;border:0;backdrop-filter:none;color:inherit;}${C}>button.absolute.fm-favorite-active{color:var(--accent);}`
      + `${C}>:is(.fm-card-quickadd,.fm-card-quickview){order:8;width:auto;margin:8px 0;padding-inline:18px;}`
      + `@media (max-width:767px){${C}>:is(.fm-card-quickadd,.fm-card-quickview){flex:1 1 100%;margin:0 0 14px;}}`
      + `${C}[data-out] .fm-card-price-wrap:not(.fm-shop-note-word){display:none;}.fm-shop-note-word{font-size:14px;font-weight:600;white-space:nowrap;}`;
    // The name leads the line, so it is never the small size a card has.
    if (layout !== "rows") css += `${C} .fm-card-title.fm-card-title{font-size:clamp(17px,1.5vw,24px)!important;line-height:1.2;}${C} .fm-card-meta{align-items:center;flex-direction:row;}${C} .fm-card-price-wrap.fm-card-price-wrap{align-items:flex-end;}`;
  }
  if (layout === "list") {
    css += `${G}{grid-template-columns:minmax(0,1fr);}${C}{padding:14px 0;border-radius:0!important;background:none;border-inline:0;border-bottom:0;translate:none!important;}`
      + `${C}>a:first-of-type{display:grid;grid-template-columns:76px minmax(0,1fr);gap:16px;align-items:center;}${photo}{aspect-ratio:var(--shop-photo,1);}`
      + wideAt(`${C}>a:first-of-type{grid-template-columns:120px minmax(0,1fr);gap:32px;}`);
  }
  if (layout === "staggered") css += `@media (min-width:1024px){${C}:nth-child(even){margin-top:72px;}}`;
  if (layout === "ruled") {
    // Every card draws its own right and bottom line; the grid draws the other two.
    css += `${G}{border-top:${line};border-left:${line};}${C}{padding:0 0 16px;border:0;border-right:${line};border-bottom:${line};border-radius:0!important;background:none;translate:none!important;}`
      + `${photo}{border-radius:0!important;margin-bottom:0;border:0;box-shadow:none;}${info}{border-top:${line};padding:12px 12px 0;}${C}>:is(.fm-card-quickadd,.fm-card-quickview){width:calc(100% - 24px);margin-inline:12px;}`
      + wideAt(`${info}{padding:14px 18px 0;}${C}>:is(.fm-card-quickadd,.fm-card-quickview){width:calc(100% - 36px);margin-inline:18px;}`);
  }
  if (layout === "wall") {
    // The lines are the gaps of the grid, its own background showing through, so they are one thickness wherever cells meet.
    css += `${G}{grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:minmax(290px,auto);border-block:${line};background:rgb(var(--fg-rgb));}`
      + `${C}{grid-column:span var(--wall-p,1);display:flex;flex-direction:column;padding:0;background:var(--bg-color);}${C}[data-large]{min-height:420px;}`
      + `${C}>a:first-of-type{flex:1;display:flex;flex-direction:column;}${photo}{flex:1;min-height:190px;margin:0;border:0;border-radius:0;box-shadow:none;}${photo}>div:first-child{position:absolute;inset:0;}`
      + `${info}{border-top:${line};padding:10px 12px;}${C}>:is(.fm-card-quickadd,.fm-card-quickview){width:auto;margin:0 12px 12px;}`
      + wideAt(`${G}{grid-auto-rows:minmax(42vw,auto);}${info}{padding:14px 20px;}${C}>:is(.fm-card-quickadd,.fm-card-quickview){margin:0 20px 16px;}`)
      + `@media (min-width:1024px){${G}{grid-template-columns:repeat(var(--wall-cols,4),minmax(0,1fr));grid-auto-rows:minmax(clamp(380px,calc(112vw/var(--wall-cols,4)),720px),auto);}${C}{grid-column:span var(--wall-c,1);grid-row:span var(--wall-r,1);}}`;
  }
  if (layout === "band") {
    // The last row's books share it, so the colour always reaches the edge of the screen.
    css += `${C}>button.absolute{translate:-14px 26px;}${G}{display:flex;flex-wrap:wrap;}${C}{flex:1 0 calc(100%/var(--band-cols-phone,2));display:flex;flex-direction:column;padding:28px 16px 18px;background:var(--band);color:var(--band-ink);}`
      + `${C}>a:first-of-type{flex:1;display:flex;flex-direction:column;justify-content:flex-end;}${photo}{flex:1;min-height:210px;margin:0 0 14px;border:0;border-radius:0;box-shadow:none;background:none;}`
      + `${photo}>div:first-child{position:absolute;inset:0;}${photo} img.object-contain{object-position:bottom!important;}`
      + `${info} :is(.fm-card-title,.fm-card-price-wrap,.fm-card-price,p){color:inherit!important;}`
      + wideAt(`${C}>button.absolute{translate:-26px 54px;}${C}{min-height:clamp(480px,68svh,680px);padding:56px 28px 26px;}`) + `@media (min-width:1024px){${C}{flex-basis:calc(100%/var(--band-cols,3));}}`;
  }
  if (layout === "rows") {
    const name = `${C} .fm-card-title.fm-card-title`, img = `${photo}.fm-photo-frame`;
    css += `${G}{--row-h:84px;display:block;container-type:inline-size;padding-inline:${side};border-bottom:0;}${C}{min-height:var(--row-h);gap:0 14px;}${C}:last-child{border-bottom:${line};}`
      + `${C}>a:first-of-type{display:flex;align-items:center;gap:14px;min-height:var(--row-h);}${info},${C} .fm-card-meta{display:contents;}`
      + `${name}{order:1;flex:0 1 auto;margin:0;font-family:var(--heading-font);font-size:clamp(18px,calc((100cqi - 130px)/(var(--row-letters,14)*.56)),38px)!important;line-height:1.04;letter-spacing:-.02em;overflow-wrap:normal;hyphens:manual;}`
      + `${img}{order:2;flex:none;width:auto;height:calc(var(--row-h) - 4px);aspect-ratio:4/5;overflow:visible;background:none;border-radius:0;}${img} img{transition:transform .4s cubic-bezier(.2,.7,.2,1);}`
      + `${C}:hover .fm-photo-frame>div:first-child{transform:scale(1.06) rotate(-2deg);}${photo}>div:first-child{transition:transform .4s cubic-bezier(.2,.7,.2,1);}`
      + `${info}>:not(.fm-card-meta){order:3;margin:0;}@media (max-width:1023px){${info}>:not(.fm-card-meta){display:none;}}`
      + `${C} .fm-card-price-wrap{order:4;margin-left:auto;}`
      + `@media (max-width:767px){${C}>button.absolute{display:none;}${C} .fm-card-price.fm-card-price{font-size:14px!important;}}`
      + `${G}:not([data-photos])>:nth-child(even) .fm-photo-frame,${G}[data-photos="before"] .fm-photo-frame{order:0;}${G}[data-photos="none"] .fm-photo-frame{display:none;}`
      + wideAt(`${G}{--row-h:148px;}${C},${C}>a:first-of-type{gap:0 34px;}${name}{font-size:clamp(34px,calc((100cqi - 460px)/(var(--row-letters,14)*.54)),92px)!important;line-height:1;}`
        + `${img}{height:calc(var(--row-h)*1.14);margin-block:-24px;}${C}:nth-child(3n+2) .fm-photo-frame{height:calc(var(--row-h)*1.04);}${C}:nth-child(4n+3) .fm-photo-frame{height:calc(var(--row-h)*1.24);}`
        + `${C} .fm-card-price.fm-card-price{font-size:22px!important;}`)
      + `@media (prefers-reduced-motion:reduce){${photo}>div:first-child{transition:none;transform:none!important;}}`;
  }
  if (layout === "line") {
    // Every row of books stands on one floor that runs across the screen.
    css += `${G}{padding-inline:calc((100% - min(100%,${pageWidth}))/2 + 12px);overflow-x:clip;}${C}{padding:0 12px 44px;background:none;}`
      + `${photo}{height:190px;margin:0 0 14px;border:0;border-radius:0;box-shadow:none;background:none;overflow:visible;}${photo}::after{content:"";position:absolute;inset:auto -100vw 0;height:3px;background:rgb(var(--fg-rgb));}`
      + `${photo}>div:first-child{position:absolute;inset:0 0 3px;}${photo} img.object-contain{object-position:bottom left!important;}`
      + wideAt(`${C}{padding:0 12px 80px;}${photo}{height:clamp(280px,42svh,420px);margin-bottom:18px;}`);
  }
  if (layout === "halves") {
    css += `${M}{padding-block:0;}${M} .fm-hv-shop{display:grid;grid-template-columns:minmax(0,1fr);}${M} .fm-hv-side{position:relative;height:320px;overflow:hidden;background:var(--band);}`
      + `${M} .fm-hv-side img{position:absolute;inset:0;width:100%;height:100%;animation:fm-hv-in .25s ease-out;}${M} .fm-hv-side img.object-contain{padding:32px 24px;}@keyframes fm-hv-in{from{opacity:0;}}`
      + `${M} .fm-hv-words{min-width:0;padding:32px ${side} 52px;}${M} [data-store-region="categoryBannerImage"]{display:none;}${M} [data-store-region="categoryBanner"]{margin-bottom:28px;}`
      + `${G}{display:block;}${C}{padding:12px 0;background:none;}${C}>a:first-of-type{display:grid;grid-template-columns:72px minmax(0,1fr);align-items:center;column-gap:16px;}${photo}{aspect-ratio:1;}`
      + `@media (min-width:1024px){${M} .fm-hv-shop{grid-template-columns:repeat(2,minmax(0,1fr));}${M} .fm-hv-side{position:sticky;top:0;height:100svh;}${M} .fm-hv-side img.object-contain{padding:8vh 4vw;}`
        + `${M} .fm-hv-words{padding:72px clamp(28px,4.4vw,64px);}${C}>a:first-of-type{grid-template-columns:88px minmax(0,1fr);column-gap:22px;}}`
      + `@media (prefers-reduced-motion:reduce){${M} .fm-hv-side img{animation:none;}}`;
  }
  return css;
}

/** "Two halves": the book under the pointer large on one side, the page's own pieces on the other. */
export function ShopHalves({ books, design, fit, children }: { books: any[]; design: any; fit: string; children: ReactNode }) {
  const [at, setAt] = useState(0), box = useRef<HTMLDivElement>(null);
  useEffect(() => { setAt(0); }, [books[0]?.id]);
  const follow = (e: PointerEvent | FocusEvent) => {
    const card = (e.target as HTMLElement).closest?.("[data-half-at]");
    if (card && box.current?.contains(card)) setAt(Number(card.getAttribute("data-half-at")) || 0);
  };
  const shown = Math.min(at, Math.max(0, books.length - 1)), photo = books[shown]?.photos?.[0];
  return (
    <div className="fm-hv-shop" ref={box} onPointerOver={follow} onFocus={follow}>
      <div className="fm-hv-side" aria-hidden="true" style={{ "--band": photo ? categoryColours(design)[shown % 4] : "var(--surface)" } as CSSProperties}>
        {photo?.url && <Fragment key={photo.url}><PhotoToneDefs photo={photo} /><img src={photo.url} {...photoSrcSet(photo, "(min-width: 1024px) 50vw, 100vw")} alt="" className={fit} style={framingStyle(photo, { x: 50, y: 50 })} /></Fragment>}
      </div>
      <div className="fm-hv-words">{children}</div>
    </div>
  );
}

/** The owner's own pieces among the books: a short note, a note that folds out, and a line. Their words can name the open category. */
export function ShopNote({ piece, category, preview }: { piece: ShopPiece; category?: any; preview?: boolean }) {
  const { hidden, settings } = resolveDynamicSettings(piece.settings || {}, { category }, { preview });
  if (hidden) return null;
  const text = (key: string) => (typeof settings[key] === "string" ? settings[key].trim() : "");
  const mark = (label: string) => ({ "data-studio-target": `style:catalogLayout|piece:${piece.id}`, "data-studio-label": label });
  if (piece.type === "divider") return <div {...mark("Line")}><hr className="my-8 w-full border-0 border-t border-current opacity-25" /></div>;
  if (piece.type === "text") return text("text") ? (
    <div {...mark("Short note")}><p className="fm-shop-note my-6 max-w-3xl whitespace-pre-line text-base leading-relaxed" style={settings.box ? { background: "rgba(var(--fg-rgb), .08)", padding: "14px 18px" } : undefined}>{text("text")}</p></div>
  ) : null;
  return text("heading") ? (
    <div {...mark("Fold-out note")}><details className="fm-shop-note my-6 max-w-3xl">
      <summary className="cursor-pointer py-2.5 text-base font-semibold">{text("heading")}</summary>
      {text("body") && <p className="mt-1 whitespace-pre-line text-base leading-relaxed">{text("body")}</p>}
    </details></div>
  ) : null;
}
