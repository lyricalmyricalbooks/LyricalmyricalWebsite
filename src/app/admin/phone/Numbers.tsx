// Numbers: how the shop is doing, a board at a time. Everything is read and worked out by overview/useOverview and the
// Overview's own model files, so a figure here is the figure on a computer. A row opens the fuller story in a sheet.
import { useMemo, useState } from "react";
import { bookAuthor } from "../catalogList";
import { buildCustomers, customerStats, SEGMENT_LABELS } from "../customerInsights";
import { rowKey } from "../inventoryInsights";
import { shopDayKey } from "../../lib/shopDay";
import { newVsReturningRevenue, repeatTiming } from "../overview/overviewCohorts";
import { cartRecovery, cartRows, rankMap, recordedSince, sumMap, visitorsWhoBuy } from "../overview/overviewTraffic";
import { useSavedCarts } from "../overview/OverviewCustomers";
import { chartRange, deltaWords, pageSeries, runningOut, sourceRows, stockCounts, stockLines, takings, trendPoints, trendStats } from "../overview/overviewPages";
import { topCountries } from "../overview/overviewInsights";
import type { Preset } from "../overview/overviewRange";
import type { ChartMetric } from "../overview/overviewSeries";
import { newsletterWeeks, pageSpeedSummary, PASS_SHARE, VITAL_WORDS } from "../overview/overviewSignals";
import { speedVerdict } from "../overview/OverviewSearchHealth";
import { tabFromHash, type TopTab } from "../overview/overviewTabs";
import { actionRows, livePagesOf, outboundRows, pageTimeRows, visitorMix } from "../overview/overviewVisitors";
import { COMPARE, MORE_PERIODS, PERIOD_BUTTONS, useOverview } from "../overview/useOverview";
import { Big, Btn, Card, Chips, Clear, Failed, Fields, InSheet, KV, List, Nums, PageTop, Pic, Pill, Round, Row, Say, Screen, Sec, Waiting, Who, usePh, type PhoneApp } from "./kit";
import { Ic } from "./icons";
import { Chart, Meters, type Meter } from "./Chart";
import { coverOf } from "./BooksScreen";
import { cad, cad0, dayWords, many, nameOf, names } from "./orderWork";
import { at, bookAt, full, orderAt } from "./phoneRoute";

type O = ReturnType<typeof useOverview>;
type Board = Exclude<TopTab, "all">;
const BOARDS: Array<[Board, string]> = [["today", "Today"], ["sales", "Money"], ["titles", "Books"], ["traffic", "Visitors"], ["customers", "Readers"], ["search", "Searches"], ["stock", "Stock"]];
const num = (n: number) => Math.round(n).toLocaleString("en-CA");
const pct = (n: number) => `${n.toFixed(1)}%`;
/** "▲ 3 more" without its arrow: the words already say which way. */
const moved = (now: number, was: number, kind: "count" | "money" | "percent") => deltaWords(now, was, kind, cad0).text.replace(/^[▲▼] /, "");
const METRIC: Record<"revenue" | "orders" | "visitors" | "conversion" | "units" | "aov", { t: string; say: (n: number) => string; kind: "count" | "money" | "percent" }> = {
  revenue: { t: "Money in", say: cad0, kind: "money" }, orders: { t: "Orders", say: (n) => many(n, "order"), kind: "count" }, units: { t: "Books sold", say: (n) => many(n, "book"), kind: "count" },
  aov: { t: "Each order", say: cad, kind: "money" }, visitors: { t: "Visitors", say: (n) => many(n, "visitor"), kind: "count" }, conversion: { t: "Of them buy", say: pct, kind: "percent" },
};
type Metric = keyof typeof METRIC;
const Top = ({ title = "Numbers", right }: { title?: string; right?: React.ReactNode }) => <PageTop title={title} right={right} />;

