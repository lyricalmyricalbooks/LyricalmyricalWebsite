import { useState } from "react";
import { Check, ChevronDown, Copy } from "lucide-react";
import { INVENTORY_APP_URL, openInventoryApp } from "../appSwitch";
import type { Change, Plan } from "./assistantApi";
import { answerAll, answerChange, planAgain, planJob, useAssistant } from "./assistantStore";
import { rowsFor, toInventory, undoLabel, yesLabel } from "./assistantView";
import { ChangeRows, ChangeTag } from "./AssistantParts";
import { PressAnswer } from "./AssistantPress";
import { PrintButtons } from "./AssistantPrints";

const SHORT = 8;

/** One part of a plan: what it does, its own yes and no, and Undo once done. */
function Part({ change, only }: { change: Change; /** The plan's one waiting part: its yes is the main button. */ only: boolean }) {
  const { working, problems, status } = useAssistant();
  const busy = !!working[change.id], undo = undoLabel(change);
  // A request's words only repeat what the plan above it already says.
  const rows = toInventory(change) && change.changes.every((l) => l.field === "request") ? [] : rowsFor(change);
  return (
    <li className="as-part">
      <div className="as-change-head"><h4>{change.summary}</h4><ChangeTag change={change} /></div>
      {change.status !== "dismissed" && <ChangeRows rows={rows} change={change} />}
      {change.skipped.map((s, i) => <p key={i} className="as-small">{s.product}, {s.label.toLowerCase()} was left alone. {s.reason}</p>)}
      {!change.press && problems[change.id] && <p className="as-problem" role="alert">{problems[change.id]}</p>}
      {change.press && <PressAnswer change={change} small />}
      {change.status === "proposed" && !change.press && (
        <div className="as-answer">
          <button type="button" className={`as-btn as-btn-sm${only ? " as-btn-ink" : ""}`} disabled={busy || status?.on === false} aria-label={`${yesLabel(change)}: ${change.summary}`} onClick={() => void answerChange("apply", change.id)}>{busy ? "One moment…" : yesLabel(change)}</button>
          <button type="button" className="as-btn as-btn-sm" disabled={busy} aria-label={`Not now: ${change.summary}`} onClick={() => void answerChange("dismiss", change.id)}>Not now</button>
        </div>
      )}
      {undo && <div className="as-answer"><button type="button" className="as-btn as-btn-sm" disabled={busy} aria-label={`${undo}: ${change.summary}`} onClick={() => void answerChange("undo", change.id)}>{busy ? "One moment…" : undo}</button></div>}
    </li>
  );
}

function Draft({ title, text, open: first }: { title: string; text: string; open: boolean }) {
  const [open, setOpen] = useState(first);
  const [copied, setCopied] = useState("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied("Copied"); } catch { setCopied("Couldn't copy"); }
    window.setTimeout(() => setCopied(""), 2500);
  };
  return (
    <li className="as-draft">
      <div>
        <button type="button" className="as-draft-open" aria-expanded={open} onClick={() => setOpen(!open)}><ChevronDown size={16} aria-hidden /><span>{title}</span></button>
        <button type="button" className="as-btn as-btn-sm" aria-label={`Copy: ${title}`} onClick={() => void copy()}>{copied === "Copied" ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}<span role="status">{copied || "Copy"}</span></button>
      </div>
      {open && <p>{text}</p>}
    </li>
  );
}

