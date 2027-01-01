// The Overview's designed pages (owner's handoff "UI Overview page redesign", 3 December 2026). Each page is one fixed
// layout drawn from the figures the board already loads; nothing here reads Firestore. Model: overviewPages.ts.
import type { BookTab } from "../BookEditor";
import { BookOpen, Boxes, CircleX, Percent, ShoppingBag, ShoppingCart, TriangleAlert, Users, type LucideIcon } from "lucide-react";
import { ShareBar, TileSpark, type Tint, withGlyph } from "../riso/bento";
import { useContext, useEffect, useMemo, useState } from "react";
import { PageWarningsSlot } from "../riso/components";
import { openOrdersQueue } from "../Orders";
import { bookAuthor } from "../catalogList";
import { needsAction, needsItems, needsCalm, type NeedsInput, type NeedsLink } from "./needsStrip";
import { orderHref } from "./OverviewParts";
import type { Order, PeriodTotals } from "./overviewInsights";
import type { Range } from "./overviewRange";
import type { Funnel } from "./overviewSources";
import { visitorsWhoBuy } from "./overviewTraffic";
import type { Trust } from "./trafficTrust";
import type { LeadStory } from "./overviewStory";
import type { BandId } from "./overviewBoard";
import { TrendCard } from "./OverviewTrend";
import { CoverBlock, Failed, Mono, Pill, Wait } from "./OverviewPageParts";
import { Customers, type PeopleInput } from "./OverviewPeople";
import { SearchHealth, type SearchInput } from "./OverviewSearchHealth";
import {
  axisLabel, axisTicks, chartRange, deltaWords, metricLine, orderChannel, pageSeries, percentChange, runningOut,
  stockCounts, stockLines, takings, titleLines, type Delta, type StockLine, type TitleLine,
} from "./overviewPages";

/** Every topic has a designed page (the handoff's five, then Search & site health and Customers on 23 December 2026). */
export type DesignedPage = BandId | "all";
export const DESIGNED: ReadonlySet<string> = new Set<DesignedPage>(["today", "sales", "titles", "traffic", "search", "customers", "stock", "all"]);

/** Each page's title and line under it (the handoff's words). */
export const PAGE_HEAD: Record<BandId | "all", { title: string; sub: string }> = {
  today: { title: "Overview", sub: "" },
  all: { title: "Overview", sub: "" },
  sales: { title: "Money", sub: "What came in, and the newest orders." },
  titles: { title: "Books", sub: "Every book side by side." },
  traffic: { title: "Visitors", sub: "Traffic, sources, and conversion." },
  search: { title: "Google", sub: "Searches and page speed." },
  customers: { title: "Customers", sub: "Who buys and comes back." },
  stock: { title: "Stock", sub: "What is running out or gone." },
};

export type PagesInput = {
  range: Range;
  money: (n: number) => string;
  paid: Order[] | null; current: Order[] | null;
  cur: PeriodTotals | null; prev: PeriodTotals | null;
  ordersFailed: boolean;
  visitors: { cur: number; prev: number } | null; trafficFailed: boolean;
  visitsOn?: (dayKey: string) => number;
  /** Where visitors come from, and (shop counter only) the first day it recorded anything: earlier days are gaps. */
  trafficSource?: "google" | "shop"; visitsSince?: string | null;
  funnel: Funnel | null;
  /** "Can I trust these?": each count beside the others, and whether any has stopped. */
  trust: Trust;
  sources: Array<{ name: string; value: number }> | null;
  story: LeadStory | null;
  needs: NeedsInput;
  books: any[] | null; booksFailed: boolean; lowAt: number;
  recentOrders: Order[] | null;
  people: PeopleInput; search: SearchInput;
  openPage: (page: BandId) => void;
  setActiveTab?: (tab: string) => void;
  onEditBook?: (id: string, startTab?: BookTab) => void;
  onRetry: () => void;
};

// ── Needs you ────────────────────────────────────────────────────────────────────────────────────────────────────
type Chip = { id: string; text: string; tone: "red" | "amber" | "sky" | "mint"; to: () => void; mark?: string };