export function Numbers({ arg }: { arg: string }) {
  const ph = usePh(), o = useOverview({}), asked = tabFromHash(`#overview/${arg}`)?.band;
  const [board, setBoard] = useState<Board>(asked && asked !== "all" ? asked : "today");
  const more = () => ph.openSheet({ title: "Numbers", node: <InSheet><List>
    {o.periods && <Row lo icon="send" t="Save these sales as a spreadsheet" onClick={() => ph.closeSheet(o.downloadReport)} />}
    <Row lo icon="history" t="Read them again" next={false} onClick={() => ph.closeSheet(() => { o.refresh(); ph.toast("Reading them again"); })} />
    <Row lo icon="grid" t="The whole board" d="Every number, as on a computer" onClick={() => ph.go(full("overview"))} />
    <Row lo icon="sliders" t="Where the numbers come from" onClick={() => ph.go("#settings/general/visitors")} />
  </List></InSheet> });
  const range = o.range, picked = [...PERIOD_BUTTONS.map((p) => ({ id: p.id, label: p.title })), ...MORE_PERIODS].find((p) => p.id === o.preset);
  const period = o.preset === "custom" && range.preset === "custom" ? range.phrase : picked?.label || range.phrase;
  return (
    <Screen top={<Top right={<Round n="dots" label="More for numbers" onClick={more} />} />}>
      <Chips label="Which numbers" value={board} onChange={setBoard} items={BOARDS} />
      <div className="tools"><Btn s w icon="cal" onClick={() => periodSheet(ph, o)}>{period}</Btn></div>
      {board === "today" ? <Today o={o} /> : board === "sales" ? <Money o={o} /> : board === "titles" ? <Books o={o} /> : board === "traffic" ? <Visitors o={o} /> : board === "customers" ? <Readers o={o} /> : board === "search" ? <Searches o={o} /> : <Shelf o={o} />}
      {o.ownOrderCount > 0 && <p className="quiet">{o.ownOrderCount === 1 ? "1 order you placed yourself is" : `${o.ownOrderCount} orders you placed yourself are`} left out.</p>}
    </Screen>
  );
}

function periodSheet(ph: PhoneApp, o: O) { ph.openSheet({ title: "Which days", node: <Period o={o} /> }); }
function Period({ o }: { o: O }) {
  const ph = usePh(), [own, setOwn] = useState(o.preset === "custom"), [v, setV] = useState<Record<string, string>>({ from: o.custom.from, to: o.custom.to || shopDayKey(Date.now()) });
  const pick = (id: Preset) => { if (id === "custom") { setOwn(true); return; } o.setPreset(id); ph.closeSheet(); };
  const good = !!v.from && !!v.to && v.from <= v.to;
  return (
    <InSheet foot={own ? <Btn k full disabled={!good} onClick={() => { o.setCustom({ from: v.from, to: v.to }); o.setPreset("custom"); ph.closeSheet(); }}>Use these days</Btn> : undefined}>
      {own ? <Fields v={v} set={(k, x) => setV((s) => ({ ...s, [k]: x }))} fields={[{ id: "from", label: "From", kind: "date" }, { id: "to", label: "To", kind: "date" }]} /> : <>
        <List>{[...PERIOD_BUTTONS.map((p) => ({ id: p.id, t: p.title })), ...MORE_PERIODS.map((p) => ({ id: p.id, t: p.label }))].map((p) => <Row key={p.id} lo t={p.t} end={o.preset === p.id ? <Ic n="check" /> : undefined} next={false} pressed={o.preset === p.id} onClick={() => pick(p.id)} />)}</List>
        <Sec title="Compare with" />
        <List>{COMPARE.map((c) => <Row key={c.id} lo t={c.label} end={o.compareMode === c.id ? <Ic n="check" /> : undefined} next={false} pressed={o.compareMode === c.id} onClick={() => { o.setCompareMode(c.id); ph.closeSheet(); }} />)}</List>
      </>}
    </InSheet>
  );
}

