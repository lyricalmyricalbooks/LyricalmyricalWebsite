import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Link } from "react-router";
import { LogoMark, wordmarkSecondaryStyle } from "../../components/LogoMark";
import { useCart } from "../../CartContext";
import { hourRows } from "./openingHours";
import type { HeaderShape } from "./headerLayout";
import { boxesRowMin, crowdedVars, giantNameSize, headerLine, headerNameScale, headerShapeCss, shapeLinksMin, shopAndRest } from "./headerShapeParts";
import { strongBar } from "./headerShapes";
import { HOME_LINK_STATE } from "./homeLink";
import type { NavItem } from "./navItems";
import { getCopy } from "./storeCopy";

// The six headers that aren't one straight row (headerShapes.ts). StoreHeader.tsx works out the links, the pieces and the
// colours as it does for every layout and hands them over; this file only decides where they stand.

const HEADER_TARGET = { "data-studio-target": "style:header|copy:Header", "data-studio-label": "Header icons & cart" };

/** The shop's name in the header's own large type; a picture stays a picture. Two words keep their own look and words. */
function nameOf(logo: any): { words: string; style: CSSProperties; drawn: ReactNode } {
  const two = logo?.wordmarkStyle === "two-part", first = logo?.wordmarkPrimary ?? "Lyricalmyrical", second = logo?.wordmarkSecondary ?? "Books";
  const one = String(logo?.logoText || getCopy(logo, "siteName")), font = logo?.wordmarkFont || logo?.headingFont;
  return {
    words: two ? `${first} ${second}`.trim() : one,
    drawn: two ? <><span data-studio-style-text="wordmarkPrimary">{first}</span>{" "}<span data-studio-style-text="wordmarkSecondary" style={wordmarkSecondaryStyle(logo, 0.56)}>{second}</span></>
      : <span data-studio-style-text="logoText">{one}</span>,
    style: { fontFamily: font ? `'${font}', var(--heading-font, inherit)` : "var(--heading-font, inherit)", fontWeight: logo?.wordmarkWeight ?? 600, letterSpacing: "-0.02em", textTransform: two ? undefined : logo?.brandTransform || undefined },
  };
}

function ShopName({ logo, className = "", large = false, home = true }: { logo: any; className?: string; /** Sized by the header (Noticeboard), not by the logo's own setting. */ large?: boolean; home?: boolean }) {
  const picture = logo?.logoUrl && logo?.wordmarkStyle !== "two-part", name = nameOf(logo);
  return <Link to="/" state={HOME_LINK_STATE} data-hdr-fixed="" tabIndex={home ? undefined : -1} aria-label={getCopy(logo, "logoAlt")} className={`fm-hx-name ${className}`} data-studio-target="style:logo" data-studio-label="Logo" style={picture ? undefined : name.style}>
    {picture ? <LogoMark design={large ? { ...logo, logoHeight: Math.max(64, Number(logo.logoHeight) || 0) } : logo} /> : <span className="fm-logo" style={logo?.logoColor ? { color: logo.logoColor } : undefined}>{name.drawn}</span>}
  </Link>;
}

/** The name from one edge of the page to the other, whatever its letters and font. */
function GiantName({ logo, scale, rowRef }: { logo: any; scale: number; rowRef: RefObject<HTMLDivElement | null> }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const picture = logo?.logoUrl && logo?.wordmarkStyle !== "two-part", name = nameOf(logo);
  const start = giantNameSize(name.words);
  useLayoutEffect(() => {
    const el = ref.current, words = el?.querySelector<HTMLElement>("a");
    if (!el || !words) return undefined;
    let width = 0;
    const measure = () => {
      width = el.clientWidth;
      if (!width) return;
      el.style.fontSize = "100px";
      const needs = words.getBoundingClientRect().width;
      // A short name stops before it takes over the first screen.
      if (needs) el.style.fontSize = `${Math.floor(Math.min(99.4 * width / needs, width * 0.34, Math.max(150, window.innerHeight * 0.42)) * scale * 10) / 10}px`;
    };
    measure();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => { if (el.clientWidth !== width) measure(); });
    watch?.observe(el);
    let live = true;
    void document.fonts?.ready?.then(() => { if (live) measure(); });
    document.fonts?.addEventListener?.("loadingdone", measure);
    return () => { live = false; watch?.disconnect(); document.fonts?.removeEventListener?.("loadingdone", measure); };
  }, [name.words, name.style.fontFamily, name.style.fontWeight, name.style.letterSpacing, name.style.textTransform, scale, picture]);
  return <div ref={rowRef} className="fm-hx-giant" data-studio-target="style:logo" data-studio-label="Logo">
    {picture ? <Link to="/" state={HOME_LINK_STATE} aria-label={getCopy(logo, "logoAlt")} className="inline-block py-3"><LogoMark design={{ ...logo, logoHeight: 120 }} /></Link>
      : <p ref={ref} style={{ ...name.style, fontSize: start }}><Link to="/" state={HOME_LINK_STATE} aria-label={getCopy(logo, "logoAlt")} className="fm-logo inline-block" style={{ color: logo?.logoColor || "inherit" }}>{name.drawn}</Link></p>}
  </div>;
}