function NeedsBar({ input, low, go }: { input: NeedsInput; low: number | null; go: { link: (to: NeedsLink) => void; page: (p: BandId) => void } }) {
  const items = needsItems({ ...input, lowest: null });
  const byId = new Map(items.map(i => [i.id, i]));
  const chips: Chip[] = [];
  const add = (id: string, tone: Chip["tone"], mark?: string) => { const i = byId.get(id); if (i) chips.push({ id, text: i.text, tone, mark, to: () => go.link(i.to) }); };
  add("health", "red", "✕"); add("requests", "red"); add("pack", "sky"); add("ship", "sky");
  add("soldOut", "red", "⚠");
  if (low && low > 0) chips.push({ id: "low", text: `${low} running low`, tone: "amber", to: () => go.page("stock") });
  add("reviews", "mint"); add("messages", "sky");
  // The admin's own warnings sit in this same row, so the page has one place that says what needs you.
  const warnings = useContext(PageWarningsSlot), claim = warnings?.claim;
  useEffect(() => { claim?.(true); return () => claim?.(false); }, [claim]);
  const action = needsAction(input);
  const stockFirst = !action && (byId.has("soldOut") || (low || 0) > 0);
  return (
    <section className="ovp-needs" aria-label="Needs you">
      <h2 className="ovp-needs-label">Needs you</h2>
      <div className="ovp-needs-chips">
        {chips.length > 0 ? chips.map(c => (
          <button key={c.id} type="button" className="ovp-chip" onClick={c.to}>{c.text}</button>
        )) : !warnings?.count && <span className="ovp-needs-calm" role="status">{needsCalm(input)}</span>}
        {!!warnings?.count && <button type="button" className="ovp-chip" aria-expanded={warnings.open} onClick={warnings.toggle}>{warnings.count} warning{warnings.count === 1 ? "" : "s"}</button>}
      </div>
      {action ? <button type="button" className="ovp-needs-go" onClick={() => go.link(action.to)}>{action.label}</button>
        : stockFirst ? <button type="button" className="ovp-needs-go" onClick={() => go.page("stock")}>Review stock</button>
        : chips[0] ? <button type="button" className="ovp-needs-go" onClick={chips[0].to}>Open</button> : null}
    </section>
  );
}

// ── Charts ───────────────────────────────────────────────────────────────────────────────────────────────────────
function HeroSpark({ values }: { values: Array<number | null> }) {
  const vs = values.map(v => Number(v) || 0);
  if (vs.length < 2) return <div className="ovp-hero-spark" aria-hidden="true" />;
  const max = Math.max(...vs, 1);
  const pts = vs.map((v, i) => [(i / (vs.length - 1)) * 200, 28 - (v / max) * 25] as [number, number]);
  return <svg className="ovp-hero-spark" viewBox="0 0 200 30" preserveAspectRatio="none" aria-hidden="true"><path d={pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ")} vectorEffect="non-scaling-stroke" /></svg>;
}

function BarChart({ values, labels, label }: { values: number[]; labels: string[]; label: string }) {
  const W = 700, H = 220, floor = 200, n = Math.max(values.length, 1);
  const max = Math.max(...values, 0) || 1;
  const slot = W / n, bw = Math.min(60, slot * 0.6);
  const ticks = new Set(axisTicks(labels.length));
  return (
    <figure className="ovp-bars" aria-label={label}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
        <g className="ovp-grid"><path d={`M0 30H${W}M0 90H${W}M0 150H${W}`} vectorEffect="non-scaling-stroke" /></g>
        {values.map((v, i) => {
          const h = Math.max(10, (v / max) * 160);
          return <rect key={i} className="ovp-bar" data-last={i === values.length - 1 || undefined} x={i * slot + (slot - bw) / 2} y={floor - h} width={bw} height={h} rx={h > 12 ? 6 : 4}><title>{`${labels[i]}: ${v}`}</title></rect>;
        })}
      </svg>
      <figcaption className="ovp-axis ovp-axis-bars">{labels.map((l, i) => <span key={i}>{ticks.has(i) ? l : ""}</span>)}</figcaption>
    </figure>
  );
}

function Bars({ rows, tone, failed, empty }: { rows: Array<{ name: string; value: number }> | null; tone: "ink" | "red"; failed?: boolean; empty: string }) {
  if (failed) return <Wait>Visits could not be loaded.</Wait>;
  if (!rows) return <Wait />;
  if (!rows.length) return <Wait>{empty}</Wait>;
  const max = Math.max(...rows.map(r => r.value), 1);
  return (
    <ul className="ovp-hbars">
      {rows.map(r => (
        <li key={r.name}>
          <span className="ovp-hbars-name">{r.name}</span>
          <span className="ovp-track"><span className="ovp-fill" data-tone={tone} style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} /></span>
          <b>{r.value.toLocaleString()}</b>
        </li>
      ))}
    </ul>
  );
}

