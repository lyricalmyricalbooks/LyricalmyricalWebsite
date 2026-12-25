import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, Search } from "lucide-react";
import type { Entry } from "./assistantApi";
import { answerChange, loadRecord, openEntry, useAssistant } from "./assistantStore";
import { clock, costWords, dayGroup, didOf, entryTag, entryTitle, entryWho, undoLabel, whenText, yesLabel, type Did } from "./assistantView";
import { ChangeRows, MarkWrong, SaidWords } from "./AssistantParts";
import { PressAnswer } from "./AssistantPress";

const KINDS: Array<[string, string]> = [["", "Everything"], ["question", "What I asked"], ["request", "Inventory's requests"], ["reply", "Drafted replies"], ["practice", "Practice"], ["wrong", "Marked wrong"]];

function useDid(entry: Entry): Did[] {
  const { record, status } = useAssistant();
  return didOf(entry, [...(status?.changes || []), ...record.changes]);
}

function Row({ entry, open }: { entry: Entry; open: boolean }) {
  const did = useDid(entry);
  const [tag, tone] = entryTag(entry, did);
  return (
    <li>
      <button type="button" className="as-entry" aria-current={open || undefined} onClick={() => openEntry(entry.id)}>
        <time dateTime={entry.at}>{clock(entry.at)}</time>
        <span><strong>{entryTitle(entry, did)}</strong><small>{entryWho(entry)}</small></span>
        <span className="as-tag" data-tone={tone}>{tag}</span>
      </button>
    </li>
  );
}

/** Everything it was asked and did, newest first. */
export function RecordList({ onOpen, phone }: { onOpen: () => void; phone: boolean }) {
  const { record } = useAssistant();
  const { entries, more, words, kind, loading, loaded, problem, open } = record;
  const [typed, setTyped] = useState(words);
  useEffect(() => { void loadRecord(); }, []);
  useEffect(() => {
    if (typed === words) return;
    const later = setTimeout(() => void loadRecord({ words: typed }), 300);
    return () => clearTimeout(later);
  }, [typed, words]);
  const days: Array<[string, Entry[]]> = [];
  for (const e of entries) {
    const day = dayGroup(e.at);
    if (days.at(-1)?.[0] === day) days.at(-1)![1].push(e); else days.push([day, [e]]);
  }
  return (
    <section className="as-tile as-record" aria-label="Record" aria-busy={loading}>
      <div className="as-find">
        <label className="as-find-box"><Search size={18} aria-hidden /><span className="as-sr">Search the record</span>
          <input type="search" value={typed} maxLength={100} placeholder={phone ? "Search" : "Search by book, order or words"} onChange={(e) => setTyped(e.target.value)} />
        </label>
        <label className="as-find-kind"><span className="as-sr">Show</span>
          <select value={kind} onChange={(e) => void loadRecord({ kind: e.target.value })}>{KINDS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select><ChevronDown size={16} aria-hidden />
        </label>
      </div>
      <div className="as-record-scroll" onClick={(e) => { if (phone && (e.target as HTMLElement).closest(".as-entry")) onOpen(); }}>
        {problem && <div className="as-note-problem"><p className="as-problem" role="alert">{problem}</p><button type="button" className="as-btn as-btn-sm" onClick={() => void loadRecord()}>Try again</button></div>}
        {!loaded && loading && <p className="as-quiet as-empty">Opening the record…</p>}
        {loaded && !entries.length && !problem && (
          <div className="as-empty"><h3>{words || kind ? "Nothing like that in the record" : "Nothing here yet"}</h3>
            <p className="as-quiet">{words || kind ? "Try fewer words, or show everything." : "Everything you ask, and everything it prepares, is kept here."}</p></div>
        )}
        {days.map(([day, list]) => <div key={day}><h3 className="as-day">{day}</h3><ul>{list.map((e) => <Row key={e.id} entry={e} open={!phone && e.id === open} />)}</ul></div>)}
        {more && <button type="button" className="as-btn as-btn-wide" disabled={loading} onClick={() => void loadRecord({ next: true })}>{loading ? "One moment…" : "Show older"}</button>}
      </div>
    </section>
  );
}

const Step = ({ title, children }: { title: string; children?: ReactNode }) => <li><span>{title}</span><div>{children}</div></li>;

function answered(d: Did): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  if (d.status === "dismissed" || d.status === "no") out.push(["You said no", "Nothing was changed."]);
  if (d.answeredAt && d.status !== "waiting") out.push([d.change?.press ? "You pressed its button" : "You said yes", `${whenText(d.answeredAt)}.${(d.change?.skipped || []).map((s) => ` ${s.product} was left alone. ${s.reason}`).join("")}`]);
  if (d.status === "undone") out.push(["You undid it", d.undoneAt ? `${whenText(d.undoneAt)}. It is back as it was.` : "It is back as it was."]);
  if (d.status === "proposed" || d.status === "waiting") out.push([d.change?.press ? "Waiting for your press" : "Waiting for your yes", "Nothing has changed yet."]);
  if (d.status === "unsure") out.push(["You pressed", "The answer never came back, so it may have happened. Its button looks first."]);
  if (d.status === "pressing") out.push(["You pressed", "It is being done right now."]);
  return out;
}