/** One figure over the chosen days, with the days before as an outline. */
function Trend({ o, metric }: { o: O; metric: Metric }) {
  const { paid, visitsOn, visitsSince } = o.pagesInput, m = METRIC[metric];
  const points = useMemo(() => { if (!paid) return null; const { range, grain } = chartRange(o.range); return trendPoints(pageSeries(paid, o.range, visitsOn), metric as ChartMetric, grain, visitsSince, range.startKey); }, [paid, o.range, visitsOn, visitsSince, metric]);
  if (!points) return o.allOrders.error ? null : <Waiting label="Counting" />;
  const ends = points.length > 8 ? [0, points.length - 1] : points.map((_, i) => i), additive = metric !== "aov" && metric !== "conversion", best = trendStats(points, additive).best;
  return <Chart title={m.t} rest={best ? `Best: ${best.label}, ${m.say(best.value)}` : undefined} bars={points.map((p, i) => ({ n: p.cur || 0, was: p.prev, label: ends.includes(i) ? p.label : "", tip: `${p.label}: ${p.cur === null ? "not counted" : m.say(p.cur)}` }))} />;
}
const Down = ({ o, what = "Your orders" }: { o: O; what?: string }) => <Failed what={what} retry={o.refresh} />;
/** What a sheet of long bars looks like. */
const bars = (ph: PhoneApp, title: string, rows: Meter[], note?: string) => ph.openSheet({ title, node: <InSheet>{note && <p className="sm2">{note}</p>}<Meters rows={rows} /></InSheet> });

function Today({ o }: { o: O }) {
  const ph = usePh(), [metric, setMetric] = useState<Metric>("revenue"), { cur, prev, visitors, sources } = o.pagesInput;
  if (o.allOrders.error) return <Down o={o} />;
  const buys = cur && prev && visitors ? visitorsWhoBuy(visitors, cur, prev) : null, conv = buys ? [buys.cur, buys.prev] : null, wait = o.trafficFailed ? "None" : "…";
  const now: Partial<Record<Metric, [number, number]>> = { ...(cur && prev ? { revenue: [cur.net, prev.net], orders: [cur.orders, prev.orders] } : {}), ...(visitors ? { visitors: [visitors.cur, visitors.prev] } : {}), ...(conv ? { conversion: [conv[0], conv[1]] } : {}) };
  const pair = now[metric], best = o.titleRows.filter((t) => t.units > 0).slice(0, 3);
  return <>
    <Trend o={o} metric={metric} />
    <p className="sm2 under-bars">{pair ? `${moved(pair[0], pair[1], METRIC[metric].kind)}${pair[0] === pair[1] ? "" : ` than ${o.range.before}`}` : "Counting"}</p>
    <Nums items={[[cur ? cad0(cur.net) : "…", "came in", () => setMetric("revenue"), metric === "revenue"], [cur ? num(cur.orders) : "…", cur?.orders === 1 ? "order" : "orders", () => setMetric("orders"), metric === "orders"], [visitors ? num(visitors.cur) : wait, "visitors", () => setMetric("visitors"), metric === "visitors"], [conv ? pct(conv[0]) : wait, "of them buy", () => setMetric("conversion"), metric === "conversion"]]} />
    {o.story && <Card cls="tint"><h2>{o.story.headline}</h2><p className="sm2">{o.story.dek}</p></Card>}
    {o.insights?.pace && o.insights.pace.soFar > 0 && <Say icon="chart">{cad0(o.insights.pace.soFar)} so far this month. At this pace it ends near <b>{cad0(o.insights.pace.projected)}</b>.</Say>}
    {!!o.changes?.length && <><Sec title="What changed" /><List>{o.changes.slice(0, 5).map((c) => <Row key={c.id} wrap t={c.title} d={c.detail} end={c.delta ? <span className={c.tone === "warn" || c.tone === "down" ? "warn" : undefined}>{c.delta}</span> : undefined} />)}</List></>}
    {best.length > 0 && <><Sec title="Selling best" /><List>{best.map((t) => <BookRow key={t.id} o={o} id={t.id} title={t.title} end={t.units} onClick={() => bookSheet(ph, o, t)} />)}</List></>}
    {!!sources?.length && <><Sec title="Where they come from" /><Meters rows={sources.map((x) => ({ t: x.name, n: x.value }))} /></>}
  </>;
}

