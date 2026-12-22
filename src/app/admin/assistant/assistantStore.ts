// The Assistant's one memory for the page, the side chat and the menu's count, so all three always agree. The chat is
// kept for this browser tab only (sessionStorage), so a reload doesn't lose it.
import { useSyncExternalStore } from "react";
import { assistantApi, AssistantError, type Change, type PracticeAnswer, type Status } from "./assistantApi";

export type Turn = { role: "user" | "assistant"; text: string; sources?: string[]; changeIds?: string[]; problem?: boolean };
export interface AssistantState {
  status: Status | null; loadProblem: string; loading: boolean;
  turns: Turn[]; asking: boolean;
  /** Changes being answered right now, and what went wrong with one. */ working: Record<string, true>; problems: Record<string, string>;
  practice: { running: boolean; problem: string; answers: PracticeAnswer[] };
  switching: boolean; switchProblem: string;
  /** The customer message open on the Messages page, and the draft reply being written for it. */
  message: OpenMessage | null; reply: { text: string; writing: boolean; problem: string };
}
export type OpenMessage = { id: string; name: string; /** Puts a draft in the message's own reply box; the owner sends it from there. */ use: (text: string) => void };

const CHAT_KEY = "lm:assistant-chat";
const MAX_TURNS = 60;
const AT_ONCE = 3;
function readTurns(): Turn[] {
  try { const saved = JSON.parse(sessionStorage.getItem(CHAT_KEY) || "[]"); return Array.isArray(saved) ? saved.filter((t) => t && typeof t.text === "string") : []; } catch { return []; }
}
const NO_REPLY = { text: "", writing: false, problem: "" };
const fresh = (): AssistantState => ({
  status: null, loadProblem: "", loading: false, turns: readTurns(), asking: false, working: {}, problems: {},
  practice: { running: false, problem: "", answers: [] }, switching: false, switchProblem: "",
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
const noticeOff = (err: unknown) => { if (err instanceof AssistantError && err.off) patchStatus({ on: false }); };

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

/** Which question is being answered: "New chat" or a newer question makes an older answer's words stale. */
let asked = 0;
export async function askAssistant(words: string) {
  const text = words.trim();
  if (!text || state.asking) return;
  const history = state.turns.filter((t) => !t.problem).map(({ role, text }) => ({ role, text }));
  set({ turns: [...state.turns, { role: "user", text }], asking: true });
  const before = state.turns;
  const mine = ++asked;
  try {
    const answer = await assistantApi.ask(text, history);
    patchStatus({ meter: answer.meter, changes: keep(state.status?.changes || [], answer.changes) });
    // After "New chat" the changes still wait for a yes; only the words are dropped.
    if (mine === asked) set({ turns: [...before, { role: "assistant", text: answer.say, sources: answer.sources, changeIds: answer.changes.map((c) => c.id) }], asking: false });
  } catch (err) {
    noticeOff(err);
    if (mine === asked) set({ turns: [...before, { role: "assistant", text: said(err), problem: true }], asking: false });
  }
}
/** Ask the last question once more after it failed. */
export function askAgain() {
  const at = state.turns.findLastIndex((t) => t.role === "user");
  if (at < 0 || state.asking) return;
  const { text } = state.turns[at];
  set({ turns: state.turns.slice(0, at) });
  void askAssistant(text);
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
  } catch (err) { noticeOff(err); problem = said(err); }
  const { [id]: _done, ...working } = state.working;
  set({ working, problems: problem ? { ...state.problems, [id]: problem } : state.problems });
  return !problem;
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
          set({ practice: { ...state.practice, answers: [answer, ...state.practice.answers] } });
        } catch (err) { stop = true; throw err; }
      }
    };
    const runs = await Promise.allSettled(Array.from({ length: AT_ONCE }, ask));
    const failed = runs.find((r) => r.status === "rejected");
    if (failed) throw failed.reason;
    const { test, meter } = await assistantApi.status();
    patchStatus({ test, meter });
    set({ practice: { ...state.practice, running: false } });
  } catch (err) { set({ practice: { ...state.practice, running: false, problem: said(err) } }); }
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
export const waitingChanges = (s: AssistantState) => (s.status?.changes || []).filter((c) => c.status === "proposed");
