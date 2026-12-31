import { ChevronDown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent as ReactFocusEvent, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { SmartLink as Link } from "./SmartLink";
import { getCopy } from "./storeCopy";
import { navActiveColor } from "./headerNav";
import { elementScheme } from "./colorSchemes";

export type NavDropdownEntry = {
  key: string;
  label: string;
  active?: boolean;
  to?: string;
  onSelect?: () => void;
  /** Optional category thumbnail used when navDropdownLayout === "mega" on desktop. */
  imageUrl?: string;
  /** Its picture when the drop-down opens as photo cards (Header and menu › They open as › Photos). */
  photo?: string;
};

/**
 * Click on an entry that is both a link and an in-page pick (the shop's categories): a plain click picks the
 * category in place; Ctrl/⌘/Shift/middle click and crawlers follow the `/collections/<slug>` address.
 */
export function selectInPlace(e: ReactMouseEvent, entry: NavDropdownEntry) {
  if (!entry.onSelect) return;
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  entry.onSelect();
}

const FOCUSABLE = "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])";

/** First non-empty computed value of `prop` on the element or its closest ancestor that sets it. */
function resolved(el: Element, prop: string): string {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const v = window.getComputedStyle(n).getPropertyValue(prop).trim();
    if (v && v !== "inherit") return v;
  }
  return "";
}

/** What the header gives its links that a body portal would lose: font family/size/weight and `--nav-fit`. */
/** Colour variables a header colour scheme sets on the header (colorSchemes.schemeVars). */
const SCHEME_VARS = ["--bg-color", "--text-color", "--border-color", "--link-color", "--accent", "--on-accent", "--muted", "--surface", "--fg-rgb", "--border-rgb", "--accent-rgb", "--muted-rgb", "--surface-rgb"];

export function headerInheritance(el: Element, schemeColours = false): CSSProperties {
  const style: Record<string, string> = {};
  // While the header follows a colour scheme (Theme settings › Colour schemes › Header), the panel takes its colours too.
  if (schemeColours) for (const name of SCHEME_VARS) { const v = resolved(el, name); if (v) style[name] = v; }
  const fit = resolved(el, "--nav-fit");
  if (fit) style["--nav-fit"] = fit;
  const family = resolved(el, "font-family");
  if (family) style.fontFamily = family;
  const size = resolved(el, "font-size");
  if (size) style.fontSize = size;
  const weight = resolved(el, "font-weight");
  if (weight) style.fontWeight = weight;
  return style as CSSProperties;
}

/** Photo cards in one row of a drop-down; more go on the next row. */
const PHOTO_CARDS_ACROSS = 4;

/**
 * A header category that has sub-categories (Studio › Menus › Shop categories › "Sits under").
 * Opens on hover or click and lists "All" (the parent itself) then each sub-category.
 * Colours are Studio › Style › Navigation links controls (drop-down background / border).
 * The panel is `position: fixed` so the scrollable category bar can't clip it, and it is rendered in
 * a portal on <body>: the sticky header's backdrop-filter makes the header the containing block for
 * fixed children, which pushed the panel down by the header's own offset. The panel carries
 * `data-fm-store` (like the bag drawer) so the storefront theme variables still reach it.
 */
