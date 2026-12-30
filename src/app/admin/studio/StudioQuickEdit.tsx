import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { X } from "lucide-react";
import { IconButton } from "../riso/components";
import { SizeSlider, SwatchRow } from "./StudioInspectorParts";

/** Where the clicked part sits, in the preview's own pixels (previewBridge SELECTION_RECT). */
export type PreviewRect = { top: number; left: number; width: number; height: number; text?: number; heading?: number };

export type QuickSize = { label: string; value: number | undefined; base: number | undefined; min: number; max: number; step?: number; suffix?: string; set: (v: number | undefined) => void };
export type QuickColor = { key: string; label: string; value: unknown; set: (color: string) => void };
export type QuickChoice = { key: string; label: string; value: unknown; options: { value: string; label: string }[]; set: (v: string) => void };
export type QuickAction = { label: string; run: () => void };

/** The shop's own book cards. Other parts with "card" in their name (Buy card, Gift card box) are not. */
export const isShopCard = (label: string) => label === "Card title & price" || label === "Product grid";

/**
 * Small / Medium / Large around the usual size; Medium goes back to it. Null (a slider instead) when the usual size
 * is unknown or the part has a size of its own that none of the three would give, so a tap never loses it unseen.
 */
export function sizePresets(s: Pick<QuickSize, "value" | "base" | "min" | "max">) {
  if (!s.base) return null;
  const at = (factor: number) => Math.min(s.max, Math.max(s.min, Math.round(s.base! * factor)));
  const presets = [{ label: "Small", value: at(0.85) }, { label: "Medium", value: undefined }, { label: "Large", value: at(1.2) }];
  return s.value === undefined || s.value === s.base || presets.some(p => p.value === s.value) ? presets : null;
}

/**
 * The controls that appear beside a part clicked in the preview: size, colour, one look choice and a few actions.
 * Everything else stays in the side panel, behind More.
 */
export function StudioQuickEdit({ title, note, rect, frame, swatches, size, colors, choice, actions, onClose }: {
  title: string; note: string; rect: PreviewRect | null; frame: RefObject<HTMLIFrameElement | null>;
  swatches: { color: string; name: string }[]; size?: QuickSize; colors: QuickColor[]; choice?: QuickChoice;
  actions: QuickAction[]; onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  // Below the part when there is room, else above it, else along the bottom of the preview.
  useLayoutEffect(() => {
    const place = () => {
      const el = frame.current, self = box.current;
      if (!el || !self) return;
      const view = (el.closest(".studio-preview-viewport") || el).getBoundingClientRect();
      // A phone showing its list or settings tab has no preview to sit beside.
      if (!view.width) { setAt(null); return; }
      const page = el.getBoundingClientRect();
      const scale = el.clientWidth ? page.width / el.clientWidth : 1;
      const w = self.offsetWidth, h = self.offsetHeight, gap = 10;
      const bottom = Math.min(view.bottom, window.innerHeight) - 8;
      let left = view.left + (view.width - w) / 2, top = bottom - h;
      if (rect) {
        left = page.left + rect.left * scale;
        const under = page.top + (rect.top + rect.height) * scale + gap, over = page.top + rect.top * scale - h - gap;
        if (under + h <= bottom) top = under; else if (over >= view.top + 8) top = over;
      }
      const next = { left: Math.round(Math.max(8, Math.min(left, window.innerWidth - w - 8))), top: Math.round(Math.max(8, view.top + 8, Math.min(top, bottom - h))) };
      setAt(was => was && was.left === next.left && was.top === next.top ? was : next);
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  });
  const presets = size && sizePresets(size);
  return <div ref={box} className="studio-quick" role="dialog" aria-label={`Quick edit: ${title}`} data-studio-quick
    style={{ left: at?.left ?? 0, top: at?.top ?? 0, visibility: at ? undefined : "hidden" }}>
    <header><h3>{title}</h3><span>{note}</span><IconButton label="Close quick edit" onClick={onClose}><X size={14} /></IconButton></header>
    {size && (presets
      ? <div className="studio-quick-row" role="group" aria-label={size.label}>
        {presets.map(p => <button key={p.label} type="button" className="studio-quick-btn" aria-pressed={p.value === size.value || (p.value === undefined && size.value === size.base)} onClick={() => size.set(p.value)}>{p.label}</button>)}
      </div>
      : <SizeSlider label={size.label} value={size.value} min={size.min} max={size.max} step={size.step} suffix={size.suffix} onChange={size.set} />)}
    {colors.map(c => <div key={c.key} className="studio-quick-color">
      <span>{c.label}</span>
      <SwatchRow value={c.value} swatches={swatches} label={c.label} onPick={c.set} />
      <input type="color" aria-label={`${c.label}: any colour`} value={typeof c.value === "string" && /^#[0-9a-f]{6}$/i.test(c.value) ? c.value : "#000000"} onChange={e => c.set(e.target.value)} />
    </div>)}
    {choice && <label className="studio-quick-color"><span>{choice.label}</span>
      <select value={String(choice.value ?? "")} onChange={e => choice.set(e.target.value)}>{choice.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
    </label>}
    <div className="studio-quick-row">{actions.map(a => <button key={a.label} type="button" className="studio-quick-btn" onClick={a.run}>{a.label}</button>)}</div>
  </div>;
}

/** The quick choices that aren't in the part's own settings, at the top of its panel (new screen). */
export function PartExtras({ choice, actions }: { choice?: QuickChoice; actions: QuickAction[] }) {
  if (!choice && !actions.length) return null;
  return <div className="studio-part-extras" data-studio-part-extras>
    {choice && <label className="studio-quick-color"><span>{choice.label}</span>
      <select value={String(choice.value ?? "")} onChange={e => choice.set(e.target.value)}>{choice.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}
    {actions.length > 0 && <div className="studio-quick-row">{actions.map(a => <button key={a.label} type="button" className="studio-quick-btn" onClick={a.run}>{a.label}</button>)}</div>}
  </div>;
}
