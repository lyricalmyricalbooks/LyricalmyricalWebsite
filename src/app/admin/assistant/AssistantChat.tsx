import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { ArrowUp, Check, Plus } from "lucide-react";
import type { Change, JobInput } from "./assistantApi";
import { answerChange, askAgain, askAssistant, planJob, useAssistant, type Turn } from "./assistantStore";
import { finishLink, rowsFor, tagFor, undoLabel, yesFoot } from "./assistantView";
import { ChangeBody, ChangeRows, Face, Words } from "./AssistantParts";
import { AnswerCard, AnswerFoot } from "./AssistantAnswer";
import { PressAnswer } from "./AssistantPress";
import { PrintButtons } from "./AssistantPrints";
import { PlanCard } from "./AssistantPlan";
import { GivenChip, GivenSent, useGiven } from "./AssistantGiven";

/** Something it prepared: a question until it is answered, one line once it is. */
function ChangeCard({ change }: { change: Change }) {
  const { working, problems, brought } = useAssistant();
  const { status, press, summary } = change, [tag] = tagFor(change);
  if (["proposed", "unsure", "pressing"].includes(status)) {
    return (
      <section className="as-card as-change" data-tone={press ? "red" : "apricot"} aria-label={summary}>
        <div className="as-top"><p className="as-top-label">{tag}</p><h3 className="as-lead" data-size={summary.length <= 52 ? "l" : summary.length <= 96 ? "m" : "s"}>{summary}</h3></div>
        <div className="as-card-body"><ChangeBody change={change} foot={yesFoot(change)} /></div>
      </section>
    );
  }
  const undo = undoLabel(change), finish = finishLink(change), got = brought[change.id], rows = status === "dismissed" ? [] : rowsFor(change), busy = !!working[change.id];
  // A request over in the other app says how it stands there; a plain "Done" is what the tick means.
  const says = status === "done" && tag === "Done" ? "" : tag;
  return (
    <section className="as-done" data-tone={status === "done" ? "mint" : status === "partly" ? "apricot" : "plain"} aria-label={summary}>
      <div className="as-done-line">
        {status === "done" && <Check size={22} aria-hidden />}
        <h3>{summary}{says ? <small>{says}</small> : <span className="as-sr">: done</span>}</h3>
        {finish && <a className="as-btn as-btn-ink" href={finish.href}>{finish.label}</a>}
        {undo && <button type="button" className="as-btn" disabled={busy} aria-busy={busy || undefined} onClick={() => void answerChange("undo", change.id)}>{busy ? "One moment…" : undo}</button>}
      </div>
      {problems[change.id] && <p className="as-problem" role="alert">{problems[change.id]}</p>}
      {got?.text && <PressAnswer change={change} />}
      {status !== "dismissed" && change.skipped.length > 0 && <ul className="as-skipped">{change.skipped.map((s, i) => <li key={i}>{s.product}, {s.label.toLowerCase()} was left alone. {s.reason}</li>)}</ul>}
      {rows.length > 0 && <details><summary>What changed</summary><ChangeRows rows={rows} /></details>}
    </section>
  );
}

