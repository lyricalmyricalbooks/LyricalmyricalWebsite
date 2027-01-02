// Visitors › Links on the phone: the computer's tab (overview/OverviewLinks.tsx) as lists and sheets, from the same figures.
import { useMemo, useState } from "react";
import { shopDayKey } from "../../lib/shopDay";
import { copyText } from "../clipboard";
import { SITE } from "../linkpage/siteAddress";
import { friendlyError } from "../settingsLayout";
import type { useOverview } from "../overview/useOverview";
import { useLinkMaker, useLinkRows, usePostReport, type Marks, type useLinks } from "../overview/useVisitorLinks";
import { LINK_PLACES, MAX_LINK_NAME, NOT_KEPT, costOf, dayProblem, linkAddress, linkEver, marksIn, placeOf, suggestedName, type LinkPlaceId, type LinkRow, type VisitorLink } from "../overview/visitorLinks";
import { dollars } from "../overview/visitorsPage";
import { Meters } from "./Chart";
import { Btn, Card, Failed, Fields, InSheet, KV, List, Row, Sec, Sure, Toggle, Waiting, usePh } from "./kit";
import { many } from "./orderWork";
import { bookAt } from "./phoneRoute";
import type { Behind } from "./VisitorsNumbers";

type O = ReturnType<typeof useOverview>;
type Store = ReturnType<typeof useLinks>;
const SHOWN = 12;
const num = (n: number) => Math.round(n).toLocaleString("en-CA");
const Quiet = ({ children }: { children: string }) => <p className="quiet">{children}</p>;
const dayWords = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
const sold = (orders: unknown[], money: number) => (orders.length ? `${orders.length} sold, ${dollars(money)}` : "None sold yet");

export function Links({ o, store, marks: known, behind }: { o: O; store: Store; marks: Marks; behind: Behind }) {
  const ph = usePh(), input = o.pagesInput, { marks } = known, [all, setAll] = useState(false), { rows, sites } = useLinkRows(input, store.links), days = useMemo(() => marksIn(marks, o.range.startKey, o.range.endKey), [marks, o.range.startKey, o.range.endKey]);
  if (store.failed) return <Failed what="Your links" retry={store.retry} />;
  if (input.visits.dailyFailed) return <Failed what="Your visits" retry={o.loadDaily} />;
  if (!rows || !sites) return <Waiting label="Reading your links" />;
  const open = (r: LinkRow) => (r.link ? ph.openSheet({ title: r.name, node: <LinkSheet row={r} link={r.link} o={o} store={store} behind={behind} /> }) : behind(ph, `Bought after ${r.name}`, r.orders));
  return <>
    <div className="tools"><Btn k w icon="link" onClick={() => ph.openSheet({ title: "Make a link", node: <Maker o={o} store={store} /> })}>Make a link</Btn></div>
    <Sec title="What each one brought" />
    {rows.length ? <Meters rows={(all ? rows : rows.slice(0, SHOWN)).map((r) => ({ t: r.name, n: r.came || 0, end: r.came === null ? "Not counted" : num(r.came), d: [r.at, sold(r.orders, r.money)].filter(Boolean).join(". "), run: r.link || r.orders.length ? () => open(r) : undefined }))} /> : <Quiet>Make your first link, and what it brings shows here.</Quiet>}
    {rows.length > SHOWN && !all && <div className="tools"><Btn s w onClick={() => setAll(true)}>{`See all ${rows.length}`}</Btn></div>}
    <Sec title="The week after" />
    {!days.length && known.part ? (known.part === "failed" ? <Failed what="What happened" retry={known.retry} /> : <Waiting />) : days.length ? <List>{days.slice(0, 10).map((m) => <Row key={m.id} lo t={m.text} end={dayWords(m.day)} onClick={() => ph.openSheet({ title: m.text, node: <InSheet><Week day={m.day} o={o} /></InSheet> })} />)}</List> : <Quiet>Mark a link on the chart, or add a note, to compare the week after it.</Quiet>}
    <Sec title="Sites that link to you" />
    {sites.length ? <Meters rows={sites.slice(0, 12).map((s) => ({ t: s.isNew ? `${s.site}, new` : s.site, n: s.came, d: [s.page, sold(s.orders, s.money)].filter(Boolean).join(". "), run: s.orders.length ? () => behind(ph, `Bought after ${s.site}`, s.orders) : undefined }))} /> : <Quiet>Nobody came from another website in these days.</Quiet>}
  </>;
}

function Maker({ o, store }: { o: O; store: Store }) {
  const ph = usePh(), m = useLinkMaker(o.pagesInput, store), [mark, setMark] = useState(false), [busy, setBusy] = useState(false), [byHand, setByHand] = useState(""), place = placeOf(m.place), draft = m.draft(place.name);
  const copy = async () => {
    if (!draft) return;
    setBusy(true);
    const address = linkAddress(draft, SITE), copied = copyText(address, "Link");
    try {
      const kept = await m.save({ ...draft, mark }).then(() => true, () => false);
      // A phone that won't copy keeps the sheet open with the address to press and hold.
      if (!(await copied)) setByHand(address); else if (kept) ph.closeSheet();
      if (!kept) ph.toast(NOT_KEPT, { bad: true });
    } finally { setBusy(false); }
  };
  const v = { path: m.path, place: m.place, name: m.name ?? suggestedName(m.label, place.name, m.today) };
  return <InSheet foot={<Btn k full busy={busy} disabled={!draft} onClick={() => { void copy(); }}>Copy link</Btn>}>
    {byHand && <p className="byhand">{byHand}</p>}
    <Fields v={v} set={(id, value) => { setByHand(""); m.set(id === "place" ? { place: value as LinkPlaceId } : { [id]: value }); }} fields={[
      { id: "path", label: "Goes to", kind: "pick", options: m.places.map((p): [string, string] => [p.value, p.label]) },
      { id: "place", label: "You will put it in", kind: "pick", options: LINK_PLACES.map((p): [string, string] => [p.id, p.name]) },
      { id: "name", label: "Call it", max: MAX_LINK_NAME },
    ]} />
    <List><Toggle t="Mark it on the chart" on={mark} onChange={setMark} /></List>
  </InSheet>;
}

