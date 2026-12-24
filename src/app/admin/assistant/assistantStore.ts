// The Assistant's one memory for the page, the side chat and the menu's count, so all three always agree. The chat is
// kept for this browser tab only (sessionStorage), so a reload doesn't lose it.
import { useSyncExternalStore } from "react";
import { givenBlock, READ_THIS } from "../../../shared/reading";
import { doPress, type PressResult } from "./presses";
import { assistantApi, AssistantError, type Change, type Entry, type Goal, type Hushed, type JobInput, type Note, type Plan, type PracticeAnswer, type Print, type Rule, type Status, type Week } from "./assistantApi";

export type Turn = { role: "user" | "assistant"; text: string; /** What the owner gave it to read with this question, people's details already out. */ given?: { name: string; text: string }; sources?: string[]; changeIds?: string[]; /** Bigger jobs laid out here. */ plans?: Plan[]; prints?: Print[]; problem?: boolean; /** The job behind it, to try again. */ job?: JobInput; /** Its entry in the record. */ id?: string };
export interface AssistantState {
  status: Status | null; loadProblem: string; loading: boolean;
  turns: Turn[]; asking: boolean;
  /** Changes being answered right now, and what went wrong with one. */ working: Record<string, true>; problems: Record<string, string>;
  /** What a press brought back, such as a gift card's code. Only on this screen, only now. */ brought: Record<string, PressResult>;
  /** The plan being worked out again (its key), and what went wrong with it. */ replanning: string; planProblem: { key: string; text: string };
  practice: { running: boolean; problem: string; answers: PracticeAnswer[] };
  switching: boolean; switchProblem: string;
  note: Note | null; noteProblem: string; rules: Rule[];
  /** Jobs kept open, and one closed in this sitting. */ goals: Goal[]; goalBusy: string; goalProblem: { id: string; text: string };
  /** What the owner said not to mention again. */ hushed: Hushed[];
  record: RecordState;
  week: Week | null; weekLoading: boolean; weekProblem: string;
  /** Answers marked wrong in this sitting, by entry id: what they should have been. */ marked: Record<string, string>;
  /** The customer message open on the Messages page, and the draft reply being written for it. */
  message: OpenMessage | null; reply: { text: string; writing: boolean; problem: string };
}
export interface RecordState { entries: Entry[]; /** The changes those entries prepared. */ changes: Change[]; more: boolean; words: string; kind: string; loading: boolean; loaded: boolean; problem: string; open: string }
export type OpenMessage = { id: string; name: string; /** Puts a draft in the message's own reply box; the owner sends it from there. */ use: (text: string) => void };

const CHAT_KEY = "lm:assistant-chat";
const MAX_TURNS = 60;
const AT_ONCE = 3;
function readTurns(): Turn[] {
  try { const saved = JSON.parse(sessionStorage.getItem(CHAT_KEY) || "[]"); return Array.isArray(saved) ? saved.filter((t) => t && typeof t.text === "string") : []; } catch { return []; }
}
const NO_REPLY = { text: "", writing: false, problem: "" };
const NO_RECORD: RecordState = { entries: [], changes: [], more: false, words: "", kind: "", loading: false, loaded: false, problem: "", open: "" };
const fresh = (): AssistantState => ({
  status: null, loadProblem: "", loading: false, turns: readTurns(), asking: false, working: {}, problems: {}, brought: {}, replanning: "", planProblem: { key: "", text: "" },
  practice: { running: false, problem: "", answers: [] }, switching: false, switchProblem: "",
  note: null, noteProblem: "", rules: [], goals: [], goalBusy: "", goalProblem: { id: "", text: "" }, hushed: [], record: NO_RECORD, week: null, weekLoading: false, weekProblem: "", marked: {},
  message: null, reply: NO_REPLY,
});

