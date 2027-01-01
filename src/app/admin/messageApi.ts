// Messages from the storefront's contact form (collection `contactMessages`): reading them, and the four things the owner
// can do with one. Used by the Messages page and by the phone app (phone/People.tsx), so both always save the same way.
import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, startAfter, updateDoc, type QueryDocumentSnapshot } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { functionFetch } from "../lib/functionsBase";

export type ContactMessage = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  message: string;
  page?: string;
  status?: "new" | "emailed" | "read" | "archived" | "replied";
  replies?: Array<{ at: string; body: string; by?: string }>;
  createdAt?: any;
};
export type Filter = "inbox" | "unread" | "replied" | "archived";

export const MESSAGE_PAGE = 100;
export const isUnread = (m: ContactMessage) => m.status === "new" || m.status === "emailed" || !m.status;
export const hasReplied = (m: ContactMessage) => m.status === "replied" || (Array.isArray(m.replies) && m.replies.length > 0);
export const toDate = (v: any): Date | null => (v?.toDate ? v.toDate() : v ? new Date(v) : null);

export function filterMessages(list: ContactMessage[], filter: Filter, q: string) {
  const needle = q.trim().toLowerCase();
  return list.filter((m) => {
    if (filter === "archived" ? m.status !== "archived" : m.status === "archived") return false;
    if (filter === "unread" && !isUnread(m)) return false;
    if (filter === "replied" && !hasReplied(m)) return false;
    if (!needle) return true;
    return [m.name, m.email, m.subject, m.message].some((s) => (s || "").toLowerCase().includes(needle));
  });
}

/** Status a message returns to when it leaves the archive (or after undoing an archive). */
export const restoredStatus = (m: ContactMessage): ContactMessage["status"] => (hasReplied(m) ? "replied" : "read");

export async function replyToMessage(messageId: string, body: string) {
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) throw new Error("Sign in again as the shop administrator.");
  const response = await functionFetch("sendTestEmail", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
    body: JSON.stringify({ action: "replyToMessage", messageId, body }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `The email service answered ${response.status}. Check that Cloud Functions are deployed.`);
  return data.reply as { at: string; body: string; by?: string };
}

export type MessagePage = { list: ContactMessage[]; cursor: QueryDocumentSnapshot | null; more: boolean };
/** Newest first, a page at a time. */
export async function loadMessages(after?: QueryDocumentSnapshot | null): Promise<MessagePage> {
  const snap = await getDocs(query(collection(db, "contactMessages"), orderBy("createdAt", "desc"), ...(after ? [startAfter(after)] : []), limit(MESSAGE_PAGE)));
  return { list: snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) })), cursor: snap.docs[snap.docs.length - 1] || null, more: snap.docs.length === MESSAGE_PAGE };
}
/** One message by its address, however old it is. Null when it was deleted. */
export async function loadMessage(id: string): Promise<ContactMessage | null> {
  const d = await getDoc(doc(db, "contactMessages", id));
  return d.exists() ? { id: d.id, ...(d.data() as any) } : null;
}
export const setMessageStatus = (id: string, status: ContactMessage["status"]) => updateDoc(doc(db, "contactMessages", id), { status });
export const deleteMessage = (id: string) => deleteDoc(doc(db, "contactMessages", id));
