// The owner's own AI settings (admin-only adminSecrets/ai): the house style every draft follows, and the inventory app's Claude
// key. Settings › General › AI writing assistant and the phone app both use it.
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../../lib/firebase";

export const VOICE_MAX = 1000;
const aiDoc = () => doc(db, "adminSecrets", "ai");
export const readAiSettings = (): Promise<Record<string, any>> => getDoc(aiDoc()).then((snap) => (snap.exists() ? snap.data() || {} : {}));
export const saveAiSettings = (fields: Record<string, unknown>) => setDoc(aiDoc(), { ...fields, updatedAt: serverTimestamp() }, { merge: true });
/** What Claude (the inventory app only) has cost, as the server counts it. */
export const readClaudeUsage = (): Promise<any> => getDoc(doc(db, "adminSecrets", "claudeUsage")).then((snap) => (snap.exists() ? snap.data() || {} : {})).catch(() => ({}));
