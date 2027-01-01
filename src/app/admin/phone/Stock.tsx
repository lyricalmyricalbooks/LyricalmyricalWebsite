// Stock: what is left of every title, one title's count and its story, and several arriving at once. Counts are read, saved,
// asked about and undone by useInventory, as on the Inventory page; a book the inventory app counts is only shown here.
import { useEffect, useMemo, useState } from "react";
import { INVENTORY_APP_URL } from "../appSwitch";
import { inventoryApi, type InventoryLogEntry } from "../inventoryApi";
import { ADJUST_REASONS, inventorySummary, type AdjustReason, type InventoryRow, type StockStatus } from "../inventoryInsights";
import { smallPhotoUrl } from "../../features/site/photoSources";
import { useSettingsDirty } from "../settingsDirty";
import { forgetInventory, rowName, saveInventoryCsv, useInventory, type StockItem } from "../useInventory";
import { alsoForget } from "./useLoad";
import { Big, Btn, Card, Chips, Clear, Failed, FindBox, InSheet, Keypad, LinkBtn, List, Nums, PageTop, Pic, Pill, Round, Row, Say, Screen, Sec, Waiting, usePh, type PhoneApp } from "./kit";
import { askFirst } from "./askFirst";
import { cad, cad0, dayWords, many } from "./orderWork";
import { at, bookAt, full } from "./phoneRoute";

const WHY: Record<string, string> = { Received: "Arrived", "Count correction": "Counted again" };
const why = (r: string) => WHY[r] || r;
const WHYS = ADJUST_REASONS.map((r) => [r, why(r)] as [(typeof ADJUST_REASONS)[number], string]);
const STATE: Record<StockStatus, string> = { out: "None left", low: "Low", reprint: "Going fast", ok: "", digital: "File", untracked: "Not counted", bundle: "Box set", giftCard: "Gift card" };
alsoForget(forgetInventory);
const useStock = (ph: PhoneApp) => useInventory({ keep: true, ask: askFirst(ph), toast: (t, o) => ph.toast(t, { bad: o?.tone === "err" || o?.tone === "warn", label: o?.actionLabel, run: o?.onAction }) });
const photo = (r: InventoryRow) => { const first = r.book?.photos?.[0]; return (typeof first === "string" ? first : smallPhotoUrl(first, 160)) || (typeof r.book?.coverImage === "string" ? r.book.coverImage : ""); };
const copies = (n: number) => many(n, "copy", "copies");
/** "Shelf B2, 3 sold this month, about 4 months left" */
function storyOf(r: InventoryRow): string {
  const left = r.coverDays === null ? "" : r.coverDays < 1 ? "" : r.coverDays < 45 ? `about ${many(r.coverDays, "day")} left` : `about ${many(Math.round(r.coverDays / 30), "month")} left`;
  return [r.edition, r.shelfLocation && `shelf ${r.shelfLocation}`, r.draft ? "draft" : r.archived ? "put away" : "", r.kind === "stock" && (r.sold30 ? `${r.sold30} sold this month` : "none sold this month"), left].filter(Boolean).join(", ").replace(/^\w/, (c) => c.toUpperCase());
}
const Count = ({ r }: { r: InventoryRow }) => (r.kind !== "stock" ? <Pill>{STATE[r.status]}</Pill> : <span className={r.status === "out" ? "bad b6" : r.status === "low" ? "warn" : "b6"}>{r.stock}</span>);

type Show = "all" | "out" | "low" | "reprint" | "ok" | "other";
const fits = (r: InventoryRow, s: Show) => s === "all" || (s === "other" ? r.kind !== "stock" : r.status === s);