const BookRow = ({ o, id, title, d, end, onClick }: { o: O; id: string; title: string; d?: string; end?: React.ReactNode; onClick: () => void }) => { const b = o.books.find((x: any) => x.id === id); return <Row pic={<Pic c="th" src={coverOf(b, 160)} name={title} />} t={title} d={d ?? (bookAuthor(b) || undefined)} end={end} onClick={onClick} />; };

function Money({ o }: { o: O }) {
  const ph = usePh(), { cur, prev } = o.pagesInput, [metric, setMetric] = useState<Metric>("revenue");
  if (o.allOrders.error) return <Down o={o} />;
  if (!cur || !prev) return <Waiting label="Counting" />;
  const t = takings(cur), p = o.profit, orders = o.recentOrders;
  return <>
    <Big title={cad0(cur.net)} sub={`came in, ${moved(cur.net, prev.net, "money").replace(/^Same as before$/, "the same as")}${cur.net === prev.net ? "" : " than"} ${o.range.before}`} />
    <Trend o={o} metric={metric} />
    <Nums items={[[cad0(cur.net), "came in", () => setMetric("revenue"), metric === "revenue"], [num(cur.units), "books sold", () => setMetric("units"), metric === "units"], [cad(cur.aov), "each order", () => setMetric("aov"), metric === "aov"]]} />
    <Sec title="What it's made of" />
    <Card><KV rows={[["Books", cad(t.books)], ["Postage", cad(t.shipping)], ["Tax", cad(t.tax)], ["Codes", t.codes ? `−${cad(t.codes)}` : "None"], ["Given back", t.refunds ? `−${cad(t.refunds)}` : "None"]]} total={["Came in", cad(t.net)]} /></Card>
    {p && (p.costedUnits > 0 ? <Say icon="cash"><b>{cad0(p.profit)}</b> is profit{p.margin === null ? "" : `, ${Math.round(p.margin)}%`}. Costs are known for {Math.round(p.coverage)}% of the copies sold.</Say> : <List><Row icon="cash" wrap t="See your profit too" d="Add what a copy costs you, in Stock" onClick={() => ph.go("#inventory")} /></List>)}
    {orders.length > 0 && <><Sec title="Newest orders" action="All" onAction={() => ph.go("#orders")} /><List>{orders.map((x: any) => <Row key={x.id} pic={<Who name={nameOf(x)} />} t={nameOf(x)} d={`${dayWords(x.createdAt)}, ${names((x.items || []).map((i: any) => String(i?.title || ""))) || "no books"}`} end={cad(x.total)} onClick={() => ph.go(orderAt(x.id))} />)}</List></>}
    {(() => { const c = topCountries(o.periods?.current || [], 6); return c.length > 1 ? <><Sec title="Where they live" /><Meters rows={c.map((x) => ({ t: x.country, n: x.revenue, end: cad0(x.revenue), d: many(x.orders, "order") }))} /></> : null; })()}
  </>;
}

