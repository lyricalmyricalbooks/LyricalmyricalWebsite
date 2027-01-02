// Finishing touches (from Colophon's designer, 31 December 2026): a few tasteful extras for a picked part, each a picture. How it
// ends, the shape of its photos, what overlaps what, and gentle motion. Closed until wanted, with what is on in one line.
// Every pick is an ordinary setting of the part, so it can still be fine tuned under More about it.
import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { canHang, canTouchPhoto, cutsEdge, EDGE_PATHS, EDGE_SHAPES, EDGE_TILES, GROUNDS, hasFramedPhoto, hasGround, hasTitle, PHOTO_FRAMES, PHOTO_HANGS, PHOTO_TOUCHES, TITLE_LOOKS, usesInk } from "../../components/finishingTouches";

type Patch = (patch: Record<string, any>, meta?: { label: string }) => void;
type Touch = { id: string; label: string; patch: Record<string, any> };

/** Parts that float over the page or are one thin line: nothing here suits them. */
const NONE = new Set(["StickyAddToBagSection", "NewsletterPopupSection", "PromoStripSection"]);
/** A written page is never moved, overlapped or cut to a shape: it has its own layouts for that. */
const STILL = new Set(["PageContentSection"]);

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
  if (hasTitle(type) && s?.titleLook) on.push(s.titleLook === "offset" ? "title in two colours" : s.titleLook === "strips" ? "title on paper strips" : "title in outline");
  if (s?.edgeShape) on.push(s.edgeShape === "line" ? "thin line" : `${named(EDGE_SHAPES, s.edgeShape)} edge`);
  if (hasGround(type, s) && s?.dotGround) on.push("dotted background");
  if (canTouchPhoto(type, s) && s?.photoTouch) on.push(s.photoTouch === "offset" ? "photo with a colour edge" : s.photoTouch === "tape" ? "taped photo" : "stack of prints");
  if (hasFramedPhoto(type) && s?.photoFrame) on.push(`${named(PHOTO_FRAMES, s.photoFrame)} photo`);
  if (canHang(type) && s?.photoHang) on.push("photo hangs over");
  if (Number(s?.overlapAbove) > 0) on.push("sits over the part above");
  if (s?.revealBlocks || (s?.animation && s.animation !== "none")) on.push("motion");
  if (s?.blockHover) on.push("moves when pointed at");
  return on;
}

/** The second colour while none is picked: ink is the colour of the shop's buttons, and strips, tape and prints are paper. */
export const inkInUse = (s: any, buttons?: string) => s?.titleLook === "offset" || s?.photoTouch === "offset"
  ? (buttons ? { colour: buttons, words: "Same as your buttons" } : undefined) : { colour: s?.photoTouch === "tape" && s?.titleLook !== "strips" ? "#e9e6cf" : "#ffffff", words: "Paper" };

