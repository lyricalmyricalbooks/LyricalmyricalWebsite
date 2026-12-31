// Your whole website at once (from Colophon's designer, 31 December 2026): every page whole, side by side, as the shop draws it.
// Look stays open beside it, so a colour shows on every page; a part is dragged to another place or another page; a click
// opens it. A page is a still picture (pageCamera.ts) with its parts laid over it, and is drawn again when the design changes.
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { Minus, PanelsTopLeft, Plus } from "lucide-react";
import { STATUS_WORDS, type PageCard, type PageGroup } from "./allPages";
import type { Snap } from "./pageCamera";
import { dropAt, nextZoom, partId, staysPut, ZOOMS, type Drop, type PartBox } from "./wholeSite";

export type WholePart = { id: string; name: string; /** Moves only within its own page: the photos and buying, the books, the checkout form. */ stays?: boolean };
type Picture = (card: PageCard, wanted: () => boolean) => Promise<Snap | null>;
type Edge = "header" | "footer";
type Seen = { height: number; end: number; parts: PartBox[]; edges: Partial<Record<Edge, { top: number; height: number }>> };
type Dragging = { id: string; name: string; from: string };
const FIRST = 900, TALLEST = 14000, REDRAW = 350;

/** Where everything is on a picture. Read at the height the page was drawn at, so nothing sized by the screen stretches. */
function look(frame: HTMLIFrameElement): Seen | null {
  const doc = frame.contentDocument;
  if (!doc?.body) return null;
  const was = frame.style.height;
  frame.style.height = `${FIRST}px`;
  const box = (el: Element | null) => { const r = el?.getBoundingClientRect(); return r && r.height > 8 ? { top: r.top, height: r.height } : null; };
  const footer = box(doc.querySelector("footer")), header = box(doc.querySelector("header")), main = box(doc.querySelector("main"));
  const height = Math.min(TALLEST, Math.max(320, Math.ceil(Math.max(doc.body.getBoundingClientRect().bottom, footer ? footer.top + footer.height : 0))));
  // A built-in part has no box of its own (PageStack.tsx): it is as tall as everything in it.
  const around = (el: Element) => { const all = [...el.children].flatMap(c => box(c) || []); const top = Math.min(...all.map(b => b.top)); return all.length ? { top, height: Math.max(...all.map(b => b.top + b.height)) - top } : null; };
  const parts = [...doc.querySelectorAll("[data-fm-section],[data-fm-part]")].flatMap(el => {
    const own = el.getAttribute("data-fm-part"), r = own ? around(el) : box(el);
    return r ? [{ id: own ? partId(own) : el.getAttribute("data-fm-section")!, ...r }] : [];
  }).sort((a, b) => a.top - b.top);
  frame.style.height = was;
  return { height, end: footer?.top ?? (main ? main.top + main.height : height), parts, edges: { ...(header && { header }), ...(footer && { footer }) } };
}