type Title = O["titleRows"][number];
function bookSheet(ph: PhoneApp, o: O, t: Title) {
  const rows: Array<[string, React.ReactNode]> = [["Sold", `${t.units}, ${cad0(t.revenue)}`], [`In ${o.range.before}`, `${t.prevUnits}, ${cad0(t.prevRevenue)}`], ...(t.views === null ? [] : [["Looked at", many(t.views, "time")] as [string, string]]), ...(t.adds === null ? [] : [["Put in a bag", many(t.adds, "time")] as [string, string]]),
    ...(t.viewToSale === null ? [] : [["Of 100 who look", `${t.viewToSale.toFixed(1)} buy`] as [string, string]]), ...(t.profit === null ? [] : [["Profit", `${cad0(t.profit)}${t.margin === null ? "" : `, ${Math.round(t.margin)}%`}`] as [string, string]]), ...(t.stock === null ? [] : [["Left", many(t.stock, "copy", "copies")] as [string, string]])];
  ph.openSheet({ title: t.title, node: <InSheet foot={<Btn k full onClick={() => ph.go(bookAt(t.id))}>See the book</Btn>}><KV rows={rows} /></InSheet> });
}
function Books({ o }: { o: O }) {
  const ph = usePh(), [by, setBy] = useState<"sold" | "money" | "looked" | "none">("sold");
  if (o.allOrders.error) return <Down o={o} />;
  if (!o.insights || !o.stock.books) return o.stock.error ? <Down o={o} what="Your books" /> : <Waiting label="Counting" />;
  const rows = o.titleRows.filter((t) => (by === "none" ? t.stock === 0 : by === "looked" ? !!t.views : t.units > 0 || t.prevUnits > 0)).sort((a, b) => (by === "money" ? b.revenue - a.revenue : by === "looked" ? (b.views || 0) - (a.views || 0) : b.units - a.units));
  const resting = o.insights.dormant;
  return <>
    <Chips label="Sort by" value={by} onChange={setBy} items={[["sold", "Most sold"], ["money", "Most money"], ...(o.viewsRecorded ? [["looked", "Most looked at"] as ["looked", string]] : []), ["none", "None left"]]} />
    {rows.length ? <List>{rows.slice(0, 60).map((t) => <BookRow key={t.id} o={o} id={t.id} title={t.title} d={by === "looked" ? `${many(t.units, "copy", "copies")} sold` : by === "money" ? `${many(t.units, "copy", "copies")}` : t.units === t.prevUnits ? "Same as before" : `${moved(t.units, t.prevUnits, "count")} than before`}
      end={by === "money" ? cad0(t.revenue) : by === "looked" ? num(t.views || 0) : by === "none" ? <span className="bad">None left</span> : t.units} onClick={() => bookSheet(ph, o, t)} />)}</List> : <Clear title={by === "none" ? "Nothing is sold out" : "No book sold in these days"} />}
    {resting.length > 0 && <><Sec title="Not sold in three months" /><List>{resting.map((t) => <BookRow key={t.id} o={o} id={t.id} title={t.title} d={`${many(t.stock, "copy", "copies")} here`} onClick={() => ph.go(bookAt(t.id))} />)}</List></>}
  </>;
}