/** Visitor lines start where the shop's counter did: a day from before it was recorded is left out, never drawn as zero. */
const trafficLine = (buckets: Parameters<typeof metricLine>[0], metric: "visitors" | "conversion", since?: string | null) =>
  metricLine(since ? buckets.filter(b => b.date >= since) : buckets, metric).cur;

type FigureProps = { label: string; value: string; delta: Delta | null; icon: LucideIcon; tint: Tint; values: Array<number | null> };

/** A coloured figure tile: icon, label, the figure, how it compares, and its own line along the foot. */
function Figure({ label, value, delta, icon: Icon, tint, values }: FigureProps) {
  return (
    <article className="ovp-card ovp-kpi" data-tint={tint}>
      <div className="ovp-kpi-top"><Mono>{label}</Mono><span className="cb-tile-icon" aria-hidden="true"><Icon size={18} /></span></div>
      <div className="ovp-kpi-value">{value}</div>
      {delta ? <Pill d={delta} /> : <span className="ovp-pill" data-tone="flat">{value === "—" ? "Not available" : "Loading…"}</span>}
      <TileSpark values={values} />
    </article>
  );
}

// ── Daily desk ───────────────────────────────────────────────────────────────────────────────────────────────────
function useSeries(input: PagesInput) {
  return useMemo(() => {
    if (!input.paid) return null;
    const buckets = pageSeries(input.paid, input.range, input.visitsOn);
    const n = buckets.length;
    return { buckets, labels: buckets.map(b => axisLabel(b, n)) };
  }, [input.paid, input.range, input.visitsOn]);
}