/** The bigger jobs. One that needs a detail first puts its opening words in the box instead. */
export const JOBS: Array<{ title: string; sub: string; job?: JobInput; words?: string; /** Asked straight away. */ ask?: string }> = [
  { title: "Today's orders", sub: "Pack them, then the postage for each", job: { job: "send" } },
  { title: "Launch a book", sub: "Everything up to the day it comes out", words: "Launch this book, on this day: " },
  { title: "Restock list", sub: "What runs out, and how many to print", job: { job: "restock" } },
  { title: "Order problems", sub: "Waiting too long, or an address that isn't complete", job: { job: "orders" } },
  { title: "Look ahead", sub: "When books run out, what a reprint costs, who owes you", job: { job: "ahead" } },
  { title: "What looks wrong", sub: "Prices under cost, sales that stopped, codes that never end", job: { job: "check" } },
  { title: "Fair kit", sub: "What to pack, and a code for the weekend", words: "Get me ready for this fair: " },
  { title: "Back from a fair", sub: "Count what came back against the packing list", job: { job: "fair_back" } },
  { title: "New book", sub: "In both apps, hidden until you publish it", words: "Set up a new book in both apps: " },
  { title: "Shops to write to", sub: "Who owes you or has gone quiet, with a draft each", job: { job: "shops" } },
  { title: "Month end", sub: "What is missing before you close the month", job: { job: "month" } },
  { title: "Tidy book pages", sub: "Drafts for pages with few words or none", job: { job: "tidy" } },
  { title: "Match both apps", sub: "Prices, names, stock and orders that differ", job: { job: "match" } },
];
function Jobs({ onWords, onFile }: { onWords: (words: string) => void; onFile: (file: File | undefined) => void }) {
  const picker = useRef<HTMLInputElement>(null);
  const { asking } = useAssistant();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const listId = useId();
  useEffect(() => {
    if (!open) return;
    wrap.current?.querySelector<HTMLElement>(".as-jobs-list button")?.focus();
    const away = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  return (
    <div className="as-jobs" ref={wrap} onKeyDown={(e) => { if (open && e.key === "Escape") { e.stopPropagation(); setOpen(false); button.current?.focus(); } }}
      onBlur={(e) => { if (open && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button ref={button} type="button" className="as-round" aria-label="Add a file or pick a job" title="Add a file or pick a job" aria-expanded={open} aria-controls={open ? listId : undefined} disabled={asking} onClick={() => setOpen(!open)}><Plus size={20} aria-hidden /></button>
      {open && (
        <ul id={listId} className="as-jobs-list" aria-label="Add a file or pick a job">
          <li className="as-jobs-file"><button type="button" onClick={() => { setOpen(false); picker.current?.click(); }}><strong>Give it a file</strong><small>A spreadsheet or a saved message. You can also paste one</small></button></li>
          {JOBS.map(({ title, sub, job, words, ask }) => (
            <li key={title}><button type="button" onClick={() => { setOpen(false); if (job) void planJob(job, title); else if (ask) void askAssistant(ask); else onWords(words!); }}><strong>{title}</strong><small>{sub}</small></button></li>
          ))}
        </ul>
      )}
      <input ref={picker} type="file" hidden accept=".xlsx,.csv,.tsv,.txt" aria-label="A file for the Assistant" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}

const By = ({ busy }: { busy?: boolean }) => <div className="as-by"><Face size={28} className={busy ? "as-face-busy" : undefined} /><span>Assistant</span></div>;

export function Said({ turn, changes, last, onOpenTab }: { turn: Turn; changes: Change[]; last: boolean; onOpenTab: (tab: string) => void }) {
  const plans = turn.plans || [], inPlans = plans.flatMap((p) => p.changeIds), own = changes.filter((c) => !inPlans.includes(c.id));
  if (turn.problem) {
    return (
      <div className="as-said"><By />
        <section className="as-oops" role="alert"><div><h3>{turn.text}</h3><p>Nothing was changed.</p></div>
          {last && <button type="button" className="as-btn as-btn-ink" onClick={askAgain}>Try again</button>}</section>
      </div>
    );
  }
  // A line that only introduces what it prepared leaves the big type to the card below it.
  const intro = (plans.length > 0 || own.length > 0 || !!turn.prints?.length) && turn.text.length <= 220 && !turn.text.trim().includes("\n");
  return (
    <div className="as-said"><By />
      {turn.text && (intro ? <p className="as-intro"><Words text={turn.text} /></p> : <AnswerCard turn={turn} last={last} />)}
      {!!turn.prints?.length && <PrintButtons prints={turn.prints} />}
      {plans.map((p) => <PlanCard key={`${p.key}|${p.changeIds[0] || ""}`} plan={p} changes={p.changeIds.flatMap((id) => changes.find((c) => c.id === id) || [])} onOpenTab={onOpenTab} />)}
      {own.map((c) => <ChangeCard key={c.id} change={c} />)}
      <AnswerFoot turn={turn} intro={intro} />
    </div>
  );
}

export const STARTERS = ["What needs me today?", "What sold best this month, everywhere?", "Which books are running low?", "Put a book on sale this weekend"];

/** The conversation and the box to type in; the page and the side chat both draw it. */
export function Chat({ compact, autoFocus, start, onOpenTab }: { compact?: boolean; onOpenTab: (tab: string) => void; autoFocus?: boolean; /** What stands here before anything is asked, in place of the greeting. */ start?: ReactNode }) {
  const { turns, asking, status } = useAssistant();
  const [words, setWords] = useState("");
  const held = useGiven();
  const [over, setOver] = useState(false);
  const giveFile = (file: File | undefined) => { void held.file(file); box.current?.focus(); };
  const log = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const boxId = useId();
  // An answer taller than the chat is shown from its top, not its end.
  useEffect(() => {
    const el = log.current;
    if (!el) return;
    const answer = turns.at(-1)?.role === "assistant" && !asking ? el.querySelector<HTMLElement>(".as-turns > :last-child") : null;
    el.scrollTop = answer && answer.offsetHeight > el.clientHeight ? el.scrollTop + answer.getBoundingClientRect().top - el.getBoundingClientRect().top - 8 : el.scrollHeight;
  }, [turns.length, asking]);
  useEffect(() => { if (autoFocus) box.current?.focus({ preventScroll: true }); }, [autoFocus]);
  useEffect(() => { const el = box.current; if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; } }, [words]);
  const ready = !!words.trim() || !!held.part;
  const send = () => {
    if (!ready || asking) return;
    void askAssistant(words, held.part ? { name: held.part.name, text: held.part.text } : undefined);
    setWords("");
    held.sent();
  };
  const byId = new Map((status?.changes || []).map((c) => [c.id, c]));
  return (
    <div className="as-chat" data-over={over || undefined}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(false); }}
      onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setOver(false); giveFile(e.dataTransfer.files[0]); } }}>
      <div className="as-log" ref={log} role="log" aria-label="Chat with the Assistant" aria-busy={asking} tabIndex={0}>
        {turns.length === 0 && !asking ? start || (
          <div className="as-hello">
            <Face size={compact ? 56 : 72} />
            <h2>What would you like to know?</h2>
            <p>Ask about the website or the inventory app, or ask for a change. Nothing changes until you say yes.</p>
            <div className="as-starters">
              {STARTERS.map((s) => <button key={s} type="button" className="as-btn" onClick={() => (s.startsWith("Put") ? (setWords(s), box.current?.focus()) : void askAssistant(s))}>{s}</button>)}
            </div>
          </div>
        ) : (
          <div className="as-turns">
            {turns.map((t, i) => (t.role === "user"
              ? <p key={i} className="as-mine"><span className="as-sr">You: </span>{t.given && <GivenSent given={t.given} />}{t.text}</p>
              : <Said key={i} turn={t} onOpenTab={onOpenTab} last={i === turns.length - 1} changes={(t.changeIds || []).flatMap((id) => byId.get(id) || [])} />))}
            {asking && <div className="as-said"><By busy /><section className="as-card" data-tone="lilac"><div className="as-top as-looking"><i aria-hidden /><p>Looking it up…</p></div><div className="as-card-body as-faint" aria-hidden><i /><i /><i /></div></section></div>}
          </div>
        )}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        <GivenChip key={held.part ? `${held.part.name}|${held.part.from}` : ""} held={held} />
        <div className="as-ask">
        <Jobs onFile={giveFile} onWords={(w) => { setWords(w); box.current?.focus(); }} />
        <label className="as-sr" htmlFor={boxId}>Ask the Assistant</label>
        <textarea id={boxId} ref={box} rows={1} maxLength={1500} value={words} placeholder={held.part ? "What should I do with it?" : compact ? "Ask, or ask for a change" : "Ask about either app, or ask for a change"}
          onChange={(e) => setWords(e.target.value)}
          onPaste={(e) => {
            // A copied picture of cells comes with its words: the words are what counts.
            const pasted = e.clipboardData.getData("text/plain");
            if (pasted ? held.paste(pasted) : e.clipboardData.files.length) e.preventDefault();
            if (!pasted && e.clipboardData.files.length) giveFile(e.clipboardData.files[0]);
          }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        <button type="submit" className="as-round as-send" aria-label="Send" disabled={!ready || asking}><ArrowUp size={18} aria-hidden /></button>
        </div>
      </form>
    </div>
  );
}


