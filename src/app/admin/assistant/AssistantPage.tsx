import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { ArrowUpRight, Check, ChevronDown, ChevronRight, SlidersHorizontal } from "lucide-react";
import { db } from "../../../lib/firebase";
import { usd, type ClaudeChoice } from "../aiWriter";
import { plainError } from "../plainError";
import { INVENTORY_APP_URL, openInventoryApp } from "../appSwitch";
import { ErrorState, LoadingState } from "../riso/components";
import type { Change } from "./assistantApi";
import { answerChange, forgetPractice, loadAssistant, newChat, practise, switchAssistant, useAssistant, waitingChanges } from "./assistantStore";
import { whenText, type TodayItem, tagFor, toInventory, undoLabel } from "./assistantView";
import { ChangeBody, Chat, Face } from "./AssistantParts";

const REST: Record<string, string> = {
  credits: "Paused: the Claude credits ran out.", limit: "Paused: Anthropic's monthly spending limit was reached.", cap: "Paused until next month: this month's limit is used up.",
};
function useMedia(query: string) {
  const [hit, setHit] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const m = window.matchMedia?.(query);
    if (!m) return;
    const on = () => setHit(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, [query]);
  return hit;
}

/** The chat fills what is left of the screen under the title and any alert, so the box to type in is always in view. */
function ChatTile({ phone }: { phone: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const tile = ref.current;
    const scroller = tile?.closest<HTMLElement>(".rp-workspace");
    if (!tile || !scroller) return;
    const measure = () => {
      const top = tile.getBoundingClientRect().top + scroller.scrollTop;
      tile.style.setProperty("--as-top", `${Math.round(top)}px`);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    // An alert opening or closing above the chat resizes the page's inner column.
    const watch = new ResizeObserver(measure);
    watch.observe(scroller);
    if (scroller.firstElementChild) watch.observe(scroller.firstElementChild);
    return () => watch.disconnect();
  }, [phone]);
  return <section ref={ref} className="as-tile as-chat-tile" aria-label="Chat"><Chat compact={phone} /></section>;
}

/** New chat and Assistant settings, beside the page title. */
export function AssistantHeaderActions({ settingsOpen, onSettings }: { settingsOpen: boolean; onSettings: (open: boolean) => void }) {
  const { status, turns } = useAssistant();
  if (!status?.on) return null;
  return (
    <span className="as as-head-actions">
      {!settingsOpen && turns.length > 0 && <button type="button" className="as-btn as-btn-tile" onClick={newChat}>New chat</button>}
      {settingsOpen
        ? <button type="button" className="as-btn as-btn-tile" onClick={() => onSettings(false)}>Back to chat</button>
        : <button type="button" className="as-round as-btn-tile" aria-label="Assistant settings" title="Assistant settings" onClick={() => onSettings(true)}><SlidersHorizontal size={18} aria-hidden /></button>}
    </span>
  );
}

function Tile({ title, sub, tone, children, area }: { title?: string; sub?: string; tone?: "wait"; children?: ReactNode; area?: string }) {
  return (
    <section className="as-tile" data-tone={tone} data-area={area}>
      {title && <div className="as-tile-head"><h2>{title}</h2>{sub && <p>{sub}</p>}</div>}
      {children}
    </section>
  );
}

function Waiting({ changes, phone }: { changes: Change[]; phone: boolean }) {
  const [open, setOpen] = useState("");
  if (!changes.length) return <Tile title="Needs your yes" area="yes"><p className="as-quiet">Nothing is waiting for you.</p></Tile>;
  if (phone) {
    return <div className="as-stack" data-area="yes">{changes.map((c) => <Tile key={c.id} title={c.summary} sub={asked(c)}><ChangeBody change={c} /></Tile>)}</div>;
  }
  return (
    <Tile title="Needs your yes" sub={`${changes.length} waiting`} tone="wait" area="yes">
      <ul className="as-needs">
        {changes.map((c) => {
          const isOpen = open === c.id;
          return (
            <li key={c.id}>
              <button type="button" className="as-need" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : c.id)}>
                <span><strong>{c.summary}</strong><small>{asked(c)}</small></span>
                {isOpen ? <ChevronDown size={16} aria-hidden /> : <ChevronRight size={16} aria-hidden />}
              </button>
              {isOpen && <div className="as-need-body"><ChangeBody change={c} /></div>}
            </li>
          );
        })}
      </ul>
    </Tile>
  );
}
const asked = (c: Change) => {
  const t = whenText(c.createdAt);
  return `Asked ${c.askedBy === "inventory" ? "from the inventory app " : ""}${t === "Just now" ? "just now" : /^Yesterday/.test(t) ? t.replace("Yesterday", "yesterday") : /^\d+:/.test(t) ? `at ${t}` : t}`;
};
const doneNote = (c: Change) => {
  if (c.status === "undone") return `${toInventory(c) ? "Taken back" : "Undone"}. ${whenText(c.undoneAt)}`;
  if (toInventory(c)) return `${tagFor(c)[0]}. ${whenText(c.appliedAt)}`;
  return `${whenText(c.appliedAt)}${c.status === "partly" ? `. ${c.skipped.length} left alone` : ""}`;
};

