// The Overview's designed pages (owner's handoff "UI Overview page redesign", 3 December 2026): Daily desk,
// Sales & money, Titles, Visitors and Stock. Pure helpers the pages draw from; OverviewPages.tsx draws them.
import { sourceLabel } from "../../../shared/sourceWords";
import type { Order, PeriodTotals } from "./overviewInsights";
import { orderDay } from "./overviewInsights";
import { bucketSeries, buildRangeSeries, metricValue, type Bucket, type ChartMetric } from "./overviewSeries";
import { bucketLabel, resolveRange, type Range } from "./overviewRange";
import { isSoldOut, stockRowLabel, trackedStockRows, stockRowsFor, isStockListed, type StockRow } from "../stockRules";

export type Tone = "up" | "down" | "flat";
/** A change in words with its colour: "▲ 1 more" green, "▼ 15 fewer" red, "Same as before" plain. */
export type Delta = { text: string; tone: Tone };

const signOf = (now: number, before: number): Tone => (now > before ? "up" : now < before ? "down" : "flat");
const arrow = (t: Tone) => (t === "up" ? "▲" : t === "down" ? "▼" : "");

/** The pill under a figure. Counts say more/fewer, money says how much, percentages where they came from. */
export function deltaWords(now: number, before: number, kind: "count" | "money" | "percent", money: (n: number) => string = String): Delta {
  const tone = signOf(now, before);
  if (tone === "flat") return { text: "Same as before", tone };
  const a = arrow(tone);
  if (kind === "percent") return { text: `${a} ${tone === "up" ? "up" : "down"} from ${before.toFixed(1)}%`, tone };
  const diff = Math.abs(now - before);
  if (kind === "money") return { text: `${a} ${money(diff)} ${tone === "up" ? "more" : "less"}`, tone };
  const n = Math.round(diff).toLocaleString();
  return { text: `${a} ${n} ${tone === "up" ? "more" : "fewer"}`, tone };
}

/** "▼ 21%" beside a big number; null when there is nothing to compare with. */
export function percentChange(now: number, before: number): Delta | null {
  if (before === 0) return now === 0 ? { text: "0%", tone: "flat" } : { text: "▲ new", tone: "up" };
  const pct = ((now - before) / before) * 100;
  const tone = signOf(Math.round(pct), 0);
  return { text: `${arrow(tone)} ${Math.abs(Math.round(pct))}%`.trim(), tone };
}

/** The grain the pages chart a range at: days up to a month, then weeks, then months. "Today" shows the last 7 days. */
export function chartRange(range: Range): { range: Range; grain: "day" | "week" | "month" } {
  const r = range.preset === "today" ? resolveRange("7d", { compare: range.compare }) : range;
  return { range: r, grain: r.days <= 31 ? "day" : r.days <= 120 ? "week" : "month" };
}

/** The buckets the Trend and revenue charts draw (current with the period before at the same positions). */
export function pageSeries(paid: Order[], range: Range, visitsOn: (dayKey: string) => number = () => 0): Bucket[] {
  const { range: r, grain } = chartRange(range);
  return bucketSeries(buildRangeSeries(paid, r, visitsOn), grain);
}

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
/** Axis words: weekdays for a week of days, the bucket's own label otherwise. */
export function axisLabel(b: Pick<Bucket, "date" | "label">, count: number): string {
  if (count <= 7 && /^\d{4}-\d{2}-\d{2}$/.test(b.date)) return WEEKDAYS[new Date(`${b.date}T12:00:00Z`).getUTCDay()];
  return b.label;
}

/** At most `max` evenly spaced axis labels (first and last always). */
export function axisTicks(count: number, max = 7): number[] {
  if (count <= max) return Array.from({ length: count }, (_, i) => i);
  const out = new Set<number>();
  for (let i = 0; i < max; i++) out.add(Math.round((i * (count - 1)) / (max - 1)));
  return [...out];
}

/** One metric's line over the buckets (current and before). Conversion needs visits; null where it can't be worked out. */
export function metricLine(buckets: Bucket[], metric: ChartMetric) {
  return { cur: buckets.map(b => metricValue(b, metric)), prev: buckets.map(b => metricValue(b, metric, true)) };
}

