// The Assistant on a phone: ask, tell it what happened, or ask for a change. What it may do, and that nothing happens without
// a press, lives in assistant/ (the store, the server's answers, and the cards with their yes, no and Undo); these screens
// only give it a phone's shape.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { INVENTORY_APP_URL, openInventoryApp } from "../appSwitch";
import type { NoteItem } from "../assistant/assistantApi";
import { JOBS, Said, STARTERS } from "../assistant/AssistantChat";
import { GivenChip, GivenSent, useGiven } from "../assistant/AssistantGiven";
import { OpenJobs } from "../assistant/AssistantJobs";
import { Rules } from "../assistant/AssistantNote";
import { asked, Parts } from "../assistant/AssistantPage";
import { RecordDetail } from "../assistant/AssistantRecord";
import { Settings } from "../assistant/AssistantSettings";
import { WeekPage } from "../assistant/AssistantWeek";
import { askAssistant, hush, loadAssistant, loadNote, loadRecord, newChat, planJob, useAssistant, waitingChanges } from "../assistant/assistantStore";
import { clock, dayGroup, didOf, entryTag, entryTitle, entryWho, greeting, waitingGroups } from "../assistant/assistantView";
import { noteAction } from "../assistant/noteAction";
import { Big, Btn, Chips, Clear, Failed, FindBox, InSheet, List, PageTop, Pill, Round, Row, Say, Screen, Sec, SwipeRow, Waiting, cx, usePh, type PhoneApp } from "./kit";
import { Ic, type IconName } from "./icons";
import { many } from "./orderWork";
import { at } from "./phoneRoute";

/** The Assistant's own cards, drawn as the computer draws them (look/assistant.css) and given the phone's corners (phone.css). */
const Cards = ({ children, cls }: { children: ReactNode; cls?: string }) => <div className={cx("as", "asp", cls)}>{children}</div>;
const openTab = (ph: PhoneApp) => (tab: string) => ph.go(`#${tab}`);

/** Reads how it stands, and the morning note once it is on. Its screens wait for this. */
function useReady() {
  const state = useAssistant(), on = state.status?.on === true;
  useEffect(() => { void loadAssistant(); }, []);
  useEffect(() => { if (on) void loadNote(); }, [on]);
  return { ...state, on };
}
function NotYet({ title }: { title: string }) {
  const { loadProblem } = useAssistant();
  return <Screen top={<PageTop title={title} />}>{loadProblem ? <Failed what="The assistant" retry={() => { void loadAssistant(); }} /> : <Waiting label="Opening the assistant" />}</Screen>;
}

const NOTE_ICON: Record<string, IconName> = { week: "cal", orders: "bag", low: "box", owed: "shop", match: "link", messages: "mail", goal: "tally", trouble: "alert", reviews: "star" };
const JOB_ICON: IconName[] = ["bag", "rocket", "box", "alert", "clock", "eye", "archive", "tally", "books", "mail", "cal", "pencil", "link"];

function NoteLine({ item, busy, mute }: { item: NoteItem; busy: boolean; mute: () => void }) {
  const ph = usePh(), run = noteAction(item, openTab(ph)), { short, label } = item.action, said = `${label}: ${item.title}`;
  const row = (
    <div className="row"><i className="ai-i"><Ic n={NOTE_ICON[item.id.split("-")[0]] || "box"} /></i>
      <span className="m"><span className="t blk wraps">{item.title}</span>{item.sub && <span className="d blk wraps">{item.sub}</span>}</span>
      {run ? <button type="button" className="b i s" disabled={busy} aria-label={said} onClick={run}>{short}</button>
        : <a className="b i s" href={INVENTORY_APP_URL} target="_blank" rel="opener" aria-label={said} onClick={(e) => { if (openInventoryApp(window)) e.preventDefault(); }}>{short}</a>}
    </div>
  );
  return item.hush ? <SwipeRow left={{ icon: "x", label: "Stop mentioning", run: mute }}>{row}</SwipeRow> : row;
}