function LinkSheet({ row, link: first, o, store, behind }: { row: LinkRow; link: VisitorLink; o: O; store: Store; behind: Behind }) {
  // A sheet keeps what it was opened with, so the saved link is held here.
  const ph = usePh(), [link, setLink] = useState(first), [v, setV] = useState({ cost: first.cost === null ? "" : String(first.cost), day: first.day }), [busy, setBusy] = useState(false);
  const ever = linkEver(link, o.pagesInput.paid || []), typed = costOf(v.cost), wrongDay = dayProblem(v.day, shopDayKey(Date.now()));
  const save = async (patch: Partial<VisitorLink>) => {
    setBusy(true);
    try { const next = await store.change((rows) => rows.map((l) => (l.id === link.id ? { ...l, ...patch } : l))); setLink(next.find((l) => l.id === link.id) || link); return true; } catch (e) { ph.toast(friendlyError(e, "save this link"), { bad: true }); return false; } finally { setBusy(false); }
  };
  const changed = (typed !== undefined && typed !== link.cost) || v.day !== link.day;
  const remove = () => ph.openSheet({ title: `Delete ${link.name}?`, node: <Sure danger yes="Delete link" text="Its name and cost go. The link itself keeps working, and its orders keep where they came from." run={async () => { try { await store.change((rows) => rows.filter((l) => l.id !== link.id)); ph.closeSheet(); } catch (e) { ph.toast(friendlyError(e, "delete this link"), { bad: true }); } }} /> });
  return <InSheet foot={changed ? <Btn k full busy={busy} disabled={typed === undefined || !!wrongDay} onClick={() => { void save({ cost: typed ?? null, day: v.day }).then((ok) => { if (ok) ph.toast("Saved"); }); }}>Save</Btn> : <Btn k full onClick={() => { void copyText(linkAddress(link, SITE), "Link"); }}>Copy link</Btn>}>
    <p className="sm2">{placeOf(link.place).name}</p>
    <KV rows={[["Came by", row.came === null ? "Not counted yet" : num(row.came)], ["Orders", num(row.orders.length)], ["Came in", dollars(row.money)], ...(link.cost === null ? [] : [["Cost", dollars(link.cost)], ["Brought in so far", dollars(ever.money)]] as Array<[string, string]>)]} />
    {row.orders.length > 0 && <List><Row lo icon="bag" t={row.orders.length === 1 ? "See the order" : `See the ${row.orders.length} orders`} onClick={() => behind(ph, `Bought after ${link.name}`, row.orders)} /></List>}
    <Fields v={v} set={(id, value) => setV((was) => ({ ...was, [id]: value }))} wrong={{ cost: typed === undefined ? "Type an amount, like 40." : undefined, day: wrongDay }} fields={[{ id: "cost", label: "What it cost, in dollars", kind: "money", placeholder: "Nothing" }, { id: "day", label: "The day it went out", kind: "date" }]} />
    <List><Toggle t="Mark it on the chart" on={link.mark} busy={busy} onChange={(mark) => { void save({ mark }); }} /></List>
    <Week day={link.day} o={o} />
    <List><Row lo icon="bin" bad t="Delete link" next={false} onClick={remove} /></List>
  </InSheet>;
}

function Week({ day, o }: { day: string; o: O }) {
  const ph = usePh(), { report: r, failed, retry } = usePostReport(day, o.pagesInput);
  if (failed) return <Failed what="These days" retry={retry} />;
  if (!r) return <Waiting />;
  if (!r.days) return <Quiet>Come back tomorrow to see what it did.</Quiet>;
  const pair = (a: string, b: string) => `${a} before, ${b} after`;
  return <>
    <Sec title={r.days === 7 ? "The week after" : r.days === 1 ? "The day it went out" : `The ${r.days} days after`} />
    <Card><KV rows={[...(r.came ? [["Visits", pair(num(r.came[0]), num(r.came[1]))] as [string, string]] : []), ["Orders", pair(num(r.bought[0]), num(r.bought[1]))], ["Came in", pair(dollars(r.money[0]), dollars(r.money[1]))]]} /></Card>
    <Sec title="Books that moved" />
    {r.books.length ? <List>{r.books.map((b) => <Row key={b.id} lo t={b.title} d={[b.sold[1] > 0 ? `${b.sold[1]} sold` : "", b.opened ? `${many(b.opened[1], "opening")}, ${num(b.opened[0])} before` : ""].filter(Boolean).join(", ")} onClick={() => ph.go(bookAt(b.id))} />)}</List> : <Quiet>No book did better than before.</Quiet>}
  </>;
}
