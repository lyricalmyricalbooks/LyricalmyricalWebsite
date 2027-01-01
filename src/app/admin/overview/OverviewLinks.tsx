// Visitors › Links on the computer: what each link brought, a new one in three boxes, the week around each post, and the
// sites that link here. visitorLinks.ts works it out; the phone's version is phone/VisitorsLinks.tsx.
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { shopDayKey } from "../../lib/shopDay";
import { copyText } from "../clipboard";
import { SITE } from "../linkpage/siteAddress";
import { Drawer, PrimaryButton, SecondaryButton, SelectField, TextField, Toggle, useConfirm } from "../riso/components";
import { friendlyError } from "../settingsLayout";
import { CoverBlock, Failed, Wait } from "./OverviewPageParts";
import type { PagesInput } from "./OverviewPages";
import type { SalesNote } from "./overviewNewLive";
import { useLinkMaker, useLinkRows, usePostReport, type Marks, type useLinks } from "./useVisitorLinks";
import { LINK_PLACES, MAX_LINK_NAME, NOT_KEPT, costOf, dayProblem, linkAddress, linkEver, marksIn, placeOf, suggestedName, type LinkPlaceId, type LinkRow, type VisitorLink } from "./visitorLinks";
import { dollars } from "./visitorsPage";
import { Go, Head, Line, count, plural, type Behind } from "./VisitorsParts";

const dayWords = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "UTC" });
const sold = (orders: unknown[], money: number) => (orders.length ? <>{orders.length} sold <b>{dollars(money)}</b></> : "none yet");
type Store = ReturnType<typeof useLinks>;
const SHOWN = 12;
type Open = { kind: "link"; key: string } | { kind: "day"; mark: SalesNote };

export function LinksTab({ input, store, marks: known, behind }: { input: PagesInput; store: Store; marks: Marks; behind: (b: Behind) => void }) {
  const { rows, sites } = useLinkRows(input, store.links), [open, setOpen] = useState<Open | null>(null), [all, setAll] = useState(false), { range } = input, { marks } = known;
  const most = Math.max(1, ...(rows || []).map(r => r.came || 0)), siteMost = Math.max(1, ...(sites || []).map(s => s.came)), days = useMemo(() => marksIn(marks, range.startKey, range.endKey), [marks, range.startKey, range.endKey]);
  const row = open?.kind === "link" ? rows?.find(r => r.key === open.key) : undefined, down = input.visits.dailyFailed || input.ordersFailed;
  const press = (r: LinkRow) => (r.link ? setOpen({ kind: "link", key: r.key }) : behind({ title: `Bought after ${r.name}`, orders: r.orders }));
  return <>
    <div className="ovp-row ovp-row-11">
      <article className="ovp-card"><Head title="What each one brought" />
        {store.failed ? <Failed what="Your links" onRetry={store.retry} /> : down ? <Failed what={input.ordersFailed ? "Orders" : "Visits"} onRetry={input.onRetry} /> : !rows ? <Wait /> : !rows.length ? <Wait>Make your first link, and what it brings shows here.</Wait>
          : <ul className="ovv-lines">{(all ? rows : rows.slice(0, SHOWN)).map(r => <Line key={r.key} name={<>{r.name} {r.at && <small>{r.at}</small>}</>} part={(r.came || 0) / most} tint={r.tint} onClick={r.link || r.orders.length ? () => press(r) : undefined}
            figures={<>{r.came === null ? "not counted yet" : <><b>{count(r.came)}</b> came</>}, {sold(r.orders, r.money)}</>} />)}</ul>}
        {rows && rows.length > SHOWN && !all && <div className="ovv-pick"><Go onClick={() => setAll(true)}>{`See all ${rows.length}`}</Go></div>}
      </article>
      <Maker input={input} store={store} />
    </div>
    <div className="ovp-row ovp-row-11">
      <article className="ovp-card"><Head title="The week after" />
        {!days.length && known.part ? (known.part === "failed" ? <Failed what="What happened" onRetry={known.retry} /> : <Wait />) : !days.length ? <Wait>Mark a link on the chart, or add a note, to compare the week after it.</Wait>
          : <ul className="ovv-days">{days.slice(0, 10).map(m => <li key={m.id}><button type="button" className="ovv-line" onClick={() => setOpen({ kind: "day", mark: m })}><span className="ovv-line-name">{m.text}</span><span className="ovv-line-figures">{dayWords(m.day)}</span></button></li>)}</ul>}
      </article>
      <article className="ovp-card"><Head title="Sites that link to you" />
        {input.trafficFailed || down ? <Failed what={input.ordersFailed ? "Orders" : "Visits"} onRetry={input.onRetry} /> : !sites ? <Wait /> : !sites.length ? <Wait>Nobody came from another website in these days.</Wait>
          : <ul className="ovv-lines">{sites.slice(0, 12).map(s => <Line key={s.site} name={<>{s.site} {s.page && <small>{s.page}</small>}</>} badge={s.isNew ? "New" : null} part={s.came / siteMost} tint="track" onClick={s.orders.length ? () => behind({ title: `Bought after ${s.site}`, orders: s.orders }) : undefined}
            figures={<><b>{count(s.came)}</b> came, {sold(s.orders, s.money)}</>} />)}</ul>}
      </article>
    </div>
    <Drawer open={!!(row?.link || open?.kind === "day")} onClose={() => setOpen(null)} title={row?.name || (open?.kind === "day" ? open.mark.text : "")} description={row?.link ? `${row.at}, ${dayWords(row.link.day)}` : open?.kind === "day" ? dayWords(open.mark.day) : undefined}>
      {row?.link ? <LinkSheet key={row.key} row={row} link={row.link} input={input} store={store} behind={b => { setOpen(null); behind(b); }} done={() => setOpen(null)} /> : open?.kind === "day" ? <Week day={open.mark.day} input={input} /> : null}
    </Drawer>
  </>;
}