/** A smooth SVG path through the points (Catmull–Rom as cubic Béziers), so the trend reads like the mockup. */
export function smoothPath(pts: Array<[number, number]>, yBounds?: [number, number]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M${pts[0][0]} ${pts[0][1]}`;
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    // Control points kept inside `yBounds` (when given) so the curve never dips under the axis or over the top.
    const cy = (v: number) => (yBounds ? Math.min(yBounds[1], Math.max(yBounds[0], v)) : v);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, cy(p1[1] + (p2[1] - p0[1]) / 6)];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, cy(p2[1] - (p3[1] - p1[1]) / 6)];
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

/**
 * Where visitors came from, biggest first, each by its own name (Google, ChatGPT, a shop's site): Google Analytics' list
 * of sites when connected, else the shop counter's.
 */
export function sourceRows(input: { gaSources?: Array<Record<string, any>> | null; shopSources?: Record<string, number> | null }, limit = 4): Array<{ name: string; value: number }> {
  const pairs: Array<[unknown, unknown]> = input.gaSources && input.gaSources.length
    ? input.gaSources.map(r => [r.sessionSource, r.activeUsers ?? r.sessions]) : Object.entries(input.shopSources || {});
  // One site can arrive under several names (instagram.com, l.instagram.com, a link tagged "ig"): one row each.
  const byName = new Map<string, number>();
  pairs.forEach(([site, n]) => { const name = sourceLabel(site); byName.set(name, (byName.get(name) || 0) + (Number(n) || 0)); });
  const rows = [...byName].map(([name, value]) => ({ name, value }));
  return rows.filter(r => r.value > 0).sort((a, b) => b.value - a.value).slice(0, limit);
}

export type StockState = "soldOut" | "low" | "healthy";
export type StockLine = { key: string; bookId: string; label: string; stock: number; state: StockState };

/** Every tracked book or edition with its state: sold out, low (at or under the Inventory threshold) or healthy. */
export function stockLines(books: any[], threshold: number): StockLine[] {
  return trackedStockRows(books).map((r: StockRow) => ({
    key: `${r.bookId}:${r.variantId ?? ""}`, bookId: r.bookId, label: stockRowLabel(r), stock: r.stock,
    state: isSoldOut(r) ? "soldOut" as const : r.stock <= threshold ? "low" as const : "healthy" as const,
  }));
}

/** Sold out first, then the lowest counts. */
export const runningOut = (lines: StockLine[]) => [...lines].sort((a, b) => {
  const rank = (s: StockState) => (s === "soldOut" ? 0 : s === "low" ? 1 : 2);
  return rank(a.state) - rank(b.state) || a.stock - b.stock || a.label.localeCompare(b.label);
});

export const stockCounts = (lines: StockLine[]) => ({
  soldOut: lines.filter(l => l.state === "soldOut").length,
  low: lines.filter(l => l.state === "low").length,
  healthy: lines.filter(l => l.state === "healthy").length,
});

/** A book's stock chip: its tracked editions together. Untracked and digital books say so instead. */
export function bookStock(book: any, threshold: number): { state: StockState | "untracked" | "digital"; stock: number } {
  const rows = stockRowsFor(book);
  const tracked = rows.filter(r => r.kind === "tracked");
  if (!tracked.length) return { state: rows.some(r => r.kind === "digital") && rows.every(r => r.kind === "digital") ? "digital" : "untracked", stock: 0 };
  const stock = tracked.reduce((s, r) => s + r.stock, 0);
  const state: StockState = tracked.every(isSoldOut) ? "soldOut" : stock <= threshold ? "low" : "healthy";
  return { state, stock };
}

export type TitleLine = { id: string; title: string; units: number; revenue: number; spark: number[]; stock: ReturnType<typeof bookStock> };

/** Every listed book (gift cards and box sets left out) with its sales in the period and a units-per-bucket line. */
export function titleLines(books: any[], current: Order[], buckets: Array<Pick<Bucket, "date">>, grain: "day" | "week" | "month", threshold: number): TitleLine[] {
  const starts = buckets.map(b => b.date);
  const at = (day: string) => {
    let i = -1;
    for (let j = 0; j < starts.length; j++) if (starts[j] <= day) i = j;
    return grain === "day" ? starts.indexOf(day) : i;
  };
  const sales = new Map<string, { units: number; revenue: number; spark: number[] }>();
  current.forEach(o => {
    const day = orderDay(o.createdAt);
    (o.items || []).forEach((i: any) => {
      const id = String(i?.id || "");
      if (!id) return;
      const s = sales.get(id) || { units: 0, revenue: 0, spark: starts.map(() => 0) };
      const q = Number(i.quantity) || 0;
      s.units += q; s.revenue += q * (Number(i.price) || 0);
      const k = at(day);
      if (k >= 0) s.spark[k] += q;
      sales.set(id, s);
    });
  });
  return (books || [])
    .filter(b => isStockListed(b) && b.productType !== "giftCard" && !(Array.isArray(b.bundleItems) && b.bundleItems.length))
    .map(b => {
      const s = sales.get(String(b.id)) || { units: 0, revenue: 0, spark: starts.map(() => 0) };
      return { id: String(b.id), title: String(b.title || "Untitled"), ...s, stock: bookStock(b, threshold) };
    })
    .sort((a, b) => b.units - a.units || b.revenue - a.revenue || a.title.localeCompare(b.title));
}

/** Money taken in the period, line by line, as the orders recorded it (no card fees: the shop doesn't store them). */
export function takings(t: PeriodTotals) {
  return { gross: t.revenue, books: t.subtotal, shipping: t.shipping, tax: t.tax, codes: t.discounts, refunds: t.refunded, net: t.net };
}

/** The channel chip on Recent orders: paid on the website, or taken by hand (cash, e-Transfer…). */
export function orderChannel(o: Order): string {
  const m = String(o?.paymentMethod || "").toLowerCase();
  return !m || m === "stripe" || m === "paypal" || m === "free" || m === "card" ? "Web" : "Direct";
}

/** Up to `count` evenly spaced, round axis values from 0 that reach at least `max` (1, 2, 2.5 or 5 × a power of ten). */
export function niceTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * pow).find(s => s >= raw) || 10 * pow;
  const out: number[] = [];
  for (let v = 0; v < max + step * 0.999; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

export type TrendPoint = { label: string; prevLabel: string; cur: number | null; prev: number | null; days: number };

/**
 * The Trend card's points: one per bucket with its value and the period before's. Visitors and conversion are left
 * empty (a gap, never a zero) for any period that starts before the shop's own counter did (`recordedFrom`, a day
 * key): a part-recorded week would understate visitors and overstate conversion. `rangeStart` is the chart's first
 * day (a week or month bucket is keyed by its calendar start, which can fall before the range).
 */
export function trendPoints(buckets: Bucket[], metric: ChartMetric, grain: "day" | "week" | "month", recordedFrom?: string | null, rangeStart?: string): TrendPoint[] {
  const traffic = metric === "visitors" || metric === "conversion";
  const unrecorded = (firstDay: string) => !!(traffic && recordedFrom && firstDay < recordedFrom);
  return buckets.map((b, i) => {
    const first = i === 0 && rangeStart && rangeStart > b.date ? rangeStart : b.date;
    return {
      label: b.label, prevLabel: grain === "month" ? `From ${bucketLabel(b.prevDate, "day")}` : bucketLabel(b.prevDate, grain), days: b.days,
      cur: unrecorded(first) ? null : metricValue(b, metric),
      prev: unrecorded(b.prevDate) ? null : metricValue(b, metric, true),
    };
  });
}

/** Per day (additive figures only) and the best period, from the points that were recorded (gaps left out). */
export function trendStats(points: TrendPoint[], additive: boolean) {
  const shown = points.filter(p => p.cur !== null);
  const days = shown.reduce((s, p) => s + p.days, 0);
  const perDay = additive && days > 0 ? shown.reduce((s, p) => s + (p.cur || 0), 0) / days : null;
  let best: TrendPoint | null = null;
  for (const p of shown) if ((p.cur || 0) > 0 && (!best || (p.cur || 0) > (best.cur || 0))) best = p;
  return { perDay, best: best ? { label: best.label, value: best.cur as number } : null };
}