function Desk({ input, go }: { input: PagesInput; go: Go }) {
  const { cur, prev, visitors, money, range } = input;
  const series = useSeries(input);
  const lines = useMemo(() => (input.books ? stockLines(input.books, input.lowAt) : null), [input.books, input.lowAt]);
  const counts = lines ? stockCounts(lines) : null;
  const conv = cur && prev && visitors ? visitorsWhoBuy(visitors, cur, prev) : null;
  const trafficWait = input.trafficFailed ? "—" : "…";
  const spark = (metric: "orders" | "visitors" | "conversion") => (!series ? [] : metric === "orders" ? metricLine(series.buckets, metric).cur : visitors ? trafficLine(series.buckets, metric, input.visitsSince) : []);
  const kpis: Array<Omit<FigureProps, "values"> & { id: "orders" | "visitors" | "conversion" }> = [
    { id: "orders", label: "Orders", icon: ShoppingBag, tint: "apricot", value: cur ? cur.orders.toLocaleString() : "…", delta: cur && prev ? deltaWords(cur.orders, prev.orders, "count") : null },
    { id: "visitors", label: "Visitors", icon: Users, tint: "sky", value: visitors ? visitors.cur.toLocaleString() : trafficWait, delta: visitors ? deltaWords(visitors.cur, visitors.prev, "count") : null },
    { id: "conversion", label: "Visitors who buy", icon: Percent, tint: "lilac", value: conv ? `${conv.cur.toFixed(1)}%` : trafficWait, delta: conv ? deltaWords(conv.cur, conv.prev, "percent") : null },
  ];
  const top = useMemo(() => {
    if (!input.current || !input.books) return null;
    const byId = new Map(input.books.map(b => [String(b.id), b]));
    const units = new Map<string, { id: string; title: string; units: number }>();
    input.current.forEach(o => (o.items || []).forEach((i: any) => {
      if (!i?.id || i.giftCard) return;
      const r = units.get(i.id) || { id: String(i.id), title: String(i.title || byId.get(i.id)?.title || "Untitled"), units: 0 };
      r.units += Number(i.quantity) || 0; units.set(i.id, r);
    }));
    return [...units.values()].filter(r => r.units > 0).sort((a, b) => b.units - a.units).slice(0, 3).map(r => ({ ...r, book: byId.get(r.id) }));
  }, [input.current, input.books]);
  return (
    <>
      <NeedsBar input={input.needs} low={counts ? counts.low : null} go={go} />
      <TrendCard input={input} buckets={series ? series.buckets : null} />
      <div className="ovp-kpis">
        <article className="ovp-card ovp-hero">
          <Mono>Money in</Mono>
          <div>
            <div className="ovp-hero-value">{input.ordersFailed ? "—" : cur ? money(cur.net) : "…"}</div>
            <div className="ovp-hero-delta" data-tone={cur && prev ? (cur.net > prev.net ? "up" : cur.net < prev.net ? "down" : "flat") : "flat"}>
              {input.ordersFailed ? <Failed what="Orders" onRetry={input.onRetry} /> : cur && prev ? (cur.net === prev.net ? `Same as ${range.before}` : withGlyph(`${deltaWords(cur.net, prev.net, "money", money).text.replace(/ (more|less)$/, "")} vs ${range.before}`)) : "Counting this period's sales…"}
            </div>
          </div>
          <HeroSpark values={series ? metricLine(series.buckets, "revenue").cur : []} />
        </article>
        {kpis.map(({ id, ...k }) => <Figure key={id} {...k} values={spark(id)} />)}
      </div>
      <div className="ovp-row ovp-row-111">
        <article className="ovp-card ovp-lead">
          <Mono className="ovp-lead-kicker">Lead story · {range.phrase}</Mono>
          <p className="ovp-lead-head">{input.ordersFailed ? "Sales figures unavailable" : input.story ? input.story.headline : "Counting this period's sales…"}</p>
          <button type="button" className="ovp-lead-go" onClick={() => go.page("sales")}>See money</button>
        </article>
        <article className="ovp-card">
          <h2 className="ovp-h2 ovp-mb">Traffic sources</h2>
          <Bars rows={input.sources} tone="ink" failed={input.trafficFailed} empty="No visits recorded in this period." />
        </article>
        <article className="ovp-card">
          <h2 className="ovp-h2 ovp-mb">Top titles</h2>
          {input.ordersFailed ? <Failed what="Orders" onRetry={input.onRetry} /> : !top ? <Wait /> : top.length === 0 ? <Wait>No books sold in this period yet.</Wait> : (
            <ul className="ovp-books">
              {top.map(b => (
                <li key={b.id} style={{ ["--part" as string]: `${(b.units / Math.max(1, top[0].units)) * 100}%` }}>
                  <button type="button" className="ovp-book" onClick={() => input.onEditBook?.(b.id)}>
                    <CoverBlock book={b.book} title={b.title} size="sm" />
                    <span className="ovp-book-text"><span className="ovp-book-title">{b.title}</span><span className="ovp-book-sub">{bookAuthor(b.book) || " "}</span></span>
                    <b>{b.units}</b>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>
    </>
  );
}

// ── Sales & money ───────────────────────────────────────────────────────────────────────────────────────────────
function Sales({ input }: { input: PagesInput }) {
  const { cur, prev, money, range } = input;
  const series = useSeries(input);
  const bars = series ? metricLine(series.buckets, "revenue").cur.map(v => Number(v) || 0) : null;
  const t = cur ? takings(cur) : null;
  const d = cur && prev ? percentChange(cur.net, prev.net) : null;
  const byId = useMemo(() => new Map((input.books || []).map(b => [String(b.id), b])), [input.books]);
  return (
    <>
      <div className="ovp-row ovp-row-21">
        <article className="ovp-card ovp-pad28">
          <Mono>Money in · {range.phrase}</Mono>
          <div className="ovp-sales-big"><span className="ovp-sales-value">{input.ordersFailed ? "—" : cur ? money(cur.net) : "…"}</span>{d && <Pill d={d} className="ovp-pill-lg" />}</div>
          {input.ordersFailed ? <Failed what="Orders" onRetry={input.onRetry} /> : bars && series ? <BarChart values={bars} labels={series.labels} label={`Money ie by ${chartRange(range).grain}, ${range.phrase}`} /> : <div className="ovp-bars ovp-area-empty" />}
        </article>
        <article className="ovp-card ovp-ink ovp-pad28 ovp-money">
          <Mono className="ovp-ink-mono">Taken in</Mono>
          <div className="ovp-money-value">{t ? money(t.gross) : "…"}</div>
          <div className="ovp-ink-sub">{t ? `${range.phrase.replace(/^\w/, c => c.toUpperCase())} · before refunds` : " "}</div>
          {t && <ShareBar parts={[{ label: "Books", value: t.books, tint: "mint" }, { label: "Shipping", value: t.shipping, tint: "sky" }, { label: "Tax", value: t.tax, tint: "lilac" }]} />}
          {t && (
            <dl className="ovp-money-rows">
              <div data-tint="mint"><dt>Books</dt><dd>{money(t.books)}</dd></div>
              <div data-tint="sky"><dt>Shipping</dt><dd>{money(t.shipping)}</dd></div>
              <div data-tint="lilac"><dt>Tax</dt><dd>{money(t.tax)}</dd></div>
              <div><dt>Codes</dt><dd>{t.codes ? `−${money(t.codes)}` : "None"}</dd></div>
              <div><dt>Refunds</dt><dd>{t.refunds ? `−${money(t.refunds)}` : "None"}</dd></div>
            </dl>
          )}
        </article>
      </div>
      <article className="ovp-card">
        <div className="ovp-card-head"><h2 className="ovp-h2">Recent orders</h2><button type="button" className="ovp-link" onClick={() => input.setActiveTab?.("orders")}>All orders</button></div>
        <div className="ovp-table ovp-orders" role="table" aria-label="Recent orders">
          <div className="ovp-thead" role="row"><span role="columnheader">Order</span><span role="columnheader">Title</span><span role="columnheader" className="ovp-hide-phone">Channel</span><span role="columnheader" className="ovp-right">Total</span></div>
          {input.ordersFailed ? <Failed what="Orders" onRetry={input.onRetry} /> : !input.recentOrders ? <Wait /> : input.recentOrders.length === 0 ? <Wait>No orders yet.</Wait>
            : input.recentOrders.map(o => {
              const first = (o.items || [])[0] || {};
              const more = (o.items || []).length - 1;
              return (
                <a key={o.id} className="ovp-tr" role="row" href={orderHref(o.id)}>
                  <span role="cell" className="ovp-mono-cell">{o.orderId || o.id}</span>
                  <span role="cell" className="ovp-title-cell"><CoverBlock book={byId.get(first.id)} title={String(first.title || "Order")} size="sm" /><span className="ovp-strong ovp-ellipsis">{String(first.title || byId.get(first.id)?.title || "Order")}{more > 0 && <span className="ovp-muted"> +{more}</span>}</span></span>
                  <span role="cell" className="ovp-hide-phone"><span className="ovp-chip-flat">{orderChannel(o)}</span></span>
                  <b role="cell" className="ovp-right">{money(Number(o.total) || 0)}</b>
                </a>
              );
            })}
        </div>
      </article>
    </>
  );
}

// ── Titles ──────────────────────────────────────────────────────────────────────────────────────────────────────
const STOCK_CHIP: Record<string, { tone: string; text: (n: number) => string }> = {
  healthy: { tone: "green", text: () => "Healthy" }, low: { tone: "amber", text: n => `Low · ${n}` }, soldOut: { tone: "red", text: () => "Sold out" },
  untracked: { tone: "flat", text: () => "Not tracked" }, digital: { tone: "flat", text: () => "Digital" },
};

function MiniLine({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="ovp-mini" />;
  const max = Math.max(...values, 0);
  const pts = values.map((v, i) => `${i ? "L" : "M"}${((i / (values.length - 1)) * 100).toFixed(1)} ${(22 - (max ? (v / max) * 20 : 0)).toFixed(1)}`).join(" ");
  return <svg className="ovp-mini" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><path className="ovp-mini-fill" d={`${pts} L100 24 L0 24 Z`} /><path d={pts} vectorEffect="non-scaling-stroke" /></svg>;
}

function Titles({ input }: { input: PagesInput }) {
  const [filter, setFilter] = useState<"all" | "selling" | "soldOut">("all");
  const series = useSeries(input);
  const grain = chartRange(input.range).grain;
  const rows: TitleLine[] | null = useMemo(() => (input.books && input.current && series ? titleLines(input.books, input.current, series.buckets, grain, input.lowAt) : null),
    [input.books, input.current, series, grain, input.lowAt]);
  const byId = useMemo(() => new Map((input.books || []).map(b => [String(b.id), b])), [input.books]);
  const shown = rows ? rows.filter(r => filter === "all" || (filter === "selling" ? r.units > 0 : r.stock.state === "soldOut")) : null;
  const days = input.range.preset === "today" ? 7 : input.range.days;
  const salesHead = input.range.preset === "mtd" ? "This month" : days === 365 ? "12-month sales" : `${days}-day sales`;
  const fails = input.ordersFailed || input.booksFailed;
  const best = rows && filter === "all" ? [...rows].filter(r => r.units > 0).sort((a, b) => b.units - a.units || b.revenue - a.revenue).slice(0, 3) : [];
  return (
    <>
    {best.length === 3 && (
      <div className="ovp-podium" aria-label={`Best sellers, ${input.range.phrase}`} role="group">
        {best.map((r, i) => (
          <button key={r.id} type="button" className="ovp-card ovp-best" data-tint={(["mint", "apricot", "sky"] as const)[i]} onClick={() => input.onEditBook?.(r.id)}>
            <CoverBlock book={byId.get(r.id)} title={r.title} size="lg" />
            <span className="ovp-best-text">
              <span className="ovp-best-rank">{["Best seller", "Second", "Third"][i]}</span>
              <span className="ovp-best-title">{r.title}</span>
              <span className="ovp-best-figure"><b>{r.units}</b> sold · {input.money(r.revenue)}</span>
            </span>
          </button>
        ))}
      </div>
    )}
    <section className="ovp-card" aria-label="Titles">
      <div className="ovp-filters" role="group" aria-label="Show">
        {([["all", `All${rows ? ` ${rows.length}` : ""}`], ["selling", "Selling"], ["soldOut", "Sold out"]] as const).map(([id, label]) => (
          <button key={id} type="button" className="ovp-tab ovp-tab-lg" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
        ))}
      </div>
      <div className="ovp-table ovp-titles" role="table" aria-label="Titles">
        <div className="ovp-thead" role="row"><span role="columnheader">Title</span><span role="columnheader">Units</span><span role="columnheader" className="ovp-hide-phone">{salesHead}</span><span role="columnheader" className="ovp-hide-phone">Revenue</span><span role="columnheader">Stock</span></div>
        {fails ? <Failed what={input.booksFailed ? "Books" : "Orders"} onRetry={input.onRetry} /> : !shown ? <Wait /> : shown.length === 0 ? <Wait>{filter === "soldOut" ? "Nothing is sold out." : "No titles here yet."}</Wait>
          : shown.map(r => {
            const chip = STOCK_CHIP[r.stock.state];
            return (
              <button key={r.id} type="button" className="ovp-tr" role="row" onClick={() => input.onEditBook?.(r.id)}>
                <span role="cell" className="ovp-title-cell"><CoverBlock book={byId.get(r.id)} title={r.title} size="md" /><span className="ovp-book-text"><span className="ovp-book-title">{r.title}</span><span className="ovp-book-sub">{bookAuthor(byId.get(r.id)) || " "}</span></span></span>
                <b role="cell">{r.units}</b>
                <span role="cell" className="ovp-hide-phone"><MiniLine values={r.spark} /></span>
                <b role="cell" className="ovp-hide-phone">{input.money(r.revenue)}</b>
                <span role="cell"><span className="ovp-pill" data-tone={chip.tone}>{chip.text(r.stock.stock)}</span></span>
              </button>
            );
          })}
      </div>
    </section>
    </>
  );
}

// ── Visitors ────────────────────────────────────────────────────────────────────────────────────────────────────
function Visitors({ input }: { input: PagesInput }) {
  const { visitors, funnel, cur } = input;
  const steps = visitors && funnel && cur ? [
    { n: "Visitors", v: visitors.cur }, { n: "Viewed a book", v: funnel.view }, { n: "Added to cart", v: funnel.add_to_cart }, { n: "Purchased", v: cur.webOrders },
  ] : null;
  const top = steps ? Math.max(steps[0].v, ...steps.map(s => s.v), 1) : 1;
  const d = visitors ? deltaWords(visitors.cur, visitors.prev, "count") : null;
  const series = useSeries(input);
  const days = series && visitors ? trafficLine(series.buckets, "visitors", input.visitsSince) : [];
  const STEPS: Array<{ icon: LucideIcon; tint: Tint }> = [{ icon: Users, tint: "sky" }, { icon: BookOpen, tint: "lilac" }, { icon: ShoppingCart, tint: "apricot" }, { icon: ShoppingBag, tint: "mint" }];
  return (
    <>
      <div className="ovp-row ovp-row-21">
        <article className="ovp-card ovp-blush" data-tint="sky">
          <Mono className="ovp-ink-text">Visitors</Mono>
          <div className="ovp-visitors-value">{visitors ? visitors.cur.toLocaleString() : input.trafficFailed ? "—" : "…"}</div>
          {d && <div className="ovp-visitors-delta" data-tone={d.tone}>{d.tone === "flat" ? `Same as ${input.range.before}` : `${d.text} than ${input.range.before}`}</div>}
          <TileSpark values={days} />
        </article>
        <article className="ovp-card">
          <h2 className="ovp-h2 ovp-mb">Sources</h2>
          <Bars rows={input.sources} tone="red" failed={input.trafficFailed} empty="No visits recorded in this period." />
        </article>
      </div>
      <article className="ovp-card ovp-pad28">
        <h2 className="ovp-h2 ovp-mb20">Visitor to sale</h2>
        {input.trafficFailed ? <Wait>Visits could not be loaded.</Wait> : !steps ? <Wait /> : (
          <ol className="ovp-funnel">
            {steps.map((s, i) => {
              const Icon = STEPS[i].icon;
              return (
                <li key={s.n} data-tint={STEPS[i].tint}>
                  <span className="ovp-funnel-name"><span className="cb-mark" data-tint={STEPS[i].tint} aria-hidden="true"><Icon size={18} /></span>{s.n}</span>
                  <span className="ovp-funnel-track"><span className="ovp-funnel-bar" data-step={i} style={{ width: `${s.v > 0 ? Math.max(2, (s.v / top) * 100) : 0}%` }} /></span>
                  <b>{s.v.toLocaleString()}</b>
                </li>
              );
            })}
          </ol>
        )}
      </article>
      <article className="ovp-card">
        <div className="ovp-card-head"><h2 className="ovp-h2">Can I trust these?</h2><span className="ovp-pill" data-tone={input.trust.tone === "mint" ? "up" : input.trust.tone === "amber" ? "amber" : undefined} role="status">{input.trust.chip}</span></div>
        <dl className="ovp-money-rows ovp-trust">{input.trust.rows.map(r => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}</dl>
        {input.trust.note && <p className="ovp-muted ovp-trust-note">{input.trust.note} {input.trust.fix && <a className="ovp-link" href="#settings/general/visitors">Open settings</a>}</p>}
      </article>
    </>
  );
}

// ── Stock ───────────────────────────────────────────────────────────────────────────────────────────────────────
function Stock({ input }: { input: PagesInput }) {
  const lines: StockLine[] | null = useMemo(() => (input.books ? runningOut(stockLines(input.books, input.lowAt)) : null), [input.books, input.lowAt]);
  const counts = lines ? stockCounts(lines) : null;
  const byId = useMemo(() => new Map((input.books || []).map(b => [String(b.id), b])), [input.books]);
  const full = Math.max(input.lowAt * 4, 20);
  const tile = (key: "soldOut" | "low" | "healthy", label: string) => (
    <article className="ovp-card ovp-stock-tile" data-tone={key}>
      <div className="ovp-kpi-top"><Mono className="ovp-ink-text">{label}</Mono><span className="cb-tile-icon" aria-hidden="true">{key === "soldOut" ? <CircleX size={18} /> : key === "low" ? <TriangleAlert size={18} /> : <Boxes size={18} />}</span></div>
      <div className="ovp-stock-value">{counts ? counts[key] : input.booksFailed ? "—" : "…"}</div>
    </article>
  );
  return (
    <>
      <div className="ovp-tiles">{tile("soldOut", "Sold out")}{tile("low", "Low stock")}{tile("healthy", "Healthy")}</div>
      <article className="ovp-card">
        <div className="ovp-card-head"><h2 className="ovp-h2">What is running out</h2><button type="button" className="ovp-link" onClick={() => input.setActiveTab?.("inventory")}>Open inventory</button></div>
        {input.booksFailed ? <Failed what="Books" onRetry={input.onRetry} /> : !lines ? <Wait /> : lines.length === 0 ? <Wait>No books track their stock yet.</Wait> : (
          <ul className="ovp-stock-list">
            {lines.slice(0, 12).map(l => {
              const chip = STOCK_CHIP[l.state];
              return (
                <li key={l.key}>
                  <span className="ovp-title-cell"><CoverBlock book={byId.get(l.bookId)} title={l.label} size="sm" /><b className="ovp-ellipsis">{l.label}</b></span>
                  <span className="ovp-track"><span className="ovp-fill" data-tone={chip.tone} style={{ width: `${Math.max(2, Math.min(100, (l.stock / full) * 100))}%` }} /></span>
                  <span className="ovp-pill" data-tone={chip.tone}>{chip.text(l.stock)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </article>
    </>
  );
}

type Go = { link: (to: NeedsLink) => void; page: (p: BandId) => void };

/** One designed page. Everything shows the Daily desk (the handoff), with the whole board below it. */
export function OverviewPage({ page, input }: { page: DesignedPage; input: PagesInput }) {
  const go: Go = {
    link: to => { if (to.hash) { window.location.hash = to.hash; return; } if (to.queue) openOrdersQueue(to.queue); input.setActiveTab?.(to.tab); },
    page: p => input.openPage(p),
  };
  return (
    <div className="ovp-page" data-page={page}>
      {page === "today" || page === "all" ? <Desk input={input} go={go} />
        : page === "sales" ? <Sales input={input} />
        : page === "titles" ? <Titles input={input} />
        : page === "traffic" ? <Visitors input={input} />
        : page === "customers" ? <Customers key={input.people.reloadKey} input={input} />
        : page === "search" ? <SearchHealth key={input.people.reloadKey} input={input} />
        : <Stock input={input} />}
    </div>
  );
}