function Visitors({ o }: { o: O }) {
  const ph = usePh(), { visitors, funnel, sources, cur } = o.pagesInput, ga = o.gaReport as any, books = o.books;
  const live = useMemo(() => (ga ? livePagesOf(ga) : null), [ga]), read = useMemo(() => (ga ? pageTimeRows(ga, books) : null), [ga, books]), did = useMemo(() => actionRows(ga, o.dailyCurrent, o.dailyPrevious), [ga, o.dailyCurrent, o.dailyPrevious]), out = useMemo(() => (ga ? outboundRows(ga) : null), [ga]), mix = useMemo(() => (ga ? visitorMix(ga) : null), [ga]);
  if (!visitors) return o.trafficFailed && o.ga.status !== "loading" ? <Failed what="Your visits" retry={o.loadDaily} /> : <Waiting label="Counting visits" />;
  const here = ga?.activeNow as number | null | undefined, all = sourceRows({ gaSources: ga && o.traffic?.source === "google" ? ga.sources : null, shopSources: sumMap(o.dailyCurrent, "sources") }, 30);
  const steps: Meter[] | null = funnel && cur ? [["Came by", visitors.cur], ["Opened a book", funnel.view], ["Put one in the bag", funnel.add_to_cart], ["Started to pay", funnel.checkout_start], ["Bought", cur.webOrders]].map(([t, n]) => ({ t: t as string, n: n as number, end: num(n as number) })) : null;
  const plain = (rows: any[], key: string): Meter[] => rows.map((r) => ({ t: String(r[key] || "Other").replace(/^\w/, (c) => c.toUpperCase()), n: Number(r.activeUsers ?? r.sessions) || 0 })).filter((r) => r.n > 0);
  const places = ga ? plain(ga.countries || [], "country") : [], kinds = ga ? plain(ga.devices || [], "deviceCategory") : [];
  const more: Array<{ t: string; d?: string; icon: "eye" | "books" | "spark" | "link" | "people" | "globe" | "phone"; run: () => void }> = [
    ...(live?.length ? [{ t: "On these pages now", d: many(live.reduce((n, x) => n + x.people, 0), "person", "people"), icon: "eye" as const, run: () => bars(ph, "On these pages now", live.map((x) => ({ t: x.label, n: x.people }))) }] : []),
    ...(read?.rows.length ? [{ t: "What they read", d: read.rows[0].label, icon: "books" as const, run: () => bars(ph, "What they read", read.rows.slice(0, 20).map((x) => ({ t: x.label, n: x.seconds, end: x.seconds >= 60 ? `${Math.floor(x.seconds / 60)} min ${Math.round(x.seconds % 60)} s` : `${Math.round(x.seconds)} s`, d: many(x.views, "view") })), "How long people stay on each page.") }] : []),
    ...(did?.rows.length ? [{ t: "What they do", d: did.rows[0].label, icon: "spark" as const, run: () => bars(ph, "What they do", did.rows.map((x) => ({ t: x.label, n: x.people, end: num(x.people) })), "How many people did each.") }] : []),
    ...(mix ? [{ t: "New or back again", d: `${num(mix.current.returning)} came back`, icon: "people" as const, run: () => bars(ph, "New or back again", [{ t: "New", n: mix.current.newVisitors }, { t: "Back again", n: mix.current.returning }]) }] : []),
    ...(places.length ? [{ t: "Where they live", d: places[0].t, icon: "globe" as const, run: () => bars(ph, "Where they live", places.slice(0, 20)) }] : []),
    ...(kinds.length ? [{ t: "Phone or computer", d: kinds[0].t, icon: "phone" as const, run: () => bars(ph, "Phone or computer", kinds) }] : []),
    ...(out?.length ? [{ t: "Links that lead away", d: out[0].label, icon: "link" as const, run: () => bars(ph, "Links that lead away", out.slice(0, 20).map((x) => ({ t: x.label, n: x.clicks, d: x.domain }))) }] : []),
  ];
  return <>
    <Big title={num(visitors.cur)} sub={`visitors, ${moved(visitors.cur, visitors.prev, "count").replace(/^S/, "s")}${visitors.cur === visitors.prev ? "" : ` than ${o.range.before}`}${typeof here === "number" ? `. ${here === 0 ? "Nobody is" : here === 1 ? "1 is" : `${here} are`} here now` : ""}`} />
    <Trend o={o} metric="visitors" />
    {steps && <><Sec title="From looking to buying" /><Meters rows={steps} /></>}
    {all.length > 0 && <><Sec title="Where they come from" action={all.length > 4 ? "All" : undefined} onAction={() => bars(ph, "Where they come from", all.map((x) => ({ t: x.name, n: x.value })))} /><Meters rows={(sources || all).slice(0, 4).map((x) => ({ t: x.name, n: x.value }))} /></>}
    {more.length > 0 && <><Sec title="More" /><List>{more.map((x) => <Row key={x.t} lo icon={x.icon} t={x.t} d={x.d} onClick={x.run} />)}</List></>}
    <Sec title="Can I trust these?" />
    <Card><KV rows={o.pagesInput.trust.rows.map((r): [string, string] => [r.label, r.value])} total={["In short", o.pagesInput.trust.chip]} /></Card>
    {o.pagesInput.trust.note && <Say icon="help" tone={o.pagesInput.trust.tone === "amber" ? "hot" : undefined}>{o.pagesInput.trust.note}</Say>}
    <List><Row lo icon="sliders" t="Leave your own visits out" onClick={() => ph.go("#settings/general/visitors")} /></List>
  </>;
}

