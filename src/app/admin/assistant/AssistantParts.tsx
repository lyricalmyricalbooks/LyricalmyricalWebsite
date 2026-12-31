import "../look/assistant.css";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import type { Change } from "./assistantApi";
import { answerChange, markWrong, rewordChange, useAssistant } from "./assistantStore";
import { boldParts, finishLink, rowsFor, type Row, tagFor, undoLabel, yesLabel } from "./assistantView";
import { answerBlocks, type Block } from "./answerShape";
import { PressAnswer } from "./AssistantPress";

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

const FOLD = 320;
/** Long words start folded, so a list of drafts can be looked over. */
function Folded({ text, children }: { text: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const long = text.length > FOLD;
  return (
    <>
      <span className={long && !open ? "as-folded" : undefined}>{text}</span>
      {(long || children) && <span className="as-word-links">{long && <button type="button" className="as-wrong" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Show less" : "Read it all"}</button>}{children}</span>}
    </>
  );
}

/** Drafted words, which the owner can put in their own way or leave out before saying yes. */
function OwnWords({ row, change }: { row: Row; change: Change }) {
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const boxId = useId();
  const what = row.label.toLowerCase();
  const send = async (words: string | null) => {
    if (busy) return;
    setBusy(true); setProblem("");
    const wrong = await rewordChange(change.id, row.line!, words);
    setBusy(false);
    if (wrong) setProblem(wrong); else setText(null);
  };
  if (text === null) {
    return <strong><span className="as-sr">New: </span><Folded text={row.to}><button type="button" className="as-wrong" aria-label={`Change the words: ${what}`} onClick={() => setText(row.to)}>Change the words</button></Folded></strong>;
  }
  return (
    <form className="as-form as-own-words" onSubmit={(e) => { e.preventDefault(); if (text.trim() === row.to) setText(null); else void send(text); }}>
      <label htmlFor={boxId} className="as-sr">Your words: {what}</label>
      <textarea id={boxId} value={text} autoFocus rows={text.length > 200 ? 10 : 3} onChange={(e) => { setText(e.target.value); setProblem(""); }} />
      {problem && <p className="as-problem" role="alert">{problem}</p>}
      <div className="as-answer">
        <button type="submit" className="as-btn as-btn-sm as-btn-ink" disabled={busy}>{busy ? "Saving…" : "Use these words"}</button>
        {change.changes.length > 1 && <button type="button" className="as-btn as-btn-sm" disabled={busy} onClick={() => void send(null)}>Leave it out</button>}
        <button type="button" className="as-btn as-btn-sm" disabled={busy} onClick={() => { setText(null); setProblem(""); }}>Cancel</button>
      </div>
    </form>
  );
}

const Swatch = ({ colour }: { colour?: string }) => (colour ? <span className="as-swatch" style={{ background: colour }} aria-hidden /> : null);

/** Old beside new, a line each. */
export function ChangeRows({ rows, change }: { rows: Row[]; /** While it waits for a yes, its words can still be changed. */ change?: Change }) {
  if (!rows.length) return null;
  return (
    <dl className="as-rows">
      {rows.map((row, i) => (
        <div key={i} className="as-row" data-long={row.long || undefined}>
          <dt>{row.label}</dt>
          <dd>
            {row.from && <><span className="as-from"><span className="as-sr">Now: </span><Swatch colour={row.swatches?.[0]} />{row.from}</span>{!row.long && <ArrowRight size={14} aria-hidden />}</>}
            {row.line && change?.status === "proposed" ? <OwnWords key={row.to} row={row} change={change} />
              : <strong><span className="as-sr">New: </span><Swatch colour={row.swatches?.[1]} />{row.long ? <Folded text={row.to} /> : row.to}</strong>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** "This was wrong": the owner says what it should have been, and it is told that with every question. */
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
      <div className="as-wrong-done" role="status"><span>{quiet ? "Marked wrong. It keeps this in mind from now on." : "It keeps this in mind from now on."}</span>
        <button type="button" className="as-btn as-btn-sm" disabled={busy} onClick={() => void send("")}>{busy ? "One moment…" : "Take that back"}</button>
        {problem && <p className="as-problem" role="alert">{problem}</p>}
      </div>
    );
  }
  if (!open) return <button type="button" className={quiet ? "as-wrong" : "as-btn"} onClick={() => setOpen(true)}>{quiet ? "Not right?" : "This was wrong"}</button>;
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
      <ChangeRows rows={rows} change={change} />
      {change.skipped.length > 0 && (
        <ul className="as-skipped">
          {change.skipped.map((s, i) => <li key={i}>{s.product}, {s.label.toLowerCase()} was left alone. {s.reason}</li>)}
        </ul>
      )}
      {change.status === "proposed" && change.make?.data.not?.length > 0 && (
        <ul className="as-skipped">{change.make!.data.not.map((words: string) => <li key={words}>Left out. {words}</li>)}</ul>
      )}
      {change.press && <PressAnswer change={change} />}
      {change.status === "proposed" && !change.press && change.warn && <p className="as-warn">{change.warn}</p>}
      {!change.press && problems[change.id] && <p className="as-problem" role="alert">{problems[change.id]}</p>}
      {change.status === "proposed" && !change.press && (
        <div className="as-answer">
          <button type="button" className="as-btn as-btn-ink" disabled={busy || status?.on === false} aria-busy={busy || undefined} onClick={() => void answerChange("apply", change.id)}>{busy ? "One moment…" : yesLabel(change)}</button>
          <button type="button" className="as-btn" disabled={busy} onClick={() => void answerChange("dismiss", change.id)}>Not now</button>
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
export const Words = ({ text }: { text: string }) => <>{boldParts(text).map(([part, bold], i) => (bold ? <strong key={i}>{part}</strong> : <span key={i}>{part}</span>))}</>;

/** One paragraph, list, set of steps or table of an answer. */
export function SaidBlock({ block, number, best }: { block: Block; /** Columns of numbers, set to the right. */ number?: boolean[]; /** The row the answer calls the best. */ best?: number }) {
  if (block.kind === "text") return <p><Words text={block.text} /></p>;
  if (block.kind === "list") return <ul>{block.items.map((item, n) => <li key={n}><Words text={item} /></li>)}</ul>;
  if (block.kind === "steps") return <ol className="as-numbered">{block.items.map((item, n) => <li key={n}><div><Words text={item} /></div></li>)}</ol>;
  return (
    <div className="as-table" tabIndex={0} role="group" aria-label="Table">
      <table>
        <thead><tr>{block.head.map((h, i) => <th key={i} scope="col" data-number={number?.[i] || undefined}><Words text={h} /></th>)}</tr></thead>
        <tbody>{block.rows.map((r, n) => <tr key={n} data-best={best === n || undefined}>{r.map((c, i) => (i ? <td key={i} data-number={number?.[i] || undefined}><Words text={c} /></td> : <th key={i} scope="row"><Words text={c} /></th>))}</tr>)}</tbody>
      </table>
    </div>
  );
}
/** An answer's words as they were said, for the record. */
export const SaidWords = ({ text }: { text: string }) => <>{answerBlocks(text).map((b, i) => <SaidBlock key={i} block={b} />)}</>;
