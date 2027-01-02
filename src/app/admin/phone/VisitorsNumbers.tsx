// Visitors on the phone: the computer's tabs (overview/OverviewVisitorsPage), from the same figures (useVisitors).
import { useMemo, useState } from "react";
import type { Order } from "../overview/overviewInsights";
import { followPage } from "../overview/overviewNavigation";
import { VISITOR_VIEWS, type VisitorView } from "../overview/overviewTabs";
import { actionRows, outboundRows, pageTimeRows, livePagesOf, visitorMix } from "../overview/overviewVisitors";
import type { useOverview } from "../overview/useOverview";
import { useLinks, useMarks } from "../overview/useVisitorLinks";
import { useCameBars, useVisitors, type VisitorFacts } from "../overview/useVisitors";
import type { SalesNote } from "../overview/overviewNewLive";
import { boughtWords, cameWords, dollars, firstThenLast, topPages, type DoGo, type SourcePlace, type StepsFilter } from "../overview/visitorsPage";
import { VisitorTables, saveTable, useMonthReports, type TablesProps } from "../overview/VisitorTables";
import { friendlyError } from "../settingsLayout";
import { coverOf } from "./BooksScreen";
import { Chart, Meters, type Meter } from "./Chart";
import { Big, Btn, Card, Failed, Gap, InSheet, KV, List, Pic, Row, Say, Sec, Seg, Waiting, Who, usePh, type PhoneApp } from "./kit";
import { cad, dayWords, many, nameOf } from "./orderWork";
import { bookAt, orderAt } from "./phoneRoute";
import { Books } from "./VisitorsBooks";
import { Changes, GoalsNow } from "./VisitorsChanges";
import { Links } from "./VisitorsLinks";
import { Readers } from "./VisitorsReaders";

type O = ReturnType<typeof useOverview>;
const num = (n: number) => Math.round(n).toLocaleString("en-CA");
const Quiet = ({ children }: { children: string }) => <p className="quiet">{children}</p>;
const bars = (ph: PhoneApp, title: string, rows: Meter[], note?: string) => ph.openSheet({ title, node: <InSheet>{note && <p className="sm2">{note}</p>}<Meters rows={rows} /></InSheet> });
/** The orders behind a number, with one thing to do about them. */
export type Behind = (ph: PhoneApp, title: string, orders: Order[], extra?: (o: Order) => string | undefined, action?: { label: string; run: () => void }) => void;
const behind: Behind = (ph, title, orders, extra, action) => ph.openSheet({ title, node: <InSheet foot={action && <Btn k full onClick={action.run}>{action.label}</Btn>}><List>{[...orders].sort((a, b) => Number(new Date(b.createdAt as any)) - Number(new Date(a.createdAt as any))).slice(0, 60).map((x: any) =>
  <Row key={x.id} pic={<Who name={nameOf(x)} />} t={nameOf(x)} d={extra?.(x) || dayWords(x.createdAt)} end={cad(x.total)} onClick={() => ph.go(orderAt(x.id))} />)}</List></InSheet> });
/** One place people come from, in a sheet. */
function placeSheet(ph: PhoneApp, p: SourcePlace, connected: boolean) {
  ph.openSheet({ title: p.name, node: <InSheet foot={p.orders.length ? <Btn k full onClick={() => behind(ph, `Bought after ${p.name}`, p.orders, firstThenLast)}>{p.orders.length === 1 ? "See the order" : `See the ${p.orders.length} orders`}</Btn> : undefined}>
    <p className="sm2">{p.hint}</p>
    <KV rows={[["Came by", num(p.came)], ["Orders", num(p.orders.length)], ["Came in", dollars(p.money)], ...(p.foundFirst === null ? [] : [["First found you here", num(p.foundFirst)] as [string, string]])]} />
    {p.inside.length > 0 && <><Sec title="Which ones" /><Meters rows={p.inside.slice(0, 8).map((x) => ({ t: x.name, n: x.came }))} /></>}
    <Sec title="First page they saw" />
    {p.pages?.length ? <Meters rows={topPages(p.pages).map((x) => ({ t: x.label, n: x.people }))} /> : <Quiet>{p.pages ? "Too few visits to say." : connected ? "Google didn't send this part. Try again later." : "Connect Google Analytics to see this."}</Quiet>}
  </InSheet> });
}
const meters = (places: SourcePlace[], pick: (p: SourcePlace) => void): Meter[] => places.map((p) => ({ t: p.name, n: p.came, d: p.orders.length ? `${p.orders.length} sold, ${dollars(p.money)}` : "None sold yet", run: () => pick(p) }));

