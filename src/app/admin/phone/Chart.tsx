// Bars you can touch: each one says its number, and the last (or `now`) is the dark one. More than eight are too thin for a
// finger each, so those are read by sliding along them. `was`: the same bar in the period before, as a dashed outline.
import { useRef, useState, type PointerEvent, type ReactNode } from "react";

export type Bar = { n: number; /** Under the bar. */ label: string; /** Said when it is pressed, and by a screen reader. */ tip: string; was?: number | null };
const tall = (n: number, most: number) => (n ? Math.max(6, Math.round((n / most) * 84)) : 4);
export function Chart({ bars, title, now = bars.length - 1, rest, sub }: { bars: Bar[]; title: string; now?: number; /** What the line above says before anything is pressed. */ rest?: string; sub?: ReactNode }) {
  const [on, setOn] = useState<number | null>(null), box = useRef<HTMLDivElement>(null), most = Math.max(1e-9, ...bars.map((b) => Math.max(b.n, b.was || 0))), said = on === null ? rest : bars[on]?.tip, lit = on ?? now;
  const slide = (e: PointerEvent<HTMLDivElement>) => { const r = box.current?.getBoundingClientRect(); if (r?.width && bars.length) setOn(Math.min(bars.length - 1, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * bars.length)))); };
  const inside = (b: Bar) => <>{!!b.was && <u style={{ height: tall(b.was, most) }} />}<i style={{ height: tall(b.n, most) }} /><span aria-hidden="true">{b.label || "\u00a0"}</span></>;
  return (
    <div className="card chart" role="group" aria-label={title}>
      <div className="chart-t"><b>{title}</b>{said && <span aria-live="polite">{said}</span>}</div>
      {bars.length > 8
        ? <div className="bars many" ref={box} role="img" aria-label={bars.filter((b) => b.n).map((b) => b.tip).join(". ")} onPointerDown={slide} onPointerMove={(e) => { if (e.buttons || e.pointerType === "touch") slide(e); }}>{bars.map((b, i) => <span key={i} className={i === lit ? "stk now" : "stk"}>{inside(b)}</span>)}</div>
        : <div className={bars.length > 2 && bars.filter((b) => b.label).length < 3 ? "bars tap ends" : "bars tap"}>{bars.map((b, i) => <button type="button" key={i} className={i === lit ? "now" : undefined} aria-label={b.tip} aria-pressed={i === on} onClick={() => setOn(i === on ? null : i)}>{inside(b)}</button>)}</div>}
      {sub}
    </div>
  );
}

/** Long bars, one under another, each with its share. */
export type Meter = { t: string; n: number; /** How full the bar is, 0 to 1, when rows aren't the same kind of thing. */ part?: number; end?: ReactNode; d?: string; run?: () => void };
export function Meters({ rows, of }: { rows: Meter[]; /** What a full bar is; the longest row when left out. */ of?: number }) {
  const most = of || Math.max(1e-9, ...rows.map((r) => r.n));
  return <div className={rows.length > 3 ? "card meters plain" : "card meters"}>{rows.map((r, i) => { const inner = <><p><b>{r.t}</b><span>{r.end ?? r.n.toLocaleString("en-CA")}</span></p><i><u style={{ width: `${r.n ? Math.max(2, Math.min(100, Math.round((r.part ?? r.n / most) * 100))) : 0}%` }} /></i>{r.d && <small>{r.d}</small>}</>;
    return r.run ? <button type="button" key={`${r.t}${i}`} onClick={r.run}>{inner}</button> : <div key={`${r.t}${i}`}>{inner}</div>; })}</div>;
}
