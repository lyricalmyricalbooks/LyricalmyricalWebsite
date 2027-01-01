// Launches: who is waiting for each coming book, early buying, putting it on sale, and how it went. Reads and saves through
// launches/launchesApi and launches/useLaunch, as the page on a computer does. Nothing opens or goes on sale by itself.
import { useState } from "react";
import { adminApi } from "../api";
import { plainError } from "../plainError";
import { DEFAULT_SETTINGS, type TemplateKey } from "../emailDefaults";
import { openEmailWords } from "../emailFocus";
import { saveList } from "../launches/launchParts";
import { Letter, letterOf, stepsOf } from "../launches/LaunchSteps";
import { launchBooks } from "../launches/launchBooks";
import { launchesApi, type EarlyChoice, type EarlyWho, type LaunchList, type OneLaunch } from "../launches/launchesApi";
import { buyerRows, count, dateProblem, dayWords, hourBars, joinBars, joinedWords, keepChoices, keepWords, momentWords, MOST, mostWords, nextLine, reachLine, soldLine, takings, usualDay, WHO, whoLabel } from "../launches/launchWords";
import { choiceOf, useLaunch } from "../launches/useLaunch";
import { useSettingsDirty } from "../settingsDirty";
import { shopDayKey } from "../../lib/shopDay";
import { Big, Btn, Clear, Failed, Fields, FindBox, Gap, InSheet, List, Pic, Pick, Pill, Round, Row, Say, Screen, PageTop, Sec, Sure, Toggle, Waiting, Who, Nums, usePh, type Field, type PhoneApp, type Values } from "./kit";
import { Chart } from "./Chart";
import { forgetLoad, useLoad } from "./useLoad";
import { bookAt, at } from "./phoneRoute";

