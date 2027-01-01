// Visitors, a page of sub tabs (the owner's concept of 1 January 2027): Summary, Where from and Buying. It draws the
// figures visitorsPage.ts works out; the phone's version is phone/VisitorsNumbers.tsx.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Drawer } from "../riso/components";
import type { Ga4Report } from "../googleAnalytics";
import { CoverBlock, Failed, Wait } from "./OverviewPageParts";
import { OrdersDrill } from "./OverviewDrill";
import type { PagesInput } from "./OverviewPages";
import { liveNow, type SalesNote } from "./overviewNewLive";
import { followPage } from "./overviewNavigation";
import { readNotes } from "./overviewNotesStore";
import { chartRange, niceTicks, pageSeries, trendPoints } from "./overviewPages";
import type { Order } from "./overviewInsights";
import type { CompareMode } from "./overviewRange";
import { sharedLoad } from "./overviewShared";
import type { Daily } from "./overviewTraffic";
import { VISITOR_VIEWS, type VisitorView } from "./overviewTabs";
import { livePagesOf } from "./overviewVisitors";
import { shopMoves } from "./shopMoves";
import {
  boughtWords, buyingSteps, cameWords, checkoutTrouble, deliveryPutOff, dollars, firstAndLast, firstThenLast, notesPerBar, openedBooks, sourcePlaces, stepChoices, topPages, worthDoing,
  type DoGo, type SourcePlace, type StepsFilter, type WorthDoing,
} from "./visitorsPage";

/** What only this page needs, beside the figures every page shares. */
export interface VisitorsExtra {
  report: Ga4Report | null; shopSources: Record<string, number>;
  daily: Daily[]; dailyAll: Daily[]; allOrders: Order[] | null;
  titles: Array<{ id: string; title: string; views: number | null; adds: number | null; units: number }>;
  setCompare: (mode: CompareMode) => void;
}

const count = (n: number) => n.toLocaleString("en-CA");
const plural = (n: number, one: string, more = `${one}s`) => `${count(n)} ${n === 1 ? one : more}`;

/** Everything the three tabs (and the phone) read, worked out once. */
export function useVisitors(input: PagesInput) {
  const x = input.visits, { report, shopSources, daily, dailyAll, allOrders, titles } = x, { current, paid, books, range, trust } = input;
  const fromGoogle = input.trafficSource === "google" ? report : null;
  const places = useMemo(() => (current && input.sources ? sourcePlaces({ report: fromGoogle, shopSources, orders: current, books }) : null), [current, input.sources, fromGoogle, shopSources, books]);
  const trouble = useMemo(() => (allOrders && paid && !input.trafficFailed ? checkoutTrouble(daily, dailyAll, allOrders, paid, range) : null), [allOrders, paid, input.trafficFailed, daily, dailyAll, range]);
  const delivery = useMemo(() => deliveryPutOff(daily, dailyAll), [daily, dailyAll]);
  const opened = useMemo(() => openedBooks(titles), [titles]);
  const doing = useMemo(() => (places && current ? worthDoing({ trust, places, trouble, delivery, report: fromGoogle, orders: current, titles }) : null), [trust, places, trouble, delivery, fromGoogle, current, titles]);
  const first = useMemo(() => (current ? firstAndLast(current) : null), [current]);
  const choices = useMemo(() => stepChoices(fromGoogle), [fromGoogle]);
  const steps = (filter: StepsFilter) => (input.visitors && input.funnel && current ? buyingSteps({ filter, report: fromGoogle, orders: current, visitors: input.visitors.cur, funnel: input.funnel }) : null);
  const moves = useMemo(() => shopMoves(fromGoogle, books), [fromGoogle, books]);
  return { places, trouble, delivery, opened, doing, first, choices, steps, moves, report: fromGoogle };
}
type Facts = ReturnType<typeof useVisitors>;
/** The notes already on the sales chart ("Newsletter", "Book fair"). A failed read only leaves the marks out. */
export function useNotes(): SalesNote[] {
  const [notes, setNotes] = useState<SalesNote[]>([]);
  useEffect(() => { let on = true; sharedLoad("overviewNotes", readNotes).then(rows => { if (on) setNotes(rows); }).catch(() => { /* no marks */ }); return () => { on = false; }; }, []);
  return notes;
}
/** Visitors for each bar of the chart, with the same days before. */
export function useCameBars(input: PagesInput, notes: SalesNote[]) {
  const { paid, range, visitsOn, visitsSince } = input;
  return useMemo(() => {
    if (!paid || !visitsOn) return null;
    const { range: shown, grain } = chartRange(range), buckets = pageSeries(paid, range, visitsOn);
    const marks = notesPerBar(buckets.map(b => b.date), shown.endKey, notes);
    return trendPoints(buckets, "visitors", grain, visitsSince, shown.startKey).map((p, i) => ({ ...p, notes: marks[i] }));
  }, [paid, range, visitsOn, visitsSince, notes]);
}
type Bars = NonNullable<ReturnType<typeof useCameBars>>;
type Behind = { title: string; orders: Order[]; extra?: (o: Order) => string | undefined; note?: string };

