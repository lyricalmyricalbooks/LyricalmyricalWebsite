// The Trend card at the top of the Daily desk (owner, 4 December 2026: "have this also at the top of daily desk, make
// it more useful and more features"). One figure at a time against the period before: six figures, the period's
// total with its change, per day / best day / before, a chart you can point at (or arrow through) for each day's
// figures, and a legend that hides or shows the comparison. Draws from the buckets the page already built.
import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { CHART_METRICS, type Bucket, type ChartMetric } from "./overviewSeries";
import { chartRange, niceTicks, percentChange, smoothPath, trendPoints, trendStats, type Delta, type TrendPoint } from "./overviewPages";
import { moneyShort } from "./OverviewParts";
import type { PagesInput } from "./OverviewPages";
import { withGlyph } from "../riso/bento";
import { GhostLine } from "../riso/drawn";

const TABS: Array<{ id: ChartMetric; label: string }> = [
  { id: "revenue", label: "Net revenue" }, { id: "orders", label: "Orders" }, { id: "units", label: "Books sold" },
  { id: "aov", label: "Avg order" }, { id: "visitors", label: "Visitors" }, { id: "conversion", label: "Conversion" },
];
const KEY = "ovpTrend";
const saved = (): { metric?: ChartMetric; compare?: boolean } => {
  try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { return {}; }
};
const save = (v: { metric: ChartMetric; compare: boolean }) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode */ } };

const Pill = ({ d }: { d: Delta }) => <span className="ovp-pill" data-tone={d.tone}>{withGlyph(d.text)}</span>;
const cap = (s: string) => s.replace(/^\w/, c => c.toUpperCase());

/** Gaps (null) split a line into pieces; each piece is drawn smooth on its own. */
function pieces(vals: Array<number | null>, x: (i: number) => number, y: (v: number) => number, bounds: [number, number]): string[] {
  const out: string[] = [];
  let run: Array<[number, number]> = [];
  const flush = () => { if (run.length) out.push(run.length === 1 ? `M${run[0][0] - 1} ${run[0][1]} L${run[0][0] + 1} ${run[0][1]}` : smoothPath(run, bounds)); run = []; };
  vals.forEach((v, i) => { if (v === null) flush(); else run.push([x(i), y(v)]); });
  flush();
  return out;
}

