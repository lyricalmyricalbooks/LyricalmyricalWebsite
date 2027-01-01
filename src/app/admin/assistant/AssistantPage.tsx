import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, SlidersHorizontal } from "lucide-react";
import { ErrorState, LoadingState } from "../riso/components";
import type { Change } from "./assistantApi";
import { loadAssistant, loadNote, newChat, useAssistant, waitingChanges } from "./assistantStore";
import { waitingGroups, whenText } from "./assistantView";
import { Chat } from "./AssistantChat";
import { ChangeBody } from "./AssistantParts";
import { OpenJobs } from "./AssistantJobs";
import { MorningNote, Rules } from "./AssistantNote";
import { RecordDetail, RecordList } from "./AssistantRecord";
import { Settings, Tile } from "./AssistantSettings";
import { WeekPage } from "./AssistantWeek";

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

const usePhone = () => useMedia("(max-width: 899px)");

/** The page fills what is left of the screen under the title and any alert, so the box to type in is always in view. */
function useFill() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const page = ref.current;
    const scroller = page?.closest<HTMLElement>(".rp-workspace");
    if (!page || !scroller) return;
    const measure = () => page.style.setProperty("--as-top", `${Math.round(page.getBoundingClientRect().top + scroller.scrollTop)}px`);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    // An alert opening or closing above the chat resizes the page's inner column.
    const watch = new ResizeObserver(measure);
    watch.observe(scroller);
    if (scroller.firstElementChild) watch.observe(scroller.firstElementChild);
    return () => watch.disconnect();
  });
  return ref;
}

function ChatTile({ phone, waiting, onYes, onOpenTab }: { phone: boolean; waiting: number; onYes: () => void; onOpenTab: (tab: string) => void }) {
  return <section className="as-tile as-chat-tile" aria-label="Chat"><Chat compact={phone} onOpenTab={onOpenTab} start={<>
    <MorningNote phone={phone} onOpenTab={onOpenTab} />
    {phone && <OpenJobs />}
    {phone && waiting > 0 && <button type="button" className="as-btn as-yes-bar" onClick={onYes}>{waiting} {waiting === 1 ? "thing needs" : "things need"} your yes</button>}
  </>} /></section>;
}

/** What the address calls a page: "as-week", "as-record", "as-rules", "as-settings"; on a phone also one entry, and what waits for a yes. */
type View = string | undefined;
const BACK: Record<string, [View, string]> = { "as-settings": [undefined, "Back to the chat"], "as-entry": ["as-record", "Back to the record"], "as-yes": [undefined, "Back to the chat"] };

/** Chat, Week or Record, New chat and settings, beside the page title. */
export function AssistantHeaderActions({ view, onView }: { view: View; onView: (view: View) => void }) {
  const { status, turns } = useAssistant();
  const phone = usePhone();
  if (!status?.on) return null;
  const back = view === "as-settings" || (phone && view) ? BACK[view!] : undefined;
  if (back) return <span className="as as-head-actions"><button type="button" className="as-round as-btn-tile" aria-label={back[1]} title={back[1]} onClick={() => onView(back[0])}><ArrowLeft size={18} aria-hidden /></button></span>;
  const record = view === "as-record" || view === "as-entry", week = view === "as-week";
  return (
    <span className="as as-head-actions">
      {!record && !week && view !== "as-rules" && turns.length > 0 && <button type="button" className="as-btn as-btn-tile" onClick={newChat}>New chat</button>}
      {!phone && <span className="as-seg" role="group" aria-label="Show">
        <button type="button" aria-pressed={!record && !week} onClick={() => onView(undefined)}>Chat</button>
        <button type="button" aria-pressed={week} onClick={() => onView("as-week")}>Week</button>
        <button type="button" aria-pressed={record} onClick={() => onView("as-record")}>Record</button>
      </span>}
      <button type="button" className="as-round as-btn-tile" aria-label="Assistant settings" title="Assistant settings" onClick={() => onView("as-settings")}><SlidersHorizontal size={18} aria-hidden /></button>
    </span>
  );
}