function CameChart({ bars, before }: { bars: Bars; before: string }) {
  const [at, setAt] = useState<number | null>(null), box = useRef<HTMLDivElement>(null), n = bars.length;
  const top = niceTicks(Math.max(1, ...bars.flatMap(b => [b.cur || 0, b.prev || 0]))).at(-1) || 1;
  const pick = (e: PointerEvent<HTMLDivElement>) => { const r = box.current?.getBoundingClientRect(); if (r?.width && n) setAt(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))); };
  const key = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (e.key === "Escape") setAt(null);
    if (!step) return;
    e.preventDefault(); setAt(i => Math.max(0, Math.min(n - 1, (i ?? (step > 0 ? -1 : n)) + step)));
  };
  const b = at === null ? null : bars[at], marked = bars.some(x => x.notes.length);
  const said = b ? `${b.label}: ${b.cur === null ? "not counted yet" : plural(b.cur, "person", "people")}${b.prev === null ? "" : `, ${count(b.prev)} before`}${b.notes.length ? `. ${b.notes.join(", ")}` : ""}` : marked ? "Dark: a day with one of your notes" : "";
  return (
    <div className="ovv-chart">
      <div className="ovv-bars" ref={box} role="img" tabIndex={0} aria-label="People each day. Use the arrow keys to read each bar." onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onKeyDown={key}>
        {bars.map((x, i) => <span key={i} data-on={i === at || undefined}><i data-note={x.notes.length > 0 || undefined} style={{ height: `${((x.cur || 0) / top) * 100}%` }} />{x.prev !== null && <u style={{ bottom: `${(x.prev / top) * 100}%` }} />}</span>)}
      </div>
      <div className="ovv-chart-foot"><span>{bars[0]?.label}</span><span aria-live="polite">{said}</span><span>{n > 1 ? bars[n - 1].label : ""}</span></div>
      <div className="ovv-key"><i aria-hidden="true" />{before.replace(/^\w/, c => c.toUpperCase())}</div>
    </div>
  );
}

const Head = ({ title, children }: { title: string; children?: ReactNode }) => <div className="ovp-card-head"><h2 className="ovp-h2">{title}</h2>{children}</div>;
const Go = ({ children, onClick }: { children: ReactNode; onClick: () => void }) => <button type="button" className="ovv-go" onClick={onClick}>{children}</button>;
/** A named bar: what it is, its figures, and how long it is beside the longest. */
function Line({ name, figures, part, tint = "sky", badge, onClick, on }: { name: ReactNode; figures: ReactNode; part: number; tint?: string; badge?: string | null; onClick?: () => void; on?: boolean }) {
  const inside = <><span className="ovv-line-name">{name}{badge && <em>{badge}</em>}</span><span className="ovv-line-figures">{figures}</span><span className="ovv-track"><i data-tint={tint} style={{ width: `${part > 0 ? Math.max(1.5, Math.min(100, part * 100)) : 0}%` }} /></span></>;
  return <li>{onClick ? <button type="button" className="ovv-line" aria-pressed={on} onClick={onClick}>{inside}</button> : <div className="ovv-line">{inside}</div>}</li>;
}

function Places({ places, on, onPick }: { places: SourcePlace[]; on?: string; onPick: (key: string) => void }) {
  const most = Math.max(1, ...places.map(p => p.came));
  return <ul className="ovv-lines">{places.map(p => <Line key={p.key} name={p.name} part={p.came / most} tint={p.tint} on={on === undefined ? undefined : on === p.key} onClick={() => onPick(p.key)}
    figures={<><b>{count(p.came)}</b> came, {p.orders.length ? <>{p.orders.length} sold <b>{dollars(p.money)}</b></> : "none yet"}</>} />)}</ul>;
}

