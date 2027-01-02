// Visitors › Books on the computer: what one book's page does, who sent its readers, and the books to act on.
// visitorBooks.ts works it out; the phone's version is phone/VisitorsBooks.tsx.
import { useMemo } from "react";
import { CoverBlock, Failed, Wait } from "./OverviewPageParts";
import { useSharedLeadDays } from "./OverviewNewLive";
import type { PagesInput } from "./OverviewPages";
import type { VisitorView } from "./overviewTabs";
import { useVisitorBooks } from "./useVisitorBooks";
import { LAUNCH_DAYS, type BookLine, type SentRow } from "./visitorBooks";
import { dollars } from "./visitorsPage";
import { Go, Head, Line, count, plural, type Behind } from "./VisitorsParts";

/** Books on show as buttons; the rest are in the list beside them. */
const PILLS = 7;

function Sent({ rows }: { rows: SentRow[] }) {
  const most = Math.max(1, ...rows.map(r => r.n));
  return <ul className="ovv-lines">{rows.slice(0, 7).map(r => <Line key={r.key} name={r.name} figures={<b>{count(r.n)}</b>} part={r.n / most} tint={r.tint} />)}</ul>;
}

export function BooksTab({ input, picked, pick, open, behind }: { input: PagesInput; picked: string | null; pick: (id: string) => void; open: (v: VisitorView) => void; behind: (b: Behind) => void }) {
  const f = useVisitorBooks(input, picked), lead = useSharedLeadDays(), byId = useMemo(() => new Map((input.books || []).map(b => [String(b.id), b])), [input.books]);
  const down = input.booksFailed ? "Books" : input.ordersFailed ? "Orders" : input.visits.dailyFailed ? "Visits" : null;
  if (down) return <article className="ovp-card"><Failed what={down} onRetry={input.onRetry} /></article>;
  if (!f.lines) return <article className="ovp-card"><Wait /></article>;
  const { line, one, launch } = f, first = f.lines.slice(0, PILLS), rest = f.lines.slice(PILLS), most = Math.max(1, ...(one?.steps || []).map(s => s.n || 0));
  const show = (id: string) => { pick(id); document.querySelector(".ovv-nav")?.scrollIntoView({ block: "start", behavior: "smooth" }); };
  const list = (rows: BookLine[], none: string) => !rows.length ? <Wait>{none}</Wait> : <ul className="ovv-books">{rows.map(r => <li key={r.id}><button type="button" className="ovv-book" onClick={() => show(r.id)}><CoverBlock book={byId.get(r.id)} title={r.title} size="sm" />
    <span className="ovv-line"><span className="ovv-line-name">{r.title}</span><span className="ovv-line-figures"><b>{count(r.views || 0)}</b> opened, <b>{count(r.adds || 0)}</b> bagged, <b>{r.units}</b> sold</span></span></button></li>)}</ul>;
  return <>
    {!line || !one ? <article className="ovp-card"><Wait>No book was opened or bought in these days.</Wait></article> : <>
      <div className="ovv-pick"><div className="ovp-tabs" role="group" aria-label="Book">{first.map(l => <button key={l.id} type="button" className="ovp-tab" aria-pressed={l.id === line.id} onClick={() => pick(l.id)}>{l.title}</button>)}</div>
        {rest.length > 0 && <select className="rp-wb-select" aria-label="Another book" value={rest.some(l => l.id === line.id) ? line.id : ""} onChange={e => { if (e.target.value) pick(e.target.value); }}><option value="">Another book</option>{rest.map(l => <option key={l.id} value={l.id}>{l.title}</option>)}</select>}</div>
      <section className="ovp-card ovp-ink ovv-say" aria-live="polite"><div><strong>{line.verdict.say}</strong><p>{line.verdict.next}</p></div>
        {line.verdict.button && <button type="button" className="ovv-go" onClick={() => (line.verdict.button === "link" ? open("links") : input.onEditBook?.(line.id))}>{line.verdict.button === "link" ? "Make a link" : "Open the book"}</button>}</section>
      <div className="ovp-row ovp-row-11">
        <article className="ovp-card"><Head title="On its page">{one.orders.length > 0 && <Go onClick={() => behind({ title: `Bought ${line.title}`, orders: one.orders })}>{one.orders.length === 1 ? "See the order" : "See the orders"}</Go>}</Head>
          <ul className="ovv-lines">{one.steps.map(s => <Line key={s.key} name={s.name} figures={s.n === null ? "not counted yet" : <b>{count(s.n)}</b>} part={(s.n || 0) / most} tint={s.tint} />)}</ul></article>
        <article className="ovp-card"><Head title="Who sent them" />{!one.sent ? <Wait>This fills in from today.</Wait> : !one.sent.length ? <Wait>{line.views ? "Nothing said where they came from." : "Nobody opened it in these days."}</Wait> : <Sent rows={one.sent} />}</article>
      </div>
      {launch && <article className="ovp-card"><Head title={launch.day < LAUNCH_DAYS ? `Since it came out, day ${launch.day} of ${LAUNCH_DAYS}` : `Its first ${LAUNCH_DAYS} days`}>{launch.orders.length > 0 && <Go onClick={() => behind({ title: `${line.title}, first ${LAUNCH_DAYS} days`, orders: launch.orders })}>{launch.orders.length === 1 ? "See the order" : "See the orders"}</Go>}</Head>
        <div className="ovv-launch"><div className="ovv-trio" data-four=""><div><b>{launch.opened === null ? "—" : count(launch.opened)}</b><span>{launch.opened === null ? "openings not counted" : "opened it"}</span></div><div><b>{launch.bagged === null ? "—" : count(launch.bagged)}</b><span>{launch.bagged === null ? "bags not counted" : "bagged it"}</span></div>
          <div><b>{count(launch.copies)}</b><span>{launch.copies === 1 ? "copy sold" : "copies sold"}</span></div><div><b>{dollars(launch.money)}</b><span>came in</span></div></div>
          <div className="ovv-paths"><div><h3>Who sent readers</h3>{launch.sent?.length ? <Sent rows={launch.sent.slice(0, 4)} /> : <Wait>{launch.sent ? "Nobody yet." : "Not counted in those days."}</Wait>}</div><div><h3>Who sent buyers</h3>{launch.soldFrom.length ? <Sent rows={launch.soldFrom.slice(0, 4)} /> : <Wait>No sale yet.</Wait>}</div></div></div></article>}
    </>}
    <div className="ovp-row ovp-row-11">
      <article className="ovp-card"><Head title="Hidden gems" />{list(f.gems || [], "No book is bagged far more than the others just now.")}</article>
      <article className="ovp-card"><Head title="Opened a lot, rarely bagged" />{list(f.browsed || [], "No book stands out.")}</article>
    </div>
    <div className="ovp-row ovp-row-11">
      <article className="ovp-card"><Head title="Bought together" />
        {!f.pairs?.length ? <Wait>No two books were bought together twice yet.</Wait> : <ul className="ovv-lines">{f.pairs.map(p => <Line key={p.key} name={`${p.a.title} and ${p.b.title}`} figures={<><b>{p.orders.length}</b> orders</>} part={p.orders.length / f.pairs![0].orders.length} tint="mint"
          onClick={() => behind({ title: `${p.a.title} and ${p.b.title}`, orders: p.orders, action: { label: "Suggest them together", run: () => input.onEditBook?.(p.a.id, "more") } })} />)}</ul>}</article>
      <article className="ovp-card"><Head title="Wanted, but not for sale" />
        {!f.wanted?.length ? <Wait>Nobody is after a book you can't sell today.</Wait> : <><ul className="ovv-books">{f.wanted.map(r => <li key={r.id}><button type="button" className="ovv-book" onClick={() => input.onEditBook?.(r.id, "inventory")}><CoverBlock book={byId.get(r.id)} title={r.title} size="sm" />
          <span className="ovv-line"><span className="ovv-line-name">{r.title}{r.state === "coming soon" && <em>Coming soon</em>}</span><span className="ovv-line-figures"><b>{count(r.views)}</b> looked{f.waitingKnown && <>, <b>{count(r.waiting)}</b> waiting</>}</span></span></button></li>)}</ul>
          <p className="ovv-quietly">A reprint takes about {plural(lead, "day")}.</p></>}</article>
    </div>
  </>;
}