export function FinishingTouches({ type, settings: s, first, last, hasBlocks, onPatch, onPlay, ink, onColours }: {
  type: string; settings: any; /** The page's first or last part has nothing above or below to overlap. */ first?: boolean; last?: boolean;
  hasBlocks: boolean; onPatch: Patch; /** Plays the part's motion on the page. */ onPlay?: () => void; /** The second colour's own row. */ ink?: ReactNode;
  /** Goes to the part's Colours. */ onColours?: () => void;
}) {
  const [open, setOpen] = useState(false);
  if (NONE.has(type)) return null;
  const on = touchesOn(type, s);
  const framed = hasFramedPhoto(type), hangs = canHang(type) && !last;
  const cut = cutsEdge(s?.edgeShape), still = STILL.has(type), held = canTouchPhoto(type, s) && (s?.photoTouch === "tape" || s?.photoTouch === "stack");
  const hovers = [{ value: "", label: "As it is" }, ...(hasBlocks ? [{ value: "lift", label: "Lift" }, { value: "grow", label: "Grow" }] : []), ...(framed && !held ? [{ value: "closer", label: "Closer" }] : [])];
  const coloured = type === "ColourBandSection" || !hasGround(type, s) || !!(s?.bgColor || s?.sectionBackground || s?.colorSchemeId || s?.bgImageUrl || s?.bgGradientFrom);
  const entrance = entranceOf(s), overlap = overlapOf(s);
  return <section className="studio-part-fold" data-studio-finish={open ? "open" : "closed"}>
    <button type="button" className="studio-part-fold-head" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span><strong>Finishing touches</strong><small>{on.length ? sentence(on) : still ? "Title, edge and background" : "Titles, edges, photos and motion"}</small></span>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    {open && <div className="studio-part-fold-body">
      {hasTitle(type) && <Tiles title="Title" id="title" list={TITLE_LOOKS} now={s?.titleLook || ""} picture={v => <span className="studio-finish-title" data-look={v || "plain"}><b>Title</b></span>}
        onPick={(v, label) => onPatch({ titleLook: v || undefined }, { label: `Title: ${label.toLowerCase()}` })} />}
      {canTouchPhoto(type, s) && <Tiles title="Around the photos" id="touch" list={PHOTO_TOUCHES} now={s?.photoTouch || ""} picture={v => <span className="studio-finish-held" data-held={v || "as"} />}
        onPick={(v, label) => onPatch({ photoTouch: v || undefined }, { label: `Around the photos: ${label.toLowerCase()}` })} />}
      {usesInk(type, s) && ink && <section className="studio-choice" data-finish="ink">{ink}</section>}
      <Tiles title="Bottom edge" id="edge" list={EDGE_SHAPES} now={s?.edgeShape || ""} picture={v => <EdgePicture shape={v} />}
        onPick={(v, label) => onPatch({ edgeShape: v || undefined, ...(v && s?.shapeDividerBottom ? { shapeDividerBottom: undefined } : {}), ...(cutsEdge(v) && s?.photoHang ? { photoHang: undefined } : {}) }, { label: `Bottom edge: ${label.toLowerCase()}` })}
        note={cut && !coloured ? <>You can't see an edge while this part and the next are the same colour.{onColours && <button type="button" className="studio-link-button" onClick={onColours}>Give this part a colour</button>}</> : undefined} />
      {hasGround(type, s) && <Tiles title="Background" id="ground" list={GROUNDS} now={s?.dotGround || ""} picture={v => <span className="studio-finish-dots" data-dots={v || "none"} />}
        onPick={(v, label) => onPatch({ dotGround: v || undefined }, { label: `Background: ${label.toLowerCase()}` })}
        note={s?.dotGround && ((s?.bgGradientFrom && s?.bgGradientTo) || (s?.bgImageUrl && !s?.bgColor && !s?.bgGradientFrom && !s?.bgGradientTo)) ? "Your background picture or colours cover the dots." : undefined} />}
      {framed && <Tiles title="Photo shape" id="frame" list={PHOTO_FRAMES} now={s?.photoFrame || ""} picture={v => <span className="studio-finish-photo" data-shape={v || "as"} />}
        onPick={(v, label) => onPatch({ photoFrame: v || undefined }, { label: `Photo shape: ${label.toLowerCase()}` })} />}
      {hangs && <Steps title="Photo hangs over the next part" id="hang" list={PHOTO_HANGS.map(o => ({ id: o.value, label: o.label }))} now={s?.photoHang || ""}
        onPick={v => onPatch({ photoHang: v || undefined, ...(v && cut ? { edgeShape: undefined } : {}) }, { label: v ? "Photo hangs over the next part" : "Photo stays inside its part" })} />}
      {!still && !first && <Steps title="Sits over the part above" id="over" list={OVERLAPS} now={overlap}
        onPick={v => onPatch({ overlapAbove: OVERLAPS.find(o => o.id === v)!.px }, { label: v === "no" ? "Back under the part above" : "Sits over the part above" })} />}
      {!still && <Tiles title="As shoppers reach it" id="enter" list={ENTRANCES.filter(e => !e.blocks || hasBlocks).map(e => ({ value: e.id, label: e.label }))} now={entrance}
        picture={v => <span className="studio-finish-move" data-move={v}><i /><i /><i /></span>}
        onPick={(v, label) => { onPatch(ENTRANCES.find(e => e.id === v)!.patch, { label: `Motion: ${label.toLowerCase()}` }); if (v !== "same" && v !== "still") onPlay?.(); }} />}
      {!still && hovers.length > 1 && <Tiles title="When pointed at" id="point" list={hovers} now={s?.blockHover || ""} picture={v => <span className="studio-finish-point" data-point={v}><i /></span>}
        onPick={(v, label) => onPatch({ blockHover: v || undefined }, { label: `When pointed at: ${label.toLowerCase()}` })} />}
      {!still && <p className="studio-hint">Shoppers who ask their device for less motion see none.</p>}
    </div>}
  </section>;
}

const sentence = (list: string[]) => { const t = list.join(", "); return t[0].toUpperCase() + t.slice(1); };

function Tiles({ title, id, list, now, picture, onPick, note }: { title: string; id: string; list: { value: string; label: string }[]; now: string; picture: (value: string) => ReactNode; onPick: (value: string, label: string) => void; note?: ReactNode }) {
  return <section className="studio-choice" data-finish={id}>
    <h3 className="studio-part-sub">{title}</h3>
    <div className="studio-choice-grid" data-count={list.length} role="group" aria-label={title}>
      {list.map(o => <button key={o.value} type="button" className="studio-choice-tile" aria-pressed={now === o.value} data-pick={o.value || "none"} onClick={() => { if (now !== o.value) onPick(o.value, o.label); }}>
        <span className="studio-finish-picture" aria-hidden="true">{picture(o.value)}</span>
        <span>{o.label}</span>
      </button>)}
    </div>
    {note && <p className="studio-hint studio-finish-note">{note}</p>}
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
  <rect y="18" width="96" height="36" className="studio-finish-under" />
  <rect width="96" height={cutsEdge(shape) ? 24.5 : 32} className="studio-finish-over" />
  {EDGE_TILES[shape] && <EdgeTile shape={shape} />}
  {EDGE_PATHS[shape] && <path d={EDGE_PATHS[shape]} transform="translate(0 24) scale(.0667 .16)" className="studio-finish-over" />}
  {shape === "line" && <><rect y="32" width="96" height="22" className="studio-finish-over" /><rect y="32" width="96" height="1.4" className="studio-finish-ink" /></>}
</svg>;
/** A strip of the page's own tile, at the page's own size, or smaller where the tile is tall. */
function EdgeTile({ shape }: { shape: string }) {
  const { w, h, art } = EDGE_TILES[shape], k = shape === "ticket" ? .58 : Math.min(1, 24 / h), id = useId(), wide = shape === "ticket" ? .7 : k, step = w * wide;
  return <g transform="translate(0 24)" className="studio-finish-over">
    {Array.from({ length: Math.ceil(96 / step) + 1 }, (_, i) => <g key={i} transform={`translate(${(i * step).toFixed(2)} 0) scale(${(wide * 1.01).toFixed(4)} ${k.toFixed(4)})`} dangerouslySetInnerHTML={{ __html: art.replace('id="d"', `id="${id}"`).replace("url(#d)", `url(#${id})`) }} />)}
  </g>;
}