function Steps({ steps, onOrders }: { steps: NonNullable<ReturnType<Facts["steps"]>>; onOrders: (o: Order[]) => void }) {
  const TINT = ["sky", "sky", "apricot", "sky", "mint"], most = Math.max(1, ...steps.map(s => s.n));
  return (
    <ol className="ovv-steps">{steps.map((s, i) => (
      <li key={s.key}>
        <span className="ovv-step-name">{s.name}{s.left ? <small>{count(s.left)} left</small> : null}{s.worst && <em>Most lost here</em>}
          {s.orders?.length ? <button type="button" className="ovp-link" onClick={() => onOrders(s.orders!)}>See the {s.orders.length === 1 ? "order" : "orders"}</button> : null}<b>{count(s.n)}</b></span>
        <span className="ovv-track"><i data-tint={TINT[i]} style={{ width: `${s.n ? Math.max(1.5, (s.n / most) * 100) : 0}%` }} /></span>
      </li>
    ))}</ol>
  );
}

function OpenedBooks({ input, facts }: { input: PagesInput; facts: Facts }) {
  const byId = useMemo(() => new Map((input.books || []).map(b => [String(b.id), b])), [input.books]), rows = facts.opened, most = Math.max(1, ...rows.map(r => r.opened));
  return (
    <article className="ovp-card">
      <Head title="Books people open" />
      {input.booksFailed ? <Failed what="Books" onRetry={input.onRetry} /> : !input.books ? <Wait /> : !rows.length ? <Wait>No book pages counted in these days.</Wait> : <>
        <ul className="ovv-books">{rows.map(r => <li key={r.id}><button type="button" className="ovv-book" onClick={() => input.onEditBook?.(r.id)}>
          <CoverBlock book={byId.get(r.id)} title={r.title} size="sm" />
          <span className="ovv-line"><span className="ovv-line-name">{r.title}{r.badge && <em>{r.badge}</em>}</span>
            <span className="ovv-line-figures"><b>{count(r.opened)}</b> opened{r.bagged === null ? "" : <>, <b>{count(r.bagged)}</b> bagged</>}, <b>{r.sold}</b> sold</span>
            <span className="ovv-track"><i data-tint="lilac" style={{ width: `${(r.opened / most) * 100}%` }} />{!!r.bagged && <i data-deep="" style={{ width: `${Math.min(100, (r.bagged / most) * 100)}%` }} />}</span></span>
        </button></li>)}</ul>
        <p className="ovv-note">Light: opened the book. Dark: put it in the bag.</p>
      </>}
    </article>
  );
}

