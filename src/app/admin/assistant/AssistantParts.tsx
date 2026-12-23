import { useId, useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import type { Change } from "./assistantApi";
import { answerChange, markWrong, useAssistant } from "./assistantStore";
import { boldParts, finishLink, rowsFor, type Row, sayBlocks, tagFor, undoLabel, yesLabel } from "./assistantView";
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

/** Old beside new, a line each. */
export function ChangeRows({ rows }: { rows: Row[] }) {
  if (!rows.length) return null;
  return (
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
  );
}

/** "This was wrong": the owner says what it should have been, and it practises that from then on. */
export function MarkWrong({ id, wanted, quiet }: { id: string; wanted: string; /** A small button, under an answer in the chat. */ quiet?: boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const boxId = useId();
  const send = async (words: string) => {
    if (busy) return;
    setBusy(true); setProblem("");
    const wrong = await markWrong(id, words);
    setBusy(false);
    if (wrong) setProblem(wrong); else { setOpen(false); setText(""); }
  };
  const save = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) { setProblem("Say what it should have said or done."); return; }
    void send(text.trim());
  };
  if (wanted) {
    return (
      <div className="as-wrong-done" role="status"><span>{quiet ? "Marked wrong. It practises this from now on." : "It practises this from now on."}</span>
        <button type="button" className="as-btn as-btn-sm" disabled={busy} onClick={() => void send("")}>{busy ? "One moment…" : "Take that back"}</button>
        {problem && <p className="as-problem" role="alert">{problem}</p>}
      </div>
    );
  }
  if (!open) return <button type="button" className={quiet ? "as-wrong" : "as-btn"} onClick={() => setOpen(true)}>This was wrong</button>;
  return (
    <form className="as-form as-wrong-form" onSubmit={save}>
      <label htmlFor={boxId}>What should it have said or done?</label>
      <textarea id={boxId} rows={2} maxLength={500} value={text} autoFocus placeholder="Count the fairs too, not only the website" onChange={(e) => { setText(e.target.value); setProblem(""); }} />
      {problem && <p className="as-problem" role="alert">{problem}</p>}
      <div className="as-answer">
        <button type="submit" className="as-btn as-btn-ink" disabled={busy}>{busy ? "Saving…" : "Teach it"}</button>
        <button type="button" className="as-btn" onClick={() => { setOpen(false); setProblem(""); }}>Cancel</button>
      </div>
    </form>
  );
}

/** What a change does (old beside new) and its answer: Yes / No while it waits, Undo once done. */
export function ChangeBody({ change, foot }: { change: Change; foot?: string }) {
  const { working, problems, status } = useAssistant();
  const busy = !!working[change.id];
  const rows = rowsFor(change);
  const undo = undoLabel(change), finish = finishLink(change);
  return (
    <>
      <ChangeRows rows={rows} />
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
      {undo && <div className="as-answer">{finish && <a className="as-btn as-btn-ink" href={finish.href}>{finish.label}</a>}<button type="button" className="as-btn" disabled={busy} aria-busy={busy || undefined} onClick={() => void answerChange("undo", change.id)}>{busy ? "One moment…" : undo}</button></div>}
      {change.status === "proposed" && foot && <p className="as-small">{foot}</p>}
    </>
  );
}

export function ChangeTag({ change }: { change: Change }) {
  const [label, tone] = tagFor(change);
  return <span className="as-tag" data-tone={tone}>{label}</span>;
}
const Words = ({ text }: { text: string }) => <>{boldParts(text).map(([part, bold], i) => (bold ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>))}</>;

/** An answer's paragraphs and lists. */
export const SaidWords = ({ text }: { text: string }) => <>{sayBlocks(text).map((b, i) => (b.list
  ? <ul key={i}>{b.items.map((item, n) => <li key={n}><Words text={item} /></li>)}</ul>
  : <p key={i}><Words text={b.text} /></p>))}</>;
