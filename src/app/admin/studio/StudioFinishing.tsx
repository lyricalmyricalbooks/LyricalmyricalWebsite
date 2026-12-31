// Finishing touches (from Colophon's designer, 31 December 2026): a few tasteful extras for a picked part, each a picture. How it
// ends, the shape of its photos, what overlaps what, and gentle motion. Closed until wanted, with what is on in one line.
// Every pick is an ordinary setting of the part, so it can still be fine tuned under More about it.
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { canHang, EDGE_PATHS, EDGE_SHAPES, hasFramedPhoto, PHOTO_FRAMES, PHOTO_HANGS } from "../../components/finishingTouches";

type Patch = (patch: Record<string, any>, meta?: { label: string }) => void;
type Touch = { id: string; label: string; patch: Record<string, any> };

/** Parts that float over the page or are one thin line: nothing here suits them. */
const NONE = new Set(["StickyAddToBagSection", "NewsletterPopupSection", "PromoStripSection", "PageContentSection"]);

const ENTRANCES: (Touch & { blocks?: boolean })[] = [
  { id: "same", label: "Like the rest", patch: { animation: undefined, revealBlocks: undefined } },
  { id: "still", label: "Still", patch: { animation: "none", revealBlocks: undefined } },
  { id: "rise", label: "Rise", patch: { animation: "fade-up", revealBlocks: undefined } },
  { id: "fade", label: "Fade in", patch: { animation: "fade", revealBlocks: undefined } },
  { id: "side", label: "From the side", patch: { animation: "slide-right", revealBlocks: undefined } },
  { id: "each", label: "One by one", patch: { animation: "none", revealBlocks: "fade-up" }, blocks: true },
];
const OVERLAPS = [{ id: "no", label: "No", px: undefined }, { id: "little", label: "A little", px: 48 }, { id: "more", label: "More", px: 120 }];

/** What the part has now, matched to a tile; "" when it was set to something finer under More about it. */
const entranceOf = (s: any): string => s?.revealBlocks ? (s.revealBlocks === "fade-up" ? "each" : "")
  : !s?.animation ? "same" : ENTRANCES.find(e => !e.blocks && e.patch.animation === s.animation)?.id || "";
const overlapOf = (s: any): string => !Number(s?.overlapAbove) ? "no" : OVERLAPS.find(o => o.px === Number(s.overlapAbove))?.id || "";

/** Everything that is on, in a few plain words, for the closed row. */
export function touchesOn(type: string, s: any): string[] {
  const named = (list: { value: string; label: string }[], v: unknown) => list.find(o => o.value === v)?.label.toLowerCase();
  const on: string[] = [];
  if (s?.edgeShape) on.push(s.edgeShape === "line" ? "thin line" : `${named(EDGE_SHAPES, s.edgeShape)} edge`);
  if (hasFramedPhoto(type) && s?.photoFrame) on.push(`${named(PHOTO_FRAMES, s.photoFrame)} photo`);
  if (canHang(type) && s?.photoHang) on.push("photo hangs over");
  if (Number(s?.overlapAbove) > 0) on.push("sits over the part above");
  if (s?.revealBlocks || (s?.animation && s.animation !== "none")) on.push("motion");
  if (s?.blockHover) on.push("moves when pointed at");
  return on;
}

