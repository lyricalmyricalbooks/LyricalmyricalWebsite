import { auth } from "../../lib/firebase";
import { functionFetch } from "../lib/functionsBase";
import { bookCreators, searchText } from "../lib/bookSeo";
import type { Book } from "../features/site/types";

// AI writing assistant: DeepSeek inside the website's own Google account, so there is no key. Asked through the
// createStripeCheckoutSession `aiWrite` action (functions/aiWriter.js), on the same monthly limit as the Assistant.
// Every answer is a suggestion placed in the editor; nothing is saved until the owner saves the book or page.

export type AiTask = "bookSeo" | "bookDescription" | "photoAlt" | "pageSeo" | "rewrite" | "sectionDraft";
/** Studio's section drafts carry lists (`items`) as well as words. */
export type AiResult = Record<string, any>;

/** The Claude key is only for the inventory app (functions/stockroomClaude.js). "" = fine or empty. */
export function claudeKeyProblem(value: string): string {
  const v = value.trim();
  if (!v) return "";
  return /^sk-ant-[A-Za-z0-9_-]{20,300}$/.test(v) ? "" : "That doesn't look like a Claude key (it starts with sk-ant- and comes from console.anthropic.com).";
}

/** Claude's two choices (functions/aiClaude.js CLAUDE_MODELS) and the monthly limits the owner can pick, in US dollars. */
export const CLAUDE_CHOICES = { quick: "claude-haiku-5-5", best: "claude-sonnet-5-5" } as const;
export type ClaudeChoice = keyof typeof CLAUDE_CHOICES;
export const CLAUDE_CAPS = [1, 2, 5, 10, 20, 50, 0];
export const DEFAULT_CLAUDE_CAP = 5;
export type ClaudeRest = "credits" | "limit" | "cap" | "";

/** Pure: this month's figures from Claude's meter (admin-only adminSecrets/claudeUsage). Same month and rest rules as
 * functions/aiClaude.js monthKey / claudeRestReason. */
export function claudeMeter(usage: any, capDollars: number, ms = Date.now()): { spentMicros: number; drafts: number; rest: ClaudeRest } {
  const month = usage?.months?.[new Date(ms).toISOString().slice(0, 7)] || {};
  const spentMicros = Number(month.costMicros) || 0;
  const paused = usage?.paused?.reason;
  const rest: ClaudeRest = paused ? (paused === "limit" ? "limit" : "credits") : capDollars > 0 && spentMicros >= capDollars * 1e6 ? "cap" : "";
  return { spentMicros, drafts: Number(month.requests) || 0, rest };
}

/** Pure: dollars for the meter ("under 1¢" for a few cheap drafts, so it never reads $0.00 after use). */
export function usd(micros: number): string {
  const d = Math.max(0, micros) / 1e6;
  if (d > 0 && d < 0.01) return "under 1¢";
  return "$" + d.toFixed(2);
}
/** An error the editor can show; `needsSettings` = point the owner at Settings › General › AI writing assistant. */
export class AiWriteError extends Error {
  needsSettings: boolean;
  /** The server's answer (429 = the AI is busy or was asked too often). */
  status: number;
  constructor(message: string, needsSettings = false, status = 0) {
    super(message);
    this.needsSettings = needsSettings;
    this.status = status;
  }
}

/** Photos Describe with AI works on at once: a run finishes several times faster, and doesn't crowd the AI. */
export const DESCRIBE_AT_ONCE = 3;

/**
 * Pure: runs `work` on every item, `limit` at a time, in order of starting. A failure doesn't stop the others,
 * but when `stopAfter(err)` says so no new item starts (the AI is busy, or the month's limit is used up).
 * Resolves to how many succeeded and the first error.
 */