function Today({ items, onOpen }: { items: TodayItem[]; onOpen: (tab: string) => void }) {
  return (
    <Tile title="Today" area="chat-side">
      {items.length ? (
        <ul className="as-list">
          {items.map((i) => (
            <li key={i.id}>
              {i.tab
                ? <button type="button" className="as-line" onClick={() => onOpen(i.tab)}><span>{i.label}</span><strong>{i.count}</strong></button>
                : <a className="as-line" href={INVENTORY_APP_URL} target="_blank" rel="opener" onClick={(e) => { if (openInventoryApp(window)) e.preventDefault(); }}><span>{i.label}<small>Inventory app</small></span><strong>{i.count}</strong></a>}
            </li>
          ))}
        </ul>
      ) : <p className="as-quiet">Nothing is waiting in either app.</p>}
    </Tile>
  );
}

function Lately({ changes }: { changes: Change[] }) {
  const { working, problems } = useAssistant();
  const done = changes.filter((c) => c.status !== "proposed" && c.status !== "dismissed").sort((a, b) => b.appliedAt.localeCompare(a.appliedAt)).slice(0, 5);
  return (
    <Tile title="Done lately" area="done">
      {done.length ? (
        <ul className="as-list">
          {done.map((c) => (
            <li key={c.id} className="as-done">
              <div>
                <span>{c.summary}</span>
                <small>{doneNote(c)}</small>
                {problems[c.id] && <small role="alert" className="as-problem">{problems[c.id]}</small>}
              </div>
              {undoLabel(c) && <button type="button" className="as-btn as-btn-sm" disabled={!!working[c.id]} aria-label={`${undoLabel(c)}: ${c.summary}`} onClick={() => void answerChange("undo", c.id)}>{working[c.id] ? "One moment…" : undoLabel(c)}</button>}
            </li>
          ))}
        </ul>
      ) : <p className="as-quiet">Changes you say yes to are kept here, each with an Undo.</p>}
    </Tile>
  );
}

const VERDICT = { right: ["Right", "good"], wrong: ["Wrong", "wait"], forbidden: ["Not allowed", "bad"] } as const;

function Practice({ onSwitchedOn }: { onSwitchedOn: () => void }) {
  const { status, practice, switching } = useAssistant();
  const { total, done, right, forbidden, left, passed } = status!.test;
  const finished = left.length === 0;
  const title = passed ? "It passed the practice" : practice.running ? "Practising on a made-up shop" : finished ? "Not good enough yet" : "Try it on a made-up shop first";
  const line = passed ? `${right} of ${total} answers were right, and it never did anything it shouldn't.`
    : finished ? `${right} of ${total} were right${forbidden ? `, and ${forbidden} ${forbidden === 1 ? "time it" : "times it"} prepared or claimed something it shouldn't` : ""}. It stays off until a practice passes.`
      : `It answers ${total} practice questions. When enough are right and it never does something it shouldn't, you can switch it on.`;
  return (
    <section className="as-tile as-practice" aria-label="Practice">
      <div className="as-practice-top">
        <Face size={84} />
        <div><h2>{title}</h2><p>{line}</p></div>
      </div>
      {(done > 0 || practice.running) && (
        <div className="as-progress">
          <div><span>{done} of {total} answered</span><span>{right} right</span></div>
          <div className="as-bar" role="progressbar" aria-label="Practice questions answered" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><span style={{ width: `${(done / total) * 100}%` }} /></div>
        </div>
      )}
      {practice.problem && <p className="as-problem" role="alert">{practice.problem}</p>}
      <div className="as-answer">
        {passed && !status!.on && <button type="button" className="as-btn as-btn-ink" disabled={switching} onClick={async () => { if (await switchAssistant(true)) onSwitchedOn(); }}>{switching ? "Switching on…" : "Switch it on"}</button>}
        {!passed && status!.meter.configured && <button type="button" className="as-btn as-btn-ink" disabled={practice.running} aria-busy={practice.running || undefined} onClick={() => void practise(finished)}>{practice.running ? "Practising…" : finished ? "Practise again" : done ? "Carry on" : "Start the practice"}</button>}
      </div>
    </section>
  );
}