export function NavDropdown({ design, copyDesign, label, linkStyle, className, all, entries, more = [], studioTarget = true, hideAll = design?.navDropdownHideAll, photos = false }: {
  design: any;
  /** Design holding Text & labels (defaults to `design`). */
  copyDesign?: any;
  label: ReactNode;
  linkStyle: CSSProperties;
  className?: string;
  /** The parent category itself ("All"). */
  all: NavDropdownEntry;
  entries: NavDropdownEntry[];
  /** The header's other links, shown as a second column when navDropdownLayout === "columns". */
  more?: NavDropdownEntry[];
  studioTarget?: boolean;
  /** Leave the first "All" row out (an own link's sub-links have no such page). */
  hideAll?: boolean;
  /** Opens as one row of photo cards on computers; it wins over `navDropdownLayout`. */
  photos?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number } | null>(null);
  // The panel lives on <body>, outside the navigation header element, so it no longer inherits the
  // header's font (Studio › Typography › Header & menu font) or `--nav-fit` (shrink to fit). Copy them from the button.
  const [inherited, setInherited] = useState<CSSProperties>({});
  // Google Analytics names menu clicks by the region they sit in (lib/ga4Nav.ts, `data-ga-menu`); the panel is drawn
  // outside it, so it carries the name of the bar its button is in.
  const [gaMenu, setGaMenu] = useState<string | undefined>(undefined);
  const wrapRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const hoverOpenedAt = useRef(0);

  const headerScheme = elementScheme(design, "header");
  const items = hideAll ? entries : [{ ...all, label: getCopy(copyDesign ?? design, "navDropdownAll") }, ...entries];
  const featured = entries.filter((entry) => !!entry.imageUrl).slice(0, 3);
  const wide = typeof window === "undefined" || window.innerWidth >= 768;
  // Style › Navigation links › "Two link columns and one large photo": a heading over the categories, the header's
  // other links under a second heading, and the first category with a photo as one big feature.
  const isPhotos = photos && wide && entries.length > 0;
  const isColumns = !isPhotos && design?.navDropdownLayout === "columns" && wide;
  const feature = isColumns ? (entries.find((entry) => entry.active && entry.imageUrl) || featured[0]) : undefined;
  const isMega = !isPhotos && design?.navDropdownLayout === "mega" && featured.length > 0 && wide;
  const isWide = isMega || isColumns || isPhotos;
  const across = Math.min(PHOTO_CARDS_ACROSS, Math.max(2, entries.length));
  const panelWidth = isPhotos ? 48 + across * 200 + (across - 1) * 16 : isColumns ? (more.length && feature ? 760 : 560) : 640;
  const studioHooks = studioTarget ? { "data-studio-target": "menus:categories|style:navlinks", "data-studio-label": "Category drop-down" } : {};

  const place = () => {
    const r = btnRef.current?.getBoundingClientRect();
    if (r) {
      const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
      const desiredLeft = Math.max(8, r.left - 12);
      const maxLeft = isWide ? Math.max(8, vw - Math.min(panelWidth, vw - 16) - 8) : Math.max(8, vw - 220);
      // A link in a bar at the bottom of the screen opens upwards.
      const up = r.top > window.innerHeight / 2;
      setPos({ ...(up ? { bottom: window.innerHeight - r.top + 14 } : { top: r.bottom + 10 }), left: Math.min(desiredLeft, maxLeft) });
    }
    if (btnRef.current) setInherited(headerInheritance(btnRef.current, Boolean(headerScheme)));
    setGaMenu(wrapRef.current?.closest("[data-ga-menu]")?.getAttribute("data-ga-menu") || undefined);
  };
  useLayoutEffect(() => { if (open) place(); }, [open, isWide]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!wrapRef.current?.contains(t) && !panelRef.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); btnRef.current?.focus(); } };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", place, { capture: true, passive: true });
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", place, { capture: true });
      window.removeEventListener("resize", place);
    };
  }, [open]);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const hoverOpen = () => {
    window.clearTimeout(closeTimer.current);
    if (!open) hoverOpenedAt.current = Date.now();
    setOpen(true);
  };
  // A click right after the hover opened it (mouse users) keeps it open instead of toggling shut.
  const clickToggle = () => setOpen((o) => !o || Date.now() - hoverOpenedAt.current < 600);
  const hoverClose = () => { closeTimer.current = window.setTimeout(() => setOpen(false), 150); };
  const focusFirst = () => window.setTimeout(() => panelRef.current?.querySelector<HTMLElement>("a,button")?.focus(), 0);
  // Focus leaving both the button and the panel (Tab away, Shift+Tab back out) closes the panel. A null
  // relatedTarget (mouse press on a non-focusable spot, Safari) is left to the outside-press handler.
  const onFocusOut = (e: ReactFocusEvent<HTMLElement>) => {
    const to = e.relatedTarget as Node | null;
    if (to && !btnRef.current?.contains(to) && !panelRef.current?.contains(to)) setOpen(false);
  };
  const pick = (entry: NavDropdownEntry) => { setOpen(false); entry.onSelect?.(); };
  const follow = (e: ReactMouseEvent, entry: NavDropdownEntry) => { setOpen(false); selectInPlace(e, entry); };

  // The portal sits at the end of <body>, so keyboard order is kept as if the panel followed the
  // button: arrows move between items; Tab / Shift+Tab close it and continue from the button.
  const panelKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const links = Array.from(panelRef.current?.querySelectorAll<HTMLElement>("a,button") || []);
    const at = links.indexOf(document.activeElement as HTMLElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!links.length) return;
      const next = e.key === "ArrowDown" ? (at + 1) % links.length : (at - 1 + links.length) % links.length;
      links[next]?.focus();
    } else if (e.key === "Tab") {
      const btn = btnRef.current;
      if (!btn) return;
      e.preventDefault();
      setOpen(false);
      if (e.shiftKey) { btn.focus(); return; }
      const order = Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !panelRef.current?.contains(el));
      (order[order.indexOf(btn) + 1] || btn).focus();
    }
  };

  const borderColor = design?.navDropdownBorderColor || (headerScheme ? "var(--border-color)" : design?.borderColor) || "rgba(var(--border-rgb, 177, 177, 170), 1)";
  const panelBg = design?.navDropdownBg || (headerScheme ? "var(--bg-color)" : design?.headerBg) || design?.backgroundColor || "var(--background)";
  const borderWidth = Math.max(0, Math.min(8, Number(design?.navDropdownBorderWidth ?? 4)));
  const panelStyle: CSSProperties = {
    position: "fixed",
    ...(pos?.bottom != null ? { bottom: pos.bottom } : { top: pos?.top ?? 0 }),
    left: pos?.left ?? 0,
    zIndex: 70,
    minWidth: isWide ? Math.min(540, panelWidth) : 180,
    maxWidth: isWide ? `min(${panelWidth}px, calc(100vw - 16px))` : undefined,
    width: isWide ? `min(${panelWidth}px, calc(100vw - 16px))` : undefined,
    ...inherited,
    backgroundColor: panelBg,
    backgroundImage: "none",
    border: `${borderWidth}px solid ${borderColor}`,
    padding: isColumns || isPhotos ? "24px" : isMega ? "16px" : "10px 0",
  };
  // A link standing on a colour of its own says which ink its list takes (headerShapes.ts).
  const panelText = design?.navDropdownTextColor || (linkStyle as Record<string, string>)["--fm-list-ink"] || linkStyle.color;
  const columnHeading: CSSProperties = { color: panelText, opacity: 0.6, fontSize: 12, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 0 8px" };
  const itemStyle = (active?: boolean): CSSProperties => ({
    ...linkStyle,
    color: active ? navActiveColor(design) : panelText,
    textTransform: (design?.navDropdownTransform || linkStyle.textTransform) as CSSProperties["textTransform"],
    opacity: active ? 1 : Math.max(0.1, Math.min(1, Number(design?.navLinkOpacity ?? 0.6)) + 0.25),
    display: "block",
    padding: isPhotos ? "4px 0" : isColumns ? "7px 0" : isMega ? "8px 12px" : "10px 24px",
    textAlign: "left",
    width: "100%",
  });

  const renderLinkItem = (entry: NavDropdownEntry) => entry.to ? (
    <Link newTab key={entry.key} role="menuitem" to={entry.to} onClick={(e) => follow(e, entry)} style={itemStyle(entry.active)}
      aria-current={entry.active ? (entry.onSelect ? "true" : "page") : undefined} className="transition-all hover:!opacity-100 hover-text-accent">
      {entry.label}
    </Link>
  ) : (
    <button key={entry.key} role="menuitem" type="button" onClick={() => pick(entry)} style={itemStyle(entry.active)}
      aria-current={entry.active ? "true" : undefined} className="transition-all hover:!opacity-100 hover-text-accent">
      {entry.label}
    </button>
  );

  return (
    <div ref={wrapRef} className="relative shrink-0" onMouseEnter={hoverOpen} onMouseLeave={hoverClose} {...studioHooks}>
      <button
        ref={btnRef}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={clickToggle}
        onBlur={onFocusOut}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); focusFirst(); }
          else if (e.key === "Tab" && !e.shiftKey && open && panelRef.current) { e.preventDefault(); focusFirst(); }
        }}
        style={linkStyle}
        className={`inline-flex items-center gap-1.5 ${className || ""}`}
      >
        {label}
        <ChevronDown size="1.2em" strokeWidth={3} aria-hidden="true"
          style={{ transition: "transform .15s", transform: open ? "rotate(180deg)" : undefined }} />
      </button>
      {!open && items.some((entry) => entry.to) && (
        <span hidden data-nav-dropdown-links>
          {items.filter((entry) => entry.to).map((entry) => <Link key={entry.key} to={entry.to!} tabIndex={-1}>{entry.label}</Link>)}
        </span>
      )}
      {open && pos && typeof document !== "undefined" && createPortal(
        <div
          ref={panelRef}
          role="menu"
          data-fm-store
          data-nav-dropdown-panel
          data-nav-photos={isPhotos ? "" : undefined}
          data-nav-mega={isMega ? "true" : isColumns ? "columns" : undefined}
          data-ga-menu={gaMenu}
          style={panelStyle}
          onMouseEnter={hoverOpen}
          onMouseLeave={hoverClose}
          onKeyDown={panelKeyDown}
          onBlur={onFocusOut}
          {...studioHooks}
        >
          {isPhotos ? (
            <>
              <div className="grid gap-x-4 gap-y-5" style={{ gridTemplateColumns: `repeat(${across}, minmax(0, 1fr))` }}>
                {entries.map((entry) => {
                  const card = (
                    <>
                      <span className="flex aspect-[4/5] w-full items-center justify-center overflow-hidden" style={{ backgroundColor: "color-mix(in srgb, currentColor 8%, transparent)", color: panelText }}>
                        {entry.photo ? <img src={entry.photo} alt="" decoding="async" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />
                          : <span aria-hidden="true" className="text-[44px] leading-none opacity-50">{[...entry.label][0]}</span>}
                      </span>
                      <span className="mt-2.5 block underline-offset-4 group-hover:underline" style={{ ...itemStyle(entry.active), padding: 0, opacity: 1, whiteSpace: "normal", lineHeight: 1.35 }}>{entry.label}</span>
                    </>
                  );
                  return entry.to
                    ? <Link newTab key={entry.key} role="menuitem" to={entry.to} onClick={(e) => follow(e, entry)} aria-current={entry.active ? (entry.onSelect ? "true" : "page") : undefined} className="group block text-left">{card}</Link>
                    : <button key={entry.key} role="menuitem" type="button" onClick={() => pick(entry)} aria-current={entry.active ? "true" : undefined} className="group block w-full text-left">{card}</button>;
                })}
              </div>
              {!hideAll && <div className="mt-4">{renderLinkItem(items[0])}</div>}
            </>
          ) : isColumns ? (
            <div className="fm-nav-columns grid items-start gap-8"
              style={{ gridTemplateColumns: [ "minmax(140px, 1fr)", more.length ? "minmax(140px, 1fr)" : "", feature ? "minmax(220px, 1.5fr)" : "" ].filter(Boolean).join(" ") }}>
              <div className="flex flex-col">
                <p className="fm-nav-col-heading" style={columnHeading}>{label}</p>
                {items.map(renderLinkItem)}
              </div>
              {more.length > 0 && (
                <div className="flex flex-col">
                  <p className="fm-nav-col-heading" style={columnHeading}>{getCopy(copyDesign ?? design, "navDropdownMoreHeading")}</p>
                  {more.map(renderLinkItem)}
                </div>
              )}
              {feature && (() => {
                const words = (key: string) => getCopy(copyDesign ?? design, key).replace(/\{category\}/g, feature.label);
                const body = (
                  <>
                    <span className="block aspect-[4/3] w-full overflow-hidden" style={{ backgroundColor: "var(--surface, transparent)" }}>
                      <img src={feature.imageUrl} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />
                    </span>
                    <span className="mt-3 block text-[15px] font-semibold leading-snug" style={{ color: panelText }}>{words("navDropdownFeatureCaption")}</span>
                    <span className="mt-1 inline-flex items-center gap-1 text-[14px] underline-offset-4 group-hover:underline" style={{ color: "var(--accent, currentColor)" }}>
                      {words("navDropdownFeatureLink")} <span aria-hidden="true">→</span>
                    </span>
                  </>
                );
                return feature.to ? (
                  <Link key={`feature-${feature.key}`} role="menuitem" to={feature.to} onClick={(e) => follow(e, feature)} className="group block text-left">{body}</Link>
                ) : (
                  <button key={`feature-${feature.key}`} role="menuitem" type="button" onClick={() => pick(feature)} className="group block w-full text-left">{body}</button>
                );
              })()}
            </div>
          ) : isMega ? (
            <div className="grid gap-4 items-start" style={{ gridTemplateColumns: "minmax(160px, 200px) minmax(0, 1fr)" }}>
              <div className="flex flex-col">{items.map(renderLinkItem)}</div>
              <div
                className="grid gap-3 pl-4"
                style={{
                  gridTemplateColumns: `repeat(${Math.min(3, featured.length)}, minmax(0, 1fr))`,
                  borderLeft: "1px solid rgba(var(--border-rgb, 177, 177, 170), 0.35)",
                }}
              >
                {featured.map((entry) => {
                  const cardBody = (
                    <>
                      <div className="aspect-[4/3] w-full overflow-hidden mb-2" style={{ backgroundColor: "var(--surface, transparent)" }}>
                        <img src={entry.imageUrl} alt="" className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none" />
                      </div>
                      <span className="block text-[11px] font-semibold tracking-[0.06em] truncate" style={{ color: panelText }}>
                        {entry.label}
                      </span>
                    </>
                  );
                  return entry.to ? (
                    <Link
                      key={`mega-${entry.key}`}
                      role="menuitem"
                      to={entry.to}
                      onClick={(e) => follow(e, entry)}
                      className="group block text-left"
                    >
                      {cardBody}
                    </Link>
                  ) : (
                    <button
                      key={`mega-${entry.key}`}
                      role="menuitem"
                      type="button"
                      onClick={() => pick(entry)}
                      className="group block text-left w-full"
                    >
                      {cardBody}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : items.map(renderLinkItem)}
        </div>,
        document.body,
      )}
    </div>
  );
}