/** What stands here before anything is asked. */
function Start({ say, pick }: { say: (words: string) => void; pick: (words: string) => void }) {
  const ph = usePh(), state = useAssistant(), { note, noteProblem, goalBusy, asking } = state, yes = waitingGroups(waitingChanges(state));
  const mute = async (i: NoteItem) => {
    const wrong = await hush(i.hush!, i.title, true);
    if (wrong) ph.toast(wrong, { bad: true });
    else ph.toast("It won't mention that again", { label: "Undo", run: () => { void hush(i.hush!, i.title, false); } });
  };
  return <>
    <Big title={greeting()} sub="Ask, tell me what happened, or ask for a change" />
    {yes.length > 0 && <button type="button" className="hot yesbar" onClick={() => ph.go(at("assistant-yes"))}><span className="grow"><span className="h2 blk">{many(yes.length, "thing")} {yes.length === 1 ? "needs" : "need"} your yes</span><span className="sm3 blk">{yes[0].title}</span></span><Ic n="next" /></button>}
    {note ? (note.items.length ? <><div className="list">{note.items.map((i) => <NoteLine key={i.id} item={i} busy={!!goalBusy} mute={() => { void mute(i); }} />)}</div>
      {note.items.some((i) => i.hush) && <p className="sm foot-n">Swipe a line about something odd to the left to stop hearing about it.</p>}</> : <Say tone="ok" icon="check">Nothing needs you in either app.</Say>)
      : noteProblem ? <Say tone="hot" icon="alert">{noteProblem}</Say> : <Waiting label="Looking at both apps" />}
    {note?.missing && <p className="sm foot-n">The inventory app couldn't be reached, so its books and shops aren't in this list.</p>}
    <Sec title="Pick a job" />
    <div className="jobs">{JOBS.map((j, n) => <button type="button" key={j.title} disabled={asking} onClick={() => (j.job ? void planJob(j.job, j.title) : j.ask ? say(j.ask) : pick(j.words!))}><Ic n={JOB_ICON[n] || "spark"} />{j.title}</button>)}</div>
    <Sec title="Things to say" />
    <List>{STARTERS.map((s) => <Row lo key={s} icon="chat" wrap t={s} next={false} onClick={() => (s.startsWith("Put") ? pick(s) : say(s))} />)}</List>
  </>;
}

