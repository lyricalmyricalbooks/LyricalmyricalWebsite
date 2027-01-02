// A part's stickers (components/stickers.tsx): press a picture to stick one on, write its words, drag it on the page. Everything a drag
// does can also be done here, with two sliders, and each has Remove. One row is open at a time: the one just added or pressed.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronDown, Trash2 } from "lucide-react";
import { canStick, MAX_STICKERS, MAX_WORDS, newSticker, STAR, STICKER_LOOKS, stickersOf, TILT, type Sticker, type StickerLook } from "../../components/stickers";
import { SectionFieldEditor } from "../ThemeEditorExtensions";

const named = (look: StickerLook) => STICKER_LOOKS.find(l => l.value === look)!.label;
const SIZES = [{ id: "small", label: "Small" }, { id: "", label: "Medium" }, { id: "big", label: "Big" }] as const;
const TURNS = [{ tilt: -10, label: "Left" }, { tilt: 0, label: "Straight" }, { tilt: 10, label: "Right" }];
const turnOf = (k: Sticker) => { const t = k.tilt ?? TILT[k.look]; return t < -2 ? -10 : t > 2 ? 10 : 0; };

export function StudioStickers({ id, type, settings, phone, buttons, openAt, onOpened, onPhone, onShow, onPatch }: {
  id: string; type: string; settings: any; /** The page is shown as a phone: places are for phones only. */ phone: boolean; /** The colour of the shop's buttons, which a sticker has until one is picked. */ buttons?: string;
  openAt?: { id: string; nonce: number } | null; /** The pressed one is open now: it is not opened again. */ onOpened?: () => void; onPhone?: () => void; /** Scrolls the page to a sticker. */ onShow?: (id: string) => void; onPatch: (patch: Record<string, any>, meta?: { label: string; coalesce?: string }) => void;
}) {
  const list = stickersOf(type, settings);
  const [open, setOpen] = useState(!!openAt), [picked, setPicked] = useState<string | null>(openAt?.id || null);
  const words = useRef<HTMLInputElement>(null), root = useRef<HTMLElement>(null), fresh = useRef(false);
  useEffect(() => {
    if (!openAt) return;
    setOpen(true); setPicked(openAt.id);
    requestAnimationFrame(() => root.current?.scrollIntoView?.({ block: "nearest" }));
    onOpened?.();
  }, [openAt?.nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (fresh.current) { fresh.current = false; words.current?.focus({ preventScroll: true }); words.current?.select(); root.current?.scrollIntoView?.({ block: "start" }); } }, [picked]);
  if (!canStick(type)) return null;
  const save = (next: Sticker[], label: string, coalesce?: string) => onPatch({ stickers: next.length ? JSON.parse(JSON.stringify(next)) : undefined }, { label, coalesce: coalesce && `${coalesce}:${id}` });
  const change = (k: Sticker, patch: Partial<Sticker>, label: string, coalesce?: string) => save(list.map(o => o.id === k.id ? { ...o, ...patch } : o), label, coalesce && `${coalesce}:${k.id}`);
  const add = (look: StickerLook) => {
    const next = newSticker(look, list, `s${Date.now().toString(36)}`);
    fresh.current = true; setPicked(next.id); save([...list, next], `Add a ${look}`); onShow?.(next.id);
  };
  return <section ref={root} className="studio-part-fold" data-studio-stickers={open ? "open" : "closed"}>
    <button type="button" className="studio-part-fold-head" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span><strong>Stickers</strong><small>{list.length > 1 ? `${list.length} on this part` : list.length ? `${named(list[0].look)} “${list[0].words.trim() || "no words"}”` : "A star, a stamp or a label"}</small></span>
      <ChevronDown size={16} aria-hidden="true" />
    </button>
    {open && <div className="studio-part-fold-body">
      {list.length > 0 && <ul className="studio-sticker-list">{list.map(k => {
        const on = picked === k.id || list.length === 1, x = phone ? k.phoneX ?? k.x : k.x, y = phone ? k.phoneY ?? k.y : k.y;
        const place = (axis: "x" | "y", v: number) => change(k, phone ? { phoneX: x, phoneY: y, [axis === "x" ? "phoneX" : "phoneY"]: v } : { [axis]: v }, phone ? "Move sticker on phones" : "Move sticker", `place-${axis}${phone ? "-phone" : ""}`);
        return <li key={k.id} data-sticker-row={k.id}>
          {list.length > 1 && <button type="button" className="studio-sticker-head" aria-expanded={on} onClick={() => { setPicked(on ? null : k.id); if (!on) onShow?.(k.id); }}>
            <span className="studio-sticker-mark"><Picture look={k.look} ink={k.color || buttons} /></span><span>{k.words.trim() || "No words yet"}</span><ChevronDown size={16} aria-hidden="true" />
          </button>}
          {on && <div className="studio-sticker-settings">
            <label className="studio-sticker-words"><span>Words</span>
              <input ref={words} type="text" value={k.words} maxLength={MAX_WORDS} onChange={e => change(k, { words: e.target.value }, "Sticker words", "words")} /></label>
            {!k.words.trim() && <p className="studio-hint">It shows on your website once it has words.</p>}
            <Row label="Shape" list={STICKER_LOOKS.map(l => ({ key: l.value, label: l.label, look: l.value, now: k.look === l.value, pick: () => change(k, { look: l.value, tilt: TILT[l.value] }, `Sticker: ${l.label.toLowerCase()}`) }))} />
            <Row label="Size" list={SIZES.map(z => ({ key: z.id, label: z.label, now: (k.size || "") === z.id, pick: () => change(k, { size: z.id || undefined }, `Sticker size: ${z.label.toLowerCase()}`) }))} />
            <Row label="Turned" list={TURNS.map(t => ({ key: String(t.tilt), label: t.label, now: turnOf(k) === t.tilt, pick: () => change(k, { tilt: t.tilt }, `Sticker turned: ${t.label.toLowerCase()}`) }))} />
            <SectionFieldEditor field={{ key: "color", label: "Colour", kind: "color", ...(buttons && { inUse: { colour: buttons, words: "Same as your buttons" } }) } as any} value={k.color}
              onChange={v => change(k, { color: v || undefined }, "Sticker colour", "color")} />
            <div className="studio-sticker-place"><span>{phone ? "Place on phones" : "Place"}</span>
              <p className="studio-hint">{phone ? "Drag it. This moves it on phones only." : "Drag it on the page to move it."}</p>
              <label>Across<input type="range" min={0} max={100} value={x} onChange={e => place("x", Number(e.target.value))} /></label>
              <label>Down<input type="range" min={0} max={100} value={y} onChange={e => place("y", Number(e.target.value))} /></label>
              {!phone && onPhone && !k.hidePhone && <button type="button" className="studio-reset" onClick={() => { onPhone(); setTimeout(() => onShow?.(k.id), 500); }}>{k.phoneX == null ? "See where it lands on a phone" : "It has its own place on phones. See it"}</button>}
              {phone && k.phoneX != null && <button type="button" className="studio-reset" onClick={() => change(k, { phoneX: undefined, phoneY: undefined }, "Sticker placed as on computers")}>Same as on computers</button>}</div>
            <label className="studio-sticker-hide"><input type="checkbox" checked={!!k.hidePhone} onChange={e => change(k, { hidePhone: e.target.checked || undefined }, e.target.checked ? "Hide sticker on phones" : "Show sticker on phones")} /> Hide on phones</label>
            <button type="button" className="studio-sticker-remove" onClick={() => save(list.filter(o => o.id !== k.id), "Remove sticker")}><Trash2 size={16} aria-hidden="true" /> Remove</button>
          </div>}
        </li>;
      })}</ul>}
      <section className="studio-choice">
        <h3 className="studio-part-sub">{list.length ? "Add another" : "Add one"}</h3>
        <div className="studio-choice-grid" role="group" aria-label="Add a sticker">
          {STICKER_LOOKS.map(l => <button key={l.value} type="button" className="studio-choice-tile" data-add-sticker={l.value} disabled={list.length >= MAX_STICKERS} onClick={() => add(l.value)}>
            <span className="studio-finish-picture" aria-hidden="true"><Picture look={l.value} words="New" /></span>
            <span>{l.label}</span>
          </button>)}
        </div>
        {(list.length === 0 || list.length >= MAX_STICKERS) && <p className="studio-hint studio-finish-note">{list.length ? `${MAX_STICKERS} is the most one part can hold.` : "Stick it on, then drag it where you want it."}</p>}
      </section>
    </div>}
  </section>;
}

const Picture = ({ look, words, ink }: { look: StickerLook; words?: string; ink?: string }) => <b className="studio-sticker-picture" data-look={look} data-small={words ? undefined : ""} aria-hidden="true" style={{ ...(look === "star" && { clipPath: STAR }), ...(ink && { "--ink": ink }) } as CSSProperties}>{words}</b>;

const Row = ({ label, list }: { label: string; list: { key: string; label: string; /** Drawn beside its name. */ look?: StickerLook; now: boolean; pick: () => void }[] }) => <div className="studio-sticker-row"><span>{label}</span>
  <div className="studio-segments" role="group" aria-label={label}>{list.map(o => <button key={o.key} type="button" aria-pressed={o.now} onClick={() => { if (!o.now) o.pick(); }}>{o.look && <Picture look={o.look} />}{o.label}</button>)}</div></div>;