/** One entry, start to end: what was asked, what it looked at, what it prepared and what became of it. */
export function RecordDetail({ entry }: { entry: Entry }) {
  const { working, problems, status } = useAssistant();
  const did = useDid(entry);
  const [tag, tone] = entryTag(entry, did);
  const own = did.flatMap((d) => d.change || []);
  const when = `${dayGroup(entry.at)}, ${clock(entry.at)}, ${entry.from === "inventory" ? "in the inventory app" : "on the website"}`;
  const asked = entry.kind === "question" ? "You asked" : entry.kind === "request" ? "The inventory app asked" : entry.kind === "reply" ? "You asked" : "It practised";
  return (
    <section className="as-tile as-detail" aria-label={entryTitle(entry, did)}>
      <div className="as-detail-head"><div><h2>{entryTitle(entry, did)}</h2><p>{when}</p></div><span className="as-tag" data-tone={tone}>{tag}</span></div>
      <ol className="as-steps">
        <Step title={asked}><p>{entry.words}</p></Step>
        {entry.looked.length > 0 && <Step title="It looked at"><p>{entry.looked.join(", ")}</p></Step>}
        {entry.say && <Step title={entry.kind === "practice" ? "How it went" : did.length ? "It prepared, and why" : "It answered"}>
          <SaidWords text={entry.say} />
          {did.map((d) => <div key={d.id} className="as-step-change">{did.length > 1 && <h3>{d.summary}</h3>}<ChangeRows rows={d.rows} /></div>)}
        </Step>}
        {did.flatMap((d) => answered(d).map(([title, words]) => <Step key={`${d.id}-${title}`} title={did.length > 1 ? `${title}: ${d.summary}` : title}><p>{words}</p></Step>))}
        {entry.wrong && <Step title="You marked it wrong"><p>{entry.wrong.wanted}</p></Step>}
      </ol>
      <div className="as-detail-foot">
        {own.filter((c) => c.press && ["proposed", "unsure"].includes(c.status)).map((c) => <PressAnswer key={c.id} change={c} />)}
        {own.map((c) => !c.press && problems[c.id] && <p key={c.id} className="as-problem" role="alert">{problems[c.id]}</p>)}
        <div className="as-answer">
          {own.map((c) => {
            const busy = !!working[c.id], undo = undoLabel(c), about = own.length > 1 ? `: ${c.summary}` : "";
            if (c.press) return null;
            if (c.status === "proposed") return [
              <button key={`${c.id}y`} type="button" className="as-btn as-btn-ink" disabled={busy || status?.on === false} onClick={() => void answerChange("apply", c.id)}>{busy ? "One moment…" : `${yesLabel(c)}${about}`}</button>,
              <button key={`${c.id}n`} type="button" className="as-btn" disabled={busy} aria-label={`Not now${about}`} onClick={() => void answerChange("dismiss", c.id)}>Not now</button>];
            return undo && <button key={c.id} type="button" className="as-btn as-btn-ink" disabled={busy} onClick={() => void answerChange("undo", c.id)}>{busy ? "One moment…" : `${undo === "Undo" ? "Undo it" : undo}${about}`}</button>;
          })}
          {entry.kind === "question" && entry.from === "website" && <MarkWrong id={entry.id} wanted={entry.wrong?.wanted || ""} />}
        </div>
        <p className="as-small">{[entry.ai && `${entry.ai}, ${costWords(entry.costMicros)}.`, "Customer details are never kept here."].filter(Boolean).join(" ")}</p>
      </div>
    </section>
  );
}