export function Assistant({ arg = "" }: { arg?: string }) {
  const ph = usePh(), { status, on, turns, asking, rules, goals, ...state } = useReady();
  const [words, setWords] = useState(arg);
  const held = useGiven(), box = useRef<HTMLTextAreaElement>(null), file = useRef<HTMLInputElement>(null), chat = useRef<HTMLDivElement>(null);
  useEffect(() => { const t = box.current; if (t) { t.style.height = "auto"; t.style.height = `${Math.min(Math.max(t.scrollHeight, 48), 160)}px`; } }, [words]);
  // A new answer is shown from its top; what you just said, from the end.
  useEffect(() => {
    const body = chat.current?.closest<HTMLElement>(".bd"), last = chat.current?.lastElementChild as HTMLElement | null;
    if (body && last) body.scrollTop = Math.max(0, asking ? body.scrollHeight : last.offsetTop - 12);
  }, [turns.length, asking]);
  if (!status) return <NotYet title="Assistant" />;
  if (!on) return <AssistantSettings />;
  const ready = !!words.trim() || !!held.part;
  const send = () => {
    if (asking) return;
    if (!ready) { box.current?.focus(); ph.toast("Write something first"); return; }
    void askAssistant(words, held.part ? { name: held.part.name, text: held.part.text } : undefined);
    setWords(""); held.sent();
  };
  const pick = (w: string) => { setWords(w); window.setTimeout(() => box.current?.focus(), 0); };
  const yes = waitingChanges({ status, ...state } as Parameters<typeof waitingChanges>[0]).length, byId = new Map(status.changes.map((c) => [c.id, c]));
  const go = (screen: string) => () => ph.go(screen);
  const keeps = () => ph.openSheet({ title: "Assistant", node: <InSheet><List>
    {turns.length > 0 && <Row lo icon="plus" t="Start a new chat" next={false} onClick={() => ph.closeSheet(newChat)} />}
    <Row lo icon="check" t="Needs your yes" end={yes || undefined} onClick={go(at("assistant-yes"))} />
    <Row lo icon="tally" t="Open jobs" end={goals.length || undefined} onClick={go(at("assistant-jobs"))} />
    <Row lo icon="history" t="Everything it did" onClick={go("#assistant/record")} />
    <Row lo icon="doc" t="Your rules" end={rules.length || undefined} onClick={go("#assistant/rules")} />
    <Row lo icon="cal" t="The week" onClick={go("#assistant/week")} />
    <Row lo icon="sliders" t="Its settings" onClick={go("#assistant/settings")} />
  </List></InSheet> });
  const add = () => ph.openSheet({ title: "Give it something", node: <InSheet>
    <List><Row icon="doc" t="A file" d="A spreadsheet, or a saved message. You can also paste one" next={false} onClick={() => { file.current?.click(); ph.closeSheet(); }} /></List>
    <Sec title="Or a job" />
    <List>{JOBS.map((j, n) => <Row key={j.title} icon={JOB_ICON[n] || "spark"} wrap t={j.title} d={j.sub} next={false} onClick={() => ph.closeSheet(() => { if (j.job) void planJob(j.job, j.title); else if (j.ask) void askAssistant(j.ask); else pick(j.words!); })} />)}</List>
  </InSheet> });
  return (
    <Screen top={<PageTop close title={turns.length ? "Assistant" : ""} right={<Round n="dots" label="Everything the assistant keeps" onClick={keeps} />} />}
      foot={<form className="grow" onSubmit={(e) => { e.preventDefault(); send(); }}>
        {(held.part || held.problem) && <Cards><GivenChip key={held.part ? `${held.part.name}|${held.part.from}` : ""} held={held} /></Cards>}
        <div className="comp">
          <Round n="plus" c="soft" label="Add a file or pick a job" disabled={asking} onClick={add} />
          <textarea ref={box} rows={1} maxLength={1500} value={words} aria-label="Ask the assistant" placeholder={held.part ? "What should I do with it?" : "Ask or tell me"} onChange={(e) => setWords(e.target.value)}
            onPaste={(e) => { if (held.paste(e.clipboardData.getData("text/plain"))) e.preventDefault(); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia?.("(pointer: fine)").matches) { e.preventDefault(); send(); } }} />
          <Round n="up" label="Send" disabled={asking} onClick={send} />
        </div>
        <input ref={file} type="file" hidden accept=".xlsx,.csv,.tsv,.txt" aria-label="A file for the assistant" onChange={(e) => { void held.file(e.target.files?.[0]); e.target.value = ""; }} />
      </form>}>
      {turns.length === 0 && !asking ? <Start say={(w) => { void askAssistant(w); }} pick={pick} /> : (
        <div className="chat" ref={chat} role="log" aria-label="Chat with the assistant" aria-busy={asking}>
          {turns.map((t, i) => (t.role === "user" ? <div key={i} className="you">{t.given && <Cards cls="inl"><GivenSent given={t.given} /></Cards>}{t.text}</div>
            : <Cards key={i}><Said turn={t} last={i === turns.length - 1} onOpenTab={openTab(ph)} changes={(t.changeIds || []).flatMap((id) => byId.get(id) || [])} /></Cards>))}
          {asking && <div className="dots3" role="status" aria-label="Looking it up"><i /><i /><i /></div>}
        </div>)}
    </Screen>
  );
}

/** Everything it prepared that waits for an answer. */
export function AssistantYes() {
  const ph = usePh(), state = useReady();
  if (!state.status) return <NotYet title="Needs your yes" />;
  const groups = waitingGroups(waitingChanges(state));
  return (
    <Screen top={<PageTop title="Needs your yes" />} foot={groups.length ? undefined : <Btn k w onClick={() => ph.go("#assistant")}>Ask for something</Btn>}>
      {groups.length ? <><Big title={many(groups.length, "thing")} sub="Nothing happens until you say so" />
        {groups.map((g) => <section key={g.id} className="card yescard" aria-label={g.title}><h2>{g.title}</h2><p className="sm">{asked(g.changes[0])}</p><Cards><Parts changes={g.changes} /></Cards></section>)}</>
        : <Clear title="All answered" sub="What it prepares next waits for you here." />}
    </Screen>
  );
}