export async function runPool<T>(items: T[], limit: number, work: (item: T) => Promise<void>, stopAfter: (err: unknown) => boolean = () => false): Promise<{ done: number; failed: number; firstError: unknown }> {
  let next = 0;
  let done = 0;
  let failed = 0;
  let firstError: unknown = null;
  let stopped = false;
  const lane = async () => {
    while (!stopped && next < items.length) {
      const item = items[next++];
      try {
        await work(item);
        done += 1;
      } catch (err) {
        failed += 1;
        if (firstError === null) firstError = err;
        if (stopAfter(err)) stopped = true;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, lane));
  return { done, failed, firstError };
}

/** Pure: the public catalog facts sent for a book — never cost, stock, shelf or file fields. */
export function bookAiInput(book: Partial<Book> & Record<string, any>) {
  const list = (v: unknown) => (Array.isArray(v) ? v.map((x) => String(x ?? "").trim()).filter(Boolean) : []);
  return {
    title: searchText(book.title || ""),
    author: searchText(book.authorName || "") || bookCreators(book).join(", "),
    format: searchText(book.edition || "") || searchText(book.format || ""),
    editions: list((book.variants || []).map((v: any) => v?.name)),
    categories: list(book.categories),
    tags: list(book.tags),
    publisher: searchText(book.publisher || ""),
    publishDate: String(book.publishDate || ""),
    pageCount: Number(book.pageCount) || 0,
    language: searchText(book.language || ""),
    description: String(book.description || ""),
    preorder: book.preorder === true,
    comingSoon: book.comingSoon === true,
  };
}

/** Pure: the copy of a book photo Describe with AI sends (about 960px is plenty to see it; less to download). */
export function photoAiUrl(photo: { url?: string; srcset?: { url?: string; w?: number }[] } | null | undefined): string {
  const copies = (Array.isArray(photo?.srcset) ? photo!.srcset : []).filter((c) => c?.url && Number(c.w) > 0);
  const fit = copies.filter((c) => Number(c.w) >= 640 && Number(c.w) <= 1600).sort((a, b) => Math.abs(Number(a.w) - 960) - Math.abs(Number(b.w) - 960))[0];
  return String(fit?.url || photo?.url || "");
}

type AiTransport = (body: Record<string, unknown>) => Promise<{ status: number; data: any }>;
let transport: AiTransport | null = null;
/** The Studio fixture (studio/fixture/main.tsx) answers AI requests itself, so browser checks never reach the AI. */
export function setAiTransport(next: AiTransport | null) { transport = next; }

/** Asks the shop's server to write; throws AiWriteError with a plain-English reason. */
export async function askAi(task: AiTask, input: Record<string, unknown>, extra: { siteName?: string; titleSuffix?: number } = {}): Promise<AiResult> {
  if (transport) {
    const { status, data } = await transport({ action: "aiWrite", task, input, ...extra });
    if (status !== 200 || !data?.result) throw new AiWriteError(data?.error || `The shop's server answered ${status}.`, data?.needsSettings === true, status);
    return data.result as AiResult;
  }
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new AiWriteError("Sign in again as the shop administrator.");
  let res: Response;
  try {
    res = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ action: "aiWrite", task, input, ...extra }),
    });
  } catch {
    throw new AiWriteError("Couldn't reach the shop's server. Check your connection and try again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.result) {
    throw new AiWriteError(data?.error || `The shop's server answered ${res.status}. Check that Cloud Functions are deployed.`, data?.needsSettings === true, res.status);
  }
  return data.result as AiResult;
}

/** Settings card's Check key and Try again for the inventory app's Claude: clears a pause, then one tiny request. */
export async function checkClaude(): Promise<{ ok: boolean; message: string }> {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) return { ok: false, message: "Sign in again as the shop administrator." };
  try {
    const res = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
      body: JSON.stringify({ action: "aiWrite", op: "checkClaude" }),
    });
    const data = await res.json().catch(() => ({}));
    return res.ok && data.ok ? { ok: true, message: "Claude answered with this key. The inventory app can use it." }
      : { ok: false, message: data.error || "Claude couldn't be checked just now. Try again in a minute." };
  } catch (err) {
    console.warn("[ai] Claude check", err);
    return { ok: false, message: "Couldn't reach the shop's server. Check your connection and try again." };
  }
}
