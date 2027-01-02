// The links made on Visitors › Links: one admin-only document, `adminPrefs/visitorLinks`, holding the list as a JSON
// string (the same shape and rule as the notes, overviewNotesStore.ts). A deleted link leaves its visit name behind as
// `{ gone }`, so no later link can take it and inherit its visits. Losing the document loses names and costs, never visits.
import { doc, getDoc, runTransaction } from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { MAX_LINKS, cleanGone, cleanLinks, type SavedLinks, type VisitorLink } from "./visitorLinks";

const REMOTE = () => doc(db, "adminPrefs", "visitorLinks");

function parse(data: unknown): SavedLinks {
  if (typeof data !== "string") return { links: [], gone: [] };
  try { const rows = JSON.parse(data); return { links: cleanLinks(rows), gone: cleanGone(rows) }; } catch { return { links: [], gone: [] }; }
}

export async function readLinks(): Promise<SavedLinks> {
  const snap = await getDoc(REMOTE());
  return parse(snap.data()?.data);
}

/** Reads and saves in one step, so a link made on the phone isn't lost to one made on the computer at the same moment. */
export function changeLinks(change: (links: VisitorLink[], gone: string[]) => VisitorLink[]): Promise<SavedLinks> {
  return runTransaction(db, async tx => {
    const now = parse((await tx.get(REMOTE())).data()?.data), asked = change(now.links, now.gone), links = cleanLinks(asked);
    if (now.links.length >= MAX_LINKS && asked.length > MAX_LINKS) throw new Error("Too many links to keep. Delete some older ones first.");
    const gone = cleanGone([...now.links.filter(l => !links.some(k => k.campaign === l.campaign)).map(l => ({ gone: l.campaign })), ...now.gone.map(g => ({ gone: g }))]);
    tx.set(REMOTE(), { data: JSON.stringify([...links, ...gone.map(g => ({ gone: g }))]), updatedAt: Date.now() });
    return { links, gone };
  });
}
