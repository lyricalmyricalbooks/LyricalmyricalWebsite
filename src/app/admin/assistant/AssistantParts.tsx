import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, ArrowUp } from "lucide-react";
import type { Change } from "./assistantApi";
import { answerChange, askAgain, askAssistant, useAssistant, type Turn } from "./assistantStore";
import { boldParts, rowsFor, sayBlocks, yesLabel } from "./assistantView";
import "./assistant.css";

/** The Assistant's face: a mint speech bubble that smiles. */
export function Face({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg className={`as-face ${className || ""}`} aria-hidden="true" width={size} height={size} viewBox="0 0 64 64">
      <path className="as-face-bubble" d="M32 9c15 0 26 9.500 26 23S47 55 32 55c-3.500 0-6.800-.5-9.800-1.500L9 59l3.800-11.500C8.500 43.400 6 38 6 32 6 18.500 17 9 32 9Z" />
      <ellipse cx="23.500" cy="31" rx="3.600" ry="4.800" /><ellipse cx="40.500" cy="31" rx="3.600" ry="4.800" />
      <path className="as-face-smile" d="M26.500 40.500c3 3.600 8 3.600 11 0" />
    </svg>
  );
}

/** What a change does (old beside new) and its answer: Yes / No while it waits, Undo once done. */
export function ChangeBody({ change, foot }: { change: Change; foot?: string }) {
  const { working, problems, status } = useAssistant();
  const busy = !!working[change.id];
  const rows = rowsFor(change);
  const did = change.status === "done" || change.status === "partly";
  return (
    <>
      <dl className="as-rows">
        {rows.map((row, i) => (
          <div key={i} className="as-row" data-long={row.long || undefined}>
            <dt>{row.label}</dt>
            <dd>
              {row.from && <><span className="as-from"><span className="as-sr">Now: </span>{row.from}</span>{!row.long && <ArrowRight size={14} aria-hidden />}</>}
              <strong><span className="as-sr">New: </span>{row.to}</strong>
            </dd>
          </div>
        ))}
      </dl>
      {change.skipped.length > 0 && (
        <ul className="as-skipped">
          {change.skipped.map((s, i) => <li key={i}>{s.product}, {s.label.toLowerCase()} was left alone. {s.reason}</li>)}
        </ul>
      )}
      {problems[change.id] && <p className="as-problem" role="alert">{problems[change.id]}</p>}
      {change.status === "proposed" && (
        <div className="as-answer">
          <button type="button" className="as-btn as-btn-ink" disabled={busy || status?.on === false} aria-busy={busy || undefined} onClick={() => void answerChange("apply", change.id)}>{busy ? "One moment…" : yesLabel(change)}</button>
          <button type="button" className="as-btn" disabled={busy} onClick={() => void answerChange("dismiss", change.id)}>No</button>
        </div>
      )}
      {did && <div className="as-answer"><button type="button" className="as-btn" disabled={busy} aria-busy={busy || undefined} onClick={() => void answerChange("undo", change.id)}>{busy ? "Undoing…" : "Undo"}</button></div>}
      {change.status === "proposed" && foot && <p className="as-small">{foot}</p>}
    </>
  );
}

const TAGS: Record<Change["status"], [string, string]> = {
  proposed: ["Needs your yes", "wait"], done: ["Done", "good"], partly: ["Partly done", "wait"], undone: ["Undone", "plain"], dismissed: ["You said no", "plain"],
};
export function ChangeTag({ status }: { status: Change["status"] }) {
  const [label, tone] = TAGS[status];
  return <span className="as-tag" data-tone={tone}>{label}</span>;
}
function ChangeCard({ change }: { change: Change }) {
  return (
    <section className="as-change" aria-label={change.summary}>
      <div className="as-change-head"><h3>{change.summary}</h3><ChangeTag status={change.status} /></div>
      {change.status !== "dismissed" && <ChangeBody change={change} foot="Checked again when you say yes. You can undo it after." />}
    </section>
  );
}

const Words = ({ text }: { text: string }) => <>{boldParts(text).map(([part, bold], i) => (bold ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>))}</>;

function Said({ turn, changes, last, size }: { turn: Turn; changes: Change[]; last: boolean; size: number }) {
  return (
    <div className="as-said">
      <Face size={size} />
      <div className="as-said-body" role={turn.problem ? "alert" : undefined}>
        {sayBlocks(turn.text).map((b, i) => (b.list
          ? <ul key={i}>{b.items.map((item, n) => <li key={n}><Words text={item} /></li>)}</ul>
          : <p key={i}><Words text={b.text} /></p>))}
        {!!turn.sources?.length && <p className="as-small">From: {turn.sources.join(", ")}</p>}
        {changes.map((c) => <ChangeCard key={c.id} change={c} />)}
        {turn.problem && last && <button type="button" className="as-btn as-btn-fit" onClick={askAgain}>Try again</button>}
      </div>
    </div>
  );
}

const STARTERS = ["What needs me today?", "What sold best this month, everywhere?", "Which books are running low?", "Put a book on sale this weekend"];

/** The conversation and the box to type in; the page and the side chat both draw it. */
export function Chat({ compact, autoFocus }: { compact?: boolean; autoFocus?: boolean }) {
  const { turns, asking, status } = useAssistant();
  const [words, setWords] = useState("");
  const log = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const boxId = useId();
  useEffect(() => { const el = log.current; if (el) el.scrollTop = el.scrollHeight; }, [turns.length, asking]);
  useEffect(() => { if (autoFocus) box.current?.focus({ preventScroll: true }); }, [autoFocus]);
  useEffect(() => { const el = box.current; if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; } }, [words]);
  const send = () => { if (!words.trim() || asking) return; void askAssistant(words); setWords(""); };
  const byId = new Map((status?.changes || []).map((c) => [c.id, c]));
  const size = compact ? 32 : 36;
  return (
    <div className="as-chat">
      <div className="as-log" ref={log} role="log" aria-label="Chat with the Assistant" aria-busy={asking} tabIndex={0}>
        {turns.length === 0 && !asking ? (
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
              ? <p key={i} className="as-mine"><span className="as-sr">You: </span>{t.text}</p>
              : <Said key={i} turn={t} size={size} last={i === turns.length - 1} changes={(t.changeIds || []).flatMap((id) => byId.get(id) || [])} />))}
            {asking && <div className="as-said"><Face size={size} className="as-face-busy" /><div className="as-said-body"><p className="as-looking">Looking it up…</p></div></div>}
          </div>
        )}
      </div>
      <form className="as-ask" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <label className="as-sr" htmlFor={boxId}>Ask the Assistant</label>
        <textarea id={boxId} ref={box} rows={1} maxLength={1500} value={words} placeholder={compact ? "Ask, or ask for a change" : "Ask about either app, or ask for a change"}
          onChange={(e) => setWords(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
        <button type="submit" className="as-round as-send" aria-label="Send" disabled={!words.trim() || asking}><ArrowUp size={18} aria-hidden /></button>
      </form>
    </div>
  );
}