function Waiting({ changes, phone }: { changes: Change[]; phone: boolean }) {
  const [open, setOpen] = useState("");
  if (phone && !changes.length) return <Tile><p className="as-quiet">Nothing is waiting for you.</p></Tile>;
  if (!changes.length) return null;
  if (phone) {
    return <div className="as-stack" data-area="yes">{waitingGroups(changes).map((g) => <Tile key={g.id} title={g.title} sub={asked(g.changes[0])}><Parts changes={g.changes} /></Tile>)}</div>;
  }
  return (
    <Tile title="Needs your yes" sub={`${changes.length} waiting`} tone="wait" area="yes">
      <ul className="as-needs">
        {waitingGroups(changes).map((g) => {
          const isOpen = open === g.id;
          return (
            <li key={g.id}>
              <button type="button" className="as-need" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : g.id)}>
                <span><strong>{g.title}</strong><small>{g.changes.length > 1 ? `${g.changes.length} parts. ` : ""}{asked(g.changes[0])}</small></span>
                {isOpen ? <ChevronDown size={16} aria-hidden /> : <ArrowRight size={16} aria-hidden />}
              </button>
              {isOpen && <div className="as-need-body"><Parts changes={g.changes} /></div>}
            </li>
          );
        })}
      </ul>
    </Tile>
  );
}
/** One change, or the parts of a bigger job, each under its own name. */
export function Parts({ changes }: { changes: Change[] }) {
  if (changes.length === 1 && !changes[0].job) return <ChangeBody change={changes[0]} />;
  return <>{changes.map((c) => <section key={c.id} className="as-need-part" aria-label={c.summary}><h4>{c.summary}</h4><ChangeBody change={c} /></section>)}</>;
}
export const asked = (c: Change) => {
  const t = whenText(c.createdAt);
  return `Asked ${c.askedBy === "inventory" ? "from the inventory app " : ""}${t === "Just now" ? "just now" : /^Yesterday/.test(t) ? t.replace("Yesterday", "yesterday") : /^\d+:/.test(t) ? `at ${t}` : t}`;
};

function RecordPage({ phone, view, onView }: { phone: boolean; view: View; onView: (view: View) => void }) {
  const { record } = useAssistant();
  const entry = record.entries.find((e) => e.id === record.open) || (phone ? undefined : record.entries[0]);
  if (phone && view === "as-entry" && entry) return <RecordDetail key={entry.id} entry={entry} />;
  return (
    <>
      <RecordList phone={phone} onOpen={() => onView("as-entry")} />
      {!phone && (entry ? <RecordDetail key={entry.id} entry={entry} /> : <section className="as-tile as-detail" aria-hidden />)}
    </>
  );
}

/** Overview › Assistant (owner's picks, 22 December 2026: "Chat first", then the morning note and the record). */
export function AssistantPage({ view, onView, onOpenTab }: { view: View; onView: (view: View) => void; onOpenTab: (tab: string) => void }) {
  const state = useAssistant();
  const phone = usePhone();
  const fill = useFill();
  const on = state.status?.on === true;
  useEffect(() => { void loadAssistant(); }, []);
  // Read again each time the owner comes back to it: an order sent a minute ago is off the list.
  useEffect(() => { if (on) void loadNote(); }, [on]);
  if (!state.status) {
    return state.loadProblem
      ? <ErrorState title="The Assistant didn't open" description={state.loadProblem} onRetry={() => void loadAssistant()} />
      : <LoadingState label="Opening the Assistant…" />;
  }
  if (!on || view === "as-settings") return <div className="as as-ground"><Settings onSwitchedOn={() => onView(undefined)} /></div>;
  const waiting = waitingChanges(state);
  const record = view === "as-record" || view === "as-entry", week = view === "as-week";
  const tabs: Array<[View, string, boolean]> = [[undefined, "Chat", !record && !week && view !== "as-rules"], ["as-week", "Week", week], ["as-record", "Record", record], ["as-rules", "Your rules", view === "as-rules"]];
  const page = week ? <WeekPage onChat={() => onView(undefined)} onOpenTab={onOpenTab} />
    : record ? <RecordPage phone={phone} view={view} onView={onView} />
    : phone && view === "as-rules" ? <Rules />
      : phone && view === "as-yes" ? <Waiting changes={waiting} phone />
        : <ChatTile phone={phone} waiting={waiting.length} onYes={() => onView("as-yes")} onOpenTab={onOpenTab} />;
  return (
    <div ref={fill} className="as as-page as-ground" data-page={week ? "week" : record ? "record" : view === "as-rules" || view === "as-yes" ? "list" : "chat"}>
      {phone && view !== "as-entry" && view !== "as-yes" && (
        <div className="as-seg" role="group" aria-label="Show">{tabs.map(([id, label, pressed]) => <button key={label} type="button" aria-pressed={pressed} onClick={() => onView(id)}>{label}</button>)}</div>
      )}
      {page}
      {!phone && !record && !week && <div className="as-stack as-side"><Waiting changes={waiting} phone={false} /><OpenJobs /><Rules /></div>}
    </div>
  );
}