function Readers({ o }: { o: O }) {
  const ph = usePh(), { people, paid, current } = o.pagesInput, { carts, retry } = useSavedCarts();
  const customers = useMemo(() => (paid ? buildCustomers(paid) : null), [paid]), stats = useMemo(() => (customers ? customerStats(customers) : null), [customers]), timing = useMemo(() => (paid ? repeatTiming(paid) : null), [paid]);
  const split = useMemo(() => (paid && current ? newVsReturningRevenue(paid, current, people.startKey) : null), [paid, current, people.startKey]);
  const bags = useMemo(() => (carts.rows && people.startMs ? cartRecovery(carts.rows, people.startMs) : null), [carts.rows, people.startMs]), left = useMemo(() => (carts.rows && people.startMs ? cartRows(carts.rows, people.startMs, paid || []).filter((c) => !c.recovered) : []), [carts.rows, people.startMs, paid]);
  const weeks = useMemo(() => (people.newsletter ? newsletterWeeks(people.newsletter.subscribers, people.newsletter.pending) : null), [people.newsletter]);
  if (o.allOrders.error) return <Down o={o} />;
  if (!customers || !stats || !split || !people.mix) return <Waiting label="Counting" />;
  const top = customers.filter((c) => c.totalSpent > 0).sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 6), waiting = (weeks || []).reduce((n, w) => n + w.waiting, 0);
  const seeBags = () => ph.openSheet({ title: "Bags left behind", node: <InSheet><List>{left.slice(0, 30).map((c) => <Row key={c.id || c.email} pic={<Who name={c.name || c.email} />} t={c.name || c.email} d={c.books.map((b) => b.title).join(", ")} end={cad0(c.value)} href={c.email ? `mailto:${c.email}` : undefined} />)}</List></InSheet> });
  return <>
    <Big title={`${Math.round(people.mix.returningRate)}%`} sub={`of buyers came back. ${people.mix.returning} did, ${people.mix.fresh} ${people.mix.fresh === 1 ? "is" : "are"} new`} />
    {split.returning + split.fresh > 0 && <Meters of={split.returning + split.fresh} rows={[{ t: "Spent by people who came back", n: split.returning, end: cad0(split.returning) }, { t: "Spent by new people", n: split.fresh, end: cad0(split.fresh) }]} />}
    <div className="gap" />
    <Nums items={[[`${Math.round(stats.repeatRate * 100)}%`, "ever bought again"], [cad0(stats.avgLtv), "each, all time"], ...(timing?.medianDays == null ? [] : [[many(timing.medianDays, "day"), "until the next one"] as [string, string]])]} />
    {top.length > 0 && <><Sec title="Your best readers" action="All" onAction={() => ph.go("#customers")} /><List>{top.map((c) => <Row key={c.key} pic={<Who name={c.name || c.email} />} t={c.name || c.email} d={[SEGMENT_LABELS[c.segment], c.city || c.country, many(c.orderCount, "order")].filter(Boolean).join(", ")} end={cad0(c.totalSpent)} onClick={c.email ? () => ph.go(at("reader", c.email)) : undefined} />)}</List></>}
    <Sec title="Bags left behind" />
    {carts.error ? <Failed what="The bags" retry={retry} /> : !bags ? <Waiting /> : !bags.total ? <p className="quiet">Nobody left a bag in these days.</p> : <List><Row icon="bag" t={`${cad0(bags.openValue)} in ${many(bags.total - bags.recovered, "bag")}`} d={bags.recovered ? `${bags.recovered} came back and bought` : "None came back yet"} onClick={left.length ? seeBags : undefined} /></List>}
    <Sec title="Newsletter" />
    {people.audienceFailed && !weeks ? <Down o={o} what="Sign-ups" /> : !weeks || !people.subs ? <Waiting /> : <Chart title={many(people.subs.total, "reader")} rest={`${people.subs.added} new`} bars={weeks.map((w, i) => ({ n: w.confirmed + w.waiting, label: i === 0 || i === weeks.length - 1 ? w.label : "", tip: `${w.label}: ${w.confirmed} joined${w.waiting ? `, ${w.waiting} still to confirm` : ""}` }))} sub={waiting > 0 ? <p className="sm2">{waiting} still to confirm by email</p> : undefined} />}
    {people.reviews && <><Sec title="Reviews" /><List><Row icon="star" t={people.reviews.average === null ? "None yet" : `${people.reviews.average.toFixed(1)} out of 5`} d={people.reviews.approved ? `From ${many(people.reviews.approved, "review")}` : undefined} end={people.reviews.pending ? <Pill tone="a">{people.reviews.pending} to read</Pill> : undefined} onClick={() => ph.go("#reviews")} /></List></>}
  </>;
}

