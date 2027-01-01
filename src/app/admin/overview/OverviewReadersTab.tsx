// Visitors › Readers on the computer: new and returning people, where they are, how long they take, and searches that
// found nothing. visitorReaders.ts works it out; the phone's version is phone/VisitorsReaders.tsx.
import { useState } from "react";
import toast from "react-hot-toast";
import { Drawer, PrimaryButton, SelectField } from "../riso/components";
import { friendlyError } from "../settingsLayout";
import { Failed, Wait } from "./OverviewPageParts";
import type { PagesInput } from "./OverviewPages";
import { useVisitorReaders } from "./useVisitorReaders";
import { Go, Head, Line, count, plural, type Behind } from "./VisitorsParts";

export function ReadersTab({ input, behind }: { input: PagesInput; behind: (b: Behind) => void }) {
  const f = useVisitorReaders(input), [word, setWord] = useState<string | null>(null), google = input.trafficSource === "google";
  if (input.ordersFailed) return <article className="ovp-card"><Failed what="Orders" onRetry={input.onRetry} /></article>;
  const { mix, buyers, countries, looked, waits, searches } = f, most = Math.max(1, ...(countries || []).map(c => c.came ?? c.orders.length)), long = Math.max(1, ...(waits || []).map(w => w.orders.length)), asked = Math.max(1, ...(searches || []).map(s => s.n));
  const big = (n: number | null | undefined, words: string, tint: string, orders?: Behind["orders"]) => { const inside = <><b>{n == null ? "—" : count(n)}</b><span>{words}</span></>;
    return orders?.length ? <button type="button" data-tint={tint} onClick={() => behind({ title: words.replace(/^./, c => c.toUpperCase()), orders })}>{inside}</button> : <div data-tint={tint}>{inside}</div>; };
  return <>
    <div className="ovv-four">
      {big(mix?.newVisitors, "here for the first time", "sky")}{big(mix?.returning, "came back to look", "lilac")}
      {big(buyers?.first, "bought for the first time", "mint", buyers?.firstOrders)}{big(buyers?.again, "bought again", "mint", buyers?.againOrders)}
    </div>
    {!mix && <p className="ovv-quietly">{input.trafficFailed ? "Visits could not be loaded." : google ? "Google is still counting who is new." : "Connect Google Analytics to see who is new."}</p>}
    <div className="ovp-row ovp-row-11">
      <article className="ovp-card"><Head title="Where they are">{looked && <Go onClick={() => { window.location.hash = "#settings/shipping"; }}>Delivery prices</Go>}</Head>
        {!countries ? <Wait /> : !countries.length ? <Wait>No visits recorded in these days.</Wait> : <ul className="ovv-lines">{countries.map(c => <Line key={c.country} name={c.country} part={(c.came ?? c.orders.length) / most} tint="sky" onClick={c.orders.length ? () => behind({ title: `Bought from ${c.country}`, orders: c.orders }) : undefined}
          figures={<>{c.came !== null && <><b>{count(c.came)}</b> came, </>}{c.orders.length ? <><b>{c.orders.length}</b> bought</> : "none bought"}</>} />)}</ul>}
        {looked && <p className="ovv-quietly">{plural(looked.came || 0, "person", "people")} from {looked.country} looked and none bought. Check what delivery costs there.</p>}</article>
      <article className="ovp-card"><Head title="From first visit to buying" />
        {!waits ? <Wait>This fills in as new orders arrive.</Wait> : <ul className="ovv-lines">{waits.map(w => <Line key={w.key} name={w.name} figures={<b>{count(w.orders.length)}</b>} part={w.orders.length / long} tint="mint" onClick={w.orders.length ? () => behind({ title: w.name, orders: w.orders }) : undefined} />)}</ul>}</article>
    </div>
    <article className="ovp-card"><Head title="Searches that found nothing" />
      {input.visits.dailyFailed ? <Failed what="Searches" onRetry={input.onRetry} /> : !searches ? <Wait /> : !searches.length ? <Wait>{f.searchesCounted ? "Every search found a book." : "Searches aren't counted yet."}</Wait>
        : <ul className="ovv-lines ovv-asked">{searches.map(s => <Line key={s.words} name={s.words} figures={<b>{plural(s.n, "time")}</b>} part={s.n / asked} tint="apricot" end={<Go onClick={() => setWord(s.words)}>Add to a book</Go>} />)}</ul>}</article>
    <Drawer open={!!word} onClose={() => setWord(null)} title={`“${word || ""}”`} description="Pick the book people should find.">{word && <AddWord key={word} word={word} books={f.findable} save={f.addWord} done={() => setWord(null)} />}</Drawer>
  </>;
}

function AddWord({ word, books, save, done }: { word: string; books: any[]; save: (word: string, id: string) => Promise<void>; done: () => void }) {
  const [id, setId] = useState(""), [busy, setBusy] = useState(false);
  const add = async () => { setBusy(true); try { await save(word, id); toast.success("Added. That search finds it now."); done(); } catch (e) { toast.error(friendlyError(e, "save this book")); } finally { setBusy(false); } };
  return <div className="ovv-sheet"><SelectField label="Book" value={id} onChange={e => setId(e.target.value)}><option value="">Choose a book</option>{books.map(b => <option key={b.id} value={String(b.id)}>{b.title}</option>)}</SelectField>
    <div className="ovv-pick"><PrimaryButton disabled={!id} busy={busy} onClick={() => { void add(); }}>Add the word</PrimaryButton></div></div>;
}
