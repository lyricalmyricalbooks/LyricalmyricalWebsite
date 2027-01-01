// The links made on Visitors › Links: one admin-only document, `adminPrefs/visitorLinks`, holding the list as a JSON
// string (the same shape and rule as the notes, overviewNotesStore.ts). Losing it loses names and costs, never visits.
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { MAX_LINKS, cleanLinks, type VisitorLink } from "./visitorLinks";

const REMOTE = () => doc(db, "adminPrefs", "visitorLinks");

export async function readLinks(): Promise<VisitorLink[]> {
  const snap = await getDoc(REMOTE());
  const data = snap.exists() ? (snap.data() as { data?: string }).data : null;
  if (typeof data !== "string") return [];
  try { return cleanLinks(JSON.parse(data)); } catch { return []; }
}

/** Reads the list again first, so a link made on the phone isn't lost to an older copy open on the computer. */
export async function changeLinks(change: (links: VisitorLink[]) => VisitorLink[]): Promise<VisitorLink[]> {
  const now = await readLinks(), next = cleanLinks(change(now));
  if (now.length >= MAX_LINKS && next.length >= now.length && change(now).length > MAX_LINKS) throw new Error("Too many links to keep. Delete some older ones first.");
  await setDoc(REMOTE(), { data: JSON.stringify(next), updatedAt: Date.now() });
  return next;
}