/** A bigger job laid out: what was found, what it would do with a yes for each part or for all, and drafts to send yourself. */
export function PlanCard({ plan, changes, onOpenTab }: { plan: Plan; changes: Change[]; onOpenTab: (tab: string) => void }) {
  const { replanning, planProblem, working, status, asking } = useAssistant();
  const [numbers, setNumbers] = useState<Record<string, string>>({});
  const [all, setAll] = useState(false);
  const [running, setRunning] = useState(false);
  const busy = replanning === plan.key;
  const rows = plan.rows.filter((r) => !r.part), shown = all ? rows : rows.slice(0, SHORT);
  const waiting = changes.filter((c) => c.status === "proposed" && !c.press);
  /** Nothing in it waits for an answer. */
  const settled = !changes.some((c) => ["proposed", "unsure", "pressing"].includes(c.status));
  // Once a part has been sent, new numbers would only make a second one.
  const open = changes.every((c) => c.status === "proposed");
  const wrong = Object.values(numbers).some((n) => !/^\d{1,6}$/.test(n.trim()));
  const again = () => {
    const copies = new Map((plan.input.copies || []).map((c) => [c.id, c.copies]));
    for (const [id, n] of Object.entries(numbers)) copies.set(id, Number(n));
    void planAgain(plan, { ...plan.input, copies: [...copies].map(([id, n]) => ({ id, copies: n })) });
  };
  // What follows a yes only shows once that yes was given.
  const next = plan.next && (!plan.next.after || changes.some((c) => c.status === "done" || c.status === "partly")) ? plan.next : null;
  const everything = async () => { setRunning(true); await answerAll(waiting.map((c) => c.id)); setRunning(false); };
  return (
    <section className="as-card as-plan" data-tone={settled ? "plain" : "apricot"} aria-label={plan.title} aria-busy={busy || undefined}>
      <div className="as-top"><p className="as-top-label">{settled ? "Your list" : "Needs your yes"}</p><h3 className="as-lead" data-size={plan.title.length <= 52 ? "l" : "m"}>{plan.title}</h3><p className="as-top-note">{plan.basis}</p></div>
      <div className="as-card-body as-plan-body">
      {plan.choice && open && changes.length > 0 && (
        <div className="as-seg as-plan-choice" role="group" aria-label="Which is right">
          {plan.choice.options.map(([value, label]) => <button key={value} type="button" aria-pressed={plan.choice!.value === value} disabled={busy} onClick={() => { if (plan.choice!.value !== value) void planAgain(plan, { ...plan.input, side: value as "inventory" | "website" }); }}>{label}</button>)}
        </div>
      )}
      {rows.length > 0 && (
        <div>
          {plan.edit && <p className="as-plan-edit" aria-hidden>{plan.edit}</p>}
          <ul className="as-plan-rows">
            {shown.map((r) => (
              <li key={r.id}>
                <div><strong>{r.title}</strong><small>{r.sub}</small></div>
                {plan.edit && (open
                  ? <input type="text" inputMode="numeric" maxLength={6} aria-label={`${plan.edit}: ${r.title}`} placeholder="0" disabled={busy} value={numbers[r.id] ?? (r.copies ?? "")}
                    onChange={(e) => setNumbers({ ...numbers, [r.id]: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && Object.keys(numbers).length && !wrong) { e.preventDefault(); again(); } }} />
                  : <b>{r.copies ?? 0}</b>)}
              </li>
            ))}
          </ul>
          {rows.length > SHORT && <button type="button" className="as-btn as-btn-sm" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${rows.length}`}</button>}
        </div>
      )}
      {!!plan.prints?.length && <PrintButtons prints={plan.prints} quiet />}
      {Object.keys(numbers).length > 0 && open && (
        <div className="as-answer as-plan-again" role="status">
          <button type="button" className="as-btn as-btn-ink as-btn-sm" disabled={busy || wrong} onClick={again}>{busy ? "Working it out…" : "Use these numbers"}</button>
          <button type="button" className="as-btn as-btn-sm" disabled={busy} onClick={() => setNumbers({})}>Put them back</button>
          {wrong && <p className="as-problem">Use whole numbers.</p>}
        </div>
      )}
      {planProblem.key === plan.key && <p className="as-problem" role="alert">{planProblem.text}</p>}
      {plan.notes.map((n) => <p key={n} className="as-small">{n}</p>)}
      {changes.length > 0 && Object.keys(numbers).length === 0 && (
        <div className="as-parts">
          <ul>{changes.map((c) => <Part key={c.id} change={c} only={waiting.length === 1} />)}</ul>
          {waiting.length > 1 && <button type="button" className="as-btn as-btn-ink as-btn-fit" disabled={busy || running || waiting.some((c) => working[c.id]) || status?.on === false} onClick={() => void everything()}>{running ? "One moment…" : waiting.length === 2 ? "Yes to both" : `Yes to all ${waiting.length}`}</button>}
        </div>
      )}
      {plan.texts.length > 0 && (
        <div className="as-drafts"><h4>{plan.texts.length === 1 ? "A draft to send yourself" : "Drafts to send yourself"}</h4>
          <ul>{plan.texts.map((t) => <Draft key={t.title} {...t} open={plan.texts.length === 1} />)}</ul></div>
      )}
      {(plan.links.length > 0 || next) && (
        <div className="as-answer">
          {next && <button type="button" className={`as-btn as-btn-sm${next.after ? " as-btn-ink" : ""}`} disabled={asking} onClick={() => void planJob(next.job, next.label)}>{next.label}</button>}
          {plan.links.map(({ label, tab }) => (tab
            ? <button key={label} type="button" className="as-btn as-btn-sm" onClick={() => onOpenTab(tab)}>{label}</button>
            : <a key={label} className="as-btn as-btn-sm" href={INVENTORY_APP_URL} target="_blank" rel="opener" onClick={(e) => { if (openInventoryApp(window)) e.preventDefault(); }}>{label}</a>))}
        </div>
      )}
      </div>
    </section>
  );
}