const Page = memo(function Page({ card, name, status, current, parts, takes, picture, width, zoom, drop, dragging, onOpen, onEdge, onGrab, seenAs }: {
  card: PageCard; name: string; status: string; current: boolean; parts: WholePart[]; takes: boolean; picture: Picture; width: number; zoom: number;
  drop: Drop | null; dragging: Dragging | null;
  onOpen: (card: PageCard, partId?: string) => void; onEdge: (card: PageCard, edge: Edge) => void;
  onGrab: (e: ReactPointerEvent, card: PageCard, part: WholePart) => void; seenAs: (id: string, seen: Seen | null) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  // The page as it was stays up until the new picture has drawn, so a colour changes without a flash.
  const [shown, setShown] = useState<Snap | null | undefined>(undefined);
  const [coming, setComing] = useState<Snap | null>(null);
  const [seen, setSeen] = useState<Seen | null>(null);
  const watch = useRef<ResizeObserver | null>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") { setNear(true); return; }
    const on = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "200px 500px" });
    if (box.current) on.observe(box.current);
    return () => on.disconnect();
  }, []);
  useEffect(() => {
    if (!near) return;
    let open = true;
    const timer = window.setTimeout(() => { void picture(card, () => open).then(snap => { if (!open) return; if (snap) setComing(snap); else setShown(was => was ?? null); }); }, shown ? REDRAW : 0);
    return () => { open = false; window.clearTimeout(timer); };
  }, [near, picture, card.id, width]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { watch.current?.disconnect(); seenAs(card.id, null); }, [card.id, seenAs]);
  const read = (frame: HTMLIFrameElement) => {
    const now = look(frame);
    if (now) { setSeen(was => JSON.stringify(was) === JSON.stringify(now) ? was : now); seenAs(card.id, now); }
  };
  const loaded = (frame: HTMLIFrameElement, snap: Snap) => {
    if (snap !== shown) { setShown(snap); setComing(null); }
    read(frame);
    watch.current?.disconnect();
    // Photos that arrive late make the page taller.
    if (typeof ResizeObserver !== "undefined" && frame.contentDocument?.body) { watch.current = new ResizeObserver(() => read(frame)); watch.current.observe(frame.contentDocument.body); }
  };
  const tall = seen?.height ?? Math.round(width * 1.3), at = (top: number, height: number): CSSProperties => ({ top: top * zoom, height: height * zoom });
  const byId = new Map(parts.map(p => [p.id, p]));
  const layers = [shown, coming].filter((s): s is Snap => !!s).filter((s, i, all) => all.indexOf(s) === i);
  return <section className="studio-whole-page" data-whole-page={card.id} data-takes={takes || undefined} aria-label={name} style={{ width: width * zoom }}>
    <button type="button" className="studio-whole-name" aria-current={current ? "page" : undefined} onClick={() => onOpen(card)}><strong>{name}</strong><small data-status={card.status}>{status}</small></button>
    <div ref={box} className="studio-whole-shot" data-waiting={shown === undefined || undefined} data-drawn={!!shown || undefined} style={{ height: tall * zoom, background: shown?.paper }}>
      {layers.map(snap => <iframe key={idOf(snap)} title="" tabIndex={-1} aria-hidden="true" sandbox="allow-same-origin" srcDoc={snap.html} onLoad={e => loaded(e.currentTarget, snap)}
        style={{ width: snap.width, height: tall, transform: `scale(${zoom * width / snap.width})`, opacity: snap === shown ? 1 : 0 }} />)}
      {shown === undefined && <span className="studio-shot-status">Drawing…</span>}
      {shown === null && <PanelsTopLeft size={26} aria-hidden="true" />}
      {/* Anywhere that is no part opens the page itself. */}
      {shown && <div className="studio-whole-open" aria-hidden="true" onClick={() => onOpen(card)} />}
      {seen && shown && (["header", "footer"] as const).map(edge => seen.edges[edge] && <button key={edge} type="button" className="studio-whole-part" data-whole-edge={edge} style={at(seen.edges[edge]!.top, seen.edges[edge]!.height)}
        aria-label={edge === "header" ? "Change the header and menu" : "Change the footer"} onClick={() => onEdge(card, edge)}><span>{edge === "header" ? "Header and menu" : "Footer"}</span></button>)}
      {seen && shown && seen.parts.map(p => { const part = byId.get(p.id); return part && <button key={p.id} type="button" className="studio-whole-part" data-whole-part={p.id} data-stays={part.stays || undefined} data-moving={dragging?.id === p.id || undefined}
        style={at(p.top, p.height)} aria-label={`Change ${part.name} on ${name}`} onPointerDown={e => onGrab(e, card, part)} onClick={() => onOpen(card, p.id)}><span>{part.name}</span></button>; })}
      {drop && <i className="studio-whole-line" data-whole-line style={{ top: drop.y * zoom }} />}
    </div>
  </section>;
});

const ids = new WeakMap<Snap, number>();
let made = 0;
const idOf = (snap: Snap) => { if (!ids.has(snap)) ids.set(snap, ++made); return ids.get(snap)!; };

