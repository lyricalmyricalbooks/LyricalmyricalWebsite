import { useMemo, useState, type ReactNode } from "react";
import { ArrowRight, Check, Copy } from "lucide-react";
import { askAssistant, planJob, useAssistant, type Turn } from "./assistantStore";
import { orderIn, plainWords, shapeAnswer, sourceLine, type AnswerRow, type Part } from "./answerShape";
import { coverOf, useCovers, useOrder, type Covers } from "./answerRecords";
import { MarkWrong, SaidBlock, Words } from "./AssistantParts";

const Cover = ({ photo, name }: { photo: string; name: string }) => (photo
  ? <img className="as-cover" src={photo} alt="" loading="lazy" decoding="async" />
  : <span className="as-cover" aria-hidden>{name.charAt(0)}</span>);

function Row({ row, mark }: { row: AnswerRow; mark?: ReactNode }) {
  return (
    <li>
      {mark}
      <div><strong>{row.name}</strong>{row.detail && <span><Words text={row.detail} /></span>}</div>
      {row.pill ? <em data-urgent={row.pill.urgent || undefined}>{row.pill.text}</em> : row.value && <b>{row.value}</b>}
    </li>
  );
}

function PartView({ part, covers }: { part: Part; covers: Covers }) {
  if (part.kind === "split") {
    return (
      <div className="as-split">
        <div aria-hidden>{part.rows.map((r) => <i key={r.name} style={{ flexGrow: r.share }} />)}</div>
        <ul className="as-facts">{part.rows.map((r) => <Row key={r.name} row={r} mark={<i aria-hidden />} />)}</ul>
      </div>
    );
  }
  if (part.kind === "rows") {
    // Covers only when the list is of books: one missing among them keeps its place.
    const books = part.rows.some((r) => coverOf(covers, r.name) !== undefined);
    return <ul className="as-facts">{part.rows.map((r, i) => <Row key={i} row={r} mark={books ? <Cover photo={coverOf(covers, r.name) || ""} name={r.name} /> : undefined} />)}</ul>;
  }
  return <SaidBlock block={part} number={part.kind === "table" ? part.number : undefined} best={part.kind === "table" ? part.best : undefined} />;
}

const sizeOf = (lead: string) => (lead.length <= 52 ? "l" : lead.length <= 96 ? "m" : "s");

/** One answer as a card: the answer itself on top, what it rests on below, and at most one next step. */
export function AnswerCard({ turn, last }: { turn: Turn; last: boolean }) {
  const { asking } = useAssistant();
  const shape = useMemo(() => shapeAnswer(turn.text), [turn.text]);
  const covers = useCovers(shape.parts.some((p) => p.kind === "rows"));
  const order = useOrder(orderIn(turn.text));
  const { label, figure, lead, note, parts, choices } = shape;
  const restock = shape.restock && last && !turn.plans?.length;
  const body = parts.length > 0 || !!order || restock;
  return (
    <section className="as-card" data-tone={shape.tone}>
      {(label || figure || lead || note || !!order?.steps.length) && (
        <div className="as-top">
          {label && <p className="as-top-label"><Words text={label} /></p>}
          {figure && <p className="as-figure">{figure}</p>}
          {lead && <p className="as-lead" data-size={sizeOf(plainWords(lead))} data-short={!body || undefined}><Words text={lead} /></p>}
          {note && <p className="as-top-note" data-only={(!lead && !figure) || undefined}><Words text={note} /></p>}
          {!!order?.steps.length && <ol className="as-track">{order.steps.map((s) => <li key={s.label} data-state={s.state} aria-current={s.state === "now" ? "step" : undefined}><i aria-hidden /><strong>{s.label}</strong>{s.day && <span>{s.day}</span>}</li>)}</ol>}
        </div>
      )}
      {body && (
        <div className="as-card-body">
          {choices.length > 0 && last
            ? <div className="as-choices">{choices.map((c) => <button key={c} type="button" disabled={asking} onClick={() => void askAssistant(c)}><span>{c}</span><ArrowRight size={18} aria-hidden /></button>)}</div>
            : parts.map((p, i) => <PartView key={i} part={p} covers={covers} />)}
          {!!order?.items.length && <ul className="as-facts">{order.items.map((i, n) => <Row key={n} row={{ name: i.title, detail: i.detail, value: i.value, pill: null }} mark={<Cover photo={i.photo} name={i.title} />} />)}</ul>}
          {(order || restock) && (
            <div className="as-answer">
              {order && <a className="as-btn as-btn-ink" href={`#orders/${encodeURIComponent(order.id)}`}>Open the order</a>}
              {restock && <button type="button" className={`as-btn${order ? "" : " as-btn-ink"}`} disabled={asking} onClick={() => void planJob({ job: "restock" }, "Restock list")}>Make the restock list</button>}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** Under an answer: where it looked, a way to say it isn't right, and copy. */
export function AnswerFoot({ turn, intro }: { turn: Turn; /** Its words only introduce the cards: nothing to copy. */ intro?: boolean }) {
  const { marked } = useAssistant();
  const [copied, setCopied] = useState("");
  const from = sourceLine(turn.sources), words = plainWords(turn.text || "");
  const copy = async () => {
    try { await navigator.clipboard.writeText(words); setCopied("Copied"); } catch { setCopied("Couldn't copy"); }
    window.setTimeout(() => setCopied(""), 2500);
  };
  const copies = !!turn.text && !intro, marks = !!turn.id && !!turn.text;
  if (!from && !copies && !marks) return null;
  return (
    <div className="as-foot">
      <p>{from}</p>
      {marks && <MarkWrong id={turn.id!} wanted={marked[turn.id!] || ""} quiet />}
      {copies && <button type="button" className="as-foot-copy" aria-label="Copy this answer" title="Copy this answer" onClick={() => void copy()}>{copied === "Copied" ? <Check size={17} aria-hidden /> : <Copy size={17} aria-hidden />}</button>}
      <span className="as-sr" role="status">{copied}</span>
    </div>
  );
}
