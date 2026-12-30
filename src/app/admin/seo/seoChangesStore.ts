// The record behind Promote › SEO › Did your changes help?: one admin-only document, `adminPrefs/seoChanges`, one JSON
// string (the same shape and rule as the Overview's notes). Losing it only loses the comparison. Used by api.ts, so it must
// never import it.
import { doc, getDoc, runTransaction } from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { shopDayKey } from "../../lib/shopDay";
import { cleanRecord, recordWords, shopMarks, type WordsMark, type WordsRecord } from "./seoWords";

const REMOTE = () => doc(db, "adminPrefs", "seoChanges");
const read = (snap: any): WordsRecord => { try { return cleanRecord(JSON.parse(snap.exists() ? snap.data().data : "{}")); } catch { return cleanRecord(null); } };

/** Notes these pages' Google words, and returns the record. */
export async function noteWords(marks: Array<WordsMark | null>): Promise<WordsRecord> {
  const known = marks.filter((m): m is WordsMark => !!m);
  return runTransaction(db, async tx => {
    const record = read(await tx.get(REMOTE())), next = recordWords(record, known, shopDayKey(Date.now()));
    if (next !== record) tx.set(REMOTE(), { data: JSON.stringify(next), updatedAt: Date.now() });
    return next;
  });
}
/** After a save: never in its way. The SEO page looks again each time it opens, so a missed note is only a day or so late. */
export const noteWordsQuietly = (...marks: Array<WordsMark | null>) => { if (marks.some(Boolean)) void noteWords(marks).catch(err => console.warn("SEO: change not noted", err)); };
export async function noteShopWords() {
  const snap = await getDoc(doc(db, "settings", "website"));
  if (snap.exists()) await noteWords(shopMarks(snap.data()));
}
