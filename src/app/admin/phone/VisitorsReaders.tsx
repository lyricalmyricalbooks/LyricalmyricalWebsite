// Visitors › Readers on the phone: the computer's tab (overview/OverviewReadersTab.tsx), from the same figures.
import { useState } from "react";
import { friendlyError } from "../settingsLayout";
import type { useOverview } from "../overview/useOverview";
import { useVisitorReaders } from "../overview/useVisitorReaders";
import { Meters } from "./Chart";
import { Btn, Card, Failed, Fields, InSheet, KV, List, Row, Say, Sec, Waiting, usePh } from "./kit";
import { many } from "./orderWork";
import type { Behind } from "./VisitorsNumbers";

const num = (n: number) => Math.round(n).toLocaleString("en-CA");
const Quiet = ({ children }: { children: string }) => <p className="quiet">{children}</p>;

export function Readers({ o, behind }: { o: ReturnType<typeof useOverview>; behind: Behind }) {
  const ph = usePh(), input = o.pagesInput, f = useVisitorReaders(input), { mix, buyers, countries, looked, waits, searches } = f;
  if (!buyers || !countries) return <Waiting label="Counting readers" />;
  const said = (n: number | undefined) => (n === undefined ? "Not counted" : num(n)), all = [...buyers.firstOrders, ...buyers.againOrders];
  return <>
    <Sec title="First time, or back again" action={all.length ? "Orders" : undefined} onAction={() => behind(ph, "Who bought", all)} />
    <Card><KV rows={[["Here for the first time", said(mix?.newVisitors)], ["Came back to look", said(mix?.returning)], ["Bought for the first time", num(buyers.first)], ["Bought again", num(buyers.again)]]} /></Card>
    {!mix && <Quiet>{input.trafficSource === "google" ? "Google is still counting who is new." : "Connect Google Analytics to see who is new."}</Quiet>}
    <Sec title="Where they are" />
    {countries.length ? <Meters rows={countries.map((c) => ({ t: c.country, n: c.came ?? c.orders.length, d: c.orders.length ? `${c.orders.length} bought` : "None bought", run: c.orders.length ? () => behind(ph, `Bought from ${c.country}`, c.orders) : undefined }))} /> : <Quiet>No visits in these days.</Quiet>}
    {looked && <><Say icon="globe">{`${many(looked.came || 0, "person", "people")} from ${looked.country} looked and none bought. Check what delivery costs there.`}</Say><List><Row lo icon="truck" t="Delivery prices" onClick={() => ph.go("#settings/shipping")} /></List></>}
    <Sec title="From first visit to buying" />
    {waits ? <Meters rows={waits.map((w) => ({ t: w.name, n: w.orders.length, run: w.orders.length ? () => behind(ph, w.name, w.orders) : undefined }))} /> : <Quiet>This fills in as new orders arrive.</Quiet>}
    <Sec title="Searches that found nothing" />
    {input.visits.dailyFailed ? <Failed what="Your searches" retry={o.loadDaily} /> : !searches ? <Waiting /> : searches.length ? <List>{searches.map((s) => <Row key={s.words} lo icon="search" t={s.words} d={`${many(s.n, "time")}. Add it to a book`} onClick={() => ph.openSheet({ title: `“${s.words}”`, node: <AddWord word={s.words} books={f.findable} save={f.addWord} /> })} />)}</List>
      : <Quiet>{f.searchesCounted ? "Every search found a book." : "Searches aren't counted yet."}</Quiet>}
  </>;
}

function AddWord({ word, books, save }: { word: string; books: any[]; save: (word: string, id: string) => Promise<void> }) {
  const ph = usePh(), [id, setId] = useState(""), [busy, setBusy] = useState(false);
  const add = async () => { setBusy(true); try { await save(word, id); ph.toast("Added. That search finds it now."); ph.closeSheet(); } catch (e) { ph.toast(friendlyError(e, "save this book"), { bad: true }); } finally { setBusy(false); } };
  return <InSheet foot={<Btn k full busy={busy} disabled={!id} onClick={() => { void add(); }}>Add the word</Btn>}>
    <p className="sm2">Pick the book people should find.</p>
    <Fields v={{ id }} set={(_, value) => setId(value)} fields={[{ id: "id", label: "Book", kind: "pick", options: [["", "Choose a book"], ...books.map((b): [string, string] => [String(b.id), String(b.title)])] }]} />
  </InSheet>;
}