const DEVICE = { phone: "Phones", computer: "Computers" } as const;
function Searches({ o }: { o: O }) {
  const ph = usePh(), { daily, dailyAll, failed } = o.pagesInput.search;
  const found = useMemo(() => (daily ? rankMap(sumMap(daily, "searches"), 20) : []), [daily]), none = useMemo(() => (daily ? rankMap(sumMap(daily, "noResults"), 20) : []), [daily]), speed = useMemo(() => (daily ? pageSpeedSummary(daily) : null), [daily]);
  if (failed) return <Failed what="The searches" retry={o.loadDaily} />;
  if (!daily) return <Waiting label="Counting searches" />;
  const counted = !!(recordedSince(dailyAll, "searches") || recordedSince(dailyAll, "noResults"));
  return <>
    <Sec title="They looked for" />
    {found.length ? <Meters rows={found.slice(0, 8).map((x) => ({ t: x.key, n: x.count }))} /> : <p className="quiet">{counted ? "No searches in these days." : "Not counted yet. Searches on your site show here."}</p>}
    {none.length > 0 && <><Sec title="And didn't find" /><Meters rows={none.slice(0, 8).map((x) => ({ t: x.key, n: x.count }))} /><p className="quiet">Add the words to a book that fits, or take them as ideas.</p></>}
    {speed?.recorded && <><Sec title="How fast your site is" /><List>{speed.devices.filter((d) => d.visits > 0).map((d) => { const v = speedVerdict(d); return <Row key={d.device} icon={d.device === "phone" ? "phone" : "globe"} t={DEVICE[d.device]} d={many(d.visits, "visit") + " measured"} end={v ? <Pill tone={v === "fast" ? "m" : "a"}>{v === "fast" ? "Fast" : "Could be faster"}</Pill> : undefined}
      onClick={() => bars(ph, DEVICE[d.device], (["lcp", "inp", "cls"] as const).map((k) => ({ t: VITAL_WORDS[k].name, n: d[k].goodShare ?? 0, end: d[k].goodShare === null ? "Not measured" : `${Math.round(d[k].goodShare!)}%`, d: VITAL_WORDS[k].plain.replace(/^\w/, (c) => c.toUpperCase()) })), `How many visits were good. Google asks for ${PASS_SHARE}%.`)} />; })}</List></>}
    <List><Row icon="search" t="How people find you on Google" onClick={() => ph.go("#seo")} /></List>
  </>;
}

function Shelf({ o }: { o: O }) {
  const ph = usePh(), { books, lowAt } = o.pagesInput, lines = useMemo(() => (books ? runningOut(stockLines(books, lowAt)) : null), [books, lowAt]);
  if (o.stock.error) return <Down o={o} what="Your books" />;
  if (!lines) return <Waiting label="Counting" />;
  const c = stockCounts(lines), shelf = o.insights?.shelf, short = lines.filter((l) => l.state !== "healthy").slice(0, 20);
  return <>
    <Nums items={[[c.soldOut, "none left"], [c.low, "low"], [c.healthy, "fine"]]} />
    {short.length ? <List>{short.map((l) => <BookRow key={l.key} o={o} id={l.bookId} title={l.label.split(" · ")[0]} d={l.label.split(" · ").slice(1).join(", ")} end={l.stock ? <span className="warn">{l.stock} left</span> : <span className="bad">None left</span>} onClick={() => ph.go(at("stock-one", rowKey(l.bookId, l.key.slice(l.bookId.length + 1))))} />)}</List> : <Clear title="Nothing is running out" />}
    {!!o.insights?.reprint.length && <><Sec title="Going fast" /><List>{o.insights.reprint.slice(0, 8).map((t) => <BookRow key={t.id} o={o} id={t.id} title={t.title} d={t.coverDays == null ? "" : !t.stock ? "None left" : `About ${many(Math.max(0, t.coverDays), "day")} left at this pace`} end={t.stock} onClick={() => ph.go(bookAt(t.id))} />)}</List></>}
    <List><Row icon="tally" t="Every book's stock" d={shelf ? `${many(shelf.units, "copy", "copies")}, ${cad0(shelf.value)}` : undefined} onClick={() => ph.go("#inventory")} /></List>
  </>;
}