/** The bag, as a button in the shop's button colours or as plain words. */
function ShapeBag({ design, label, words }: { design: any; label: string; words: boolean }) {
  const { cartCount, setIsCartOpen } = useCart();
  return <button type="button" className="fm-hx-bag" aria-label={cartCount > 0 ? `${getCopy(design, "ariaCart")} ${cartCount}` : getCopy(design, "ariaCart")} data-words={words ? "" : undefined} onClick={() => setIsCartOpen(true)} data-studio-target="style:header|copy:Header" data-studio-label="Header bag">
    <span>{label}</span>{(words || cartCount > 0) && <i translate="no">{words ? `(${cartCount})` : cartCount}</i>}
  </button>;
}

/** True once an element has scrolled up under what stays above it: `above` pixels, and the header's own first row. */
function usePast(ref: RefObject<HTMLElement | null>, on: boolean, above: number, keep: RefObject<HTMLElement | null>): boolean {
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (!on) { setPast(false); return undefined; }
    const look = () => { const el = ref.current; if (el) setPast(el.getBoundingClientRect().bottom <= above + (keep.current?.offsetHeight ?? 0) + 4); };
    look();
    window.addEventListener("scroll", look, { passive: true });
    window.addEventListener("resize", look);
    return () => { window.removeEventListener("scroll", look); window.removeEventListener("resize", look); };
  }, [ref, on, above, keep]);
  return past;
}

export type ShapeParts = {
  shape: HeaderShape; /** Edge to edge: whether this page shows the name across it. */ bigName?: boolean; design: any; sf: any; logo: any; items: NavItem[];
  /** The links, drawn as the shop's links are everywhere; `name` says what a second list of them is for screen readers. */
  nav: (items: NavItem[], className: string, name?: string, many?: boolean) => ReactNode;
  /** Search, account and whatever else the owner put in the header; the bag is drawn here. */
  actions: ReactNode; search: ReactNode; menu: ReactNode; showBag: boolean; bagLabel: string;
  sticky: boolean; /** Height of the bar above the header. */ above: number; keepRef: RefObject<HTMLDivElement | null>; slimRef: RefObject<HTMLDivElement | null>; onPast: (past: boolean) => void;
};

