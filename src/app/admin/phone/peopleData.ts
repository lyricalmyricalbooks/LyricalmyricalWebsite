// Messages, reviews and buyers for People, read once and shared with a message's own page.
import { useEffect, useSyncExternalStore } from "react";
import { db } from "../../../lib/firebase";
import { adminApi } from "../api";
import { loadMessages, setMessageStatus, type ContactMessage } from "../messageApi";
import { loadReviewQueue } from "../reviewQueue";
import type { Review } from "../../lib/reviews";

type State = { messages: ContactMessage[] | null; messagesFailed: boolean; reviews: Review[] | null; reviewsFailed: boolean; consent: { subscribed: Set<string>; optedOutHashes: Set<string> | null } | null; notes: Map<string, { note: string; tags: string[] }> | null };
const NONE: State = { messages: null, messagesFailed: false, reviews: null, reviewsFailed: false, consent: null, notes: null };
let state = NONE;
const ears = new Set<() => void>();
const set = (patch: Partial<State>) => { state = { ...state, ...patch }; ears.forEach((f) => f()); };
export const usePeople = () => useSyncExternalStore((f) => { ears.add(f); return () => { ears.delete(f); }; }, () => state, () => state);
export const forgetPeople = () => set(NONE);

export const readMessages = () => loadMessages().then((p) => set({ messages: p.list, messagesFailed: false })).catch(() => set({ messagesFailed: true }));
export const readReviews = () => loadReviewQueue(db).then((page) => {
  const byId = new Map<string, Review>();
  for (const d of [...page.recent, ...page.pending]) byId.set(d.id, { id: d.id, ...(d.data() as any) });
  set({ reviews: [...byId.values()].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))), reviewsFailed: false });
}).catch(() => set({ reviewsFailed: true }));
export const readNotes = () => adminApi.listCustomerNotes().then((rows) => set({ notes: new Map(rows.map((r) => [r.id, { note: r.note || "", tags: r.tags || [] }])) })).catch(() => set({ notes: null }));
export const readConsent = () => adminApi.getMarketingConsent().then((consent) => set({ consent })).catch(() => set({ consent: null }));

export function useMessages() { const s = usePeople(); useEffect(() => { if (!state.messages) void readMessages(); }, []); return { messages: s.messages || [], ready: !!s.messages, failed: s.messagesFailed && !s.messages }; }
export function useReviews() { const s = usePeople(); useEffect(() => { if (!state.reviews) void readReviews(); }, []); return { reviews: s.reviews || [], ready: !!s.reviews, failed: s.reviewsFailed && !s.reviews }; }

/** Shows the change at once, and puts it back if it wasn't saved. */
export async function markMessage(id: string, status: ContactMessage["status"]) {
  const was = state.messages?.find((m) => m.id === id)?.status;
  patchMessage(id, { status });
  try { await setMessageStatus(id, status); } catch (e) { patchMessage(id, { status: was }); throw e; }
}
export const patchMessage = (id: string, patch: Partial<ContactMessage>) => set({ messages: state.messages?.map((m) => (m.id === id ? { ...m, ...patch } : m)) || null });
export const dropMessage = (id: string) => set({ messages: state.messages?.filter((m) => m.id !== id) || null });
export const patchReview = (id: string, patch: Partial<Review>) => set({ reviews: state.reviews?.map((r) => (r.id === id ? { ...r, ...patch } : r)) || null });
export const saveNoteHere = (id: string, note: { note: string; tags: string[] }) => set({ notes: new Map(state.notes || []).set(id, note) });