/** Also the SEO page's chart (seo/SeoFigures.tsx), which marks the days Google words changed with `pins`. */
export function TrendChart({ points, compare, fmt, axis, label, curName, prevName, pins = [], plain }: {
  points: TrendPoint[]; compare: boolean; fmt: (v: number | null) => string; axis: (v: number) => string; label: string; curName: string; prevName: string;
  pins?: { at: number; text: string }[]; /** Dates as written, not in capitals. */ plain?: boolean;
}) {
  const W = 600, H = 240, top = 8, bottom = 232;
  const n = points.length;
  const [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const values = points.flatMap(p => [p.cur, ...(compare ? [p.prev] : [])]).filter((v): v is number => v !== null);
  const ticks = niceTicks(Math.max(...values, 0));
  const max = ticks[ticks.length - 1] || 1;
  const x = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (v: number) => bottom - (v / max) * (bottom - top);
  const curLines = pieces(points.map(p => p.cur), x, y, [top, bottom]);
  const prevLines = compare ? pieces(points.map(p => p.prev), x, y, [top, bottom]) : [];
  const pick = (e: PointerEvent<HTMLDivElement>) => {
    const r = box.current?.getBoundingClientRect();
    if (!r || !r.width || n === 0) return;
    setAt(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (e.key === "Home" || e.key === "End") { e.preventDefault(); setAt(e.key === "Home" ? 0 : n - 1); return; }
    if (!step) { if (e.key === "Escape") setAt(null); return; }
    e.preventDefault();
    setAt(i => Math.max(0, Math.min(n - 1, (i ?? (step > 0 ? -1 : n)) + step)));
  };
  const p = at !== null ? points[at] : null;
  const left = at !== null ? (x(at) / W) * 100 : 0;
  const pct = (v: number) => `${(y(v) / H) * 100}%`;
  const change = p && p.cur !== null && p.prev !== null ? percentChange(p.cur, p.prev) : null;
  return (
    <div className="ovt-chart">
      <div className="ovt-yaxis" aria-hidden="true">
        {ticks.map(t => <span key={t} style={{ top: pct(t) }}>{axis(t)}</span>)}
      </div>
      <div className="ovt-plot" ref={box} tabIndex={0} role="img" aria-label={label}
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={e => { if (e.pointerType === "mouse") setAt(null); }}
        onKeyDown={onKey} onBlur={() => setAt(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <g className="ovp-grid"><path d={ticks.map(t => `M0 ${y(t)}H${W}`).join("")} vectorEffect="non-scaling-stroke" /></g>
          {curLines.map((d, i) => <path key={`f${i}`} className="ovp-area-fill" d={`${d} V${bottom} H${d.match(/^M([\d.-]+)/)?.[1] ?? 0}Z`} />)}
          {prevLines.map((d, i) => <path key={`p${i}`} className="ovp-area-prev" d={d} vectorEffect="non-scaling-stroke" />)}
          {curLines.map((d, i) => <path key={`c${i}`} className="ovp-area-line" d={d} vectorEffect="non-scaling-stroke" />)}
        </svg>
        {pins.map(pin => <span key={pin.at} className="ovt-pin" data-side={pin.at > (n - 1) / 2 ? "left" : "right"} style={{ left: `${(x(pin.at) / W) * 100}%` }}>{pin.text}</span>)}
        {p && (
          <>
            <span className="ovt-cross" style={{ left: `${left}%` }} aria-hidden="true" />
            {compare && p.prev !== null && <span className="ovt-dot" data-prev style={{ left: `${left}%`, top: pct(p.prev) }} aria-hidden="true" />}
            {p.cur !== null && <span className="ovt-dot" style={{ left: `${left}%`, top: pct(p.cur) }} aria-hidden="true" />}
            <div className="ovt-tip" role="status" data-side={left > 62 ? "left" : "right"} style={{ left: `${left}%` }}>
              <div className="ovt-tip-row"><i data-line="solid" aria-hidden="true" /><span>{p.label}</span><b>{fmt(p.cur)}</b></div>
              {compare && <div className="ovt-tip-row ovt-tip-prev"><i data-line="dashed" aria-hidden="true" /><span>{p.prevLabel}</span><b>{fmt(p.prev)}</b></div>}
              {compare && change && <Pill d={change} />}
            </div>
          </>
        )}
        <span className="rp-sr-only">{`${curName}, then ${prevName}.`}</span>
      </div>
      <div className="ovp-axis ovt-xaxis" aria-hidden="true">
        {points.length > 0 && [0, ...(n > 2 ? [Math.floor((n - 1) / 2)] : []), n - 1].map(i => <span key={i}>{plain ? points[i].label : points[i].label.toUpperCase()}</span>)}
      </div>
    </div>
  );
}

export function TrendCard({ input, buckets }: { input: PagesInput; buckets: Bucket[] | null }) {
  const { cur, prev, visitors, money, range } = input;
  const [metric, setMetricState] = useState<ChartMetric>(() => saved().metric && TABS.some(t => t.id === saved().metric) ? saved().metric! : "revenue");
  const [compare, setCompareState] = useState<boolean>(() => saved().compare !== false);
  const setMetric = (m: ChartMetric) => { setMetricState(m); save({ metric: m, compare }); };
  const setCompare = (c: boolean) => { setCompareState(c); save({ metric, compare: c }); };
  const meta = CHART_METRICS.find(m => m.id === metric)!;
  const { range: shown, grain } = chartRange(range);
  const needsTraffic = !!meta.needsTraffic;

  const fmt = (v: number | null) => v === null ? "—"
    : meta.kind === "money" ? money(v) : meta.kind === "percent" ? `${v.toFixed(1)}%` : Math.round(v).toLocaleString();
  const axis = (v: number) => meta.kind === "money" ? moneyShort(v) : meta.kind === "percent" ? `${+v.toFixed(1)}%` : v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : String(v);

  // The big figure is the period's own total (the same as the figures above), so a "Today" chart of 7 days still
  // headlines today.
  const conv = cur && prev && visitors ? { cur: visitors.cur > 0 ? (cur.orders / visitors.cur) * 100 : 0, prev: visitors.prev > 0 ? (prev.orders / visitors.prev) * 100 : 0 } : null;
  const pair: { now: number; before: number } | null = metric === "visitors" ? visitors && { now: visitors.cur, before: visitors.prev }
    : metric === "conversion" ? conv && { now: conv.cur, before: conv.prev }
    : cur && prev ? { now: metric === "revenue" ? cur.net : metric === "orders" ? cur.orders : metric === "units" ? cur.units : cur.aov,
      before: metric === "revenue" ? prev.net : metric === "orders" ? prev.orders : metric === "units" ? prev.units : prev.aov } : null;
  const words: Record<ChartMetric, string> = {
    revenue: "net revenue", orders: pair?.now === 1 ? "order" : "orders", units: pair?.now === 1 ? "book sold" : "books sold",
    aov: "average order", visitors: pair?.now === 1 ? "visitor" : "visitors", conversion: "of visitors bought",
  };

  const points = useMemo(() => (buckets ? trendPoints(buckets, metric, grain, input.visitsSince, shown.startKey) : null), [buckets, metric, grain, input.visitsSince, shown.startKey]);
  const summary = useMemo(() => (points ? trendStats(points, metric === "revenue" || metric === "orders" || metric === "units" || metric === "visitors") : null), [points, metric]);
  const today = range.preset === "today";
  const grainWord = grain === "day" ? "day" : grain;
  const stats = summary ? [
    ...(summary.perDay !== null ? [{ k: "Per day", v: fmt(summary.perDay) }] : []),
    ...(summary.best ? [{ k: `Best ${grainWord}`, v: `${fmt(summary.best.value)}`, sub: summary.best.label }] : []),
    ...(compare && pair ? [{ k: today ? "Yesterday" : "Before", v: fmt(pair.before) }] : []),
  ] : [];

  // Why there is no line to draw (never a flat zero for figures that were not recorded or did not arrive).
  const chartedSum = points ? points.reduce((s, p) => s + (p.cur || 0), 0) : 0;
  const blank = input.ordersFailed && !needsTraffic ? "Orders could not be loaded."
    : needsTraffic && input.trafficFailed ? "Visits could not be loaded."
    : !points || !pair ? null
    // "Today" loads visits for today only, so the 7-day chart has none to draw for the other days.
    : needsTraffic && today ? "Pick 7 days or more to chart visitors."
    : needsTraffic && visitors && visitors.cur === 0 && visitors.prev === 0 ? "No visitors recorded for these days."
    : metric === "visitors" && visitors && visitors.cur > 0 && chartedSum === 0 && !(input.visitsSince && input.visitsSince > shown.startKey) ? "Daily visitor counts didn't arrive. Refresh to try again."
    : null;

  const curName = cap(shown.phrase);
  const prevName = cap(shown.before);
  const tab = TABS.find(t => t.id === metric)!;
  return (
    <article className="ovp-card ovt" aria-label="Trend">
      <div className="ovp-card-head ovt-head">
        <div className="ovt-title">
          <h2 className="ovp-h2">Trend</h2>
          <span className="ovp-mono">{range.phrase}</span>
        </div>
        <div className="ovp-tabs" role="group" aria-label="Trend figure">
          {TABS.map(t => <button key={t.id} type="button" className="ovp-tab" aria-pressed={metric === t.id} onClick={() => setMetric(t.id)}>{t.label}</button>)}
        </div>
      </div>
      <div className="ovt-top">
        <div className="ovp-trend-big">
          {pair ? <><span className="ovp-trend-value">{fmt(pair.now)}</span><span className="ovp-trend-words">{words[metric]}</span>{percentChange(pair.now, pair.before) && <Pill d={percentChange(pair.now, pair.before)!} />}</>
            : !blank && <span className="ovp-trend-words">Loading…</span>}
        </div>
        {stats.length > 0 && !blank && (
          <dl className="ovt-stats">
            {stats.map(s => <div key={s.k}><dt>{s.k}</dt><dd>{s.v}{s.sub && <span><span className="ovt-sep"> · </span>{s.sub}</span>}</dd></div>)}
          </dl>
        )}
      </div>
      {blank ? <div className="ovt-blank" role="status"><GhostLine /><span>{blank}</span></div>
        : points && pair ? <TrendChart points={points} compare={compare} fmt={fmt} axis={axis} curName={curName} prevName={prevName}
          label={`${tab.label} by ${grainWord}, ${shown.phrase}${compare ? `, against ${shown.before}` : ""}. Use the arrow keys to read each ${grainWord}.`} />
        : <div className="ovt-blank" data-loading="" aria-hidden="true"><GhostLine /></div>}
      <div className="ovt-foot">
        <span className="ovt-legend-item"><i data-line="solid" aria-hidden="true" />{curName}</span>
        <button type="button" className="ovt-legend-item ovt-legend-toggle" aria-pressed={compare} onClick={() => setCompare(!compare)}>
          <i data-line="dashed" aria-hidden="true" />{prevName}
        </button>
        {needsTraffic && input.trafficSource && <span className="ovt-source">{input.trafficSource === "google" ? "Google Analytics" : "Shop counter"}</span>}
      </div>
    </article>
  );
}