export function StudioWholeSite({ groups, currentId, phone, picture, partsOf, takes, onOpen, onEdge, onMove }: {
  groups: PageGroup[]; currentId?: string; phone?: boolean; picture: Picture;
  /** The page's own parts, in order, hidden ones left out by the picture itself. */
  partsOf: (card: PageCard) => WholePart[];
  /** Whether a part from another page can go on this one. */
  takes: (card: PageCard) => boolean;
  onOpen: (card: PageCard, partId?: string) => void; onEdge: (card: PageCard, edge: Edge) => void;
  onMove: (partId: string, card: PageCard, before: string | null) => void;
}) {
  const cards = groups.flatMap(g => g.cards), width = phone ? 390 : 1280;
  const [zoom, setZoom] = useState(0.2), scale = phone ? zoom * 2.4 : zoom;
  const wall = useRef<HTMLDivElement>(null), ghost = useRef<HTMLDivElement>(null), map = useRef(new Map<string, Seen>());
  const seenAs = useCallback((id: string, seen: Seen | null) => { if (seen) map.current.set(id, seen); else map.current.delete(id); }, []);
  // The point in the middle stays in the middle.
  const hold = useRef<{ x: number; y: number } | null>(null);
  const zoomTo = useCallback((next: (z: number) => number) => {
    const el = wall.current;
    if (el) hold.current = { x: (el.scrollLeft + el.clientWidth / 2) / Math.max(1, el.scrollWidth), y: (el.scrollTop + el.clientHeight / 2) / Math.max(1, el.scrollHeight) };
    setZoom(next);
  }, []);
  useLayoutEffect(() => {
    const el = wall.current, at = hold.current;
    if (!el || !at) return;
    el.scrollLeft = at.x * el.scrollWidth - el.clientWidth / 2; el.scrollTop = at.y * el.scrollHeight - el.clientHeight / 2;
    hold.current = null;
  }, [zoom]);
  useEffect(() => {
    const el = wall.current;
    if (!el) return;
    let last = 0;
    const on = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      if (Date.now() - last < 140 || Math.abs(e.deltaY) < 2) return;
      last = Date.now(); zoomTo(z => nextZoom(z, e.deltaY < 0 ? 1 : -1));
    };
    el.addEventListener("wheel", on, { passive: false });
    return () => el.removeEventListener("wheel", on);
  }, [zoomTo]);

  const [dragging, setDragging] = useState<Dragging | null>(null);
  const [over, setOver] = useState<{ card: string; drop: Drop | null } | null>(null);
  const live = useRef({ cards, partsOf, takes, onMove, scale }); live.current = { cards, partsOf, takes, onMove, scale };
  const stop = useRef<(() => void) | null>(null), justDragged = useRef(false);
  useEffect(() => () => stop.current?.(), []);
  const onGrab = useCallback((e: ReactPointerEvent, card: PageCard, part: WholePart) => {
    if (e.button !== 0 || e.pointerType === "touch") return;
    const from = { x: e.clientX, y: e.clientY };
    let moving = false, x = from.x, y = from.y, raf = 0, target: { card: PageCard; drop: Drop } | null = null;
    const find = () => {
      const shot = document.elementsFromPoint(x, y).map(n => n.closest<HTMLElement>("[data-whole-page]")).find(Boolean), to = live.current.cards.find(c => c.id === shot?.dataset.wholePage), seen = to && map.current.get(to.id);
      target = null;
      if (!shot || !to || !seen) { setOver(null); return; }
      const mine = new Set(live.current.partsOf(to).map(p => p.id)), boxes = seen.parts.filter(p => mine.has(p.id));
      if (to.id !== card.id && (part.stays || !live.current.takes(to))) { setOver({ card: to.id, drop: null }); return; }
      const drop = dropAt(boxes, (y - shot.querySelector(".studio-whole-shot")!.getBoundingClientRect().top) / live.current.scale, seen.end);
      if (staysPut(boxes, part.id, drop.before)) { setOver(null); return; }
      target = { card: to, drop };
      setOver(was => was?.card === to.id && was.drop?.y === drop.y ? was : { card: to.id, drop });
    };
    const follow = () => {
      const el = wall.current;
      if (el) {
        const r = el.getBoundingClientRect(), push = (v: number, lo: number, hi: number) => v < lo + 70 ? -Math.min(22, (lo + 70 - v) / 3) : v > hi - 70 ? Math.min(22, (v - hi + 70) / 3) : 0;
        const dx = push(x, r.left, r.right), dy = push(y, r.top, r.bottom);
        if (dx || dy) { el.scrollBy(dx, dy); find(); }
      }
      raf = requestAnimationFrame(follow);
    };
    const move = (ev: PointerEvent) => {
      x = ev.clientX; y = ev.clientY;
      if (!moving) {
        if (Math.hypot(x - from.x, y - from.y) < 6) return;
        moving = true; setDragging({ id: part.id, name: part.name, from: card.id }); raf = requestAnimationFrame(follow);
      }
      ev.preventDefault();
      if (ghost.current) ghost.current.style.transform = `translate(${x + 14}px, ${y + 12}px)`;
      find();
    };
    const end = (drop: boolean) => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", off); window.removeEventListener("keydown", key, true);
      stop.current = null; setDragging(null); setOver(null);
      // The press that ends a drag is no click on the part under it.
      if (moving) { justDragged.current = true; window.setTimeout(() => { justDragged.current = false; }, 0); }
      if (drop && moving && target) live.current.onMove(part.id, target.card, target.drop.before);
    };
    const up = () => end(true), off = () => end(false);
    const key = (ev: KeyboardEvent) => { if (ev.key === "Escape" && moving) { ev.preventDefault(); ev.stopPropagation(); end(false); } };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", off); window.addEventListener("keydown", key, true);
    stop.current = off;
  }, []);
  const latest = useRef({ onOpen, onEdge }); latest.current = { onOpen, onEdge };
  const open = useCallback((card: PageCard, id?: string) => { if (!justDragged.current) latest.current.onOpen(card, id); }, []);
  const edge = useCallback((card: PageCard, which: Edge) => { if (!justDragged.current) latest.current.onEdge(card, which); }, []);

  const words = over && !over.drop ? "Can't go on this page" : dragging?.name;
  return <>
    <div ref={wall} className="studio-whole" data-studio-whole-site data-dragging={dragging ? "" : undefined}>
      <div className="studio-whole-row">
        {groups.filter(g => g.cards.length).map(g => <div key={g.id} className="studio-whole-group" role="group" aria-label={g.label}><h3>{g.label}</h3><div>
          {g.cards.map(card => <Page key={card.id} card={card} name={card.label} status={STATUS_WORDS[card.status]} current={card.id === currentId} parts={partsOf(card)} takes={takes(card)}
            picture={picture} width={width} zoom={scale} drop={over?.card === card.id ? over.drop : null} dragging={dragging} onOpen={open} onEdge={edge} onGrab={onGrab} seenAs={seenAs} />)}
        </div></div>)}
      </div>
    </div>
    <div className="studio-whole-zoom" role="group" aria-label="Size of the pages">
      <button type="button" aria-label="Smaller" disabled={zoom <= ZOOMS[0]} onClick={() => zoomTo(z => nextZoom(z, -1))}><Minus size={16} aria-hidden="true" /></button>
      <output aria-live="polite">{Math.round(zoom * 100)}%</output>
      <button type="button" aria-label="Larger" disabled={zoom >= ZOOMS[ZOOMS.length - 1]} onClick={() => zoomTo(z => nextZoom(z, 1))}><Plus size={16} aria-hidden="true" /></button>
    </div>
    <div ref={ghost} className="studio-whole-ghost" data-on={dragging ? "" : undefined} data-no={over && !over.drop ? "" : undefined} aria-hidden="true">{words}</div>
  </>;
}
