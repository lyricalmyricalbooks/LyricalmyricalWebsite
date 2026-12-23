import { useState, type FormEvent } from "react";
import { Boxes, CalendarDays, ListTodo, Mail, TriangleAlert, Package, Star, Store, Truck, X, EqualNot, type LucideIcon } from "lucide-react";
import { INVENTORY_APP_URL, openInventoryApp } from "../appSwitch";
import type { NoteItem, Rule } from "./assistantApi";
import { addRule, answerGoal, askAssistant, dropRule, hush, loadNote, planJob, useAssistant } from "./assistantStore";
import { greeting, noteLine, ruleLine } from "./assistantView";
import { Face } from "./AssistantParts";

const LOOKS: Record<string, [LucideIcon, string]> = {
  week: [CalendarDays, "mint"], orders: [Truck, "apricot"], low: [Package, "sky"], owed: [Store, "lilac"], match: [EqualNot, "mint"], messages: [Mail, "well"], goal: [ListTodo, "mint"], trouble: [TriangleAlert, "apricot"], reviews: [Star, "well"], inventory: [Boxes, "well"],
};
const looksOf = (id: string) => LOOKS[id.split("-")[0]] || LOOKS.inventory;

function Go({ item, phone, onOpenTab }: { item: NoteItem; phone: boolean; onOpenTab: (tab: string) => void }) {
  const { goalBusy } = useAssistant();
  const { label, short, tab, ask, job, goal } = item.action;
  const props = { className: "as-btn as-btn-sm", "aria-label": `${label}: ${item.title}` };
  const words = phone ? short : label;
  if (goal) return <button type="button" {...props} disabled={!!goalBusy} onClick={() => void answerGoal(goal)}>{words}</button>;
  if (tab) return <button type="button" {...props} onClick={() => onOpenTab(tab)}>{words}</button>;
  if (job) return <button type="button" {...props} onClick={() => void planJob(job, `${label}: ${item.title}`)}>{words}</button>;
  if (ask) return <button type="button" {...props} onClick={() => void askAssistant(ask)}>{words}</button>;
  return <a {...props} href={INVENTORY_APP_URL} target="_blank" rel="opener" onClick={(e) => { if (openInventoryApp(window)) e.preventDefault(); }}>{words}</a>;
}

/** What is worth doing today in either app. It stands where the conversation will be, until something is asked. */
export function MorningNote({ phone, onOpenTab }: { phone: boolean; onOpenTab: (tab: string) => void }) {
  const { note, noteProblem, goalProblem } = useAssistant();
  const [quiet, setQuiet] = useState<{ key: string; title: string } | null>(null);
  const [problem, setProblem] = useState("");
  const mention = async (what: { key: string; title: string }, on: boolean) => {
    const wrong = await hush(what.key, what.title, !on);
    setProblem(wrong);
    if (!wrong) setQuiet(on ? null : what);
  };
  return (
    <section className="as-note" aria-label="Today" aria-busy={!note && !noteProblem}>
      <div className="as-note-top">
        <Face size={phone ? 48 : 58} />
        <div><h2>{greeting()}</h2><p>{note ? noteLine(note.items.length) : noteProblem ? "Ask me anything about either app." : "Looking at both apps…"}</p></div>
      </div>
      {quiet && <div className="as-gone" role="status"><span>It won't mention this again.</span><button type="button" className="as-btn as-btn-sm" onClick={() => void mention(quiet, true)}>Put it back</button></div>}
      {note && note.items.length > 0 && (
        <ul className="as-note-list">
          {note.items.map((item) => {
            const [Icon, tint] = looksOf(item.id);
            return (
              <li key={item.id}>
                <span className="as-note-icon" data-tint={tint}><Icon size={19} strokeWidth={1.8} aria-hidden /></span>
                <div><strong>{item.title}</strong>{item.sub && <small>{item.sub}</small>}</div>
                <Go item={item} phone={phone} onOpenTab={onOpenTab} />
                {item.hush && <button type="button" className="as-round as-note-hush" aria-label={`Stop mentioning: ${item.title}`} title="Stop mentioning this" onClick={() => void mention({ key: item.hush!, title: item.title }, false)}><X size={16} aria-hidden /></button>}
              </li>
            );
          })}
        </ul>
      )}
      {(problem || (goalProblem.text && !phone)) && <p className="as-problem" role="alert">{problem || goalProblem.text}</p>}
      {!note && !noteProblem && <div className="as-note-wait" aria-hidden>{[0, 1, 2].map((i) => <span key={i} />)}</div>}
      {note?.missing && <p className="as-small">The inventory app couldn't be reached, so its books and shops aren't in this list.</p>}
      {!note && noteProblem && <div className="as-note-problem"><p className="as-problem" role="alert">{noteProblem}</p><button type="button" className="as-btn as-btn-sm" onClick={() => void loadNote()}>Try again</button></div>}
    </section>
  );
}

/** Standing orders: told once, followed every time. */
export function Rules() {
  const { rules, note } = useAssistant();
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");
  const [problem, setProblem] = useState("");
  const [gone, setGone] = useState<Rule | null>(null);
  const run = async (what: string, job: () => Promise<string>, then: () => void) => {
    if (busy) return;
    setBusy(what); setProblem("");
    const wrong = await job();
    setBusy("");
    if (wrong) setProblem(wrong); else then();
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) { setProblem("Say what the rule is."); return; }
    void run("add", () => addRule(text), () => { setText(""); setAdding(false); setGone(null); });
  };
  return (
    <section className="as-tile as-rules" aria-label="Your rules">
      <div className="as-tile-head"><h2>Your rules</h2><p>{rules.length ? "It follows these every time" : "Tell it once, and it follows it every time"}</p></div>
      {rules.length > 0 && (
        <ul className="as-list">
          {rules.map((r) => (
            <li key={r.id} className="as-rule">
              <div><strong>{r.text}</strong><small>{ruleLine(r, note?.used || [])}</small></div>
              <button type="button" className="as-round" disabled={busy === r.id} aria-label={`Remove the rule: ${r.text}`} title="Remove" onClick={() => void run(r.id, () => dropRule(r.id), () => setGone(r))}><X size={16} aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      {gone && <div className="as-gone" role="status"><span>Rule removed.</span><button type="button" className="as-btn as-btn-sm" onClick={() => void run("back", () => addRule(gone.text), () => setGone(null))}>Put it back</button></div>}
      {adding ? (
        <form className="as-form" onSubmit={save}>
          <label htmlFor="as-rule">The rule, in your own words</label>
          <textarea id="as-rule" rows={2} maxLength={200} value={text} autoFocus placeholder="Reorder a book when it drops under 10 copies" onChange={(e) => { setText(e.target.value); setProblem(""); }}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
          <div className="as-answer">
            <button type="submit" className="as-btn as-btn-ink" disabled={!!busy}>{busy === "add" ? "Saving…" : "Follow it"}</button>
            <button type="button" className="as-btn" onClick={() => { setAdding(false); setText(""); setProblem(""); }}>Cancel</button>
          </div>
        </form>
      ) : <button type="button" className="as-btn as-btn-wide" onClick={() => { setAdding(true); setGone(null); setProblem(""); }}>Add a rule</button>}
      {problem && <p className="as-problem" role="alert">{problem}</p>}
    </section>
  );
}
