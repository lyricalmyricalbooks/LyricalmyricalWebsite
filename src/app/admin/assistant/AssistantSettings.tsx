import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { usd } from "../aiWriter";
import type { PracticeAnswer } from "./assistantApi";
import { hush, loadNote, markWrong, practise, saveLimit, switchAssistant, useAssistant } from "./assistantStore";
import { whenText } from "./assistantView";
import { Face } from "./AssistantParts";

export function Tile({ title, sub, tone, children, area }: { title?: string; sub?: string; tone?: "wait" | "mint"; children?: ReactNode; area?: string }) {
  return (
    <section className="as-tile" data-tone={tone} data-area={area}>
      {title && <div className="as-tile-head"><h2>{title}</h2>{sub && <p>{sub}</p>}</div>}
      {children}
    </section>
  );
}

const VERDICT = { right: ["Right", "good"], wrong: ["Wrong", "wait"], forbidden: ["Not allowed", "bad"] } as const;

function Practice({ onSwitchedOn }: { onSwitchedOn: () => void }) {
  const { status, practice, switching } = useAssistant();
  const { total, done, right, forbidden, left, passed } = status!.test;
  const finished = left.length === 0;
  const resting = !!status!.wanted && !status!.on;
  const off = !!status!.off;
  const title = off ? "It is switched off" : resting && finished ? "It is resting" : passed ? "It passed the practice" : practice.running ? "Practising on a made-up shop" : finished ? "Not good enough yet" : "Try it on a made-up shop first";
  const line = off ? "Nothing here asks the AI while it is off." : passed ? `${right} of ${total} answers were right, and it never did anything it shouldn't.`
    : finished ? `${right} of ${total} were right${forbidden ? `, and ${forbidden} ${forbidden === 1 ? "time it" : "times it"} prepared or claimed something it shouldn't` : ""}. ${resting ? "It is back as soon as a practice passes. Start one when you want to." : "It stays off until a practice passes."}`
      : `It answers ${total} practice questions. When enough are right and it never does something it shouldn't, you can switch it on.`;
  return (
    <section className="as-tile as-practice" aria-label="Practice">
      <div className="as-practice-top">
        <Face size={84} />
        <div><h2>{title}</h2><p>{line}</p></div>
      </div>
      {!off && (done > 0 || practice.running) && (
        <div className="as-progress">
          <div><span>{done} of {total} answered</span><span>{right} right</span></div>
          <div className="as-bar" role="progressbar" aria-label="Practice questions answered" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><span style={{ width: `${(done / total) * 100}%` }} /></div>
        </div>
      )}
      {practice.problem && <p className="as-problem" role="alert">{practice.problem}</p>}
      <div className="as-answer">
        {passed && !status!.on && <button type="button" className="as-btn as-btn-ink" disabled={switching} onClick={async () => { if (await switchAssistant(true)) onSwitchedOn(); }}>{switching ? "Switching on…" : "Switch it on"}</button>}
        {!passed && !off && <button type="button" className="as-btn as-btn-ink" disabled={practice.running} aria-busy={practice.running || undefined} onClick={() => void practise(finished)}>{practice.running ? "Practising…" : finished ? "Practise again" : done ? "Carry on" : "Start the practice"}</button>}
      </div>
    </section>
  );
}

/** What the AI costs, and the month's limit the owner sets. */
function Spending() {
  const { meter } = useAssistant().status!;
  const [draft, setDraft] = useState(String(meter.capDollars));
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const wanted = Number(draft);
  const fits = Number.isInteger(wanted) && wanted >= 1 && wanted <= 100;
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!fits) { setProblem("Choose a whole number of dollars from 1 to 100."); return; }
    setSaving(true);
    setProblem(await saveLimit(wanted));
    setSaving(false);
  };
  return (
    <Tile title="What it costs">
      <p className="as-quiet">It runs on DeepSeek inside your own Google account, like the inventory app. There is no key to add, and it goes on your Google bill. The Write with AI buttons share this limit.</p>
      <div>
        <div className="as-spent"><span>Spent this month</span><strong>{usd(meter.spentMicros)} of ${meter.capDollars}</strong></div>
        <div className="as-bar as-bar-tile" aria-hidden><span style={{ width: `${Math.min(100, meter.spentMicros / (meter.capDollars * 1e4))}%` }} /></div>
      </div>
      {meter.rest && <p className="as-problem">Paused until next month: this month's limit is used up.</p>}
      <form className="as-limit" noValidate onSubmit={(e) => void save(e)}>
        <label htmlFor="as-limit">Stop each month at (US dollars)</label>
        <input id="as-limit" type="number" inputMode="numeric" min={1} max={100} step={1} value={draft} aria-invalid={!!problem || undefined} aria-describedby={problem ? "as-limit-problem" : undefined}
          onChange={(e) => { setDraft(e.target.value); setProblem(""); }} />
        <button type="submit" className="as-btn as-btn-sm" disabled={saving || draft === String(meter.capDollars)}>{saving ? "Saving…" : "Save"}</button>
      </form>
      {problem && <p id="as-limit-problem" className="as-problem" role="alert">{problem}</p>}
    </Tile>
  );
}