function Steps({ steps }: { steps: NonNullable<ReturnType<VisitorFacts["steps"]>> }) {
  const ph = usePh();
  return <Meters rows={steps.map((s) => ({ t: s.name, n: s.n, end: num(s.n), d: [s.left ? `${num(s.left)} left` : "", s.worst ? "most lost here" : ""].filter(Boolean).join(", ") || undefined, run: s.orders?.length ? () => behind(ph, "Who bought", s.orders!) : undefined }))} />;
}
function Opened({ o, facts }: { o: O; facts: VisitorFacts }) {
  const ph = usePh();
  if (!facts.opened.length) return null;
  return <><Sec title="Books people open" /><List>{facts.opened.map((r) => <Row key={r.id} pic={<Pic c="th" src={coverOf(o.books.find((b: any) => String(b.id) === r.id), 160)} name={r.title} />} t={r.title} d={`${r.bagged === null ? "" : `${num(r.bagged)} bagged, `}${r.sold} sold`} d2={r.badge}
    end={num(r.opened)} onClick={() => ph.go(bookAt(r.id))} />)}</List></>;
}

function Summary({ o, facts, days, open, toSteps }: { o: O; days: SalesNote[]; facts: VisitorFacts; open: (v: VisitorView) => void; toSteps: (f: StepsFilter) => void }) {
  const ph = usePh(), { visitors, cur, current, trust } = o.pagesInput, marks = useCameBars(o.pagesInput, days), steps = facts.steps({ by: "all" }), ga = facts.report, here = ga?.activeNow;
  const read = useMemo(() => (ga ? pageTimeRows(ga, o.books) : null), [ga, o.books]), did = useMemo(() => actionRows(ga, o.dailyCurrent, o.dailyPrevious), [ga, o.dailyCurrent, o.dailyPrevious]), out = useMemo(() => (ga ? outboundRows(ga) : null), [ga]), mix = useMemo(() => (ga ? visitorMix(ga) : null), [ga]), live = useMemo(() => (ga ? livePagesOf(ga) : null), [ga]);
  const plain = (rows: any[], key: string): Meter[] => rows.map((r) => ({ t: String(r[key] || "Other").replace(/^\w/, (c) => c.toUpperCase()), n: Number(r.activeUsers ?? r.sessions) || 0 })).filter((r) => r.n > 0);
  const countries = plain(ga?.countries || [], "country"), kinds = plain(ga?.devices || [], "deviceCategory");
  const go = (to: DoGo) => {
    if (to.to === "book") ph.go(bookAt(to.id));
    else if (to.to === "settings") ph.go("#settings/general/visitors");
    else if (to.to === "source") { const p = facts.places?.find((x) => x.key === to.key); if (p) placeSheet(ph, p, !!ga); else open("sources"); }
    else if (to.to === "steps") toSteps(to.device ? { by: "device", key: to.device } : { by: "all" });
    else open("buying");
  };
  const more: Array<{ t: string; d?: string; icon: "eye" | "books" | "spark" | "link" | "people" | "globe" | "phone"; run: () => void }> = [
    ...(live?.length ? [{ t: "On these pages now", d: many(live.reduce((n, x) => n + x.people, 0), "person", "people"), icon: "eye" as const, run: () => bars(ph, "On these pages now", live.map((x) => ({ t: x.label, n: x.people }))) }] : []),
    ...(read?.rows.length ? [{ t: "What they read", d: read.rows[0].label, icon: "books" as const, run: () => bars(ph, "What they read", read.rows.slice(0, 20).map((x) => ({ t: x.label, n: x.seconds, end: x.seconds >= 60 ? `${Math.floor(x.seconds / 60)} min ${Math.round(x.seconds % 60)} s` : `${Math.round(x.seconds)} s`, d: many(x.views, "view") })), "How long people stay on each page.") }] : []),
    ...(did?.rows.length ? [{ t: "What they do", d: did.rows[0].label, icon: "spark" as const, run: () => bars(ph, "What they do", did.rows.map((x) => ({ t: x.label, n: x.people, end: num(x.people) })), "How many people did each.") }] : []),
    ...(mix ? [{ t: "New or back again", d: `${num(mix.current.returning)} came back`, icon: "people" as const, run: () => bars(ph, "New or back again", [{ t: "New", n: mix.current.newVisitors }, { t: "Back again", n: mix.current.returning }]) }] : []),
    ...(countries.length ? [{ t: "Where they live", d: countries[0].t, icon: "globe" as const, run: () => bars(ph, "Where they live", countries.slice(0, 20)) }] : []),
    ...(kinds.length ? [{ t: "Phone or computer", d: kinds[0].t, icon: "phone" as const, run: () => bars(ph, "Phone or computer", kinds) }] : []),
    ...(out?.length ? [{ t: "Links that lead away", d: out[0].label, icon: "link" as const, run: () => bars(ph, "Links that lead away", out.slice(0, 20).map((x) => ({ t: x.label, n: x.clicks, d: x.domain }))) }] : []),
  ];
  const n = marks?.length || 0, last = o.range.compare === "lastYear", sold = (current || []).filter((x) => !x.trade?.account);
  return <>
    <Big title={num(visitors!.cur)} sub={`${cameWords(visitors!.cur, visitors!.prev, o.range.before)} ${cur ? boughtWords(cur.webOrders) : ""}${typeof here === "number" && here > 0 ? ` ${here === 1 ? "1 is" : `${here} are`} here now.` : ""}`} />
    {marks && <Chart title="Each day" rest={marks.some((b) => b.notes.length) ? "Slide to read a day" : undefined} bars={marks.map((b, i) => ({ n: b.cur || 0, was: b.prev, label: n <= 8 || i === 0 || i === n - 1 ? b.label : "", tip: `${b.label}: ${b.cur === null ? "not counted" : num(b.cur)}${b.notes.length ? `, ${b.notes.join(", ")}` : ""}` }))} />}
    {o.pagesInput.visits.heads?.map((h) => <List key={h.key}><Row wrap icon={h.tone === "up" ? "spark" : "alert"} t={h.title} d={h.why} onClick={() => open(h.to)} /></List>)}
    <Gap /><div className="tools"><Btn s w k={!last} onClick={() => o.setCompareMode("previous")}>The days before</Btn><Btn s w k={last} onClick={() => o.setCompareMode("lastYear")}>Last year</Btn></div>
    {sold.length > 0 && <List><Row lo icon="bag" t={sold.length === 1 ? "See the order" : `See the ${sold.length} orders`} onClick={() => behind(ph, "Who bought", sold)} /></List>}
    {!!facts.doing?.length && <><Sec title="Worth doing" /><List>{facts.doing.map((d) => <Row key={d.key} wrap icon="spark" t={d.title} d={d.why} onClick={() => go(d.go)} />)}</List></>}
    {!!facts.places?.length && <><Sec title="Where they came from" action="Each one" onAction={() => open("sources")} /><Meters rows={meters(facts.places.slice(0, 4), (p) => placeSheet(ph, p, !!ga))} /></>}
    {steps && <><Sec title="From looking to buying" action="Each step" onAction={() => open("buying")} /><Steps steps={steps} /></>}
    <Opened o={o} facts={facts} />
    {more.length > 0 && <><Sec title="More" /><List>{more.map((x) => <Row key={x.t} lo icon={x.icon} t={x.t} d={x.d} onClick={x.run} />)}</List></>}
    <GoalsNow o={o} />
    <Sec title="Can I trust these?" />
    <Card><KV rows={trust.rows.map((r): [string, string] => [r.label, r.value])} total={["In short", trust.chip]} /></Card>
    {trust.note && <Say icon="help" tone={trust.tone === "amber" ? "hot" : undefined}>{trust.note}</Say>}
    <List><Row lo icon="sliders" t="Leave your own visits out" onClick={() => ph.go("#settings/general/visitors")} /></List>
  </>;
}