export function Stock() {
  const ph = usePh(), s = useStock(ph);
  const [show, setShow] = useState<Show>("all"), [q, setQ] = useState(""), [hidden, setHidden] = useState(false);
  const all = useMemo(() => s.everything.filter((r) => hidden || (!r.archived && !r.draft)), [s.everything, hidden]), sum = useMemo(() => inventorySummary(all, s.costs), [all, s.costs]);
  const rows = useMemo(() => { const w = q.trim().toLowerCase(); return all.filter((r) => fits(r, show) && (!w || `${r.title} ${r.edition} ${r.shelfLocation}`.toLowerCase().includes(w))).sort((a, b) => Number(!a.editable) - Number(!b.editable) || a.stock - b.stock || a.title.localeCompare(b.title)); }, [all, show, q]);
  if (!s.readAt) return <Screen top={<PageTop title="Stock" />}>{s.failed ? <Failed what="Your stock" retry={() => { void s.load(); }} /> : <Waiting label="Loading your stock" />}</Screen>;
  const n = (x: Show) => all.filter((r) => fits(r, x)).length, put = s.everything.filter((r) => r.archived || r.draft).length;
  const more = () => ph.openSheet({ title: "Stock", node: <InSheet><List>
    <Row lo icon="send" t="Save as a spreadsheet" onClick={() => ph.closeSheet(() => { if (rows.length) saveInventoryCsv(rows); else ph.toast("There is nothing in this list"); })} />
    {put > 0 && <Row lo icon="eye" t={hidden ? "Leave out drafts and put away ones" : `Show ${many(put, "draft")} and put away ones`} next={false} onClick={() => ph.closeSheet(() => setHidden(!hidden))} />}
    <Row lo icon="doc" t="The whole page" onClick={() => ph.go(full("inventory"))} />
  </List></InSheet> });
  const low = () => ph.openSheet({ title: "Say “low” at", node: <Keypad start={String(s.threshold)} after="copies" sub="For every book in the shop" button="Save" save={async (x) => { await s.saveThreshold(x); ph.closeSheet(); }} /> });
  const filters: Array<[Show, string, number?]> = [["all", "All"], ...([["out", "None left"], ["low", "Low"], ["reprint", "Going fast"], ["ok", "Fine"], ["other", "Not counted"]] as Array<[Show, string]>).map(([id, t]) => [id, t, n(id)] as [Show, string, number]).filter(([id, , c]) => c > 0 || id === show)];
  return (
    <Screen top={<PageTop title="Stock" right={<Round n="dots" label="More for stock" onClick={more} />} />} foot={<Btn k w icon="plus" onClick={() => ph.go(at("receive"))}>Receive books</Btn>}>
      <Big title={copies(sum.units)} sub={`${cad0(sum.value)} on the shelf${sum.costedRows ? `, ${cad0(sum.costValue)} at cost` : ""}`} />
      {s.partial.length > 0 && <Say tone="hot" icon="alert">Couldn't read {s.partial.join(", ")}. <button type="button" className="intext" onClick={() => { void s.load(); }}>Try again</button></Say>}
      {all.length > 8 && <FindBox label="Title or shelf" value={q} onChange={setQ} />}
      <Chips label="Which books" value={show} onChange={setShow} items={filters} />
      {rows.length ? <List>{rows.map((r) => <Row key={r.id} pic={<Pic c="th" src={photo(r)} name={r.title} />} t={r.title} d={storyOf(r)} end={<Count r={r} />} onClick={() => ph.go(at("stock-one", r.id))} />)}</List>
        : all.length ? <p className="quiet">None here.</p> : <Clear title="No books yet" sub="Add one in Books and its copies show here." />}
      <Sec title="For the whole shop" />
      <List>
        <Row lo icon="tally" t="Say “low” at" end={copies(s.threshold)} onClick={low} />
        <Row lo icon="clock" t="People waiting for a book" onClick={() => ph.go(at("waitlist"))} />
        <Row lo icon="link" t="The link with the inventory app" onClick={() => ph.go("#inventory/link")} />
      </List>
    </Screen>
  );
}

const words = (h: InventoryLogEntry) => `${h.delta > 0 ? "+" : ""}${h.delta}`.replace("-", "−");
export function StockOne({ arg }: { arg: string }) {
  const ph = usePh(), s = useStock(ph), r = s.everything.find((x) => x.id === arg);
  if (!r) return <Screen top={<PageTop title="Stock" />}>{s.failed ? <Failed what="This book" retry={() => { void s.load(); }} /> : s.loading ? <Waiting /> : <Big title="Not here" sub="This book isn't in your shop any more." />}</Screen>;
  return <One key={r.id} r={r} s={s} />;
}
function One({ r, s }: { r: InventoryRow; s: ReturnType<typeof useInventory> }) {
  const ph = usePh(), linked = s.linked(r), busy = s.saving.has(r.id), counted = r.kind === "stock" && !linked;
  /** What the number should be: so many more or fewer than now, or a count that was typed. */
  const [by, setBy] = useState(0), [typed, setTyped] = useState<number | null>(null), [reason, setReason] = useState<AdjustReason>("Count correction");
  const [log, setLog] = useState<InventoryLogEntry[] | null>(null), [lost, setLost] = useState(false), cost = s.costs[r.bookId];
  const read = () => { setLost(false); inventoryApi.history(r.bookId).then(setLog, () => setLost(true)); };
  useEffect(read, [r.bookId]);
  const to = Math.max(0, typed ?? r.stock + by), changed = to !== r.stock;
  useSettingsDirty("phone-stock", counted && changed && !busy);
  const step = (d: 1 | -1) => { if (typed !== null) setTyped(Math.max(0, typed + d)); else setBy(Math.max(-r.stock, by + d)); };
  const fresh = () => { setBy(0); setTyped(null); };
  const save = async () => { const done = await s.change(r, typed === null ? { kind: "delta", delta: to - r.stock } : { kind: "set", to, expected: r.stock }, reason, { undone: read }); if (done) { fresh(); read(); } };
  const type = () => ph.openSheet({ title: "How many are there?", node: <Keypad start={String(to)} after="copies" button="Use this" save={(n) => { setTyped(n); setBy(0); ph.closeSheet(); }} /> });
  const price = () => ph.openSheet({ title: "What one copy costs you", node: <Keypad dot start={cost ? String(cost) : ""} before="CA$" sub="Only you see this. 0 takes it off." button="Save" save={async (n) => { await s.saveMany([], [[r.bookId, n || null]], reason); ph.closeSheet(); }} /> });
  return (
    <Screen top={<PageTop title={r.title} />} foot={counted ? <>{changed && <Btn disabled={busy} onClick={fresh}>Put back</Btn>}<Btn k w busy={busy} disabled={!changed || !ph.online} onClick={() => { void save(); }}>{changed ? `Save ${to}` : "Save"}</Btn></> : undefined}>
      {r.edition && <Big title={r.edition} sub={r.title} />}
      {r.kind === "stock" ? <Card cls="count"><div className="step">
        {counted && <Round n="minus" label="One fewer" disabled={busy || to <= 0} onClick={() => step(-1)} />}
        {counted ? <button type="button" className="big" aria-label={`${copies(to)}. Type the count`} disabled={busy} onClick={type}>{to}</button> : <span className="big">{r.stock}</span>}
        {counted && <Round n="plus" label="One more" disabled={busy} onClick={() => step(1)} />}
      </div><p className="sm2" aria-live="polite">{changed ? `${r.stock} now, ${to > r.stock ? `${to - r.stock} more` : `${r.stock - to} fewer`}` : r.stock === 1 ? "copy on the shelf" : "copies on the shelf"}</p></Card> : null}
      {linked && <><Say icon="link">The inventory app keeps count of this one. Change it there, and your site follows.</Say><LinkBtn full href={INVENTORY_APP_URL}>Open the inventory app</LinkBtn></>}
      {r.kind !== "stock" && <Say>{r.kind === "digital" ? "This is a file, so it never runs out." : r.kind === "bundle" ? (r.bundleSets == null ? "A box set. None of its books run out." : `A box set. ${many(r.bundleSets, "set")} can be made from the books you have.`) : r.kind === "giftCard" ? "A gift card, so there is nothing to count." : "Your site doesn't count this one. Turn counting on in the book."}</Say>}
      {counted && <><Sec title="Why" /><div className="opts" role="group" aria-label="Why it changed">{WHYS.map(([id, t]) => <button type="button" key={id} aria-pressed={reason === id} onClick={() => setReason(id)}>{t}</button>)}</div></>}
      {r.kind === "stock" && <><div className="gap2" /><Nums items={[[r.sold30, "sold this month"], [!r.stock ? "None" : r.coverDays === null ? "Plenty" : r.coverDays < 45 ? many(r.coverDays, "day") : many(Math.round(r.coverDays / 30), "month"), "left at this pace"]]} /></>}
      <List>
        <Row lo icon="cash" t="What one copy costs you" end={cost ? cad(cost) : "Add it"} onClick={price} />
        {r.shelfLocation && <Row lo icon="pin" t={`Shelf ${r.shelfLocation}`} />}
        <Row lo icon="books" t="The book" onClick={() => ph.go(bookAt(r.bookId))} />
      </List>
      <Sec title="What changed" />
      {lost ? <Failed what="Its story" retry={read} /> : !log ? <Waiting /> : log.length ? <List>{log.slice(0, 40).map((h) => <Row key={h.id} wrap t={why(h.reason)} d={[h.edition, dayWords(h.at), `${h.from} to ${h.to}`, h.note].filter(Boolean).join(", ")} end={words(h)} />)}</List> : <p className="quiet">Nothing was changed by hand yet. Sales take copies off by themselves.</p>}
    </Screen>
  );
}

type How = "add" | "off" | "set";
export function Receive() {
  const ph = usePh(), s = useStock(ph);
  const [how, setHow] = useState<How>("add"), [reason, setReason] = useState<AdjustReason>("Received"), [q, setQ] = useState(""), [put, setPut] = useState<Record<string, { how: How; n: number }>>({}), [notes, setNotes] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  const rows = useMemo(() => s.everything.filter((r) => r.editable && !r.archived).sort((a, b) => a.title.localeCompare(b.title) || a.edition.localeCompare(b.edition)), [s.everything]);
  const mine = rows.filter((r) => !s.linked(r)), theirs = rows.length - mine.length;
  const after = (r: InventoryRow) => { const p = put[r.id]; return !p ? r.stock : p.how === "add" ? r.stock + p.n : p.how === "off" ? Math.max(0, r.stock - p.n) : p.n; };
  const changed = mine.filter((r) => after(r) !== r.stock);
  useSettingsDirty("phone-receive", changed.length > 0 && !busy);
  const set = (r: InventoryRow, n: number) => setPut((m) => { const next = { ...m }; if (n <= 0 && how !== "set") delete next[r.id]; else next[r.id] = { how, n: Math.max(0, n) }; return next; });
  const num = (r: InventoryRow) => { const p = put[r.id]; return p && p.how === how ? p.n : how === "set" ? r.stock : 0; };
  const type = (r: InventoryRow) => ph.openSheet({ title: rowName(r), node: <Keypad start={String(num(r))} sub={`${r.stock} on the shelf now`} button={how === "add" ? "Add these" : how === "off" ? "Take these off" : "Set to this"} save={(n) => { set(r, n); ph.closeSheet(); }} /> });
  const save = async () => {
    setBusy(true);
    const items: StockItem[] = changed.map((row) => { const p = put[row.id]; return { row, ch: p.how === "set" ? { kind: "set", to: p.n, expected: row.stock } : { kind: "delta", delta: p.how === "add" ? p.n : -p.n } }; });
    const done = await s.saveMany(items, [], reason);
    setBusy(false);
    if (!done) return;
    setNotes(Object.fromEntries(Object.entries(done.out).filter(([, x]) => !x.ok).map(([id, x]) => [id, x.text])));
    setPut((m) => Object.fromEntries(Object.entries(m).filter(([id]) => done.out[id] && !done.out[id].ok)));
    if (Object.values(done.out).every((x) => x.ok)) window.setTimeout(ph.back, 0);
  };
  const w = q.trim().toLowerCase(), shown = mine.filter((r) => !w || `${r.title} ${r.edition} ${r.shelfLocation}`.toLowerCase().includes(w));
  return (
    <Screen top={<PageTop close title="Receive and correct" />} foot={<Btn k w busy={busy} disabled={!changed.length || !ph.online} onClick={() => { void save(); }}>{changed.length ? `Save ${many(changed.length, "book")}` : "Change one first"}</Btn>}>
      {!s.readAt ? (s.failed ? <Failed what="Your stock" retry={() => { void s.load(); }} /> : <Waiting />) : <>
        <Chips label="What to do" value={how} onChange={setHow} items={[["add", "Add"], ["off", "Take off"], ["set", "Set to"]]} />
        <div className="opts" role="group" aria-label="Why">{WHYS.map(([id, t]) => <button type="button" key={id} aria-pressed={reason === id} onClick={() => setReason(id)}>{t}</button>)}</div>
        <div className="gap2" />
        {mine.length > 8 && <FindBox label="Title or shelf" value={q} onChange={setQ} />}
        {shown.length ? <List>{shown.map((r) => { const t = after(r), name = rowName(r); return (
          <div className="row cnt" key={r.id}><Pic c="th" src={photo(r)} name={r.title} /><span className="m"><span className="t">{r.title}</span><span className="d">{r.edition && `${r.edition}, `}{t !== r.stock ? <b>{r.stock} to {t}</b> : `${r.stock} now`}{notes[r.id] && <em className="bad">{notes[r.id]}</em>}</span></span>
            <span className="adj"><Round n="minus" label={`One fewer of ${name}`} disabled={busy || num(r) <= 0} onClick={() => set(r, num(r) - 1)} /><button type="button" aria-label={`${num(r)} of ${name}. Type a number`} onClick={() => type(r)}>{num(r)}</button><Round n="plus" label={`One more of ${name}`} disabled={busy} onClick={() => set(r, num(r) + 1)} /></span></div>); })}</List> : <p className="quiet">{mine.length ? "No book by that name." : "No book is counted here."}</p>}
        {theirs > 0 && <p className="quiet">{theirs === 1 ? "1 book is" : `${theirs} books are`} counted in the inventory app. Receive {theirs === 1 ? "it" : "them"} there.</p>}
      </>}
    </Screen>
  );
}
