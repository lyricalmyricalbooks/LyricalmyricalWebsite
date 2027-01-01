// Bars you can touch: each one says its number, and the last (or `now`) is the dark one. More than eight are too thin to
// touch, so those are a picture.
import { useState } from "react";

export type Bar = { n: number; /** Under the bar. */ label: string; /** Said when it is pressed, and by a screen reader. */ tip: string };
export function Chart({ bars, title, now = bars.length - 1, rest }: { bars: Bar[]; title: string; now?: number; /** What the line above says before anything is pressed. */ rest?: string }) {
  const [on, setOn] = useState<number | null>(null), most = Math.max(1, ...bars.map((b) => b.n)), said = on === null ? rest : bars[on]?.tip;
  return (
    <div className="card chart" role="group" aria-label={title}>
      <div className="chart-t"><b>{title}</b>{said && <span aria-live="polite">{said}</span>}</div>
      {bars.length > 8 ? <div className="bars many" role="img" aria-label={bars.filter((b) => b.n).map((b) => b.tip).join(". ")}>{bars.map((b, i) => <span key={i} className={i === now ? "b now" : "b"}><i style={{ height: b.n ? Math.max(6, Math.round((b.n / most) * 84)) : 4 }} /><span>{b.label || "\u00a0"}</span></span>)}</div>
      : <div className="bars tap">{bars.map((b, i) => <button type="button" key={i} className={i === (on ?? now) ? "now" : undefined} aria-label={b.tip} aria-pressed={i === on} onClick={() => setOn(i === on ? null : i)}><i style={{ height: b.n ? Math.max(6, Math.round((b.n / most) * 84)) : 4 }} /><span aria-hidden="true">{b.label || "\u00a0"}</span></button>)}</div>}
    </div>
  );
}