let state = fresh();
const listeners = new Set<() => void>();
function set(patch: Partial<AssistantState>) {
  state = { ...state, ...patch };
  if (patch.turns) { try { sessionStorage.setItem(CHAT_KEY, JSON.stringify(patch.turns.slice(-MAX_TURNS))); } catch { /* storage blocked */ } }
  listeners.forEach((l) => l());
}
const patchStatus = (patch: Partial<Status>) => { if (state.status) set({ status: { ...state.status, ...patch } }); };
const said = (err: unknown) => (err instanceof AssistantError ? err.message : "Something went wrong. Try again in a minute.");
/** The server says it was switched off (perhaps on another device): show it as off here too. */
const noticeOff = (err: unknown) => { if (err instanceof AssistantError && err.off) patchStatus({ on: false, wanted: false, off: true }); };

/** Newest first; an answered change keeps its place. */
function keep(changes: Change[], more: Change[]): Change[] {
  const byId = new Map(changes.map((c) => [c.id, c]));
  const added = more.filter((c) => !byId.has(c.id));
  more.forEach((c) => byId.set(c.id, c));
  return [...added.reverse(), ...changes.map((c) => byId.get(c.id)!)];
}

export async function loadAssistant() {
  if (state.loading) return;
  set({ loading: true, loadProblem: "" });
  try {
    const status = await assistantApi.status();
    // A change answered earlier in this chat stays known, so its card still says what became of it.
    const gone = (state.status?.changes || []).filter((c) => !status.changes.some((n) => n.id === c.id) && c.status !== "proposed");
    set({ status: { ...status, changes: [...status.changes, ...gone] }, loading: false });
  } catch (err) { set({ loading: false, loadProblem: said(err) }); }
}

/** Newly prepared changes, and the parts a newer plan took the place of. */
const prepared = (changes: Change[], plans: Plan[] = []) => {
  const gone = plans.flatMap((p) => p.replaced);
  return keep((state.status?.changes || []).map((c) => (gone.includes(c.id) && c.status === "proposed" ? { ...c, status: "dismissed" as const } : c)), changes);
};
/** A turn as the AI is told it: its words, and what any plan under it was made from. */
const told = ({ role, text, given, plans = [] }: Turn) => ({
  role, text: [(text || (given ? READ_THIS : "")).slice(0, 1500), given && givenBlock({ ...given, text: given.text.slice(0, 2300) }), ...plans.map((p) => `(Plan on screen: ${JSON.stringify(p.input).slice(0, 1200)}${p.edit ? `; ${p.rows.map((r) => `${r.title} ${r.copies ?? "no number"}`).join(", ").slice(0, 900)}` : ""})`)].filter(Boolean).join("\n"),
});

