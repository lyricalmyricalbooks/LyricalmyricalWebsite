import { useLayoutEffect, useRef, type CSSProperties } from "react";
import { hourRows } from "./openingHours";
import { getCopy } from "./storeCopy";
import { footerDesign, giantNameSize, sidesNameSizes } from "./footerStyle";

// Pieces of the footer with something of their own to work out (StoreFooter.tsx draws the rest).

export const footerHoursOn = (d: any): boolean => d?.showFooterHours === true && hourRows(getCopy(d, "footerHours")).length > 0;

export function FooterHours({ design, headingClass, className = "" }: { design: any; headingClass: string; className?: string }) {
  return <div className={`fm-footer-hours min-w-0 sm:min-w-[10rem] ${className}`} data-studio-target="copy:Footer|style:footer" data-studio-label="Footer opening hours">
    <p className={headingClass}><span data-studio-copy="footerHoursHeading">{getCopy(design, "footerHoursHeading")}</span></p>
    <dl className="fm-footer-hour-list m-0 grid gap-2">
      {hourRows(getCopy(design, "footerHours")).map((row, i) => <div key={i} className="flex flex-wrap gap-x-4"><dt>{row.days}</dt>{row.times && <dd className="m-0">{row.times}</dd>}</div>)}
    </dl>
  </div>;
}

/**
 * The shop's name set huge across the bottom, on one line. With `footerNameFit` it always reaches from edge to edge,
 * whatever the font; without it, the size comes from the number of letters and only shrinks when it would be cut off.
 */
export function FooterGiantName({ design, name, style }: { design: any; name: string; style?: CSSProperties }) {
  const ref = useRef<HTMLParagraphElement>(null);
  // "Side by side": the size is worked out from the letters alone (computer and phone), so it needs no measuring.
  const sides = footerDesign(design) === "sides" ? sidesNameSizes(name, design?.footerGiantSize) : null;
  const fit = design?.footerNameFit === true && !sides;
  const last = design?.footerNameLast === true;
  const size = giantNameSize(name, design?.footerGiantSize);
  const scale = Math.max(30, Math.min(100, Number(design?.footerGiantSize) || 100)) / 100;
  useLayoutEffect(() => {
    const el = ref.current, words = el?.firstElementChild as HTMLElement | null;
    if (!el || !words || sides) return undefined;
    let width = 0;
    const measure = () => {
      width = el.clientWidth;
      if (!width) return;
      el.style.fontSize = size;
      const now = parseFloat(getComputedStyle(el).fontSize), needs = words.getBoundingClientRect().width;
      if (!now || !needs) return;
      const whole = now * width / needs;
      // A very short name stops at a third of the width in height, so the footer never takes over the page. As the last thing on the page it may stand at half.
      if (fit) el.style.fontSize = `${Math.floor(Math.min(whole * 0.995, width / (last ? 2 : 3)) * scale * 10) / 10}px`;
      else if (needs > width + 1) el.style.fontSize = `${Math.floor(whole * 9.95) / 10}px`;
    };
    measure();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => { if (el.clientWidth !== width) measure(); });
    watch?.observe(el);
    let live = true;
    void document.fonts?.ready?.then(() => { if (live) measure(); });
    return () => { live = false; watch?.disconnect(); };
  }, [fit, last, name, scale, size, Boolean(sides), style?.fontFamily]);
  return <p ref={ref} className="fm-footer-giant text-white" data-last={last ? "" : undefined} aria-hidden="true" data-studio-target="style:footer|style:logo" data-studio-label="Footer big name" style={{ ...style, ...(sides ? { "--fm-giant": sides.desktop, "--fm-giant-phone": sides.phone } as CSSProperties : { fontSize: size }) }}><span>{name}</span></p>;
}