function WhereFrom({ facts }: { facts: VisitorFacts }) {
  const ph = usePh(), { places, first } = facts;
  if (!places) return <Waiting label="Counting visits" />;
  return <>
    <Sec title="Where they came from" />
    {places.length ? <Meters rows={meters(places, (p) => placeSheet(ph, p, !!facts.report))} /> : <Quiet>No visits in these days.</Quiet>}
    <Sec title="What found them, and what sold" action={first?.changed.length ? "Orders" : undefined} onAction={() => behind(ph, "Found one way, bought another", first!.changed, firstThenLast)} />
    {first ? <List>{first.rows.map((r) => <Row key={r.key} t={r.name} d={`Found ${r.found} first, brought ${r.closed} to buy`} />)}</List> : <Quiet>Each new order now remembers the first visit too. This fills in as they arrive.</Quiet>}
  </>;
}

function Buying({ o, facts, filter, setFilter }: { o: O; facts: VisitorFacts; filter: StepsFilter; setFilter: (f: StepsFilter) => void }) {
  const ph = usePh(), { choices, trouble, delivery, moves, slow } = facts, steps = facts.steps(filter), from = filter.by === "source" ? choices.sources.find(([k]) => k === filter.key)?.[1] : filter.by === "country" ? filter.key : null;
  const choose = () => { const pick = (f: StepsFilter) => ph.closeSheet(() => setFilter(f)); ph.openSheet({ title: "Only people from", node: <InSheet><List><Row lo t="Anywhere" next={false} pressed={!from} onClick={() => pick({ by: "all" })} /></List>
    {choices.sources.length > 0 && <><Sec title="Came from" /><List>{choices.sources.map(([key, name]) => <Row key={key} lo t={name} next={false} onClick={() => pick({ by: "source", key })} />)}</List></>}
    {choices.countries.length > 0 && <><Sec title="Country" /><List>{choices.countries.map((c) => <Row key={c} lo t={c} next={false} onClick={() => pick({ by: "country", key: c })} />)}</List></>}</InSheet> }); };
  const path = (at: string, label: string) => { const l = followPage(moves!, at); ph.openSheet({ title: label, node: <InSheet><Sec title="Before it" />{l.cameFrom.length ? <Meters rows={l.cameFrom.slice(0, 5).map((r) => ({ t: r.label, n: r.count }))} /> : <Quiet>They started here.</Quiet>}<Sec title="After it" />{l.wentTo.length ? <Meters rows={l.wentTo.slice(0, 5).map((r) => ({ t: r.label, n: r.count }))} /> : <Quiet>They left from here.</Quiet>}</InSheet> }); };
  return <>
    {choices.devices && <Seg label="Device" value={filter.by === "device" ? filter.key : filter.by === "all" ? "" : "-"} items={[["", "Everyone"], ["mobile", "Phones"], ["desktop", "Computers"]]} onChange={(id) => setFilter(id ? { by: "device", key: id } : { by: "all" })} />}
    {(choices.sources.length > 0 || choices.countries.length > 0) && <div className="tools"><Btn s w icon="globe" onClick={choose}>{from ? `From ${from}` : "From anywhere"}</Btn></div>}
    <Sec title="From looking to buying" />
    {steps ? <Steps steps={steps} /> : <Waiting label="Counting visits" />}
    <Sec title="Checkout trouble" action={trouble?.unpaid.length ? "See who" : undefined} onAction={() => behind(ph, "Started to pay, never finished", trouble!.unpaid)} />
    {o.pagesInput.visits.dailyFailed ? <Failed what="Your visits" retry={o.loadDaily} /> : !trouble ? <Waiting /> : <Card><KV rows={trouble.recorded ? [["Something missing", num(trouble.missing)], ["Card declined", num(trouble.declined)], ["Payment failed", num(trouble.failed)]] : []} total={[trouble.unpaid.length ? `${many(trouble.unpaid.length, "checkout")} not finished` : "Left unpaid", dollars(trouble.atStake)]} /></Card>}
    <Sec title="Put off by delivery" action="Prices" onAction={() => ph.go("#settings/shipping")} />
    {o.pagesInput.visits.dailyFailed ? <Failed what="Your visits" retry={o.loadDaily} /> : !o.pagesInput.visits.dailyAll ? <Waiting /> : delivery?.length ? <Meters rows={delivery.slice(0, 7).map((r) => ({ t: r.country, n: r.left, end: `${num(r.left)} left`, d: `${num(r.saw)} saw the price` }))} /> : <Quiet>{delivery ? "Nobody reached the delivery price in these days." : "This fills in as people reach the checkout."}</Quiet>}
    {!!moves?.pages.length && <><Sec title="Paths through the shop" /><List>{moves.pages.slice(0, 6).map((p) => <Row key={p.path} lo t={p.label} onClick={() => path(p.path, p.label)} />)}</List></>}
    <Sec title="Slow pages that lose people" />
    {o.pagesInput.visits.dailyFailed ? <Failed what="Your visits" retry={o.loadDaily} /> : !o.pagesInput.visits.dailyAll ? <Waiting /> : slow?.length ? <Meters of={100} rows={slow.map((p) => ({ t: p.label, n: p.slow, end: `${p.slow}% slow`, d: `${p.slowLeft}% of those went no further, ${p.quickLeft}% when quick` }))} /> : <Quiet>{slow ? "No slow page is losing people." : "This fills in as people visit."}</Quiet>}
    <Opened o={o} facts={facts} />
  </>;
}

