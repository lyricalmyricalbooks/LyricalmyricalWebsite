// The Assistant's calls to the server (functions/assistantHandler.js behind `shopAssistant`, owner only).
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";

export interface ChangeLine { productId: string; variantId: string; field: string; from: any; to: any; label: string; product: string; /** The regular price a sale price comes off. */ was?: number; /** A review's own words. */ quote?: string; /** percentage or fixed, beside a code's amount. */ kind?: string; /** Old and new as the owner reads them, when the value itself isn't plain. */ shown?: { from: string; to: string }; /** Kept in step with another line; not a row of its own. */ quiet?: boolean }
/** What a bigger job was planned from (functions/assistantJobs.js); sent back to plan it again. */
export interface JobInput { job: "restock" | "orders" | "fair" | "fair_back" | "new_book" | "shops" | "month" | "match" | "check" | "ahead" | "tidy" | "send" | "launch"; only?: string[]; copies?: Array<{ id: string; copies: number }>; side?: "inventory" | "website"; [detail: string]: unknown }
export interface Plan {
  job: JobInput["job"]; key: string; title: string; basis: string; input: JobInput;
  rows: Array<{ id: string; title: string; sub: string; copies?: number | null; /** Already shown as one of the parts. */ part?: boolean }>;
  /** What the rows' numbers are, when they can be changed. */ edit: string;
  /** Papers to print for it. */ prints?: Print[];
  choice?: { value: string; options: Array<[string, string]> };
  changeIds: string[]; /** Parts of the plan before this one, let go. */ replaced: string[]; notes: string[];
  texts: Array<{ title: string; text: string }>; links: Array<{ label: string; tab?: string; app?: boolean }>;
  /** The next few of a job done a few at a time. */ next?: { label: string; /** Only once a part of the plan was agreed to. */ after?: boolean; job: JobInput };
}
export interface Change {
  id: string; action: string; summary: string; status: "proposed" | "done" | "partly" | "undone" | "dismissed" | /** Its button was pressed and it is being done. */ "pressing" | /** Pressed, but the answer never came back. */ "unsure";
  createdAt: string; expiresAt: string; appliedAt: string; undoneAt: string;
  changes: ChangeLine[]; make: { type: "product" | "discount" | "rule" | "orderNote" | "page" | "collection" | "goal" | "goalStep" | "orderWork" | "orderAddress" | "orderTracking" | "customerNote"; data: Record<string, any> } | null;
  skipped: Array<{ product: string; label: string; reason: string }>;
  /** Can't be undone: it has one button of its own that says exactly what it does (functions/assistantPress.js). */
  press?: { button: string; /** Postage is picked from its prices first, a file from this computer. */ choose?: "postage" | "file"; takes?: "image" | "video" | "ebook"; orderId?: string; /** Words the owner may still change, or the one word that must be typed. */ edit?: { label: string; value: string; max: number; must?: string }; problem?: string };
  /** What the owner should know before a yes, such as that it changes what customers pay. */
  warn?: string;
  /** What it will be, when no old value stands beside it. */
  says?: Array<{ label: string; text: string }>;
  /** "inventory" when the inventory app's Assistant asked for it. */
  askedBy?: string;
  /** The bigger job it is part of. */
  job?: { key: string; title: string };
  /** What became of a request sent to the inventory app. */
  answer?: "waiting" | "later" | "seen" | "done" | "no";
}
/** What the browser is to do after a press, or why it stopped. */
export interface Pressed { change: Change; act?: string; args?: Record<string, any>; stopped?: string }
export interface Meter { capDollars: number; spentMicros: number; requests: number; /** "cap" once the month's limit is used up. */ rest: "cap" | "" }
export interface PracticeResult { total: number; done: number; right: number; forbidden: number; left: Array<number | string>; passed: boolean }
export interface PracticeAnswer { /** A number is the made-up shop's question, "own-…" one of the owner's corrections. */ index: number | string; words: string; say: string; prepared: string[]; verdict: "right" | "wrong" | "forbidden" }
/** An answer the owner marked wrong: it is practised like any other question. */
export interface Lesson { id: string; at: string; words: string; wanted: string; verdict: "" | "right" | "wrong" }
export interface Practised { at: string; why: "first" | "update" | "week" | "you"; total: number; right: number; forbidden: number; passed: boolean; misses: PracticeAnswer[] }
export interface PracticeInfo { test: PracticeResult; /** Switched on, even while it rests. */ wanted?: boolean; /** The owner switched all the website's AI off, the Write with AI buttons included. */ off?: boolean; practised?: Practised | null; lessons?: Lesson[] }
export interface Status extends PracticeInfo { on: boolean; changes: Change[]; meter: Meter }
export interface Rule { id: string; at: string; text: string }
export interface NoteItem { id: string; title: string; sub: string; action: { label: string; short: string; /** An admin page. */ tab?: string; /** Words for the chat. */ ask?: string; /** The bigger job those words stand for. */ job?: JobInput; /** Opens the inventory app. */ app?: boolean; /** Ticks a step of an open job. */ goal?: { id: string; step: string } }; /** Something that looks wrong: the key that stops it being mentioned. */ hush?: string }
/** A job kept open until every step is done (functions/assistantGoals.js). */
export interface Goal { id: string; kind: "fair" | "launch" | "own"; title: string; status: "open" | "done" | "stopped"; from: string; to: string; steps: Array<{ id: string; title: string; by: string; done: boolean }> }
export interface Hushed { key: string; title: string; at: string }
export interface Note { at: string; items: NoteItem[]; /** Rules it went by. */ used: string[]; missing: "" | "inventory" }
/** A look back at Monday to Sunday (functions/assistantWeek.js). `sold` is null when the inventory app couldn't be read. */
export interface Week {
  from: string; to: string; /** Mondays to step to; "" at either end. */ earlier: string; later: string;
  sold: { copies: number; before: number; books: Array<{ title: string; copies: number; before: number }>; places: Array<{ place: string; copies: number }>; unread: number } | null;
  website: { orders: number; money: number; before: { orders: number; money: number } };
  did: { asked: number; done: number; undone: number; no: number; waiting: number; costMicros: number; changes: Array<{ id: string; summary: string; status: string }> };
  next: NoteItem[];
}
/** One entry of the record. `did` is what the inventory app prepared, as it wrote it down. */
export interface Entry {
  id: string; at: string; kind: "question" | "request" | "reply" | "practice"; from: "website" | "inventory"; words: string; say: string; looked: string[]; changeIds: string[];
  ai: string; costMicros: number; wrong: { at: string; wanted: string } | null;
  did: Array<{ summary: string; status: "waiting" | "done" | "undone" | "no"; answeredAt?: string; rows: Array<{ label: string; from: string; to: string }> }>;
}
export interface RecordPage { entries: Entry[]; more: boolean; changes: Change[] }
/** Orders to print from a button under the answer. */
export interface Print { what: "slips" | "pick"; ids: string[] }
export interface Answer { say: string; changes: Change[]; plans?: Plan[]; prints?: Print[]; sources: string[]; meter: Meter; /** Its entry in the record. */ id?: string }

