// The one colour picker of the designer: a shade square, the rainbow, a code box, the website's own colours and the last
// ones used. Every colour in the panel opens this same one, right under its own swatch, and the page follows the drag.
import { createContext, useContext, useEffect, useId, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { Pipette } from "lucide-react";
import { lastColours, rememberColour, toHexColour, toHsv, typedColour, type Hsv } from "./colourMath";

const WebsiteColours = createContext<string[]>([]);
export const WebsiteColoursProvider = WebsiteColours.Provider;

const clamp = (n: number) => Math.max(0, Math.min(1, n));
const Dots = ({ title, colours, now, onPick }: { title: string; colours: string[]; now: string; onPick: (c: string) => void }) => !colours.length ? null :
  <div className="studio-colour-dots" role="group" aria-label={title}>
    <span>{title}</span>
    <div>{colours.map(c => <button key={c} type="button" title={c} aria-label={`Use ${c}`} aria-pressed={c === now} style={{ background: c }} onClick={() => onPick(c)} />)}</div>
  </div>;

export function ColourPicker({ label, value, onChange }: { label: string; value: string; onChange: (colour: string) => void }) {
  const site = useContext(WebsiteColours);
  const [hsv, setHsv] = useState<Hsv>(() => toHsv(value) || { h: 20, s: 0.6, v: 0.6 });
  const [typed, setTyped] = useState<string | null>(null);
  // What was in use when the picker opened, so dragging doesn't shuffle the row under the pointer.
  const [recent] = useState(lastColours);
  const hex = toHexColour(hsv), sent = useRef(hex), used = useRef("");
  const square = useRef<HTMLDivElement>(null), frame = useRef(0), next = useRef("");
  const now = typedColour(value) || value;
  // Undo, or another swatch: follow the value unless it is only our own change coming back.
  useEffect(() => { const from = toHsv(value); if (from && now !== sent.current && toHexColour(from) !== toHexColour(hsv)) { sent.current = now; setHsv(from); } }, [value]);
  const latest = useRef(onChange); latest.current = onChange;
  useEffect(() => () => {
    if (frame.current) { cancelAnimationFrame(frame.current); latest.current(next.current); }
    if (used.current) rememberColour(used.current);
  }, []);
  const send = (to: Hsv) => {
    setHsv(to); setTyped(null);
    next.current = sent.current = used.current = toHexColour(to);
    // One change per screen refresh is all the page can draw.
    if (!frame.current) frame.current = requestAnimationFrame(() => { frame.current = 0; latest.current(next.current); });
  };
  const pick = (c: string) => { const to = toHsv(c); if (to) send(to.s && to.v ? to : { ...to, h: to.s ? to.h : hsv.h }); };
  const at = (e: PointerEvent) => { const r = square.current!.getBoundingClientRect(); send({ ...hsv, s: clamp((e.clientX - r.left) / r.width), v: 1 - clamp((e.clientY - r.top) / r.height) }); };
  const Dropper = typeof window !== "undefined" ? (window as any).EyeDropper : undefined;
  return <div className="studio-colour" data-studio-colour>
    <div ref={square} className="studio-colour-square" role="slider" tabIndex={0} aria-label={`${label}: shade`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hsv.v * 100)} aria-valuetext={hex}
      style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))` }}
      onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); at(e); }} onPointerMove={e => { if (e.buttons) at(e); }}
      onKeyDown={e => {
        const step = e.shiftKey ? 0.1 : 0.02, by = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] } as Record<string, number[]>)[e.key];
        if (by) { e.preventDefault(); send({ ...hsv, s: clamp(hsv.s + by[0]), v: clamp(hsv.v + by[1]) }); }
      }}>
      <i aria-hidden="true" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: hex }} />
    </div>
    <input className="studio-colour-hue" type="range" min={0} max={359} value={Math.round(hsv.h)} aria-label={`${label}: colour`} style={{ "--dot": `hsl(${hsv.h} 100% 45%)` } as any}
      // From grey, black or white the rainbow alone would change nothing, so it starts a real colour.
      onChange={e => send({ h: Number(e.target.value), s: hsv.s < 0.05 ? 0.5 : hsv.s, v: hsv.v < 0.05 ? 0.5 : hsv.v })} />
    <div className="studio-colour-code">
      <input aria-label={`${label}: colour code`} value={typed ?? hex} spellCheck={false} maxLength={7}
        onChange={e => { const c = typedColour(e.target.value); if (c && e.target.value.replace("#", "").length === 6) pick(c); setTyped(e.target.value); }}
        onBlur={() => { const c = typed && typedColour(typed); if (c) pick(c); setTyped(null); }}
        onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }} />
      {Dropper && <button type="button" onClick={() => new Dropper().open().then((r: any) => pick(r.sRGBHex)).catch(() => {})}><Pipette size={14} aria-hidden="true" /> From the page</button>}
    </div>
    <Dots title="Website" colours={site} now={hex} onPick={pick} />
    <Dots title="Last used" colours={recent.filter(c => !site.includes(c))} now={hex} onPick={pick} />
  </div>;
}

/** One line of a panel: what the colour is for, its swatch, and the picker under it while it is open. */
export function ColourRow({ label, value, open, onOpen, onChange, children }: {
  label: string; value: string; open: boolean; onOpen: (open: boolean) => void; onChange: (colour: string) => void; children?: ReactNode;
}) {
  const id = useId();
  return <div className="studio-colour-row" data-colour-row={label}>
    <button type="button" className="studio-colour-line" aria-expanded={open} aria-controls={id} onClick={() => onOpen(!open)}>
      <span>{label}</span><i aria-hidden="true" style={{ background: value }} />
    </button>
    <div id={id}>{open && <ColourPicker label={label} value={value} onChange={onChange} />}</div>
    {children}
  </div>;
}
