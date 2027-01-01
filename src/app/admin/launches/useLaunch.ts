// One launch read from the shop, and early buying as the owner is filling it in. The computer page and the phone screen
// both use it, so a choice saves itself the same way on each: a moment after the last change, one save at a time.
import { useCallback, useEffect, useRef, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../../../lib/firebase";
import { DEFAULT_SETTINGS, type NotificationSettings } from "../emailDefaults";
import { plainError } from "../plainError";
import { launchesApi, type EarlyChoice, type OneLaunch } from "./launchesApi";
import { choiceProblem } from "./launchWords";

export const choiceOf = ({ on, who, first, picked, keep, max }: EarlyChoice): EarlyChoice => ({ on, who, first, picked, keep, max });
/** The words and the look each launch email is sent with. */
async function readEmails(): Promise<NotificationSettings> {
  const saved = (await getDoc(doc(db, "settings", "notifications"))).data() as any;
  const out: any = { ...DEFAULT_SETTINGS, ...saved, brand: { ...DEFAULT_SETTINGS.brand, ...saved?.brand } };
  for (const id of ["launch_joined", "launch_early", "launch_out", "launch_reminder"] as const) out[id] = { ...DEFAULT_SETTINGS[id], ...saved?.[id] };
  return out;
}

export function useLaunch(id: string, round: number, say: { done: (text: string) => void; failed: (text: string) => void }) {
  const [launch, setLaunch] = useState<OneLaunch | null>(null);
  const [failed, setFailed] = useState("");
  const [choice, setChoice] = useState<EarlyChoice | null>(null);
  const [emails, setEmails] = useState<NotificationSettings | null>(null);
  const [busy, setBusy] = useState("");
  const alive = useRef(true), asked = useRef(0), saving = useRef<Promise<unknown>>(Promise.resolve()), tell = useRef(say);
  tell.current = say;

  // An answer that a newer question overtook is dropped, so an older choice never comes back on screen.
  // `sent`: the choice this answer is about. Something changed since then stays, and saves itself next.
  const load = useCallback(async (quiet = false, sent: EarlyChoice | null = null) => {
    const mine = ++asked.current;
    if (!quiet) setFailed("");
    try {
      const found = await launchesApi.one(id);
      if (!alive.current || mine !== asked.current) return;
      setLaunch(found); setChoice((now) => (sent && now !== sent ? now : found.early ? choiceOf(found.early) : null));
    } catch (err) {
      if (alive.current && mine === asked.current) { if (quiet) tell.current.failed(plainError(err, "This page couldn't be brought up to date")); else setFailed(plainError(err, "This launch couldn't be loaded")); }
    }
  }, [id]);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { void load(round > 0); }, [load, round]);
  useEffect(() => { readEmails().then((e) => { if (alive.current) setEmails(e); }, (err) => console.warn("[admin] launch emails", err)); }, []);

  const saved = launch?.early || null;
  const problem = choice && saved ? choiceProblem(choice, saved.copies) : "";
  const dirty = !!(choice && saved && JSON.stringify(choice) !== JSON.stringify(choiceOf(saved)));
  // The sentence saves itself a moment after the last change; nothing in it reaches a reader before the button is pressed.
  useEffect(() => {
    if (!dirty || problem || !choice || busy) return undefined;
    const timer = setTimeout(() => {
      // One save at a time, so an older one can't land last.
      saving.current = saving.current.then(() => launchesApi.plan(id, choice)).then(() => load(true, choice), (err) => { if (alive.current) { tell.current.failed(plainError(err, "Early buying wasn't saved")); void load(true, choice); } });
    }, 500);
    return () => clearTimeout(timer);
  }, [dirty, problem, choice, id, load, busy]);

  /** One press that the server does, said once it is done. True when it worked. */
  const run = async (name: string, work: () => Promise<unknown>, done: string, failure: string) => {
    let ok = true;
    setBusy(name);
    try { await work(); tell.current.done(done); } catch (err) { ok = false; tell.current.failed(plainError(err, failure)); }
    await load(true);
    if (alive.current) setBusy("");
    return ok;
  };
  const mailOn = (k: "launch_joined" | "launch_early" | "launch_out" | "launch_reminder") => emails?.[k]?.enabled !== false;
  return { launch, failed, load, choice, setChoice, saved, problem, dirty, emails, mailOn, busy, run };
}
