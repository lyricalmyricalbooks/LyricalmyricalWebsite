// Visitors › Books on the phone: the computer's tab (overview/OverviewBooksTab.tsx), from the same figures.
import { useState } from "react";
import { useSharedLeadDays } from "../overview/OverviewNewLive";
import type { useOverview } from "../overview/useOverview";
import { useVisitorBooks } from "../overview/useVisitorBooks";
import { LAUNCH_DAYS, type BookLine, type SentRow } from "../overview/visitorBooks";
import { dollars } from "../overview/visitorsPage";
import { coverOf } from "./BooksScreen";
import { Meters } from "./Chart";
import { Btn, Card, Failed, InSheet, KV, List, Pic, Row, Say, Sec, Waiting, usePh } from "./kit";
import { many } from "./orderWork";
import { bookAt, bookPartAt } from "./phoneRoute";
import type { Behind } from "./VisitorsNumbers";

const num = (n: number) => Math.round(n).toLocaleString("en-CA");
const Quiet = ({ children }: { children: string }) => <p className="quiet">{children}</p>;
const Sent = ({ rows }: { rows: SentRow[] }) => <Meters rows={rows.slice(0, 7).map((r) => ({ t: r.name, n: r.n }))} />;

export function Books({ o, openLinks, behind }: { o: ReturnType<typeof useOverview>; openLinks: () => void; behind: Behind }) {
  const ph = usePh(), input = o.pagesInput, [picked, setPicked] = useState<string | null>(null), f = useVisitorBooks(input, picked), lead = useSharedLeadDays(), { line, one, launch } = f;
  if (input.booksFailed) return <Failed what="Your books" retry={o.refresh} />;
  if (input.visits.dailyFailed) return <Failed what="Your visits" retry={o.loadDaily} />;
  if (!f.lines) return <Waiting label="Reading your books" />;
  const cover = (id: string, name: string) => <Pic c="th" src={coverOf(o.books.find((b: any) => String(b.id) === id), 160)} name={name} />, figures = (l: BookLine) => [l.views === null ? "" : `${num(l.views)} opened`, l.adds === null ? "" : `${num(l.adds)} bagged`, `${l.units} sold`].filter(Boolean).join(", ");
  const show = (id: string) => { setPicked(id); document.querySelector(".seg")?.scrollIntoView({ block: "center", behavior: "smooth" }); };
  const choose = () => ph.openSheet({ title: "Choose a book", node: <InSheet><List>{f.lines!.map((l) => <Row key={l.id} pic={cover(l.id, l.title)} t={l.title} d={figures(l)} next={false} pressed={l.id === line?.id} onClick={() => ph.closeSheet(() => setPicked(l.id))} />)}</List></InSheet> });
  const list = (rows: BookLine[], none: string) => (rows.length ? <List>{rows.map((l) => <Row key={l.id} pic={cover(l.id, l.title)} t={l.title} d={figures(l)} onClick={() => show(l.id)} />)}</List> : <Quiet>{none}</Quiet>);
  return <>
    {!line || !one ? <Quiet>No book was opened or bought in these days.</Quiet> : <>
      <List><Row pic={cover(line.id, line.title)} t={line.title} d="Choose another book" onClick={choose} /></List>
      <Say icon="spark"><b>{line.verdict.say}.</b> {line.verdict.next}</Say>
      {line.verdict.button && <div className="tools"><Btn k w onClick={() => (line.verdict.button === "link" ? openLinks() : ph.go(bookAt(line.id)))}>{line.verdict.button === "link" ? "Make a link" : "Open the book"}</Btn></div>}
      <Sec title="On its page" />
      <Meters rows={one.steps.map((s) => ({ t: s.name, n: s.n || 0, end: s.n === null ? "Not counted" : num(s.n), run: s.orders?.length ? () => behind(ph, `Bought ${line.title}`, s.orders!) : undefined }))} />
      <Sec title="Who sent them" />
      {one.sent?.length ? <Sent rows={one.sent} /> : <Quiet>{one.sent ? (line.views ? "Nothing said where they came from." : "Nobody opened it in these days.") : "This fills in from today."}</Quiet>}
      {launch && <><Sec title={launch.day < LAUNCH_DAYS ? `Since it came out, day ${launch.day} of ${LAUNCH_DAYS}` : `Its first ${LAUNCH_DAYS} days`} action={launch.orders.length ? "Orders" : undefined} onAction={() => behind(ph, `${line.title}, first ${LAUNCH_DAYS} days`, launch.orders)} />
        <Card><KV rows={[["Opened it", launch.opened === null ? "Not counted" : num(launch.opened)], ["Bagged it", launch.bagged === null ? "Not counted" : num(launch.bagged)], ["Copies sold", num(launch.copies)]]} total={["Came in", dollars(launch.money)]} /></Card>
        {!!launch.sent?.length && <><Sec title="Who sent readers" /><Sent rows={launch.sent.slice(0, 4)} /></>}{launch.soldFrom.length > 0 && <><Sec title="Who sent buyers" /><Sent rows={launch.soldFrom.slice(0, 4)} /></>}</>}
    </>}
    <Sec title="Hidden gems" />{list(f.gems || [], "No book is bagged far more than the others just now.")}
    <Sec title="Opened a lot, rarely bagged" />{list(f.browsed || [], "No book stands out.")}
    <Sec title="Bought together" />
    {f.pairs?.length ? <Meters rows={f.pairs.map((p) => ({ t: `${p.a.title} and ${p.b.title}`, n: p.orders.length, end: many(p.orders.length, "order"), run: () => behind(ph, `${p.a.title} and ${p.b.title}`, p.orders, undefined, { label: "Open the first book", run: () => ph.go(bookAt(p.a.id)) }) }))} /> : <Quiet>No two books were bought together twice yet.</Quiet>}
    <Sec title="Wanted, but not for sale" />
    {f.wanted?.length ? <><List>{f.wanted.map((r) => <Row key={r.id} pic={cover(r.id, r.title)} t={r.title} d={[r.state === "coming soon" ? "Coming soon" : "", `${num(r.views)} looked`, f.waitingKnown ? `${num(r.waiting)} waiting` : ""].filter(Boolean).join(", ")} onClick={() => ph.go(bookPartAt(r.id))} />)}</List><Quiet>{`A reprint takes about ${many(lead, "day")}.`}</Quiet></> : <Quiet>Nobody is after a book you can't sell today.</Quiet>}
  </>;
}
