// "You can buy it first": early buying for a shopper. The personal link in the email, or being signed in with an address the
// shop let in, gets a pass from the server (functions/earlyAccess.js). The pass goes on the bag's line and is checked again at checkout.
import { useEffect, useState } from "react";
import { restoredUser } from "../../../lib/authSession";
import { functionFetch } from "../../lib/functionsBase";
import { inEditorPreview } from "../../lib/trackingGuard";
import { earlyRound, isEarlyPass } from "./earlyLine";

/** `max` 0: any number. `bought`: how many copies this reader already has. */
export type EarlyIn = { pass: string; name: string; max: number; bought: number };

const KEY = "fm_early";
function saved(): Record<string, string> {
  try { const all = JSON.parse(localStorage.getItem(KEY) || "{}"); return all && typeof all === "object" && !Array.isArray(all) ? all : {}; } catch { return {}; }
}
// This visit's passes, for a browser that keeps nothing.
const here = new Map<string, string>();
function save(bookId: string, pass: string | null) {
  if (pass) here.set(bookId, pass); else here.delete(bookId);
  try {
    const { [bookId]: _old, ...rest } = saved();
    localStorage.setItem(KEY, JSON.stringify(pass ? { ...rest, [bookId]: pass } : rest));
  } catch { /* Storage blocked: the pass still works on this visit. */ }
}
export const savedPass = (bookId: string): string => { const pass = here.get(bookId) || saved()[bookId]; return isEarlyPass(pass) ? pass : ""; };

/** Keeps the pass of the personal link and takes it out of the address, so a page the reader shares isn't their own link. */
export function keepLinkedPass(bookId: string): void {
  const url = new URL(window.location.href), pass = url.searchParams.get("early");
  if (pass === null) return;
  if (isEarlyPass(pass)) save(bookId, pass);
  url.searchParams.delete("early");
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
}

/** Asks the server whether this shopper may buy it now. Null when not, or when it can't be asked: the page then stays Coming soon. */
export async function askEarly(bookId: string): Promise<EarlyIn | null> {
  const pass = savedPass(bookId), user = await restoredUser().catch(() => null);
  if (!pass && !user) return null;
  try {
    const response = await functionFetch("createStripeCheckoutSession", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(user ? { Authorization: `Bearer ${await user.getIdToken()}` } : {}) },
      body: JSON.stringify({ action: "launchEarly", bookId, ...(pass ? { pass } : {}) }),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (data?.early !== true || !isEarlyPass(data.pass)) { save(bookId, null); return null; }
    save(bookId, data.pass);
    return { pass: data.pass, name: String(data.name || ""), max: Math.max(0, Number(data.max) || 0), bought: Math.max(0, Number(data.bought) || 0) };
  } catch { return null; }
}

/** This shopper's early buying for a book, while it is open. Studio's preview asks nobody. */
export function useEarlyAccess(book: any): EarlyIn | null {
  const [found, setFound] = useState<{ key: string; early: EarlyIn } | null>(null);
  const id = String(book?.id || ""), round = earlyRound(book)?.round || "", key = `${id}:${round}`;
  // The link's code leaves the address on any visit, also once the book is on sale to everyone.
  useEffect(() => { if (id && !inEditorPreview()) keepLinkedPass(id); }, [id]);
  useEffect(() => {
    if (!round || !id || inEditorPreview()) return undefined;
    let alive = true;
    askEarly(id).then((early) => { if (alive) setFound(early && { key, early }); });
    return () => { alive = false; };
  }, [round, id, key]);
  return round && found?.key === key ? found.early : null;
}
