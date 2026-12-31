import { useLayoutEffect, useState, type RefObject } from "react";

/** The CSS variable holding how far down the stuck header reaches (0px when it scrolls away). */
export const HEADER_OFFSET_VAR = "--fm-header-offset";

/**
 * Where a sticky header's bottom edge sits once it has stuck: its own `top` (the announcement
 * bar above it in the shop layout) plus its height. A header that scrolls away covers nothing.
 */
export function stuckHeaderBottom(position: string, top: string, height: number): number {
  if (position !== "sticky" && position !== "fixed") return 0;
  return Math.max(0, Math.round((parseFloat(top) || 0) + height));
}

/**
 * Publishes the stuck header's bottom edge on <html> as `--fm-header-offset`, so anything else that
 * sticks (the book page's buy card) or scrolls to an anchor (`scroll-padding-top`) clears it. Re-measured
 * whenever the header changes size (a wrapped menu row, a phone layout) and when `layoutKey` changes
 * (sticky switched on/off, the announcement bar above it appearing).
 */
export function useHeaderOffset(ref: RefObject<HTMLElement | null>, layoutKey: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof window === "undefined") return;
    const root = document.documentElement;
    const measure = () => {
      const style = getComputedStyle(el);
      // The side menu (Header layout › Side menu) stands beside the page, so it covers nothing above it.
      const beside = el.dataset.hdrLayout === "rail" && style.position === "fixed";
      root.style.setProperty(HEADER_OFFSET_VAR, `${beside ? 0 : stuckHeaderBottom(style.position, style.top, el.offsetHeight)}px`);
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      root.style.removeProperty(HEADER_OFFSET_VAR);
    };
  }, [ref, layoutKey]);
}

/**
 * Height of the announcement bar stuck above the shop header, so the header sticks right under it whether the
 * message takes one line or three. 0 until measured (the prerendered page keeps its 40px default).
 */
export function useAnnouncementHeight(ref: RefObject<HTMLElement | null>, shown: boolean): number {
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const bar = shown ? ref.current?.parentElement?.querySelector<HTMLElement>(':scope > [data-section="announcements"]') : null;
    if (!bar) { setHeight(0); return; }
    const measure = () => setHeight(Math.floor(bar.getBoundingClientRect().height));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [ref, shown]);
  return height;
}

/** An element's height, kept up to date while it is `shown`; 0 until it is measured. */
export function useHeight(ref: RefObject<HTMLElement | null>, shown: boolean): number {
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const el = shown ? ref.current : null;
    if (!el) { setHeight(0); return; }
    const measure = () => setHeight(Math.floor(el.getBoundingClientRect().height));
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => observer?.disconnect();
  }, [ref, shown]);
  return height;
}
