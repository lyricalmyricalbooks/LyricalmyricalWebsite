import { useState } from "react";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import type { Goal } from "./assistantApi";
import { answerGoal, useAssistant } from "./assistantStore";
import { goalLine, stepDay } from "./assistantView";

/** One open job: what comes next, and its steps to tick once it is opened. */
function Job({ goal, open, onOpen }: { goal: Goal; open: boolean; onOpen: () => void }) {
  const { goalBusy, goalProblem } = useAssistant();
  const busy = goalBusy === goal.id, stopped = goal.status === "stopped";
  const next = goal.steps.find((s) => !s.done)?.id;
  return (
    <li className="as-job">
      <button type="button" className="as-job-top" aria-expanded={open} onClick={onOpen}>
        <span><strong>{goal.title}</strong><small>{goalLine(goal)}</small></span>
        {open ? <ChevronDown size={16} aria-hidden /> : <ArrowRight size={16} aria-hidden />}
      </button>
      {open && (
        <div className="as-job-body">
          {!stopped && <ul>
            {goal.steps.map((s) => {
              const day = s.done ? null : stepDay(s.by);
              return (
                <li key={s.id}>
                  <button type="button" role="checkbox" aria-checked={s.done} aria-label={s.title} className="as-step" disabled={!!goalBusy} data-next={s.id === next || undefined} onClick={() => void answerGoal({ id: goal.id, step: s.id, done: !s.done })}>
                    <span className="as-tick" aria-hidden>{s.done && <Check size={14} strokeWidth={3} />}</span><span>{s.title}</span>{day && <small data-late={day.late || undefined}>{day.text}</small>}
                  </button>
                </li>
              );
            })}
          </ul>}
          {goalProblem.id === goal.id && <p className="as-problem" role="alert">{goalProblem.text}</p>}
          {goal.status !== "done" && <button type="button" className="as-wrong" disabled={!!goalBusy} onClick={() => void answerGoal({ id: goal.id, stop: !stopped })}>{busy ? "One moment…" : stopped ? "Open it again" : "Stop this job"}</button>}
        </div>
      )}
    </li>
  );
}

/** Jobs it keeps open until every step is done. One finished or stopped just now stays, so a slip can be put right. */
export function OpenJobs() {
  const { goals } = useAssistant();
  const [open, setOpen] = useState("");
  if (!goals.length) return null;
  return (
    <section className="as-tile as-open-jobs" aria-label="Open jobs">
      <div className="as-tile-head"><h2>Open jobs</h2></div>
      <ul className="as-list">{goals.map((g) => <Job key={g.id} goal={g} open={open === g.id} onOpen={() => setOpen(open === g.id ? "" : g.id)} />)}</ul>
    </section>
  );
}