function Summary({ input, facts, go, behind, open }: { input: PagesInput; facts: Facts; go: (to: DoGo) => void; behind: (b: Behind) => void; open: (v: VisitorView) => void }) {
  const { visitors, cur, range, current, trust } = input, notes = useNotes(), bars = useCameBars(input, notes), x = input.visits;
  const live = useMemo(() => (facts.report ? livePagesOf(facts.report) : null), [facts.report]), paying = x.allOrders ? liveNow(x.allOrders, null, Date.now(), 30).checkout : 0;
  const here = facts.report?.activeNow, lastYear = range.compare === "lastYear", steps = facts.steps({ by: "all" }), sold = current?.filter(o => !o.trade?.account) || [];
  return <>
    {typeof here === "number" && (here > 0 || paying > 0) && (
      <div className="ovp-card ovv-live"><b><i aria-hidden="true" />{here === 1 ? "1 person is here now" : `${count(here)} people are here now`}</b>
        {live?.slice(0, 3).map(p => <span key={p.key}>{p.label}</span>)}{paying > 0 && <span data-tint="mint">{paying} at the checkout</span>}</div>
    )}
    <div className="ovp-row ovp-row-21">
      <article className="ovp-card ovv-came">
        {input.trafficFailed ? <Wait>Visits could not be loaded.</Wait> : !visitors ? <Wait /> : <>
          <div className="ovv-hero"><strong>{count(visitors.cur)}</strong><p>{cameWords(visitors.cur, visitors.prev, range.before)} {cur && (cur.webOrders ? <button type="button" className="ovp-link" onClick={() => behind({ title: "Who bought", orders: sold })}>{boughtWords(cur.webOrders)}</button> : boughtWords(0))}</p></div>
          {bars ? <CameChart bars={bars} before={range.before} /> : <Wait />}
          <div className="ovv-against" role="group" aria-label="Compare with">{([["previous", "The days before"], ["lastYear", "Last year"]] as const).map(([id, label]) => <button key={id} type="button" className="ovp-tab" aria-pressed={lastYear === (id === "lastYear")} onClick={() => x.setCompare(id)}>{label}</button>)}</div>
        </>}
      </article>
      <article className="ovp-card ovp-ink ovv-doing"><h2 className="ovp-h2">Worth doing</h2>
        {!facts.doing ? <Wait>{input.ordersFailed || input.trafficFailed ? "Some figures could not be loaded." : "Loading…"}</Wait> : facts.doing.length === 0 ? <p className="ovv-quiet">Nothing stands out in these days.</p>
          : <ul>{facts.doing.map((d: WorthDoing) => <li key={d.key}><strong>{d.title}</strong><span>{d.why}</span><button type="button" className="ovv-go" onClick={() => go(d.go)}>{d.button}</button></li>)}</ul>}
      </article>
    </div>
    <div className="ovp-row ovp-row-11">
      <article className="ovp-card"><Head title="Where they came from"><Go onClick={() => open("sources")}>See each one</Go></Head>
        {input.trafficFailed ? <Wait>Visits could not be loaded.</Wait> : !facts.places ? <Wait /> : !facts.places.length ? <Wait>No visits recorded in these days.</Wait> : <Places places={facts.places.slice(0, 6)} onPick={key => go({ to: "source", key })} />}</article>
      <article className="ovp-card"><Head title="From looking to buying"><Go onClick={() => open("buying")}>See each step</Go></Head>
        {input.trafficFailed ? <Wait>Visits could not be loaded.</Wait> : !steps ? <Wait /> : <Steps steps={steps} onOrders={orders => behind({ title: "Who bought", orders })} />}</article>
    </div>
    <OpenedBooks input={input} facts={facts} />
    <article className="ovp-card">
      <div className="ovp-card-head"><h2 className="ovp-h2">Can I trust these?</h2><span className="ovp-pill" data-tone={trust.tone === "mint" ? "up" : trust.tone === "amber" ? "amber" : undefined} role="status">{trust.chip}</span></div>
      <dl className="ovp-money-rows ovp-trust">{trust.rows.map(r => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>)}</dl>
      {trust.note && <p className="ovp-muted ovp-trust-note">{trust.note} {trust.fix && <a className="ovp-link" href="#settings/general/visitors">Open settings</a>}</p>}
    </article>
  </>;
}

function WhereFrom({ input, facts, picked, pick, behind }: { input: PagesInput; facts: Facts; picked: string | null; pick: (key: string) => void; behind: (b: Behind) => void }) {
  const { places, first } = facts;
  if (input.trafficFailed || input.ordersFailed) return <article className="ovp-card"><Failed what={input.trafficFailed ? "Visits" : "Orders"} onRetry={input.onRetry} /></article>;
  if (!places) return <article className="ovp-card"><Wait /></article>;
  if (!places.length) return <article className="ovp-card"><Wait>No visits recorded in these days.</Wait></article>;
  const p = places.find(x => x.key === picked) || places[0], pages = p.pages ? topPages(p.pages) : null, most = Math.max(1, ...(pages || []).map(x => x.people)), inMost = Math.max(1, ...p.inside.map(x => x.came));
  return <>
    <div className="ovp-row ovp-row-11">
      <article className="ovp-card"><Head title="Where they came from" /><Places places={places} on={p.key} onPick={pick} /></article>
      <article className="ovp-card ovv-place" aria-live="polite">
        <div><h2>{p.name}</h2><p>{p.hint}</p></div>
        <div className="ovv-trio"><div><b>{count(p.came)}</b><span>came by</span></div>
          {p.orders.length ? <button type="button" onClick={() => behind({ title: `Bought after ${p.name}`, orders: p.orders, extra: firstThenLast })}><b>{p.orders.length}</b><span>{p.orders.length === 1 ? "order" : "orders"}</span></button> : <div><b>0</b><span>orders</span></div>}
          <div><b>{dollars(p.money)}</b><span>came in</span></div></div>
        {p.foundFirst !== null && <p className="ovv-found"><b>{count(p.foundFirst)}</b> {p.foundFirst === 1 ? "person" : "people"} first found you here, however they came back.</p>}
        {p.inside.length > 0 && <><h3>Which ones</h3><ul className="ovv-lines">{p.inside.slice(0, 8).map(x => <Line key={x.name} name={x.name} figures={<b>{count(x.came)}</b>} part={x.came / inMost} tint={p.tint} />)}</ul></>}
        <h3>First page they saw</h3>
        {!pages ? <Wait>{facts.report ? "Google didn't send this part. Try again later." : "Connect Google Analytics to see this."}</Wait> : !pages.length ? <Wait>Too few visits to say.</Wait>
          : <ul className="ovv-lines">{pages.map(x => <Line key={x.label} name={x.label} figures={<b>{count(x.people)}</b>} part={x.people / most} tint={p.tint} />)}</ul>}
      </article>
    </div>
    <article className="ovp-card"><Head title="What found them, and what sold">{!!first?.changed.length && <Go onClick={() => behind({ title: "Found one way, bought another", orders: first.changed, extra: firstThenLast })}>See these orders</Go>}</Head>
      {!first ? <Wait>Each new order now remembers the first visit too. This fills in as they arrive.</Wait> : (
        <div className="ovv-table" role="table" aria-label="First and last visit">
          <div role="row"><span role="columnheader">Came from</span><span role="columnheader">Found them first</span><span role="columnheader">Brought them to buy</span></div>
          {first.rows.map(r => <div role="row" key={r.key}><b role="cell">{r.name}</b><span role="cell">{r.found || "None"}</span><span role="cell">{r.closed || "None"}</span></div>)}
        </div>
      )}</article>
  </>;
}