const launchAt = (id: string) => `#launches/${encodeURIComponent(id)}`;
const forgetList = () => forgetLoad("launches");
/** "28 days", or "Soon" with no date. */
const untilWords = (date: string) => { const n = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${shopDayKey(Date.now())}T00:00:00Z`)) / 86_400_000); return !date ? "Soon" : n > 1 ? `${n} days` : n === 1 ? "Tomorrow" : n === 0 ? "Today" : "Its day has passed"; };
const weekBars = (weeks: LaunchList["weeks"]) => joinBars(weeks).map((b) => ({ n: b.value, label: b.end, tip: b.tip }));

export function Launches() {
  const ph = usePh(), { data, failed, again } = useLoad<LaunchList>("launches", () => launchesApi.list());
  const foot = <Btn k w icon="plus" onClick={() => ph.go(at("launch-new"))}>Plan a launch</Btn>;
  if (!data) return <Screen top={<PageTop title="Launches" />}>{failed ? <Failed what="Your launches" retry={() => { void again(); }} /> : <Waiting label="Loading your launches" />}</Screen>;
  const { upcoming, past, weeks } = data, next = upcoming.find((l) => !l.draft) || upcoming[0], rest = upcoming.filter((l) => l !== next);
  return (
    <Screen top={<PageTop title="Launches" />} foot={foot}>
      {next ? <button type="button" className="hot lead" onClick={() => ph.go(launchAt(next.id))}>
        {next.photo && <img src={next.photo} alt="" />}
        <span><span className="big">{untilWords(next.date)}</span><span className="b6">{next.title}</span><span className="sm3">{nextLine(next)}</span></span>
      </button> : <Clear title="Nothing planned" sub="Choose a book. Your site shows it as coming soon, with a list readers can join." />}
      {weeks.some((w) => w.n) && <Chart title="Joined a list" bars={weekBars(weeks)} rest={`${count(weeks[weeks.length - 1]?.n || 0)} this week`} />}
      {rest.length > 0 && <><Sec title="Coming up" /><List>{rest.map((l) => <Row key={l.id} pic={<Pic src={l.photo} name={l.title} />} t={l.title} d={l.date ? dayWords(l.date) : "No date yet"} end={l.draft ? <Pill>Draft</Pill> : `${count(l.waiting)} waiting`} onClick={() => ph.go(launchAt(l.id))} />)}</List></>}
      {past.length > 0 && <><Sec title="Already out" /><List>{past.map((l) => <Row key={l.id} pic={<Pic src={l.photo} name={l.title} />} t={l.title} d={`${momentWords(l.launchedAt)}, ${takings(l.firstDay)} on the first day`} onClick={() => ph.go(launchAt(l.id))} />)}</List></>}
    </Screen>
  );
}

const dayFields = (v: Values): Array<Field | false> => [{ id: "known", label: "I have a date", kind: "switch", hint: v.known === "1" ? undefined : "Your site says “Coming soon”. Add the date later." }, v.known === "1" && { id: "day", label: "When it comes out", kind: "date" }];
const dayWrong = (v: Values) => (v.known !== "1" ? "" : !v.day ? "Choose a date." : dateProblem(v.day));

export function LaunchNew() {
  const ph = usePh(), { data: books, failed, again } = useLoad("launch-books", async () => launchBooks(await adminApi.getAllBooks({ includePrivate: false })));
  const [id, setId] = useState(""), [q, setQ] = useState(""), [v, setV] = useState<Values>({ known: "1", day: usualDay() }), [busy, setBusy] = useState(false), [done, setDone] = useState(false);
  const book = books?.find((b) => b.id === id), wrong = dayWrong(v), shown = (books || []).filter((b) => `${b.title} ${b.author}`.toLowerCase().includes(q.trim().toLowerCase()));
  useSettingsDirty("phone-launch-new", !!id && !done);
  const save = async () => {
    if (!book || wrong) return;
    setBusy(true);
    try { await launchesApi.start(book.id, book.title, v.known === "1" ? v.day : "", true); forgetList(); forgetLoad("launch-books"); setDone(true); ph.toast("Planned"); window.setTimeout(() => ph.go(launchAt(book.id), true), 0); }
    catch (e) { ph.toast(plainError(e, "That launch wasn't saved"), { bad: true }); setBusy(false); }
  };
  return (
    <Screen top={<PageTop close title="Plan a launch" />} foot={<Btn k w busy={busy} disabled={!book || !!wrong || !ph.online} onClick={() => { void save(); }}>Plan it</Btn>}>
      <div className="formtop"><Fields v={v} set={(k, x) => setV((s) => ({ ...s, [k]: x }))} wrong={{ day: wrong }} fields={dayFields(v)} /></div>
      {book && <Say tone={book.onSale ? "hot" : undefined} icon={book.onSale ? "alert" : "help"}>{book.onSale ? `${book.title} is on sale now. It comes off sale until you put it back, and its page shows a list to join.` : `${book.title} is still a draft. Readers can join its list once you publish the book.`}</Say>}
      <Sec title="Which book" />
      {!books ? (failed ? <Failed what="Your books" retry={() => { void again(); }} /> : <Waiting />) : <>
        {books.length > 8 && <FindBox label="Find a book" value={q} onChange={setQ} />}
        {shown.map((b) => <Pick key={b.id} on={b.id === id} t={b.title} d={b.onSale ? "On sale now" : "Draft"} onClick={() => setId(b.id)} />)}
        {!shown.length && <p className="quiet">{q ? "No book by that name." : "Every book is already coming or on pre-order."}</p>}</>}
    </Screen>
  );
}

const changeDate = (ph: PhoneApp, l: OneLaunch, again: () => void) => ph.openSheet({ title: l.date ? "Change the date" : "Add a date", node: <DateForm l={l} again={again} /> });
function DateForm({ l, again }: { l: OneLaunch; again: () => void }) {
  const ph = usePh(), [v, setV] = useState<Values>({ known: "1", day: l.date || usualDay() }), [busy, setBusy] = useState(false), next = v.known === "1" ? v.day : "", wrong = dayWrong(v);
  const save = async () => { setBusy(true); try { await launchesApi.start(l.id, l.title, next, false); forgetList(); ph.toast("Date saved"); ph.closeSheet(again); } catch (e) { ph.toast(plainError(e, "The date wasn't changed"), { bad: true }); setBusy(false); } };
  return (
    <InSheet foot={<Btn k full busy={busy} disabled={!!wrong || next === l.date} onClick={() => { void save(); }}>Save the date</Btn>}>
      <Fields v={v} set={(k, x) => setV((s) => ({ ...s, [k]: x }))} wrong={{ day: wrong }} fields={dayFields(v)} />
      <p className="sm2">Your site shows the new date straight away. Nobody is emailed about it, and nothing goes on sale by itself.</p>
    </InSheet>
  );
}

/** On sale now, or as pre-orders while the copies are on their way. */
function GoOnSale({ l, copies, waiting, mailOn }: { l: OneLaunch; copies: number | null; waiting: number; mailOn: boolean }) {
  const ph = usePh(), none = copies === 0, canPre = !!l.date && !dateProblem(l.date), [pre, setPre] = useState(none), [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await launchesApi.release(l.id, l.title, pre); forgetList(); ph.toast(pre ? "Open for pre-orders" : "On sale"); ph.closeSheet(ph.back); }
    catch (e) { ph.toast(plainError(e, pre ? "Pre-orders didn't open" : "It wasn't put on sale"), { bad: true }); setBusy(false); }
  };
  return (
    <InSheet foot={<Btn k full busy={busy} disabled={pre ? !canPre : none} onClick={() => { void go(); }}>{pre ? "Open pre-orders" : "Put it on sale"}</Btn>}>
      <Pick on={!pre} disabled={none} t="Sell it now" d={none ? "There are no copies in stock" : copies === null ? "Readers can order it straight away" : `${count(copies)} in stock`} onClick={() => setPre(false)} />
      <Pick on={pre} disabled={!canPre && !none} t="Take pre-orders" d={canPre ? `They pay now. The page says it ships on ${dayWords(l.date)}` : "Add a date first"} onClick={() => setPre(true)} />
      <p className="sm2">{!waiting ? "Nobody is on the list, so no email goes out." : mailOn ? `${waiting === 1 ? "1 reader gets" : `${count(waiting)} readers get`} the “Out now” email as soon as you press this.` : "The “Out now” email is switched off, so nobody is emailed."}</p>
    </InSheet>
  );
}

const OTHER = "other", numbers = (own: boolean, value: number) => (own ? OTHER : String(value));
function Early({ id, saved, choice, set, settled, mailOn, problem }: { id: string; saved: NonNullable<OneLaunch["early"]>; choice: EarlyChoice; set: (c: EarlyChoice) => void; settled: boolean; mailOn: boolean; problem: string }) {
  const ph = usePh(), have = saved.copies;
  const [own, setOwn] = useState(() => ({ first: choice.who === "first" && choice.first !== 20, keep: !!have && !keepChoices(have).includes(choice.keep), max: !MOST.includes(choice.max) }));
  const v: Values = { who: own.first && choice.who === "first" ? OTHER : choice.who, first: String(choice.first || ""), keep: numbers(own.keep, choice.keep), keepN: String(choice.keep || ""), max: numbers(own.max, choice.max), maxN: String(choice.max || "") };
  const num = (x: string, top: number) => Math.min(top, Math.max(0, Math.floor(Number(x)) || 0));
  const change = (k: string, x: string) => {
    if (k === "who") { setOwn((o) => ({ ...o, first: x === OTHER })); set(x === OTHER ? { ...choice, who: "first", first: choice.first && choice.first !== 20 ? choice.first : 50 } : { ...choice, who: x as EarlyWho, ...(x === "first" ? { first: 20 } : {}) }); }
    if (k === "first") set({ ...choice, first: num(x, 5000) });
    if (k === "keep") { setOwn((o) => ({ ...o, keep: x === OTHER })); if (x !== OTHER) set({ ...choice, keep: Number(x) }); }
    if (k === "keepN") set({ ...choice, keep: num(x, Math.max(1, (have || 1) - 1)) });
    if (k === "max") { setOwn((o) => ({ ...o, max: x === OTHER })); if (x !== OTHER) set({ ...choice, max: Number(x) }); }
    if (k === "maxN") set({ ...choice, max: num(x, 99) });
  };
  const { mailed, others } = saved.reach, all = mailed + others;
  return <>
    <Fields v={v} set={change} fields={[
      !settled && { id: "who", label: "Who buys first", kind: "pick", options: [...WHO.map((w) => [w.id, w.label] as [string, string]), [OTHER, "The first to join, another number"]] },
      !settled && v.who === OTHER && { id: "first", label: "How many of them", kind: "number" },
      !!have && { id: "keep", label: "Kept for everyone else", kind: "pick", options: [...keepChoices(have).map((n) => [String(n), keepWords(n, have)] as [string, string]), [OTHER, "Another number"]] },
      !!have && own.keep && { id: "keepN", label: "How many copies", kind: "number" },
      { id: "max", label: "Each reader can buy", kind: "pick", options: [...MOST.map((n) => [String(n), mostWords(n)] as [string, string]), [OTHER, "Another number"]] },
      own.max && { id: "maxN", label: "At most", kind: "number" }]} />
    {!settled && choice.who === "picked" && <List>
      {choice.picked.map((e) => <Row key={e} lo icon="people" t={e} end="Take off" next={false} onClick={() => set({ ...choice, picked: choice.picked.filter((x) => x !== e) })} />)}
      <Row lo icon="plus" t="Add a reader" onClick={() => ph.openSheet({ title: "Who can buy first", node: <PickReader id={id} taken={choice.picked} add={(e) => set({ ...choice, picked: [...choice.picked, e] })} /> })} />
    </List>}
    {problem ? <Say tone="hot" icon="alert">{problem}</Say> : settled
      ? <Say tone="ok" icon="people">{whoLabel(choice)}: {count(saved.bought.people)} of {count(all)} {all === 1 ? "has" : "have"} bought it{saved.left > 0 ? `. ${count(saved.sent)} of ${count(mailed)} emails have gone out, the rest follow by themselves` : ""}.</Say>
      : <Say icon="people">{all > 0 && <b>{count(all)} {all === 1 ? "reader" : "readers"}. </b>}{reachLine(choice, saved.reach, mailOn)}</Say>}
  </>;
}
function PickReader({ id, taken, add }: { id: string; taken: string[]; add: (email: string) => void }) {
  const ph = usePh(), [q, setQ] = useState(""), words = q.trim();
  const { data } = useLoad(`launch-find:${id}:${words.length > 1 ? words : ""}`, () => (words.length > 1 ? launchesApi.find(id, words) : Promise.resolve([])));
  const typed = words.toLowerCase(), isAddress = /^[^\s@/]+@[^\s@/]+\.[^\s@/]{2,}$/.test(typed), found = (data || []).filter((p) => !taken.includes(p.email));
  const list = [...found, ...(isAddress && !taken.includes(typed) && !found.some((p) => p.email === typed) ? [{ email: typed, name: "" }] : [])];
  return (
    <InSheet>
      <FindBox auto label="Name or email" value={q} onChange={setQ} />
      {list.length ? <List>{list.map((p) => <Row key={p.email} pic={<Who name={p.name || p.email} />} t={p.name || p.email} d={p.name ? p.email : undefined} end="Add" next={false} onClick={() => ph.closeSheet(() => add(p.email))} />)}</List>
        : <p className="quiet">{words.length < 2 ? "Type a few letters." : data ? "Nobody by that name. Type their whole email to add them." : "Looking"}</p>}
    </InSheet>
  );
}

export function Launch({ arg }: { arg: string }) {
  const ph = usePh(), [round, setRound] = useState(0), again = () => { forgetList(); setRound((n) => n + 1); };
  const [all, setAll] = useState(false);
  const L = useLaunch(arg, round, { done: (t) => ph.toast(t), failed: (t) => ph.toast(t, { bad: true }) }), { launch: l, choice, saved: early, mailOn, busy, run } = L;
  useSettingsDirty("phone-launch", L.dirty && !!L.problem);
  if (!l) return <Screen top={<PageTop title="Launch" />}>{L.failed ? <Failed what="This launch" retry={() => { void L.load(); }} /> : <Waiting label="Opening this launch" />}</Screen>;
  const first = (l.people.find((p) => p.first && p.name)?.name || "").split(" ")[0];
  const seeLetter = (id: TemplateKey, note: string) => {
    const { subject, html } = letterOf(id, l, L.emails || DEFAULT_SETTINGS, first);
    ph.openSheet({ title: subject, node: <InSheet foot={<Btn soft full onClick={() => ph.closeSheet(() => openEmailWords(id))}>Change the words</Btn>}><p className="sm2">{note}</p><Letter html={html} title={`The email “${subject}”`} className="letter" /></InSheet> });
  };
  const more = (rows: Array<{ t: string; icon: "cal" | "send" | "pencil" | "globe" | "books"; run: () => void }>) => <Round n="dots" label="More for this launch" onClick={() => ph.openSheet({ title: l.title, node: <InSheet><List>{rows.map((r) => <Row key={r.t} lo icon={r.icon} t={r.t} onClick={() => ph.closeSheet(r.run)} />)}</List></InSheet> })} />;
  const openBook = () => window.open(`${import.meta.env.BASE_URL.replace(/\/$/, "")}/books/${encodeURIComponent(l.slug)}`, "_blank", "noopener");
  const people = l.people.length > 0 && <><Sec title="On the list" action={l.people.length > 4 ? (all ? "Fewer" : `All ${count(l.people.length)}`) : undefined} onAction={() => setAll(!all)} />
    <List>{(all ? l.people : l.people.slice(0, 4)).map((p) => <Row key={p.email} pic={<Who name={p.name || p.email} />} t={p.name || p.email} d={`Joined ${joinedWords(p.joinedAt)}`} end={p.first ? <Pill tone="m">Buys first</Pill> : undefined} href={`mailto:${p.email}`} />)}</List></>;

  if (!l.upcoming && l.results) {
    const r = l.results, hours = hourBars(r.hours, l.launchedAt), sent = l.reminder, rows = buyerRows(r), most = Math.max(1, ...rows.map((b) => b.people));
    const canRemind = !sent && r.waiting > 0 && !l.noReminder && mailOn("launch_reminder");
    const remind = () => ph.openSheet({ title: `Remind ${r.waiting === 1 ? "1 reader" : `${count(r.waiting)} readers`}?`, node: <Sure yes="Send it" no="Not now" text="One short email to everyone still waiting. Only once for this book." run={async () => { if (await run("remind", () => launchesApi.remind(l.id, l.title), "The reminder is on its way", "The reminder wasn't sent")) ph.closeSheet(); }} /> });
    return (
      <Screen top={<PageTop title="How it went" right={more([{ t: "Save the list", icon: "send", run: () => saveList(l.title, l.people) }, { t: "The book", icon: "books", run: () => ph.go(bookAt(l.id)) }, { t: "See its page", icon: "globe", run: openBook }])} />}>
        <Big title={takings(r.money)} sub={`${l.title}, ${r.over ? "on its first day" : "so far on its first day"}`} />
        <Nums items={[[count(r.copies), r.copies === 1 ? "copy" : "copies"], [count(r.orders), r.orders === 1 ? "order" : "orders"], ...(r.left === null ? [] : [[count(r.left), "left"] as [string, string]])]} />
        <Gap />
        {hours.top ? <Chart title="Hour by hour" rest={hours.top} now={hours.bars.findIndex((b) => b.on)} bars={hours.bars.map((b) => ({ n: b.value, label: b.end, tip: b.tip }))} /> : <Say icon="clock">{soldLine(r)}</Say>}
        <Sec title="Who bought" />
        <div className="card meters">{rows.map((b) => <div key={b.name}><p><b>{b.name}</b><span>{count(b.people)}</span></p><i><u style={{ width: `${Math.round((b.people / most) * 100)}%` }} /></i><small>{b.of}{b.money ? `, ${takings(b.money)}` : ""}</small></div>)}</div>
        <Sec title="Still waiting" />
        <List><Row icon="mail" wrap t={r.waiting ? `${count(r.waiting)} asked and ${r.waiting === 1 ? "hasn't" : "haven't"} bought` : l.people.length ? "Everyone on the list bought it" : "Nobody was on the list"}
          d={sent ? `Reminded ${momentWords(sent.askedAt)}` : r.waiting ? l.noReminder || (mailOn("launch_reminder") ? "You can remind them once" : "The reminder email is switched off") : undefined} end={canRemind ? "Remind" : undefined} onClick={canRemind && !busy ? remind : undefined} /></List>
        {people}
      </Screen>
    );
  }
  if (!early || !choice) return <Screen top={<PageTop title="Launch" />}><Big title={l.title} /></Screen>;

  const ready = early.on && !early.open && !early.openedAt, reopen = early.on && !early.open && !!early.openedAt, { mailed, others } = early.reach, reach = mailed + others;
  const sell = () => ph.openSheet({ title: `Put ${l.title} on sale?`, node: <GoOnSale l={l} copies={early.copies} waiting={l.people.length - early.bought.onList} mailOn={mailOn("launch_out")} /> });
  const open = () => (reopen ? void run("open", () => launchesApi.open(l.id, l.title), "Early buying is open again", "Early buying didn't open")
    : ph.openSheet({ title: "Open early buying?", node: <Sure yes="Open it" no="Not yet" text={`${reach === 1 ? "1 reader" : `${count(reach)} readers`} can buy it straight away. ${mailed && mailOn("launch_early") ? `${mailed === 1 ? "One of them gets" : `${count(mailed)} of them get`} an email now, and who` : "Who"} gets in can't be changed after this.`} run={async () => { if (await run("open", () => launchesApi.open(l.id, l.title), "Early buying is open", "Early buying didn't open")) ph.closeSheet(); }} /> }));
  const flip = (on: boolean) => { if (!early.open) { L.setChoice({ ...choice, on }); return; }
    ph.openSheet({ title: "Close early buying?", node: <Sure yes="Close it" no="Keep it open" text="Nobody can buy it until you open it again or put it on sale. Orders already made stay." run={async () => { if (await run("close", () => launchesApi.close(l.id, l.title, choiceOf(early)), "Early buying is closed", "Early buying wasn't closed")) ph.closeSheet(); }} /> }); };
  const steps = stepsOf(l, mailOn as (id: TemplateKey) => boolean), stage = early.open ? 2 : 1;
  return (
    <Screen top={<PageTop title="Launch" right={more([{ t: l.date ? "Change the date" : "Add a date", icon: "cal", run: () => changeDate(ph, l, again) }, ...((ready || reopen) && !l.draft ? [{ t: "Put it on sale now", icon: "books" as const, run: sell }] : []), { t: "Save the list", icon: "send", run: () => saveList(l.title, l.people) }, { t: "Change the book", icon: "pencil", run: () => ph.go(bookAt(l.id)) }, ...(l.draft ? [] : [{ t: "See its page", icon: "globe" as const, run: openBook }])])} />}
      foot={l.draft ? <Btn k w onClick={() => ph.go(bookAt(l.id))}>Publish the book</Btn>
        : ready || reopen ? <Btn k w busy={busy === "open"} disabled={L.dirty || !!L.problem || (ready && !reach)} onClick={open}>Open early buying</Btn> : <Btn k w disabled={L.dirty} onClick={sell}>Put it on sale</Btn>}>
      <div className="segs up" aria-hidden="true">{[1, 2, 3].map((n) => <i key={n} className={n <= stage ? "y" : undefined} />)}</div>
      <Big title={l.title} sub={`${l.date ? dayWords(l.date) : "No date yet"}, ${count(l.people.length)} waiting`} />
      {l.draft && <Say tone="hot" icon="alert">Still a draft, so readers can't see it or join its list.</Say>}
      <Sec title="What happens" />
      <List>{steps.map((s) => <Row key={s.id} icon={s.id === "launch_joined" ? "people" : s.id === "launch_early" ? "key" : "rocket"} wrap t={s.title} d={s.words} end={s.done ? <Pill tone="m">Now</Pill> : undefined} onClick={() => seeLetter(s.id, s.note)} />)}</List>
      <Sec title="Early buying" />
      <List><Toggle t={early.open ? "Open now" : "Some readers first"} d={choice.on ? (L.dirty && !L.problem ? "Saving" : undefined) : "Let your best readers buy it before everyone else"} on={choice.on} busy={!!busy} onChange={flip} /></List>
      {choice.on && <div className="under"><Early key={`${early.open}`} id={l.id} saved={early} choice={choice} set={L.setChoice} settled={!!early.openedAt} mailOn={mailOn("launch_early")} problem={L.problem} /></div>}
      {l.weeks.some((w) => w.n) && <Chart title="Joined the list" bars={weekBars(l.weeks)} rest={`${count(l.weeks[l.weeks.length - 1]?.n || 0)} this week`} />}
      {people}
    </Screen>
  );
}
