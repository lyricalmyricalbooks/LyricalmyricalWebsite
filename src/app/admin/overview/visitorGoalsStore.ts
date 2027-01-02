// The month's goals (Visitors › Your goals): one admin-only document, `adminPrefs/visitorGoals`, a JSON string like the
// notes beside it (overviewNotesStore.ts). Until they are set, the sales goal is the one on the board's Month goal.
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { readRemoteBoards } from "./overviewBoardStore";
import { cleanGoals, type Goals } from "./visitorGoals";

const REMOTE = () => doc(db, "adminPrefs", "visitorGoals");

export async function readGoals(): Promise<Goals> {
  const snap = await getDoc(REMOTE()), data = snap.exists() ? (snap.data() as { data?: string }).data : null;
  if (typeof data === "string") { try { return cleanGoals(JSON.parse(data)); } catch { /* unreadable: start again */ } }
  const boards = await readRemoteBoards().catch(() => null), sales = boards?.boards.flatMap(b => b.bands.flatMap(x => x.widgets)).find(w => w.type === "goal" && w.config?.goal)?.config?.goal;
  return cleanGoals({ sales });
}

export async function saveGoals(goals: Goals): Promise<Goals> {
  const clean = cleanGoals(goals);
  await setDoc(REMOTE(), { data: JSON.stringify(clean), updatedAt: Date.now() });
  return clean;
}
