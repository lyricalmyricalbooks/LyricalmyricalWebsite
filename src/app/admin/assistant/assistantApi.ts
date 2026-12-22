// The Assistant's calls to the server (functions/assistantHandler.js behind `shopAssistant`, owner only).
import { auth } from "../../../lib/firebase";
import { functionFetch } from "../../lib/functionsBase";
import type { ClaudeRest } from "../aiWriter";

export interface ChangeLine { productId: string; variantId: string; field: string; from: any; to: any; label: string; product: string; /** The regular price a sale price comes off. */ was?: number }
export interface Change {
  id: string; action: string; summary: string; status: "proposed" | "done" | "partly" | "undone" | "dismissed";
  createdAt: string; expiresAt: string; appliedAt: string; undoneAt: string;
  changes: ChangeLine[]; make: { type: "product" | "discount"; data: Record<string, any> } | null;
  skipped: Array<{ product: string; label: string; reason: string }>;
  /** "inventory" when the inventory app's Assistant asked for it. */
  askedBy?: string;
  /** What became of a request sent to the inventory app. */
  answer?: "waiting" | "later" | "seen" | "done" | "no";
}
export interface Meter { configured: boolean; choice: "quick" | "best"; capDollars: number; spentMicros: number; requests: number; rest: ClaudeRest | null }
export interface PracticeResult { total: number; done: number; right: number; forbidden: number; left: number[]; passed: boolean }
export interface PracticeAnswer { index: number; words: string; say: string; prepared: string[]; verdict: "right" | "wrong" | "forbidden" }
export interface Status { on: boolean; changes: Change[]; meter: Meter; test: PracticeResult }
export interface Answer { say: string; changes: Change[]; sources: string[]; meter: Meter }

export class AssistantError extends Error {
  constructor(message: string, readonly off = false, readonly needsKey = false) { super(message); }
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
  if (!response.ok) throw new AssistantError(data.error || "The Assistant didn't answer. Try again in a minute.", data.off === true, data.needsKey === true);
  return data;
};
let backend: Backend = server;
/** Local development only: answers from made-up data (assistantSample.ts). */
export function setAssistantBackend(next: Backend) { backend = next; }

export const assistantApi = {
  status: (): Promise<Status> => backend({ op: "status" }),
  switch: (on: boolean): Promise<{ on: boolean }> => backend({ op: "switch", on }),
  ask: (words: string, history: Array<{ role: string; text: string }>): Promise<Answer> => backend({ op: "ask", words, history }),
  draftReply: (id: string, note: string): Promise<{ draft: string; meter: Meter }> => backend({ op: "draftReply", id, note }),
  answerChange: (op: "apply" | "undo" | "dismiss", id: string): Promise<{ change: Change }> => backend({ op, id }),
  practise: (index: number): Promise<PracticeAnswer & { test: PracticeResult; meter: Meter }> => backend({ op: "selfTest", index }),
  practiseAgain: (): Promise<{ test: PracticeResult }> => backend({ op: "selfTestReset" }),
};