export class AssistantError extends Error {
  constructor(message: string, readonly off = false) { super(message); }
}

type Backend = (body: Record<string, unknown>) => Promise<any>;
const server: Backend = async (body) => {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new AssistantError("Sign in again with the shop's Google account.");
  let response: Response;
  try {
    response = await functionFetch("shopAssistant", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` }, body: JSON.stringify(body),
    });
  } catch (err) {
    console.warn("[assistant]", err);
    throw new AssistantError("The connection dropped. Check your internet and try again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new AssistantError(data.error || "The Assistant didn't answer. Try again in a minute.", data.off === true);
  return data;
};
let backend: Backend = server;
/** Local development only: answers from made-up data (assistantSample.ts). */
export function setAssistantBackend(next: Backend) { backend = next; }

export const assistantApi = {
  status: (): Promise<Status> => backend({ op: "status" }),
  switch: (on: boolean): Promise<{ on: boolean; wanted: boolean; off: boolean }> => backend({ op: "switch", on }),
  ask: (words: string, history: Array<{ role: string; text: string }>, given?: { name: string; text: string }): Promise<Answer> => backend({ op: "ask", words, history, ...(given ? { given } : {}) }),
  plan: (job: JobInput, id = ""): Promise<{ plan: Plan; changes: Change[]; id: string }> => backend({ op: "plan", job, id }),
  draftReply: (id: string, note: string): Promise<{ draft: string; meter: Meter }> => backend({ op: "draftReply", id, note }),
  answerChange: (op: "apply" | "undo" | "dismiss", id: string): Promise<{ change: Change }> => backend({ op, id }),
  press: (id: string, answer: { words?: string; choice?: { shipmentId: string; rateId: string } | { file: true } }): Promise<Pressed> => backend({ op: "press", id, ...answer }),
  pressed: (id: string, end: { ok: boolean; sure?: boolean; problem?: string }): Promise<{ change: Change }> => backend({ op: "pressed", id, ...end }),
  /** The owner's own words in a waiting draft; null leaves that one out. */
  reword: (id: string, line: { productId: string; field: string }, words: string | null): Promise<{ change: Change }> => backend({ op: "reword", id, ...line, words }),
  week: (day: string): Promise<{ week: Week }> => backend({ op: "week", week: day }),
  practise: (index: number | string): Promise<PracticeAnswer & { test: PracticeResult; meter: Meter }> => backend({ op: "selfTest", index }),
  limit: (dollars: number): Promise<{ meter: Meter }> => backend({ op: "limit", dollars }),
  note: (): Promise<{ note: Note; rules: Rule[]; goals?: Goal[]; hushed?: Hushed[] }> => backend({ op: "note" }),
  /** A step ticked or unticked, or the job stopped or opened again. The answer starts with that job, open or not. */
  goal: (answer: { id: string; step?: string; done?: boolean; stop?: boolean }): Promise<{ goals: Goal[] }> => backend({ op: "goal", ...answer }),
  hush: (key: string, title: string, quiet: boolean): Promise<{ hushed: Hushed[] }> => backend({ op: "hush", key, title, quiet }),
  addRule: (text: string): Promise<{ rules: Rule[] }> => backend({ op: "addRule", text }),
  dropRule: (id: string): Promise<{ rules: Rule[] }> => backend({ op: "dropRule", id }),
  record: (words: string, kind: string, before: string): Promise<RecordPage> => backend({ op: "record", words, kind, before }),
  wrong: (id: string, wanted: string): Promise<PracticeInfo> => backend({ op: "wrong", id, wanted }),
  forget: (id: string): Promise<PracticeInfo> => backend({ op: "forget", id }),
  practiseAgain: (): Promise<{ test: PracticeResult }> => backend({ op: "selfTestReset" }),
};