function Maker({ input, store }: { input: PagesInput; store: Store }) {
  const m = useLinkMaker(input, store), [busy, setBusy] = useState(false), place = placeOf(m.place), draft = m.draft(place.name), groups = [...new Set(m.places.map(p => p.group))];
  const keep = async (link: VisitorLink) => { setBusy(true); try { await m.save(link); return true; } catch (e) { toast.error(friendlyError(e, "save this link")); return false; } finally { setBusy(false); } };
  // Copied first: a browser only allows it right at the press.
  const copy = async () => { if (!draft) return; const copied = copyText(linkAddress(draft, SITE), "Link"), kept = !!m.made || await keep(draft); await copied; if (!kept) toast.error(NOT_KEPT); };
  const mark = async () => { if (draft && await keep({ ...draft, mark: !draft.mark })) toast.success(draft.mark ? "Taken off the chart" : "Marked on the chart"); };
  return (
    <article className="ovp-card ovv-make"><Head title="Make a link" />
      <SelectField label="Goes to" value={m.path} onChange={e => m.set({ path: e.target.value })}>{groups.map(g => <optgroup key={g} label={g}>{m.places.filter(p => p.group === g).map(p => <option key={p.id} value={p.value}>{p.label}</option>)}</optgroup>)}</SelectField>
      <SelectField label="You will put it in" value={m.place} onChange={e => m.set({ place: e.target.value as LinkPlaceId })}>{LINK_PLACES.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</SelectField>
      <TextField label="Call it" maxLength={MAX_LINK_NAME} value={m.name ?? suggestedName(m.label, place.name, m.today)} onChange={e => m.set({ name: e.target.value })} />
      <p className="ovv-address">{draft ? linkAddress(draft, SITE).replace(/^https:\/\//, "") : store.failed ? "Your links could not be loaded." : "…"}</p>
      <div className="ovv-pick"><PrimaryButton onClick={() => { void copy(); }} disabled={!draft} busy={busy}>Copy link</PrimaryButton><SecondaryButton aria-pressed={!!m.made?.mark} onClick={() => { void mark(); }} disabled={!draft || busy}>{m.made?.mark ? "On the chart" : "Mark it on the chart"}</SecondaryButton></div>
    </article>
  );
}

function LinkSheet({ row, link, input, store, behind, done }: { row: LinkRow; link: VisitorLink; input: PagesInput; store: Store; behind: (b: Behind) => void; done: () => void }) {
  const ever = useMemo(() => linkEver(link, input.paid || []), [link, input.paid]), [cost, setCost] = useState(link.cost === null ? "" : String(link.cost)), [day, setDay] = useState(link.day), [busy, setBusy] = useState(false), [confirm, asked] = useConfirm();
  const typed = costOf(cost), wrong = typed === undefined ? "Type an amount, like 40." : undefined, wrongDay = dayProblem(day, shopDayKey(Date.now())), changed = typed !== link.cost || day !== link.day;
  const save = async (patch: Partial<VisitorLink>) => { setBusy(true); try { await store.change(rows => rows.map(l => (l.id === link.id ? { ...l, ...patch } : l))); } catch (e) { toast.error(friendlyError(e, "save this link")); } finally { setBusy(false); } };
  const remove = async () => {
    if (!await confirm({ title: `Delete ${link.name}?`, message: "Its name and cost go. The link itself keeps working, and its orders keep where they came from.", confirmLabel: "Delete link" })) return;
    try { await store.change(rows => rows.filter(l => l.id !== link.id)); done(); } catch (e) { toast.error(friendlyError(e, "delete this link")); }
  };
  return (
    <div className="ovv-sheet">
      <div className="ovv-trio"><div><b>{row.came === null ? "—" : count(row.came)}</b><span>{row.came === null ? "not counted yet" : "came by"}</span></div>
        {row.orders.length ? <button type="button" onClick={() => behind({ title: `Bought after ${link.name}`, orders: row.orders })}><b>{row.orders.length}</b><span>{row.orders.length === 1 ? "order" : "orders"}</span></button> : <div><b>0</b><span>orders</span></div>}
        <div><b>{dollars(row.money)}</b><span>came in</span></div></div>
      <p className="ovv-address">{linkAddress(link, SITE).replace(/^https:\/\//, "")}</p>
      <div className="ovv-pick"><PrimaryButton onClick={() => { void copyText(linkAddress(link, SITE), "Link"); }}>Copy link</PrimaryButton></div>
      <div className="ovv-cost">
        <TextField label="What it cost, in dollars" inputMode="decimal" placeholder="Nothing" value={cost} error={wrong} onChange={e => setCost(e.target.value)} />
        {link.cost !== null && <p>It cost {dollars(link.cost)} and has brought in <b>{dollars(ever.money)}</b> from {plural(ever.orders.length, "order")} so far.</p>}
      </div>
      <TextField label="The day it went out" type="date" max={shopDayKey(Date.now())} value={day} error={wrongDay} onChange={e => setDay(e.target.value)} />
      {changed && <div className="ovv-pick"><PrimaryButton busy={busy} disabled={typed === undefined || !!wrongDay} onClick={() => { void save({ cost: typed ?? null, day }); }}>Save</PrimaryButton></div>}
      <Toggle label="Mark it on the chart" checked={link.mark} disabled={busy} onChange={mark => { void save({ mark }); }} />
      <Week day={link.day} input={input} />
      <div className="ovv-pick"><SecondaryButton onClick={() => { void remove(); }}>Delete link</SecondaryButton></div>
      {asked}
    </div>
  );
}

/** The days after one day beside as many before it, for the whole shop. */
function Week({ day, input }: { day: string; input: PagesInput }) {
  const { report: r, failed, retry } = usePostReport(day, input), byId = useMemo(() => new Map((input.books || []).map(b => [String(b.id), b])), [input.books]);
  if (failed || input.ordersFailed) return <Failed what="These days" onRetry={failed ? retry : input.onRetry} />;
  if (!r) return <Wait />;
  if (!r.days) return <Wait>Come back tomorrow to see what it did.</Wait>;
  const rows: Array<[string, string, string]> = [...(r.came ? [["Visits", count(r.came[0]), count(r.came[1])] as [string, string, string]] : []), ["Orders", count(r.bought[0]), count(r.bought[1])], ["Came in", dollars(r.money[0]), dollars(r.money[1])]];
  return <>
    <h3 className="ovp-h2">{r.days === 1 ? "The day it went out" : `${r.days === 7 ? "The week" : `The ${r.days} days`} after`}</h3>
    <div className="ovv-table" role="table" aria-label="Before and after">
      <div role="row"><span role="columnheader">Whole shop</span><span role="columnheader">{r.days === 1 ? "Day before" : `${r.days} days before`}</span><span role="columnheader">After</span></div>
      {rows.map(([name, was, now]) => <div role="row" key={name}><b role="cell">{name}</b><span role="cell">{was}</span><span role="cell">{now}</span></div>)}
    </div>
    <h3 className="ovp-h2">Books that moved</h3>
    {!r.books.length ? <Wait>No book did better than before.</Wait> : <ul className="ovv-books">{r.books.map(b => <li key={b.id}><button type="button" className="ovv-book" onClick={() => input.onEditBook?.(b.id)}><CoverBlock book={byId.get(b.id)} title={b.title} size="sm" />
      <span className="ovv-line"><span className="ovv-line-name">{b.title}</span><span className="ovv-line-figures">{b.sold[1] > 0 && <><b>{b.sold[1]}</b> sold{b.opened ? ", " : ""}</>}{b.opened && <><b>{count(b.opened[1])}</b> opened, {count(b.opened[0])} before</>}</span></span></button></li>)}</ul>}
  </>;
}