export function HeaderShapes({ shape, bigName = true, design, sf, logo, items, nav, actions, search, menu, showBag, bagLabel, sticky, above, keepRef, slimRef, onPast }: ShapeParts) {
  const words = sf?.headerActionsAsWords === true;
  const bag = showBag && <ShapeBag design={design} label={bagLabel} words={words} />;
  const acts = <div className="fm-hx-acts" data-hdr-fixed="" {...HEADER_TARGET}>{search}{actions}</div>;
  const button = <div className="fm-hx-menu">{menu}</div>;
  const rest = useRef<HTMLDivElement>(null);
  const past = usePast(rest, sticky && (shape === "giant" || shape === "notice"), above, keepRef);
  useEffect(() => onPast(past), [past, onPast]);
  const { shop, rest: others } = shopAndRest(items);
  // The row that stays while the rest of the header scrolls away under it.
  const stays: CSSProperties | undefined = sticky ? { position: "sticky", top: above, zIndex: 2 } : undefined;
  const marked = words ? "" : undefined;
  const body = () => {
    switch (shape) {
      case "giant": return <>
        <div ref={keepRef} className="fm-hx-keep" style={stays}>
          <div className="flex min-w-0">{button}{nav(items, "")}</div>
          <ShopName logo={logo} className="fm-hx-small" home={past || !bigName} />
          <div className="fm-hx-end">{acts}{bag}</div>
        </div>
        {bigName && <GiantName logo={logo} scale={headerNameScale(sf)} rowRef={rest} />}
      </>;
      case "boxes": return <div className="fm-hx-row">
        <div ref={keepRef} className="fm-hx-keep" style={stays}>
          <ShopName logo={logo} className="fm-hx-cell" />
          <div className="fm-hx-menu fm-hx-cell">{menu}</div>
          {bag}
        </div>
        {nav(items, "")}{acts}
      </div>;
      case "islands": return <div className="fm-hx-row">
        <div className="fm-hx-isle min-w-0"><ShopName logo={logo} /></div>
        {items.length > 0 && <div className="fm-hx-isle fm-hx-mid min-w-0">{nav(items, "")}</div>}
        <div className="fm-hx-isle fm-hx-end shrink-0" data-words={marked}>{acts}{button}{bag}</div>
      </div>;
      case "dock": return <>
        <div className="fm-hx-top"><ShopName logo={logo} /></div>
        <div className="fm-hx-dock" data-words={marked} data-strong={strongBar(sf) ? "" : undefined}>{button}{nav(items, "")}{acts}{bag}</div>
      </>;
      case "tabs": {
        // One tab alone looks like a mistake: a shop with nothing but "Shop" gets every link as a tab.
        const tabs = shop.length > 1 || !others.length ? shop : items;
        return <>
        <div ref={keepRef} className="fm-hx-keep" style={stays}><ShopName logo={logo} />{tabs === shop && others.length > 0 && nav(others, "", getCopy(design, "headerMoreHeading"))}{acts}{button}{bag}</div>
        {nav(tabs, "fm-hx-tabs")}
        </>;
      }
      case "notice": {
        const line = headerLine(design), hours = sf?.showHeaderHours === false ? [] : hourRows(getCopy(design, "footerHours"));
        const column = (heading: string, key: string, list: ReactNode) => <div className="fm-hx-col"><p><span data-studio-copy={key}>{heading}</span></p>{list}</div>;
        return <>
          <div ref={rest} className="fm-hx-board">
            <div className="fm-hx-lead"><ShopName logo={logo} large />{line && <p className="fm-hx-line" data-studio-target="copy:Header" data-studio-label="Line under your name" data-studio-copy="headerLine">{line}</p>}</div>
            {shop.length > 0 && column(getCopy(design, "navShopLabel"), "navShopLabel", nav(shop.map((i) => (i.key === "shop" ? { ...i, label: getCopy(design, "navDropdownAll") } : i)), "", undefined, shop.length > 6))}
            {others.length > 0 && column(getCopy(design, "headerMoreHeading"), "headerMoreHeading", nav(others, "", getCopy(design, "headerMoreHeading"), others.length > 6))}
            {hours.length > 0 && <div className="fm-hx-col" data-studio-target="copy:Footer|style:header" data-studio-label="Header opening hours"><p><span data-studio-copy="footerHoursHeading">{getCopy(design, "footerHoursHeading")}</span></p>
              <dl className="fm-hx-hours">{hours.map((row, i) => <div key={i}><dt>{row.days}</dt>{row.times && <dd>{row.times}</dd>}</div>)}</dl></div>}
            <div className="fm-hx-end">{!past && button}{acts}{bag}</div>
          </div>
          {past && <div ref={slimRef} className="fm-hx-slim" style={{ top: above }}>{button}<ShopName logo={logo} />{bag}</div>}
        </>;
      }
    }
  };
  return <div className="fm-hx" style={shape === "notice" ? undefined : crowdedVars(sf, items)}><style>{headerShapeCss(shape, shape === "boxes" ? boxesRowMin({ ...sf, headerSearch: search ? "box" : "" }, nameOf(logo).words, items) : undefined, shapeLinksMin(shape, sf, items))}</style>{body()}</div>;
}