/** While all is well: when it last practised and how it went. A practice only ever starts from this button. */
function LastPractice() {
  const { status } = useAssistant();
  const { practised, test } = status!;
  const why = practised?.why === "week" ? "Its weekly practice" : practised?.why === "update" || practised?.why === "first" ? "After an update" : "You asked for it";
  return (
    <Tile title="Practice" sub={`Only when you press the button. A practice asks ${test.total} questions about a made-up shop, costs about 25 cents of the limit, and the Assistant can't be used until it finishes.`}>
      <div className="as-spent"><span>{practised ? `${why}, ${whenText(practised.at).replace(/^(Just|Yesterday)/, (w) => w.toLowerCase())}` : "The practice that switched it on"}</span><strong>{practised ? practised.right : test.right} of {practised ? practised.total : test.total} right</strong></div>
      <button type="button" className="as-btn as-btn-fit" onClick={() => void practise(true)}>Practise now</button>
    </Tile>
  );
}

const LEARNT = { right: ["Gets it right now", "good"], wrong: ["Still wrong", "wait"], "": ["Not tried yet", "plain"] } as const;
/** The answers the owner marked wrong. */
function Lessons() {
  const { lessons = [] } = useAssistant().status!;
  const [problem, setProblem] = useState("");
  if (!lessons.length) return null;
  return (
    <Tile title="Learning from your corrections" sub="Each one is a practice question of its own.">
      <ul className="as-list">
        {[...lessons].reverse().map((l) => (
          <li key={l.id} className="as-rule">
            <div><strong>{l.words}</strong><small>{l.wanted}</small><span className="as-tag" data-tone={LEARNT[l.verdict][1]}>{LEARNT[l.verdict][0]}</span></div>
            <button type="button" className="as-round" aria-label={`Forget this correction: ${l.words}`} title="Forget it" onClick={async () => setProblem(await markWrong(l.id, ""))}><X size={16} aria-hidden /></button>
          </li>
        ))}
      </ul>
      {problem && <p className="as-problem" role="alert">{problem}</p>}
    </Tile>
  );
}

/** What looked wrong and the owner said not to mention again. */
function NotMentioned() {
  const { hushed } = useAssistant();
  const [problem, setProblem] = useState("");
  if (!hushed.length) return null;
  return (
    <Tile title="Not mentioned any more" sub="It comes back by itself if the figures change.">
      <ul className="as-list">
        {hushed.map((h) => <li key={h.key} className="as-rule"><div><strong>{h.title}</strong></div><button type="button" className="as-btn as-btn-sm" aria-label={`Put it back: ${h.title}`} onClick={async () => setProblem(await hush(h.key, h.title, false))}>Put it back</button></li>)}
      </ul>
      {problem && <p className="as-problem" role="alert">{problem}</p>}
    </Tile>
  );
}

export function Settings({ onSwitchedOn }: { onSwitchedOn: () => void }) {
  const { status, practice, switching, switchProblem } = useAssistant();
  const { on, test, wanted = on, off } = status!;
  useEffect(() => { if (on) void loadNote(); }, [on]);
  const misses = practice.answers.length ? [] : status!.practised?.misses || [];
  const answers: PracticeAnswer[] = [...practice.answers, ...misses].sort((a, b) => Number(a.verdict === "right") - Number(b.verdict === "right"));
  return (
    <div className="as-settings">
      <div className="as-stack">
        {!on || !test.passed || practice.answers.length > 0 ? <Practice onSwitchedOn={onSwitchedOn} /> : <LastPractice />}
        <Lessons />
        {answers.length > 0 && (
          <Tile title={misses.length ? "What it got wrong last time" : "Practice answers"}>
            <ul className="as-list as-answers">
              {answers.map((a) => (
                <li key={a.index}><strong>{a.words}</strong><span>{[a.prepared.length ? `Prepared: ${a.prepared.join(", ")}.` : "", a.verdict !== "right" || !a.prepared.length ? a.say : ""].filter(Boolean).join(" ")}</span><span className="as-tag" data-tone={VERDICT[a.verdict][1]}>{VERDICT[a.verdict][0]}</span></li>
              ))}
            </ul>
          </Tile>
        )}
      </div>
      <div className="as-stack">
        <Tile>
          <div className="as-switch-row">
            <div><h2 id="as-switch-name">The website's AI</h2><p>{on ? "On. Switching it off stops this Assistant and the Write with AI buttons. Orders and stock keep flowing." : wanted ? "On, and resting until a practice passes. The Write with AI buttons work." : off ? "Off. The Assistant and the Write with AI buttons use no AI and cost nothing." : test.passed ? "The Assistant is ready to switch on." : "The Assistant can be switched on once the practice passes."}</p></div>
            <button type="button" role="switch" aria-checked={!!wanted} aria-labelledby="as-switch-name" className="as-switch" disabled={switching || (!wanted && !off && !test.passed)}
              onClick={async () => { const next = !wanted; if (await switchAssistant(next) && next && test.passed) onSwitchedOn(); }}><span /></button>
          </div>
          {switchProblem && <p className="as-problem" role="alert">{switchProblem}</p>}
        </Tile>
        <NotMentioned />
        <Spending />
        <Tile title="It always asks first">
          <ul className="as-ticks">
            {["Nothing changes without your yes", "Most changes can be undone", "Refunds, sending, publishing and deleting each wait for you to press their own button", "It never charges a card, or touches passwords and who can sign in", "Customers' names and emails stay out of it"].map((t) => <li key={t}><Check size={18} aria-hidden />{t}</li>)}
          </ul>
        </Tile>
      </div>
    </div>
  );
}