/** Which question is being answered: "New chat" or a newer question makes an older answer's words stale. */
let asked = 0;
export async function askAssistant(words: string, given?: { name: string; text: string }) {
  const text = words.trim();
  if ((!text && !given) || state.asking) return;
  const history = state.turns.filter((t) => !t.problem).map(told);
  set({ turns: [...state.turns, { role: "user", text, ...(given ? { given } : {}) }], asking: true });
  const before = state.turns;
  const mine = ++asked;
  try {
    const answer = await assistantApi.ask(text, history, given);
    patchStatus({ meter: answer.meter, changes: prepared(answer.changes, answer.plans) });
    // After "New chat" the changes still wait for a yes; only the words are dropped.
    if (mine === asked) set({ turns: [...before, { role: "assistant", text: answer.say, sources: answer.sources, changeIds: answer.changes.map((c) => c.id), plans: answer.plans, prints: answer.prints, id: answer.id }], asking: false });
  } catch (err) {
    noticeOff(err);
    if (mine === asked) set({ turns: [...before, { role: "assistant", text: said(err), problem: true }], asking: false });
  }
}
/** A bigger job from a button: planned at once, without the AI. `words` stand in the chat as what was asked. */
export async function planJob(job: JobInput, words: string) {
  if (state.asking) return;
  set({ turns: [...state.turns, { role: "user", text: words, job }], asking: true });
  const before = state.turns;
  const mine = ++asked;
  try {
    const { plan, changes, id } = await assistantApi.plan(job);
    patchStatus({ changes: prepared(changes, [plan]) });
    if (mine === asked) set({ turns: [...before, { role: "assistant", text: "", plans: [plan], changeIds: plan.changeIds, id }], asking: false });
  } catch (err) {
    noticeOff(err);
    if (mine === asked) set({ turns: [...before, { role: "assistant", text: said(err), problem: true }], asking: false });
  }
}
/** The owner changed a number or a choice on a plan: it is worked out again in the same place. */
export async function planAgain(plan: Plan, input: JobInput) {
  const turn = state.turns.find((t) => t.plans?.includes(plan));
  if (!turn || state.replanning) return;
  set({ replanning: plan.key, planProblem: { key: "", text: "" } });
  try {
    const next = await assistantApi.plan(input, turn.plans!.length === 1 ? turn.id : "");
    patchStatus({ changes: prepared(next.changes, [next.plan]) });
    set({
      replanning: "",
      turns: state.turns.map((t) => (t.plans?.includes(plan)
        ? { ...t, plans: t.plans.map((p) => (p === plan ? next.plan : p)), changeIds: [...(t.changeIds || []).filter((id) => !plan.changeIds.includes(id)), ...next.plan.changeIds] } : t)),
    });
  } catch (err) { noticeOff(err); set({ replanning: "", planProblem: { key: plan.key, text: said(err) } }); }
}
/** Every part still waiting, one after the other; one that is refused says why and the rest go on. */
export async function answerAll(ids: string[]) {
  for (const id of ids) await answerChange("apply", id);
}
/** Ask the last question once more after it failed. */
export function askAgain() {
  const at = state.turns.findLastIndex((t) => t.role === "user");
  if (at < 0 || state.asking) return;
  const { text, job, given } = state.turns[at];
  set({ turns: state.turns.slice(0, at) });
  void (job ? planJob(job, text) : askAssistant(text, given));
}
export function newChat() { asked += 1; set({ turns: [], asking: false }); }

export async function answerChange(op: "apply" | "undo" | "dismiss", id: string): Promise<boolean> {
  if (state.working[id]) return false;
  const { [id]: _old, ...problems } = state.problems;
  set({ working: { ...state.working, [id]: true }, problems });
  let problem = "";
  try {
    const { change } = await assistantApi.answerChange(op, id);
    patchStatus({ changes: keep(state.status?.changes || [], [change]) });
    set({ record: { ...state.record, changes: state.record.changes.map((c) => (c.id === change.id ? change : c)) } });
    if (["rule", "goal", "goalStep"].includes(change.make?.type || "")) void loadNote();
  } catch (err) { noticeOff(err); problem = said(err); }
  const { [id]: _done, ...working } = state.working;
  set({ working, problems: problem ? { ...state.problems, [id]: problem } : state.problems });
  return !problem;
}

const keepOne = (change: Change) => {
  patchStatus({ changes: keep(state.status?.changes || [], [change]) });
  set({ record: { ...state.record, changes: state.record.changes.map((c) => (c.id === change.id ? change : c)) } });
};
/**
 * The owner's press on a named button. The server works it out again and claims it, this browser does it through that
 * screen's own admin call, and the server is told how it ended. Never tried twice by itself.
 */
export async function pressChange(id: string, { file, ...answer }: { words?: string; choice?: { shipmentId: string; rateId: string }; file?: File } = {}): Promise<boolean> {
  if (state.working[id]) return false;
  const { [id]: _old, ...problems } = state.problems;
  set({ working: { ...state.working, [id]: true }, problems });
  let problem = "", brought: PressResult | null = null;
  try {
    const { change, act, args, stopped } = await assistantApi.press(id, file ? { ...answer, choice: { file: true } } : answer);
    keepOne(change);
    if (stopped) problem = change.status === "done" ? "" : stopped;
    else {
      const end = await doPress(String(act), args || {}, file);
      if (end.ok) brought = end;
      problem = end.ok ? "" : end.problem;
      try { keepOne((await assistantApi.pressed(id, end)).change); }
      catch { if (end.ok) keepOne({ ...change, status: "done", appliedAt: new Date().toISOString() }); }
    }
  } catch (err) { noticeOff(err); problem = said(err); }
  const { [id]: _done, ...working } = state.working;
  set({ working, problems: problem ? { ...state.problems, [id]: problem } : state.problems, ...(brought ? { brought: { ...state.brought, [id]: brought } } : {}) });
  return !problem;
}

