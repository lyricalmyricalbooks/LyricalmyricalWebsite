// One picture of a page or a part (pageCamera.ts): a still copy of what the shop draws, scaled to the card it sits in.
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Snap } from "./pageCamera";

/** A card counts as nearly seen this far below the edge of the list it scrolls in. */
export const AHEAD = { rootMargin: "240px", scrollMargin: "240px" } as IntersectionObserverInit;

/** `fit` "top" shows the top of a page; "whole" shows all of a part, in the middle when it is shorter than the card. */
export function PagePicture({ snap, fit = "top" }: { snap: Snap | null | undefined; fit?: "top" | "whole" }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [near, setNear] = useState(false);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    watch?.observe(el);
    // A long list draws only what is about to be seen.
    const seen = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); seen?.disconnect(); } }, AHEAD);
    if (seen) seen.observe(el); else setNear(true);
    return () => { watch?.disconnect(); seen?.disconnect(); };
  }, []);
  useEffect(() => { setDrawn(false); }, [snap?.html]);
  // A part a little too tall for its card is drawn smaller, so all of it is seen; a very long one shows its top.
  const wide = snap && size.width ? size.width / snap.width : 0;
  const tall = snap && wide && fit === "whole" ? size.height / (snap.height * wide) : 1;
  const scale = wide * (tall < 1 ? Math.max(tall, 0.6) : 1);
  const height = !snap || !scale ? 0 : fit === "whole" ? snap.height : Math.ceil(size.height / scale);
  const top = fit === "whole" && snap ? Math.max(0, (size.height - snap.height * scale) / 2) : 0;
  return <div ref={box} className="studio-page-picture" aria-hidden="true" data-drawn={drawn || undefined} style={snap?.paper ? { background: snap.paper } : undefined}>
    {snap && scale > 0 && near && <iframe title="" tabIndex={-1} sandbox="allow-same-origin" srcDoc={snap.html} onLoad={() => setDrawn(true)}
      style={{ width: snap.width, height, top, left: snap.width * scale < size.width ? (size.width - snap.width * scale) / 2 : 0, transform: `scale(${scale})` }} />}
  </div>;
}

/** What a card asks for: a picture of the page in another design. Null when it can't be made. */
export type DrawDesign = (id: string, design: any, wanted: () => boolean) => Promise<Snap | null>;

/** The shop's own page in `design`, taken once the card is about to be seen. `children` stands in until then. */
export function DesignPicture({ id, design, draw, label, children }: { id: string; design: () => any; draw?: DrawDesign; label: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), make = useRef(design);
  make.current = design;
  const [snap, setSnap] = useState<Snap | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!draw || !el || typeof IntersectionObserver === "undefined") return;
    let open = true;
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      seen.disconnect();
      void draw(id, make.current(), () => open).then(s => { if (open && s) setSnap(s); });
    }, AHEAD);
    seen.observe(el);
    return () => { open = false; seen.disconnect(); };
  }, [id, draw]);
  return <div ref={box} className="studio-design-picture" role="img" aria-label={label} data-picture={snap ? "real" : undefined}>{snap ? <PagePicture snap={snap} /> : children}</div>;
}