const DEVICES = [["", "Everyone"], ["mobile", "Phones"], ["desktop", "Computers"]] as const;
function Buying({ input, facts, filter, setFilter, behind }: { input: PagesInput; facts: Facts; filter: StepsFilter; setFilter: (f: StepsFilter) => void; behind: (b: Behind) => void }) {
  const { choices, trouble, delivery, moves } = facts, steps = facts.steps(filter), [page, setPage] = useState<string | null>(null);
  const device = filter.by === "device" ? filter.key : filter.by === "all" ? "" : null, shown = moves?.pages.slice(0, 6) || [], at = shown.find(p => p.path === page) || shown[0], links = moves && at ? followPage(moves, at.path) : null;
  const saw = Math.max(1, ...(delivery || []).map(r => r.saw));
  return <>
    <article className="ovp-card">
      <Head title="From looking to buying">{(choices.devices || choices.sources.length > 0) && <div className="ovv-pick">
        {choices.devices && <div className="ovp-tabs" role="group" aria-label="Device">{DEVICES.map(([id, label]) => <button key={id} type="button" className="ovp-tab" aria-pressed={device === id} onClick={() => setFilter(id ? { by: "device", key: id } : { by: "all" })}>{label}</button>)}</div>}
        <select className="rp-wb-select" aria-label="Only people from" value={filter.by === "source" || filter.by === "country" ? `${filter.by}:${filter.key}` : ""}
          onChange={e => { const [by, ...key] = e.target.value.split(":"); setFilter(by === "source" || by === "country" ? { by, key: key.join(":") } : { by: "all" }); }}>
          <option value="">From anywhere</option>
          {choices.sources.length > 0 && <optgroup label="Came from">{choices.sources.map(([key, name]) => <option key={key} value={`source:${key}`}>{name}</option>)}</optgroup>}
          {choices.countries.length > 0 && <optgroup label="Country">{choices.countries.map(c => <option key={c} value={`country:${c}`}>{c}</option>)}</optgroup>}
        </select></div>}</Head>
      {input.trafficFailed || input.ordersFailed ? <Failed what={input.trafficFailed ? "Visits" : "Orders"} onRetry={input.onRetry} /> : !steps ? <Wait /> : <Steps steps={steps} onOrders={orders => behind({ title: "Who bought", orders })} />}
    </article>
    <div className="ovp-row ovp-row-11">
      <article className="ovp-card" id="ovv-checkout"><Head title="Checkout trouble">{!!trouble?.unpaid.length && <Go onClick={() => behind({ title: "Started to pay, never finished", orders: trouble.unpaid, note: "One line for each shopper. Anyone who came back and paid is left out." })}>See who</Go>}</Head>
        {input.trafficFailed || input.ordersFailed ? <Failed what={input.trafficFailed ? "Visits" : "Orders"} onRetry={input.onRetry} /> : !trouble ? <Wait /> : <>
          <p className="ovv-stake"><strong>{dollars(trouble.atStake)}</strong><span>{trouble.unpaid.length ? `in ${plural(trouble.unpaid.length, "checkout")} nobody finished` : "left unpaid at the checkout"}</span></p>
          {trouble.recorded ? <dl className="ovp-money-rows ovp-trust"><div><dt>Pressed Pay with something missing</dt><dd>{count(trouble.missing)}</dd></div><div><dt>Card declined</dt><dd>{count(trouble.declined)}</dd></div><div><dt>Payment failed</dt><dd>{count(trouble.failed)}</dd></div></dl> : <Wait>Checkout problems aren't recorded yet.</Wait>}
        </>}</article>
      <article className="ovp-card" id="ovv-delivery"><Head title="Put off by delivery"><Go onClick={() => { window.location.hash = "#settings/shipping"; }}>Delivery prices</Go></Head>
        {input.trafficFailed ? <Failed what="Visits" onRetry={input.onRetry} /> : !delivery ? <Wait>Counting started on 2 January. This fills in as people reach the checkout.</Wait> : !delivery.length ? <Wait>Nobody reached the delivery price in these days.</Wait>
          : <ul className="ovv-lines">{delivery.slice(0, 7).map(r => <Line key={r.country} name={r.country} part={r.left / saw} tint="apricot" figures={<><b>{count(r.saw)}</b> saw the price, <b>{count(r.left)}</b> left</>} />)}</ul>}</article>
    </div>
    <article className="ovp-card"><Head title="Paths through the shop" />
      {!moves || !at || !links ? <Wait>{facts.report ? "Too few visits to draw a path yet." : "Connect Google Analytics to see this."}</Wait> : <>
        <div className="ovp-tabs" role="group" aria-label="Page">{shown.map(p => <button key={p.path} type="button" className="ovp-tab" aria-pressed={p.path === at.path} onClick={() => setPage(p.path)}>{p.label}</button>)}</div>
        <div className="ovv-paths">{([["Before it", links.cameFrom, "sky"], ["After it", links.wentTo, "lilac"]] as const).map(([title, rows, tint]) => <div key={title}><h3>{title}</h3>{rows.length ? <ul className="ovv-lines">{rows.slice(0, 5).map(r => <Line key={r.path} name={r.label} figures={<b>{count(r.count)}</b>} part={r.count / rows[0].count} tint={tint} />)}</ul> : <Wait>{title === "Before it" ? "They started here." : "They left from here."}</Wait>}</div>)}</div>
      </>}</article>
    <OpenedBooks input={input} facts={facts} />
  </>;
}

export function VisitorsPage({ input }: { input: PagesInput }) {
  const facts = useVisitors(input), view = input.view || "summary", open = (v: VisitorView) => input.openView?.(v);
  const [picked, setPicked] = useState<string | null>(null), [filter, setFilter] = useState<StepsFilter>({ by: "all" }), [behind, setBehind] = useState<Behind | null>(null);
  const toCard = (id: string) => requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "center" }));
  const go = (to: DoGo) => {
    if (to.to === "book") input.onEditBook?.(to.id);
    else if (to.to === "settings") window.location.hash = "#settings/general/visitors";
    else if (to.to === "source") { setPicked(to.key); open("sources"); }
    else { if (to.to === "steps") setFilter(to.device ? { by: "device", key: to.device } : { by: "all" }); open("buying"); if (to.to !== "steps") toCard(`ovv-${to.to}`); }
  };
  return <>
    <nav className="ovv-nav" aria-label="Visitors">{VISITOR_VIEWS.map(v => <button key={v.id} type="button" aria-current={view === v.id ? "page" : undefined} onClick={() => open(v.id)}>{v.label}</button>)}</nav>
    {view === "sources" ? <WhereFrom input={input} facts={facts} picked={picked} pick={setPicked} behind={setBehind} /> : view === "buying" ? <Buying input={input} facts={facts} filter={filter} setFilter={setFilter} behind={setBehind} />
      : <Summary input={input} facts={facts} go={go} behind={setBehind} open={open} />}
    <Drawer open={!!behind} onClose={() => setBehind(null)} title={behind?.title || ""} description={behind?.note}>{behind && <OrdersDrill orders={behind.orders} label={behind.title} extra={behind.extra} />}</Drawer>
  </>;
}