/** The owner's own words in a waiting draft (null = leave it out). Returns what went wrong, or "". */
export async function rewordChange(id: string, line: { productId: string; field: string }, words: string | null): Promise<string> {
  try {
    const { change } = await assistantApi.reword(id, line, words);
    patchStatus({ changes: keep(state.status?.changes || [], [change]) });
    set({ record: { ...state.record, changes: state.record.changes.map((c) => (c.id === change.id ? change : c)) } });
    return "";
  } catch (err) { noticeOff(err); return said(err); }
}

let weeks = 0;
/** The look back at the week that holds `day`; "" = the last whole one. The week on screen stays until the new one is there. */
export async function loadWeek(day = "") {
  const mine = ++weeks;
  set({ weekLoading: true, weekProblem: "" });
  try {
    const { week } = await assistantApi.week(day);
    if (mine === weeks) set({ week, weekLoading: false });
  } catch (err) { noticeOff(err); if (mine === weeks) set({ weekLoading: false, weekProblem: said(err) }); }
}

export async function switchAssistant(on: boolean): Promise<boolean> {
  if (state.switching) return false;
  set({ switching: true, switchProblem: "" });
  try {
    patchStatus(await assistantApi.switch(on));
    set({ switching: false });
    return true;
  } catch (err) { set({ switching: false, switchProblem: said(err) }); return false; }
}

/** Asks the made-up shop's questions that are still to do (all of them after `again`), a few at a time. */
export async function practise(again = false) {
  if (state.practice.running || !state.status) return;
  set({ practice: { running: true, problem: "", answers: again ? [] : state.practice.answers } });
  try {
    if (again) patchStatus({ test: (await assistantApi.practiseAgain()).test });
    const todo = [...state.status!.test.left];
    let stop = false;
    const ask = async () => {
      while (todo.length && !stop) {
        try {
          const { test, meter, ...answer } = await assistantApi.practise(todo.shift()!);
          const known = state.status!.test;
          // Answers can arrive out of order: keep the one that has counted the most.
          patchStatus({ meter, ...(test.done >= known.done ? { test } : {}) });
          set({ practice: { ...state.practice, answers: [answer, ...state.practice.answers.filter((a) => a.index !== answer.index)] } });
        } catch (err) { stop = true; throw err; }
      }
    };
    const runs = await Promise.allSettled(Array.from({ length: AT_ONCE }, ask));
    const failed = runs.find((r) => r.status === "rejected");
    if (failed) throw failed.reason;
    const { changes: _changes, ...now } = await assistantApi.status();
    patchStatus(now);
    set({ practice: { ...state.practice, running: false } });
  } catch (err) { set({ practice: { ...state.practice, running: false, problem: said(err) } }); }
}