const KINDS: Array<[string, string]> = [["", "Everything"], ["question", "What I asked"], ["request", "Inventory's requests"], ["reply", "Drafted replies"], ["practice", "Practice"], ["wrong", "Marked wrong"]];
export function AssistantRecord() {
  const ph = usePh(), { status, record } = useReady(), { entries, more, kind, loading, loaded, problem, words } = record;
  const [q, setQ] = useState(words);
  useEffect(() => { void loadRecord(); }, []);
  useEffect(() => { if (q === words) return; const t = window.setTimeout(() => void loadRecord({ words: q }), 300); return () => window.clearTimeout(t); }, [q, words]);
  const all = [...(status?.changes || []), ...record.changes], days = [...new Set(entries.map((e) => dayGroup(e.at)))];
  return (
    <Screen top={<PageTop title="Everything it did" />}>
      <FindBox label="A book, an order, or words" value={q} onChange={setQ} />
      <Chips label="What to show" value={kind} onChange={(k) => { void loadRecord({ kind: k }); }} items={KINDS} />
      {problem ? <Failed what="The record" retry={() => { void loadRecord(); }} /> : !loaded ? <Waiting label="Opening the record" />
        : !entries.length ? <Clear title={words || kind ? "Nothing like that" : "Nothing here yet"} sub={words || kind ? "Try fewer words, or show everything." : "Everything you ask, and everything it prepares, is kept here."} /> : null}
      {days.map((d) => <div key={d}><Sec title={d} /><List>{entries.filter((e) => dayGroup(e.at) === d).map((e) => {
        const did = didOf(e, all), [tag, tone] = entryTag(e, did);
        return <Row key={e.id} wrap t={entryTitle(e, did)} d={`${clock(e.at)}, ${entryWho(e).replace(/^You/, "you")}`} end={tag === "Answered" ? undefined : <Pill tone={tone === "wait" ? "a" : tone === "good" ? "m" : undefined}>{tag}</Pill>} onClick={() => ph.go(at("assistant-entry", e.id))} />;
      })}</List></div>)}
      {more && <div style={{ marginTop: 12 }}><Btn full soft busy={loading} onClick={() => { void loadRecord({ next: true }); }}>Show older</Btn></div>}
    </Screen>
  );
}
export function AssistantEntry({ arg }: { arg: string }) {
  const { record } = useReady(), entry = record.entries.find((e) => e.id === arg);
  useEffect(() => { if (!entry) void loadRecord(); }, []);
  return <Screen top={<PageTop title="What happened" />}>{entry ? <Cards cls="flat"><RecordDetail entry={entry} /></Cards> : record.loaded ? <Big title="Not here" sub="This one isn't in the record any more, or it's further back." /> : <Waiting />}</Screen>;
}

export function AssistantWeek() {
  const ph = usePh(), { status } = useReady();
  if (!status) return <NotYet title="The week" />;
  return <Screen top={<PageTop title="The week" />}><Cards cls="flat"><WeekPage onChat={() => ph.go("#assistant")} onOpenTab={openTab(ph)} /></Cards></Screen>;
}
export function AssistantRules() {
  const { status } = useReady();
  if (!status) return <NotYet title="Your rules" />;
  return <Screen top={<PageTop title="Your rules" />}><Cards cls="flat"><Rules /></Cards></Screen>;
}
export function AssistantJobs() {
  const ph = usePh(), { status, goals } = useReady();
  if (!status) return <NotYet title="Open jobs" />;
  return <Screen top={<PageTop title="Open jobs" />} foot={<Btn k w onClick={() => ph.go("#assistant")}>Start another</Btn>}>{goals.length ? <Cards cls="flat"><OpenJobs /></Cards> : <Clear title="No open jobs" sub="A fair, a launch or a job of your own stays here until every step is done." />}</Screen>;
}
export function AssistantSettings() {
  const ph = usePh(), { status } = useReady();
  if (!status) return <NotYet title="Its settings" />;
  return <Screen top={<PageTop title="Its settings" />}><Cards cls="flat"><Settings onSwitchedOn={() => ph.go("#assistant")} /></Cards></Screen>;
}