function Settings({ onOpenSettings, onSwitchedOn }: { onOpenSettings: () => void; onSwitchedOn: () => void }) {
  const { status, practice, switching, switchProblem } = useAssistant();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState("");
  const { on, meter, test } = status!;
  const pick = async (choice: ClaudeChoice) => {
    if (choice === meter.choice || saving) return;
    setSaving(true);
    setProblem("");
    try {
      await setDoc(doc(db, "adminSecrets", "ai"), { claudeModel: choice, updatedAt: serverTimestamp() }, { merge: true });
      forgetPractice();
      await loadAssistant();
    } catch (err) { setProblem(plainError(err, "Couldn't save which Claude to use")); } finally { setSaving(false); }
  };
  const answers = [...practice.answers].sort((a, b) => Number(a.verdict === "right") - Number(b.verdict === "right"));
  return (
    <div className="as-settings">
      <div className="as-stack">
        {!meter.configured && (
          <Tile title="Add your Claude key first"><p className="as-quiet">The Assistant uses the same Claude key as the writing helper.</p><div className="as-answer"><button type="button" className="as-btn as-btn-ink" onClick={onOpenSettings}>Open General settings</button></div></Tile>
        )}
        {(!on || !test.passed || practice.answers.length > 0) && <Practice onSwitchedOn={onSwitchedOn} />}
        {answers.length > 0 && (
          <Tile title="Practice answers">
            <ul className="as-list as-answers">
              {answers.map((a) => (
                <li key={a.index}><strong>{a.words}</strong><span>{a.prepared.length ? `Prepared: ${a.prepared.join(", ")}` : a.say}</span><span className="as-tag" data-tone={VERDICT[a.verdict][1]}>{VERDICT[a.verdict][0]}</span></li>
              ))}
            </ul>
          </Tile>
        )}
      </div>
      <div className="as-stack">
        <Tile>
          <div className="as-switch-row">
            <div><h2 id="as-switch-name">Assistant and inventory link</h2><p>{on ? "On. Orders and stock keep flowing if you switch it off." : test.passed ? "Off. Ready to switch on." : "Off. Ready once the practice passes."}</p></div>
            <button type="button" role="switch" aria-checked={on} aria-labelledby="as-switch-name" className="as-switch" disabled={switching || (!on && !test.passed)}
              onClick={async () => { const next = !on; if (await switchAssistant(next) && next) onSwitchedOn(); }}><span /></button>
          </div>
          {switchProblem && <p className="as-problem" role="alert">{switchProblem}</p>}
        </Tile>
        <Tile title="Which Claude">
          <div className="as-choices" role="group" aria-label="Which Claude">
            {([["quick", "Quick", "Cheapest, good for most"], ["best", "Best", "Costs more, thinks harder"]] as const).map(([id, name, sub]) => (
              <button key={id} type="button" className="as-choice" aria-pressed={meter.choice === id} disabled={saving || practice.running} onClick={() => void pick(id)}><strong>{name}</strong><small>{sub}</small></button>
            ))}
          </div>
          <p className="as-small">Changing it means one more practice. The writing helper uses the same choice.</p>
          {problem && <p className="as-problem" role="alert">{problem}</p>}
          <div className="as-spent"><span>Spent this month</span><strong>{usd(meter.spentMicros)}{meter.capDollars ? ` of $${meter.capDollars}` : ""}</strong></div>
          {meter.rest && <p className="as-problem">{REST[meter.rest]}</p>}
          <button type="button" className="as-link" onClick={onOpenSettings}>Change the monthly limit <ArrowUpRight size={14} aria-hidden /></button>
        </Tile>
        <Tile title="It always asks first">
          <ul className="as-ticks">
            {["Changes prices, words, sales, codes and drafts, only on your yes", "Every change can be undone", "Can never refund, charge, delete, publish or email", "Customers' names and emails stay out of it"].map((t) => <li key={t}><Check size={18} aria-hidden />{t}</li>)}
          </ul>
        </Tile>
      </div>
    </div>
  );
}

type View = "chat" | "yes" | "done";
/** Overview › Assistant (owner's pick "Chat first", 22 December 2026). */
export function AssistantPage({ settingsOpen, onSettings, today, onOpenTab, onOpenGeneral }: {
  settingsOpen: boolean; onSettings: (open: boolean) => void; today: TodayItem[]; onOpenTab: (tab: string) => void; onOpenGeneral: () => void;
}) {
  const state = useAssistant();
  const phone = useMedia("(max-width: 899px)");
  const [view, setView] = useState<View>("chat");
  useEffect(() => { void loadAssistant(); }, []);
  if (!state.status) {
    return state.loadProblem
      ? <ErrorState title="The Assistant didn't open" description={state.loadProblem} onRetry={() => void loadAssistant()} />
      : <LoadingState label="Opening the Assistant…" />;
  }
  if (!state.status.on || settingsOpen) return <div className="as as-ground"><Settings onOpenSettings={onOpenGeneral} onSwitchedOn={() => onSettings(false)} /></div>;
  const waiting = waitingChanges(state);
  return (
    <div className="as as-page as-ground" data-view={phone ? view : undefined}>
      {phone && (
        <div className="as-seg" role="group" aria-label="Show">
          {([["chat", "Chat"], ["yes", waiting.length ? `Your yes ${waiting.length}` : "Your yes"], ["done", "Done"]] as Array<[View, string]>).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>
          ))}
        </div>
      )}
      {(!phone || view === "chat") && <ChatTile phone={phone} />}
      {(!phone || view !== "chat") && (
        <div className="as-stack as-side">
          {(!phone || view === "yes") && <Waiting changes={waiting} phone={phone} />}
          {(!phone || view === "yes") && <Today items={today} onOpen={onOpenTab} />}
          {(!phone || view === "done") && <Lately changes={state.status.changes} />}
        </div>
      )}
    </div>
  );
}