/** The morning note and the rules. A note already on screen stays until the new one is there. */
export async function loadNote() {
  try {
    const { note, rules, goals = [], hushed = [] } = await assistantApi.note();
    const closed = state.goals.filter((g) => g.status !== "open" && !goals.some((o) => o.id === g.id));
    set({ note, rules, goals: [...goals, ...closed], hushed, noteProblem: "" });
  } catch (err) { noticeOff(err); set({ noteProblem: said(err) }); }
}
/** The owner's own tick on an open job, or its stop. Each can be taken back the same way. */
export async function answerGoal(answer: { id: string; step?: string; done?: boolean; stop?: boolean }): Promise<string> {
  if (state.goalBusy) return "";
  set({ goalBusy: answer.id, goalProblem: { id: "", text: "" } });
  try {
    const { goals } = await assistantApi.goal(answer);
    const now = new Map(goals.map((g) => [g.id, g]));
    // The list keeps its order under the owner's hand.
    set({ goalBusy: "", goals: [...state.goals.map((g) => now.get(g.id) || g), ...goals.filter((g) => !state.goals.some((o) => o.id === g.id))] });
    void loadNote();
    return "";
  } catch (err) { const text = said(err); set({ goalBusy: "", goalProblem: { id: answer.id, text } }); return text; }
}
/** Stops mentioning something that looks wrong, or mentions it again. */
export async function hush(key: string, title: string, quiet: boolean): Promise<string> {
  try {
    const { hushed } = await assistantApi.hush(key, title, quiet);
    set({ hushed, ...(quiet && state.note ? { note: { ...state.note, items: state.note.items.filter((i) => i.hush !== key) } } : {}) });
    void loadNote();
    return "";
  } catch (err) { return said(err); }
}
/** Each returns what went wrong, or "". */
export async function addRule(text: string): Promise<string> {
  try { set({ rules: (await assistantApi.addRule(text)).rules }); void loadNote(); return ""; } catch (err) { return said(err); }
}
export async function dropRule(id: string): Promise<string> {
  try { set({ rules: (await assistantApi.dropRule(id)).rules }); void loadNote(); return ""; } catch (err) { return said(err); }
}

let searched = 0;
/** The record from the top for these words and this kind, or its next page. A slower, older search never lands on top. */
export async function loadRecord({ words = state.record.words, kind = state.record.kind, next = false } = {}) {
  const mine = ++searched;
  const from = state.record;
  set({ record: { ...from, words, kind, loading: true, problem: "" } });
  try {
    const page = await assistantApi.record(words.trim(), kind, next ? from.entries.at(-1)?.at || "" : "");
    if (mine !== searched) return;
    const entries = next ? [...from.entries, ...page.entries] : page.entries;
    set({ record: { ...state.record, entries, changes: next ? [...from.changes, ...page.changes] : page.changes, more: page.more, loading: false, loaded: true } });
  } catch (err) { if (mine === searched) set({ record: { ...state.record, loading: false, problem: said(err) } }); }
}
export const openEntry = (id: string) => set({ record: { ...state.record, open: id } });

/** "This was wrong": what it should have been makes it a practice question. "" takes that back. */
export async function markWrong(id: string, wanted: string): Promise<string> {
  try {
    patchStatus(wanted ? await assistantApi.wrong(id, wanted) : await assistantApi.forget(id));
    const wrong = wanted ? { at: new Date().toISOString(), wanted } : null;
    set({ marked: { ...state.marked, [id]: wanted }, record: { ...state.record, entries: state.record.entries.map((e) => (e.id === id ? { ...e, wrong } : e)) } });
    return "";
  } catch (err) { return said(err); }
}

/** Messages says which message is open. Another message starts with no draft. */
export function openMessage(message: OpenMessage | null) {
  set({ message, ...(message?.id === state.message?.id ? {} : { reply: NO_REPLY }) });
}
export async function draftReply(note: string) {
  const id = state.message?.id;
  if (!id || state.reply.writing) return;
  set({ reply: { ...state.reply, writing: true, problem: "" } });
  let next = NO_REPLY;
  try {
    const { draft, meter } = await assistantApi.draftReply(id, note.trim());
    patchStatus({ meter });
    next = { ...NO_REPLY, text: draft };
  } catch (err) { noticeOff(err); next = { ...NO_REPLY, text: state.reply.text, problem: said(err) }; }
  // Another message may have been opened meanwhile: this draft isn't for that one.
  if (state.message?.id === id) set({ reply: next });
}

/** Saves the month's limit. Returns what went wrong, or "". */
export async function saveLimit(dollars: number): Promise<string> {
  try { patchStatus(await assistantApi.limit(dollars)); return ""; } catch (err) { return said(err); }
}

export const assistantState = () => state;
export function resetAssistant() { state = fresh(); }
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const useAssistant = () => useSyncExternalStore(subscribe, () => state, () => state);
export const waitingChanges = (s: AssistantState) => (s.status?.changes || []).filter((c) => c.status === "proposed" || c.status === "unsure");