export function FinishingTouches({ type, settings: s, first, last, hasBlocks, onPatch, onPlay }: {
  type: string; settings: any; /** The page's first or last part has nothing above or below to overlap. */ first?: boolean; last?: boolean;
  hasBlocks: boolean; onPatch: Patch; /** Plays the part's motion on the page. */ onPlay?: () => void;
}) {
  const [open, setOpen] = useState(false);
  if (NONE.has(type)) return null;
  const on = touchesOn(type, s);
  const framed = hasFramedPhoto(type), hangs = canHang(type) && !last;
  const cut = Boolean(EDGE_PATHS[s?.edgeShape]);
  const hovers = [{ value: "", label: "As it is" }, ...(hasBlocks ? [{ value: "lift", label: "Lift" }, { value: "grow", label: "Grow" }] : []), ...(framed ? [{ value: "closer", label: "Closer" }] : [])];
  const entrance = entranceOf(s), overlap = overlapOf(s);
  return <section className="studio-part-fold" data-studio-finish={open ? "open" : "closed"}>
    <button type="button" className="studio-part-fold-head" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span><strong>Finishing touches</strong><small>{on.length ? sentence(on) : "Edges, photo shapes and motion"}</small></span>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    {open && <div className="studio-part-fold-body">
      <Tiles title="Bottom edge" id="edge" list={EDGE_SHAPES} now={s?.edgeShape || ""} picture={v => <EdgePicture shape={v} />}
        onPick={(v, label) => onPatch({ edgeShape: v || undefined, ...(v && s?.shapeDividerBottom ? { shapeDividerBottom: undefined } : {}), ...(EDGE_PATHS[v] && s?.photoHang ? { photoHang: undefined } : {}) }, { label: `Bottom edge: ${label.toLowerCase()}` })}
        note={cut ? "The next part shows through. It needs a colour or photo of its own for the edge to show." : undefined} />
      {framed && <Tiles title="Photo shape" id="frame" list={PHOTO_FRAMES} now={s?.photoFrame || ""} picture={v => <span className="studio-finish-photo" data-shape={v || "as"} />}
        onPick={(v, label) => onPatch({ photoFrame: v || undefined }, { label: `Photo shape: ${label.toLowerCase()}` })} />}
      {hangs && <Steps title="Photo hangs over the next part" id="hang" list={PHOTO_HANGS.map(o => ({ id: o.value, label: o.label }))} now={s?.photoHang || ""}
        onPick={v => onPatch({ photoHang: v || undefined, ...(v && cut ? { edgeShape: undefined } : {}) }, { label: v ? "Photo hangs over the next part" : "Photo stays inside its part" })} />}
      {!first && <Steps title="Sits over the part above" id="over" list={OVERLAPS} now={overlap}
        onPick={v => onPatch({ overlapAbove: OVERLAPS.find(o => o.id === v)!.px }, { label: v === "no" ? "Back under the part above" : "Sits over the part above" })} />}
      <Tiles title="As shoppers reach it" id="enter" list={ENTRANCES.filter(e => !e.blocks || hasBlocks).map(e => ({ value: e.id, label: e.label }))} now={entrance}
        picture={v => <span className="studio-finish-move" data-move={v}><i /><i /><i /></span>}
        onPick={(v, label) => { onPatch(ENTRANCES.find(e => e.id === v)!.patch, { label: `Motion: ${label.toLowerCase()}` }); if (v !== "same" && v !== "still") onPlay?.(); }} />
      {hovers.length > 1 && <Tiles title="When pointed at" id="point" list={hovers} now={s?.blockHover || ""} picture={v => <span className="studio-finish-point" data-point={v}><i /></span>}
        onPick={(v, label) => onPatch({ blockHover: v || undefined }, { label: `When pointed at: ${label.toLowerCase()}` })} />}
      <p className="studio-hint">Shoppers who ask their device for less motion see none.</p>
    </div>}
  </section>;
}

const sentence = (list: string[]) => { const t = list.join(", "); return t[0].toUpperCase() + t.slice(1); };

function Tiles({ title, id, list, now, picture, onPick, note }: { title: string; id: string; list: { value: string; label: string }[]; now: string; picture: (value: string) => ReactNode; onPick: (value: string, label: string) => void; note?: string }) {
  return <section className="studio-choice" data-finish={id}>
    <h3 className="studio-part-sub">{title}</h3>
    <div className="studio-choice-grid" role="group" aria-label={title}>
      {list.map(o => <button key={o.value} type="button" className="studio-choice-tile" aria-pressed={now === o.value} data-pick={o.value || "none"} onClick={() => { if (now !== o.value) onPick(o.value, o.label); }}>
        <span className="studio-finish-picture" aria-hidden="true">{picture(o.value)}</span>
        <span>{o.label}</span>
      </button>)}
    </div>
    {note && <p className="studio-hint">{note}</p>}
  </section>;
}

function Steps({ title, id, list, now, onPick }: { title: string; id: string; list: { id: string; label: string }[]; now: string; onPick: (id: string) => void }) {
  return <section className="studio-choice" data-finish={id}>
    <h3 className="studio-part-sub">{title}</h3>
    <div className="studio-segments" role="group" aria-label={title}>
      {list.map(o => <button key={o.id} type="button" aria-pressed={now === o.id} data-pick={o.id || "none"} onClick={() => { if (now !== o.id) onPick(o.id); }}>{o.label}</button>)}
    </div>
  </section>;
}

/** The same curve the page draws, over a strip of the next part. */
const EdgePicture = ({ shape }: { shape: string }) => <svg viewBox="0 0 96 54" preserveAspectRatio="none">
  <rect width="96" height="54" className="studio-finish-under" />
  <rect width="96" height={EDGE_PATHS[shape] ? 24.5 : 32} className="studio-finish-over" />
  {EDGE_PATHS[shape] && <path d={EDGE_PATHS[shape]} transform="translate(0 24) scale(.0667 .16)" className="studio-finish-over" />}
  {shape === "line" && <><rect y="32" width="96" height="22" className="studio-finish-over" /><rect y="32" width="96" height="1.4" className="studio-finish-ink" /></>}
</svg>;