/** The open tab as spreadsheets, and the last months as a PDF. */
function Files(p: Omit<TablesProps, "children">) {
  const ph = usePh(), { months, busy, save } = useMonthReports((e) => ph.toast(friendlyError(e, "make the report"), { bad: true }));
  return <InSheet>
    <VisitorTables {...p}>{(tables, waiting) => !tables.length ? (waiting ? <Waiting /> : <Quiet>Nothing to save in these days.</Quiet>)
      : <List>{tables.map((t) => <Row key={t.name} lo icon="send" next={false} t={t.name} d={many(t.rows.length, "row")} onClick={() => saveTable(t, p.input)} />)}</List>}</VisitorTables>
    <Sec title="Month report" />
    <List>{months.map((m) => <Row key={m.id} lo icon="send" next={false} disabled={!!busy} t={m.name} d={busy === m.id ? "Making it…" : "Two-page PDF"} onClick={() => { void save(m.id); }} />)}</List>
  </InSheet>;
}

export function VisitorsNumbers({ o, asked, phones }: { o: O; asked?: VisitorView; phones?: boolean }) {
  const ph = usePh(), facts = useVisitors(o.pagesInput), store = useLinks(), days = useMarks(o.pagesInput, store), [view, setView] = useState<VisitorView>(asked || "summary"), [filter, setFilter] = useState<StepsFilter>(phones ? { by: "device", key: "mobile" } : { by: "all" }), [book, setBook] = useState<string | null>(null);
  // A sheet keeps the figures it opened with, so it waits for them.
  const { books, booksFailed, current, ordersFailed } = o.pagesInput, ready = (!!current || ordersFailed) && (!!books || booksFailed) && (!!store.links || store.failed) && days.part !== "loading";
  if (o.allOrders.error) return <Failed what="Your orders" retry={o.refresh} />;
  if (!o.pagesInput.visitors) return o.trafficFailed && o.ga.status !== "loading" ? <Failed what="Your visits" retry={o.loadDaily} /> : <Waiting label="Counting visits" />;
  return <>
    <Seg label="Visitors" value={view} items={VISITOR_VIEWS.map((v): [VisitorView, string] => [v.id, v.label])} onChange={setView} />
    {view === "sources" ? <WhereFrom facts={facts} /> : view === "buying" ? <Buying o={o} facts={facts} filter={filter} setFilter={setFilter} /> : view === "books" ? <Books o={o} picked={book} setPicked={setBook} openLinks={() => setView("links")} behind={behind} /> : view === "readers" ? <Readers o={o} behind={behind} /> : view === "links" ? <Links o={o} store={store} marks={days} behind={behind} /> : view === "changes" ? <Changes o={o} /> : <Summary o={o} facts={facts} days={days.marks} open={setView} toSteps={(f) => { setFilter(f); setView("buying"); }} />}
    <Gap /><List><Row lo icon="send" disabled={!ready} t="Save as a spreadsheet or PDF" onClick={() => ph.openSheet({ title: "Save these", node: <Files view={view} input={o.pagesInput} facts={facts} store={store} marks={days} filter={filter} book={book} /> })} /></List>
  </>;
}
